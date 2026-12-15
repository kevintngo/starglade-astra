import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import WebSocket from 'ws'
import { makeServer } from './host.mjs'
import { loadWorld } from './world.mjs'
import { Match } from '../assets/match.js'
import { command, assemble } from './arena.mjs'
import { s as pilots, n as roles } from '../assets/formation-BJ2HbTJH.js'
import { protocol, arenas, applyInput, signature, restore, checkpoint } from '../assets/replica.js'

const world = loadWorld()
const start = async (t, options = {}) => {
  const app = makeServer({ world, options })
  const origin = await app.listen(0)
  const url = origin.replace('http', 'ws') + '/live'
  t.after(() => app.close())
  const open = async () => {
    const ws = new WebSocket(url, { origin })
    const packets = []
    ws.on('message', (b) => packets.push(JSON.parse(b.toString())))
    ws.sendMsg = (o) => ws.send(JSON.stringify({ protocol, ...o }))
    ws.pick = (type, pilot = 'sola', other = {}) =>
      ws.sendMsg({ type, pilot, theme: 'palma', position: roles[pilot], ...other })
    ws.next = async (kind, filter = () => true) => {
      const until = Date.now() + 6000
      while (Date.now() < until) {
        const i = packets.findIndex(
          (p) => (p.type === kind || (kind === 'frame' && Array.isArray(p))) && filter(p),
        )
        if (i >= 0) return packets.splice(i, 1)[0]
        await new Promise((r) => setTimeout(r, 8))
      }
      throw new Error('No ' + kind + ' in ' + JSON.stringify(packets.slice(-3)).slice(0, 390))
    }
    await once(ws, 'open')
    return ws
  }
  return { app, open, url, origin }
}
test('all 600 pilot and arena choices can be assigned without duplicate bots', () => {
  for (const theme of Object.keys(arenas))
    for (const pilot of pilots) {
      const round = assemble({ theme, members: [{ pilot, team: 'ember', position: 'jungle' }] })
      assert.equal(round.lineups.ember[1], pilot)
      assert.equal(new Set(Object.values(round.lineups).flat()).size, 10)
      assert.equal(round.theme, theme)
      const m = new Match(world, pilot, 'normal', round.seed, null, null, round)
      assert.equal(m.champ.champId, pilot)
      assert.equal(m.playerTeam, 'ember')
      assert.equal(m.coaches.size, 9)
    }
})
test('room for ten, invite preview, full response, host-only start and sides', async (t) => {
  const { open } = await start(t)
  const host = await open()
  host.pick('private', 'mako', { guest: '<b>fake</b>' })
  const { code, people } = await host.next('lobby')
  assert.ok(code && people.length === 1 && !people[0].guest.includes('fake'))
  const others = []
  for (let i = 0; i < 9; i++) {
    const ws = await open()
    if (i === 0) {
      ws.sendMsg({ type: 'peek', code })
      assert.equal((await ws.next('preview')).theme, 'palma')
      ws.pick('join', 'mako', { code })
      assert.equal((await ws.next('error')).reason, 'taken')
    }
    ws.pick('join', pilots[i], { code })
    await ws.next('assigned')
    others.push(ws)
  }
  const full = await host.next('lobby', (p) => p.people.length === 10)
  assert.equal(full.people.filter((p) => p.team === 'ember').length, 5)
  assert.equal(new Set(full.people.map((p) => p.guest)).size, 10)
  const extra = await open()
  extra.pick('join', 'pip', { code })
  assert.equal((await extra.next('error')).reason, 'full')
  host.sendMsg({ type: 'switch' })
  assert.equal((await host.next('error')).reason, 'sideFull')
  host.sendMsg({ type: 'start' })
  const seats = await Promise.all(
    [host, ...others].map(async (ws) => {
      const p = await ws.next('prepare')
      assert.equal(p.round.players.length, 10)
      assert.ok(!JSON.stringify(p).includes('token'))
      ws.sendMsg({ type: 'ready' })
      await ws.next('go')
      return p.seat
    }),
  )
  assert.equal(new Set(seats).size, 10)
})
test('public matching groups by theme, timed bot fill and queueing when full', async (t) => {
  const { open, app } = await start(t, { queueMs: 320, matches: 1 })
  const [one, two, three] = await Promise.all([open(), open(), open()])
  one.pick('public', 'sola')
  await one.next('assigned')
  two.pick('public', 'thalia')
  await one.next('lobby', (p) => p.people.length === 2)
  three.pick('public', 'mako', { theme: 'aster' })
  const round = (await one.next('prepare')).round
  assert.equal(round.players.length, 2)
  assert.equal(round.players[0].team, 'tide')
  assert.equal(round.players[1].team, 'ember')
  for (const w of [one, two]) w.sendMsg({ type: 'ready' })
  await one.next('go')
  await three.next('lobby', (p) => p.waiting)
  assert.equal(app.arena.active(), 1)
  one.sendMsg({ type: 'leave' })
  two.sendMsg({ type: 'leave' })
  const lone = await three.next('prepare')
  assert.equal(lone.round.players.length, 1)
  assert.equal(lone.round.theme, 'aster')
})
test('live movement, spells, purchases, takeover, secure reconnect and synchronized checkpoint', async (t) => {
  const { open, app } = await start(t, { botMs: 100 })
  const host = await open(),
    guest = await open()
  host.pick('private', 'sola', { theme: 'jackpot' })
  const { code } = await host.next('lobby')
  guest.pick('join', 'thalia', { code })
  const { token, guest: name } = await guest.next('assigned')
  host.sendMsg({ type: 'start' })
  const { round, seat } = await guest.next('prepare')
  const m = new Match(world, 'thalia', 'normal', round.seed, null, null, round)
  m.begin()
  const primary = app.arena.rooms.get(code)
  for (const c of [host, guest]) c.sendMsg({ type: 'ready' })
  await guest.next('go')
  const input = (action) => guest.sendMsg({ type: 'input', action })
  const x = m.champ.x - 390,
    y = m.champ.y + 235
  input({ t: 'buy', item: 'quickstep' })
  input({ t: 'move', x, y })
  const advance = async (w, tick) => {
    while (m.tick < tick) {
      const [end, entries, hash] = await w.next('frame')
      while (m.tick < end) {
        for (const [i, s, a] of entries) if (i === m.tick) applyInput(m, s, a)
        m.step()
        m.drainEvents()
        m.drainGameEvents()
      }
      if (hash !== null) assert.equal(signature(m), hash)
    }
  }
  await advance(guest, 32)
  assert.equal(m.champ.items[0], 'quickstep')
  assert.ok(m.champ.runDist > 0)
  input({ t: 'cast', key: 'Q', x, y })
  await advance(guest, 75)
  assert.ok(m.champ.cd.Q > 0)
  assert.equal(m.champ.id, primary.sim.champions[seat].id)
  guest.terminate()
  await once(guest, 'close')
  await new Promise((resolve) => setTimeout(resolve, 250))
  assert.ok(primary.sim.coaches.has(m.champ.id))
  const bad = await open()
  bad.sendMsg({ type: 'resume', token: code })
  assert.equal((await bad.next('error')).reason, 'expired')
  const resumed = await open()
  resumed.sendMsg({ type: 'resume', token })
  assert.equal((await resumed.next('assigned')).guest, name)
  assert.equal((await resumed.next('prepare')).seat, seat)
  resumed.sendMsg({ type: 'ready' })
  restore(m, (await resumed.next('snapshot')).data)
  await advance(resumed, 240)
  assert.equal(m.coaches.size, 8)
  assert.equal(m.champ.champId, 'thalia')
  assert.equal(m.champ.items[0], 'quickstep')
})
test('server accepts only bounded gameplay commands and game assets', async (t) => {
  const { open, origin, url, app } = await start(t)
  for (const action of [
    { t: 'move', x: Infinity, y: 0 },
    { t: 'auto', enabled: true },
    { t: 'sell', slot: -1 },
    { t: 'buy', item: '__proto__' },
    { t: 'cast', x: 0, y: 0, key: 'A' },
    {},
  ])
    assert.equal(command(action), undefined)
  assert.deepEqual(command({ t: 'stop', pilot: 'vesk', guest: 'fake' }), { t: 'stop' })
  const [status, secret] = await Promise.all([
    fetch(origin + '/healthz'),
    fetch(origin + '/server/start.mjs'),
  ])
  assert.equal(status.status, 200)
  assert.equal(secret.status, 404)
  const denied = new WebSocket(url, { origin: 'https://example.invalid' })
  denied.on('error', () => {})
  await new Promise((resolve) => denied.on('close', resolve))
  const oversized = await open()
  oversized.send('x'.repeat(1000))
  assert.equal((await once(oversized, 'close'))[0], 1009)
  const flood = await open()
  for (let i = 0; i < 20; i++) flood.sendMsg({ type: 'peek', code: 'UNAVAILABLE' })
  assert.equal((await once(flood, 'close'))[0], 1008)
  assert.equal(app.arena.rooms.size, 0)
})
test('independent rooms and opposing perspectives stay in sync after repeated snapshots', () => {
  const room = assemble({ theme: 'aster', members: [{ pilot: 'mako', position: 'top', team: 'tide' }] })
  const a = new Match(world, 'mako', 'normal', room.seed, null, null, room)
  const b = new Match(world, room.lineups.ember[2], 'normal', room.seed, null, null, room)
  a.begin()
  b.begin()
  for (let i = 0; i < 3900; i++) {
    for (const sim of [a, b]) {
      sim.step()
      sim.drainEvents()
      sim.drainGameEvents()
    }
    if (i % 180 === 0) assert.equal(signature(a), signature(b))
    if (i % 503 === 0) restore(b, JSON.parse(JSON.stringify(checkpoint(a))))
  }
  assert.equal(a.digest(), b.digest())
})

