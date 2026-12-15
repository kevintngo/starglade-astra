import { randomBytes, randomInt } from 'node:crypto'
import { s as pilots, n as roles } from '../assets/formation-BJ2HbTJH.js'
import { Match, market } from '../assets/match.js'
import {
  arenas,
  positions,
  sides,
  applyInput,
  signature,
  checkpoint,
  protocol,
} from '../assets/replica.js'

// The only public player labels come from this list. There is no client name,
// custom room title, chat or other player-controlled text on the wire.
const skies = [
  'Azure',
  'Silver',
  'Coral',
  'Golden',
  'Jade',
  'Velvet',
  'Amber',
  'Ruby',
  'Pearl',
  'Cobalt',
  'Lunar',
  'Indigo',
]
const emblems = [
  'Finch',
  'Fox',
  'Crane',
  'Koi',
  'Orca',
  'Otter',
  'Swift',
  'Ray',
  'Owl',
  'Lynx',
  'Hare',
  'Robin',
]
const codeChars = '23456789BCDFGHJKMNPQRSTVWXYZ'
const validPilot = new Set(pilots)
const byRole = Object.fromEntries(
  positions.map((role) => [role, pilots.filter((id) => roles[id] === role)]),
)
const cast = new Set(['Q', 'W', 'E', 'R', 'D', 'F', 'B'])
const choose = (pool) => pool[randomInt(pool.length)]
const other = (side) => (side === 'tide' ? 'ember' : 'tide')
const newCode = () => Array.from({ length: 9 }, () => choose(codeChars)).join('')
const newToken = () => randomBytes(24).toString('base64url')
function assignGuest(members) {
  const available = emblems.filter((label) => !members.some((p) => p.guest.endsWith(' ' + label)))
  return choose(skies) + ' ' + choose(available)
}
function validPick(msg) {
  return validPilot.has(msg.pilot) && positions.includes(msg.position)
}
function count(room, side) {
  return room.members.filter((p) => p.team === side).length
}
function assignTeam(room, pos) {
  const n = count(room, 'tide') - count(room, 'ember')
  if (n) return n < 0 ? 'tide' : 'ember'
  const cost = (side) => (room.members.some((p) => p.team === side && p.position === pos) ? 1 : 0)
  return cost('tide') > cost('ember') ? 'ember' : 'tide'
}

function assignPositions(room, team) {
  const members = room.members.filter((p) => p.team === team)
  const assigned = new Map()
  for (const p of members) if (!assigned.has(p.position)) assigned.set(p.position, p)
  const placed = new Set(assigned.values())
  for (const p of members)
    if (!placed.has(p)) {
      const natural = roles[p.pilot]
      assigned.set(!assigned.has(natural) ? natural : positions.find((k) => !assigned.has(k)), p)
    }
  return assigned
}

// Reserve every human pick before drawing any bots. A requested position is
// a preference, so two players can choose the same lane without losing a seat.
export function assemble(room) {
  const used = new Set(room.members.map((p) => p.pilot))
  const lineups = { tide: [], ember: [] },
    slots = {},
    players = []
  for (const team of sides) {
    const assigned = assignPositions(room, team)
    for (const slot of positions) {
      const person = assigned.get(slot)
      const pilot = person?.pilot ?? choose(byRole[slot].filter((id) => !used.has(id)))
      used.add(pilot)
      slots[pilot] = { team, slot }
      const seat = (team === 'tide' ? 0 : 5) + lineups[team].length
      lineups[team].push(pilot)
      if (person) {
        person.seat = seat
        players.push({ seat, pilot, guest: person.guest, team, slot })
      }
    }
  }
  return {
    protocol,
    lineups,
    slots,
    players,
    theme: room.theme,
    difficulty: room.difficulty,
    seed: randomInt(1, 0x7fffffff),
  }
}

