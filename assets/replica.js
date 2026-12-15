// The server and all seats process the same ordered commands before each tick.
// Clients never upload state. Only the server can transfer a seat to a bot.
export const protocol = 'astra-1'
export const sides = ['tide', 'ember']
export const positions = ['top', 'jungle', 'mid', 'carry', 'support']
export const arenas = { aster: 'Aster Reach', palma: 'Hotel Palma', jackpot: 'Jackpot City' }

export function applyInput(match, seat, action) {
  const actor = match.champions[seat]
  if (action.t === 'auto') {
    if (action.enabled) match.automate(actor, match.difficulty)
    else match.coaches.delete(actor.id)
  } else if (action.t === 'beacon') {
    match.placeBeacon(actor, action.x, action.y)
  } else {
    actor.cmds.push(action)
  }
}

// Light, periodic divergence detection. The full checkpoint stays on the server
// unless a browser reconnects, was suspended, or drifted from the shared sim.
export function signature(match) {
  let hash = 2166136261
  const mix = (n) => {
    hash = Math.imul(hash ^ (n | 0), 16777619)
  }
  mix(match.tick)
  mix(match.nextId)
  mix(match.waveN)
  mix(match.rng.state)
  for (const p of match.units()) {
    mix(p.id)
    mix(Math.round(p.x * 100))
    mix(Math.round(p.y * 100))
    mix(Math.round(p.hp * 10))
    mix(p.dead ? 1 : 0)
    if (p.champId) {
      mix(Math.round(p.mana * 10))
      mix(Math.floor(p.gold))
      mix(p.level)
      mix(p.skillPoints)
      for (const k in p.cd) mix(Math.round(p.cd[k] * 100))
    } else mix(p.target)
  }
  for (const p of match.structures) {
    mix(p.target)
    mix(Math.round(p.hp * 10))
  }
  for (const [id, bot] of match.coaches) {
    mix(id)
    mix(bot.prng.state)
  }
  for (const list of [match.projectiles, match.shots, match.zones, match.beams, match.beacons])
    mix(list.length)
  return hash >>> 0
}

const mutable = [
  'tick',
  'nextId',
  'waveN',
  'winner',
  'endTick',
  'firstBlood',
  'coreAttackTick',
  'spawnQ',
  'projectiles',
  'shots',
  'zones',
  'beams',
  'beacons',
  'begun',
  'wavesOn',
]
const packBits = (data) => {
  const bytes = new Uint8Array(data.length / 8)
  for (let i = 0; i < data.length; i++) if (data[i]) bytes[i >> 3] |= 1 << (i & 7)
  return btoa(String.fromCharCode(...bytes))
}
function unpackBits(data, bits) {
  const bytes = atob(bits)
  for (let i = 0; i < data.length; i++) data[i] = ((bytes.charCodeAt(i >> 3) >> (i & 7)) & 1) * 255
}
const ledger = (map) => Array.from(map, ([id, hits]) => [id, Array.from(hits)])
const readLedger = (rows) => new Map(rows.map(([id, hits]) => [id, new Map(hits)]))

// Static rules, navigation meshes, kit definitions and object references are
// reconstructed from the shared build. Serialize this view immediately.
export function checkpoint(m) {
  return {
    state: Object.fromEntries(mutable.map((key) => [key, m[key]])),
    rng: m.rng.state,
    corridor: m.nav.lastCorridor,
    positions: m.champions.map(({ def, ...rest }) => rest),
    buildings: m.structures.map(({ requires, ...rest }) => rest),
    minions: m.minions.map(({ path, def, ...rest }) => rest),
    camps: m.camps.map(({ unit: { path, def, ...creature }, ...rest }) => [rest, creature]),
    beaconReady: [...m.beaconReady],
    refilled: [...m.lastRefill],
    participation: ledger(m.participation),
    assistance: ledger(m.assistance),
    bots: Array.from(m.coaches, ([id, { s, c, p, prng, hunting, ...bot }]) => [
      id,
      prng.state,
      m.camps.indexOf(hunting),
      bot,
    ]),
    vision: sides.map((team) => {
      const v = m.vision.map[team]
      return [packBits(v.visible), packBits(v.seen)]
    }),
  }
}

function replaceMutable(actor, attrs, keep) {
  for (const key of Object.keys(actor))
    if (!keep.includes(key) && !Object.hasOwn(attrs, key)) delete actor[key]
  Object.assign(actor, attrs)
}
export function restore(m, data) {
  Object.assign(m, data.state)
  m.events = []
  m.gameEvents = []
  m.lastPath = null
  m.nav.lastCorridor = data.corridor
  m.rng.state = data.rng
  m.participation = readLedger(data.participation)
  m.assistance = readLedger(data.assistance)
  m.beaconReady = new Map(data.beaconReady)
  m.lastRefill = new Map(data.refilled)
  data.positions.forEach((actor, i) => replaceMutable(m.champions[i], actor, ['def']))
  data.buildings.forEach((actor, i) => replaceMutable(m.structures[i], actor, ['requires']))
  m.minions = data.minions.map((p) => {
    const path = m.lanes[p.lane]
    return { ...p, path: p.team === 'tide' ? path : path.slice().reverse(), def: m.M.minions[p.kind] }
  })
  data.camps.forEach(([camp, unit], i) => {
    Object.assign(m.camps[i], camp)
    replaceMutable(m.camps[i].unit, unit, ['def', 'path'])
  })
  m.byId.clear()
  for (const e of [...m.structures, ...m.units()]) m.byId.set(e.id, e)
  m.coaches.clear()
  for (const [id, seed, camp, fields] of data.bots) {
    m.automate(m.get(id), m.difficulty)
    const bot = m.coaches.get(id)
    bot.prng.state = seed
    Object.assign(bot, fields, { hunting: m.camps[camp] ?? null })
  }
  sides.forEach((side, i) => {
    const v = m.vision.map[side]
    unpackBits(v.visible, data.vision[i][0])
    unpackBits(v.seen, data.vision[i][1])
    v.revision++
  })
  m.grid.rebuild(m.units())
}