test('private roles, host transfer, rejoining, and explicit departure', async (t) => {
  const { open, app } = await start(t)
  const host = await open(),
    guest = await open(),
    third = await open()
  host.pick('private', 'mako', { position: 'mid', difficulty: 'hard' })
  const { code } = await host.next('lobby')
  const { token } = await host.next('assigned')
  const room = app.arena.rooms.get(code)
  guest.pick('join', 'vesk', { code, position: 'mid' })
  third.pick('join', 'sola', { code, position: 'mid' })
  const roster = await host.next('lobby', (p) => p.people.length === 3)
  const first = roster.people.filter((p) => p.team === 'tide')
  assert.equal(new Set(first.map((p) => p.slot)).size, 2)
  guest.sendMsg({ type: 'change', pilot: 'kiri', position: 'jungle' })
  await host.next('lobby', (p) => p.people.some((p) => p.pilot === 'kiri'))
  const duplicate = await open()
  duplicate.sendMsg({ type: 'resume', token })
  assert.equal((await duplicate.next('error')).reason, 'linked')
  const old = room.host
  host.terminate()
  await guest.next('lobby', (p) => p.people.some((p) => !p.online))
  app.arena.update(performance.now(), old.dropAt + 4200)
  assert.notEqual(room.host, old)
  assert.ok(room.host.conn)
  duplicate.sendMsg({ type: 'resume', token })
  await duplicate.next('assigned')
  assert.notEqual(room.host, old)
  duplicate.sendMsg({ type: 'leave' })
  await duplicate.next('left')
  const retry = await open()
  retry.sendMsg({ type: 'resume', token })
  assert.equal((await retry.next('error')).reason, 'expired')
  assert.equal(room.members.length, 2)
})
test('both sides and substitutes retain the private difficulty across reconnects', () => {
  for (const level of ['easy', 'hard']) {
    const round = assemble({
      difficulty: level,
      theme: 'jackpot',
      members: [{ pilot: 'mako', position: 'top', team: 'tide' }],
    })
    const first = new Match(world, 'mako', level, round.seed, null, null, round)
    const resumed = new Match(world, 'mako', level, round.seed, null, null, round)
    first.begin()
    const fallback = [...first.coaches.values()].at(-1)
    applyInput(first, 0, { t: 'auto', enabled: true })
    restore(resumed, JSON.parse(JSON.stringify(checkpoint(first))))
    assert.equal(resumed.coaches.size, 10)
    for (const bot of [...first.coaches.values(), ...resumed.coaches.values()])
      assert.equal(bot.p, fallback.p)
    for (let i = 0; i < 400; i++) {
      first.step()
      resumed.step()
    }
    assert.equal(signature(resumed), signature(first))
  }
})
test('idle lobbies, unfinished loads and finished matches release their seats', async (t) => {
  const { open, app } = await start(t, { loadMs: 240 })
  const one = await open()
  one.pick('private')
  const id = (await one.next('lobby')).code
  app.arena.update(performance.now(), app.arena.rooms.get(id).born + 16 * 60000)
  assert.equal((await one.next('closed')).reason, 'timeout')
  const two = await open()
  two.pick('private')
  await two.next('lobby')
  two.sendMsg({ type: 'start' })
  await two.next('prepare')
  assert.equal((await two.next('closed')).reason, 'timeout')
  const three = await open()
  three.pick('private')
  const room = app.arena.rooms.get((await three.next('lobby')).code)
  three.sendMsg({ type: 'start' })
  await three.next('prepare')
  three.sendMsg({ type: 'ready' })
  await three.next('go')
  room.sim.winner = 'ember'
  app.arena.update()
  assert.equal(room.phase, 'ended')
  app.arena.update(performance.now(), room.removeAt + 1)
  assert.equal((await three.next('closed')).reason, 'complete')
  assert.equal(app.arena.seats.size, 0)
  assert.equal(app.arena.rooms.size, 0)
})
test('non-host and invalid pilot requests cannot start a match or evict its owner', async (t) => {
  const { open, app } = await start(t)
  const owner = await open()
  owner.pick('private')
  const { code } = await owner.next('lobby')
  const stranger = await open()
  stranger.pick('join', 'kiri', { code })
  await stranger.next('lobby')
  stranger.sendMsg({ type: 'start' })
  assert.equal((await once(stranger, 'close'))[0], 1008)
  const invalid = await open()
  invalid.sendMsg({ type: 'join', pilot: '<b>fake</b>', position: 'mid', code })
  assert.equal((await once(invalid, 'close'))[0], 1008)
  assert.equal(app.arena.rooms.get(code).phase, 'lobby')
  assert.equal(app.arena.rooms.get(code).host.pilot, 'sola')
})