// Parse into a fresh object instead of relaying any part of an untrusted packet.
export function command(c) {
  if (!c || typeof c !== 'object') return
  switch (c.t) {
    case 'move':
    case 'attackMove':
    case 'cast':
    case 'beacon': {
      if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) return
      const coord = (x) => Math.round(Math.min(4400, Math.max(-560, x)) * 4) / 4
      const point = { t: c.t, x: coord(c.x), y: coord(c.y) }
      if (c.t === 'cast') {
        if (!cast.has(c.key)) return
        point.key = c.key
      }
      return point
    }
    case 'attack':
      if (Number.isSafeInteger(c.target) && c.target > 0 && c.target < 1e7)
        return { t: c.t, target: c.target }
      break
    case 'stop':
      return { t: 'stop' }
    case 'rank':
      if (['Q', 'W', 'E', 'R'].includes(c.key)) return { t: c.t, key: c.key }
      break
    case 'buy':
      if (market.has(c.item)) return { t: c.t, item: c.item }
      break
    case 'sell':
      if (Number.isInteger(c.slot) && c.slot >= 0 && c.slot < 6) return { t: c.t, slot: c.slot }
      break
  }
}

const error = (conn, reason, extra = {}) => conn.send({ type: 'error', reason, ...extra })
export class Arena {
  constructor(world, options = {}) {
    this.world = world
    this.rooms = new Map()
    this.seats = new Map()
    this.limits = {
      matches: 2,
      rooms: 10,
      queueMs: 20000,
      loadMs: 30000,
      graceMs: 90000,
      botMs: 4500,
      ...options,
    }
  }
  active() {
    let n = 0
    for (const r of this.rooms.values()) if (r.phase === 'playing' || r.phase === 'loading') n++
    return n
  }
  send(room, message) {
    const encoded = JSON.stringify(message)
    for (const p of room.members) p.conn?.send(encoded)
  }
  view(room) {
    const slots = new Map()
    for (const team of sides) for (const [slot, p] of assignPositions(room, team)) slots.set(p, slot)
    return {
      type: 'lobby',
      mode: room.mode,
      theme: room.theme,
      difficulty: room.difficulty,
      code: room.mode === 'private' ? room.key : undefined,
      seconds:
        room.mode === 'public' ? Math.max(0, Math.ceil((room.startAt - Date.now()) / 1000)) : undefined,
      waiting: room.waiting,
      people: room.members.map((p) => ({
        pilot: p.pilot,
        guest: p.guest,
        team: p.team,
        position: p.position,
        slot: slots.get(p),
        host: room.host === p,
        online: !!p.conn,
      })),
    }
  }
  publish(room) {
    this.send(room, this.view(room))
  }
  receive(conn, msg) {
    const now = Date.now()
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || typeof msg.type !== 'string')
      return conn.reject()
    const p = conn.player
    if (!p) {
      if (msg.protocol !== protocol) return error(conn, 'version')
      if (!conn.control()) return conn.reject()
      if (msg.type === 'resume') {
        const saved = this.seats.get(msg.token)
        if (saved?.conn) return error(conn, 'linked')
        if (
          !saved ||
          saved.left ||
          now - saved.dropAt > (saved.room.phase === 'lobby' ? 15000 : this.limits.graceMs)
        )
          return error(conn, 'expired')
        return this.attach(saved, conn)
      }
      if (!['join', 'private', 'public', 'peek'].includes(msg.type)) return conn.reject()
      if (msg.type === 'join' || msg.type === 'peek') {
        const room = this.rooms.get(msg.code)
        if (!room || room.mode !== 'private') return error(conn, 'missing')
        if (room.phase !== 'lobby') return error(conn, 'started')
        if (room.members.length >= 10) return error(conn, 'full')
        if (msg.type === 'peek') return conn.send({ ...this.view(room), type: 'preview' })
        if (!validPick(msg)) return conn.reject()
        return this.enter(room, conn, msg)
      }
      if (!validPick(msg) || !Object.hasOwn(arenas, msg.theme) || typeof msg.theme !== 'string')
        return conn.reject()
      if (msg.type === 'public') {
        const queue = [...this.rooms.values()].find(
          (r) =>
            r.phase === 'lobby' &&
            r.theme === msg.theme &&
            r.mode === 'public' &&
            r.members.length < 10,
        )
        if (queue) return this.enter(queue, conn, msg)
      }
      if (this.rooms.size >= this.limits.rooms || !conn.createRoom()) return error(conn, 'busy')
      let key
      do {
        key = newCode()
      } while (this.rooms.has(key))
      const room = {
        key,
        mode: msg.type,
        phase: 'lobby',
        theme: msg.theme,
        difficulty:
          msg.type === 'private' && ['easy', 'hard'].includes(msg.difficulty)
            ? msg.difficulty
            : 'normal',
        members: [],
        born: now,
        startAt: now + this.limits.queueMs,
        waiting: false,
        host: null,
      }
      this.rooms.set(key, room)
      return this.enter(room, conn, msg)
    }
    const room = p.room
    if (msg.type === 'leave') {
      this.remove(p)
      conn.send({ type: 'left' })
      return conn.close()
    }
    if (msg.type === 'input') {
      if (room.phase !== 'playing' || !p.ready) return
      const c = command(msg.action)
      if (!c) return conn.reject()
      const last = p.inputs.at(-1)
      if ((c.t === 'move' || c.t === 'attackMove') && last?.t === c.t) p.inputs.pop()
      if (p.inputs.length < 5) p.inputs.push(c)
      return
    }
    if (!conn.control()) return conn.reject()
    if (
      msg.type === 'ready' &&
      (room.phase === 'loading' || room.phase === 'playing' || room.phase === 'ended')
    ) {
      if (p.ready) return
      p.ready = true
      if (room.phase === 'loading') {
        if (room.members.every((m) => m.left || !m.conn || m.ready)) this.run(room, now)
      } else this.catchUp(p, now)
      return
    }
    if (msg.type === 'resync' && room.sim && p.ready) {
      if (now - p.lastSync > 1600) this.catchUp(p, now)
      return
    }
    if (room.phase !== 'lobby') return
    if (msg.type === 'switch' && room.mode === 'private') {
      const side = other(p.team)
      if (count(room, side) >= 5) return error(conn, 'sideFull')
      p.team = side
    } else if (msg.type === 'change' && validPick(msg) && room.mode === 'private') {
      if (room.members.some((q) => q !== p && q.pilot === msg.pilot))
        return error(conn, 'taken', { picks: room.members.map((q) => q.pilot) })
      p.pilot = msg.pilot
      p.position = msg.position
    } else if (msg.type === 'start' && room.mode === 'private' && room.host === p) {
      if (this.active() >= this.limits.matches) return error(conn, 'capacity')
      return this.launch(room, now)
    } else return conn.reject()
    this.publish(room)
  }
  enter(room, conn, msg) {
    if (room.members.some((p) => p.pilot === msg.pilot))
      return error(conn, 'taken', { picks: room.members.map((p) => p.pilot) })
    const p = {
      room,
      token: newToken(),
      guest: assignGuest(room.members),
      team: assignTeam(room, msg.position),
      pilot: msg.pilot,
      position: msg.position,
      seat: -1,
      ready: false,
      conn: null,
      inputs: [],
      lastSync: 0,
      dropAt: 0,
      left: false,
    }
    if (room.mode === 'private' && !room.host) room.host = p
    room.members.push(p)
    if (room.members.length === 10 && room.mode === 'public')
      room.startAt = Math.min(room.startAt, Date.now() + 2500)
    this.seats.set(p.token, p)
    this.attach(p, conn)
  }
  attach(p, conn) {
    p.conn = conn
    p.dropAt = 0
    p.ready = false
    conn.player = p
    conn.send({ type: 'assigned', guest: p.guest, token: p.token })
    if (p.room.phase === 'lobby') this.publish(p.room)
    else this.prepare(p)
  }
  drop(conn) {
    const p = conn.player
    if (!p || p.conn !== conn) return
    p.conn = null
    p.ready = false
    p.inputs = []
    p.dropAt = Date.now()
    conn.player = null
    if (p.room.phase === 'lobby') this.publish(p.room)
  }
  remove(p) {
    const r = p.room
    this.seats.delete(p.token)
    p.left = true
    p.ready = false
    p.inputs = []
    if (p.conn) p.conn.player = null
    p.conn = null
    if (r.phase === 'lobby') {
      r.members = r.members.filter((m) => m !== p)
      if (p === r.host) r.host = r.members.find((m) => m.conn) ?? r.members[0]
      if (r.members.length) this.publish(r)
    }
    if (!r.members.some((m) => !m.left)) this.finish(r, 'empty')
  }
  launch(r, now) {
    r.phase = 'loading'
    r.round = assemble(r)
    r.loadBy = now + this.limits.loadMs
    for (const p of r.members) if (p.conn) this.prepare(p)
  }
  prepare(p) {
    p.preparedAt = Date.now()
    p.conn.send({ type: 'prepare', round: p.room.round, seat: p.seat })
  }
  run(r, now) {
    if (!r.members.some((p) => p.ready)) return this.finish(r, 'timeout')
    r.sim = new Match(
      this.world,
      r.round.lineups.tide[0],
      r.difficulty,
      r.round.seed,
      null,
      null,
      r.round,
    )
    r.sim.begin()
    r.phase = 'playing'
    r.started = now
    r.frames = []
    r.clock = performance.now() + 600
    for (const p of r.members) if (p.ready) p.conn?.send({ type: 'go' })
  }
  catchUp(p, now) {
    p.lastSync = now
    p.conn.send({ type: 'snapshot', data: checkpoint(p.room.sim) })
  }
  step(r, clock, now) {
    // Never advance using unbounded wall-clock debt after a stalled host.
    const s = r.sim
    r.clock = Math.max(clock - 200, r.clock)
    while (r.clock <= clock && !s.winner) {
      r.clock += 1000 / 60
      for (const p of r.members) {
        const unit = s.champions[p.seat]
        const needsBot =
          p.left ||
          (!p.conn && now - p.dropAt >= this.limits.botMs) ||
          (p.conn && !p.ready && now - p.preparedAt >= this.limits.botMs)
        if ((needsBot || p.ready) && needsBot !== s.coaches.has(unit.id)) {
          const swap = { t: 'auto', enabled: needsBot }
          r.frames.push([s.tick, p.seat, swap])
          applyInput(s, p.seat, swap)
        }
        for (const action of p.inputs) {
          r.frames.push([s.tick, p.seat, action])
          applyInput(s, p.seat, action)
        }
        p.inputs.length = 0
      }
      s.step()
      s.drainEvents()
      s.drainGameEvents()
      if (s.tick % 3 === 0 || s.winner) {
        const packet = JSON.stringify([
          s.tick,
          r.frames,
          s.tick % 120 === 0 || s.winner ? signature(s) : null,
          s.winner,
        ])
        for (const member of r.members) if (member.ready) member.conn?.send(packet)
        r.frames = []
      }
    }
    if (s.winner) {
      r.phase = 'ended'
      r.removeAt = now + 20000
    }
  }
  finish(r, reason) {
    this.rooms.delete(r.key)
    for (const p of r.members) {
      this.seats.delete(p.token)
      if (!p.conn) continue
      const conn = p.conn
      conn.player = null
      p.conn = null
      conn.send({ type: 'closed', reason })
      conn.close()
    }
    r.sim = null
  }
  update(clock = performance.now(), now = Date.now()) {
    for (const r of this.rooms.values()) {
      try {
        for (const p of r.members.slice()) {
          const lease = r.phase === 'lobby' ? 15000 : this.limits.graceMs
          if (!p.conn && !p.left && now - p.dropAt > lease) this.remove(p)
        }
        if (!this.rooms.has(r.key)) continue
        if (r.phase === 'lobby') {
          if (now - r.born > 15 * 60000) {
            this.finish(r, 'timeout')
            continue
          }
          if (r.host && !r.host.conn && now - r.host.dropAt > 4000) {
            const replacement = r.members.find((m) => m.conn)
            if (replacement) {
              r.host = replacement
              this.publish(r)
            }
          }
          if (r.mode === 'public' && now >= r.startAt && r.members.some((p) => p.conn)) {
            if (this.active() < this.limits.matches) this.launch(r, now)
            else if (!r.waiting) {
              r.waiting = true
              this.publish(r)
            }
          }
        } else if (
          r.phase === 'loading' &&
          (now >= r.loadBy ||
            (r.members.some((p) => p.ready) && r.members.every((p) => !p.conn || p.ready)))
        )
          this.run(r, now)
        else if (r.phase === 'playing') {
          if (now - r.started > 45 * 60000) this.finish(r, 'timeout')
          else this.step(r, clock, now)
        } else if (r.phase === 'ended' && now >= r.removeAt) this.finish(r, 'complete')
      } catch (err) {
        console.error('Arena stopped', err?.name, err?.stack?.slice(0, 280))
        this.finish(r, 'server')
      }
    }
  }
}
