// Shared 60 Hz arena simulation, pathing, combat rules and bot controllers.
import {
  c as e,
  d as t,
  f as n,
  i as r,
  l as i,
  o as a,
  r as o,
  s,
  t as c,
  u as l,
} from './formation-BJ2HbTJH.js'
import { r as u } from './world-nTRmKwOz.js'
import { a as re, n as ie, o as ae, r as D, t as oe } from './math-BeznQeaw.js'
var Ur = [0.76, 0.51, 0.26, 0.105]
function Wr(e) {
  let t = 0
  for (; t < Ur.length && e <= Ur[t];) t++
  return t
}
var tn = [
    { id: `long_edge`, name: `Long edge`, desc: `+30 attack`, cost: 900, stats: { attack: 30 } },
    { id: `sun_lens`, name: `Sun lens`, desc: `+45 power`, cost: 900, stats: { power: 45 } },
    {
      id: `quickstep`,
      name: `Quickstep boots`,
      desc: `+25 move speed`,
      cost: 600,
      stats: { speed: 25 },
    },
    {
      id: `ember_plate`,
      name: `Ember plate`,
      desc: `+40 armour, +150 health`,
      cost: 800,
      stats: { armour: 40, hp: 150 },
    },
    {
      id: `tide_veil`,
      name: `Tide veil`,
      desc: `+40 resist, +150 health`,
      cost: 800,
      stats: { resist: 40, hp: 150 },
    },
    {
      id: `heartstone`,
      name: `Heartstone`,
      desc: `+350 health, +4 health regen`,
      cost: 700,
      stats: { hp: 350, hpRegen: 4 },
    },
    {
      id: `dawn_charm`,
      name: `Dawn charm`,
      desc: `+300 mana, +5 mana regen`,
      cost: 600,
      stats: { mana: 300, manaRegen: 5 },
    },
    {
      id: `swift_band`,
      name: `Swift band`,
      desc: `+25% attack speed, +15 recharge`,
      cost: 850,
      stats: { attackSpeed: 25, haste: 15 },
    },
    {
      id: `keen_shard`,
      name: `Keen shard`,
      desc: `+20 attack, +25 power, +10 recharge`,
      cost: 1100,
      stats: { attack: 20, power: 25, haste: 10 },
    },
  ],
  nn = new Map(tn.map((e) => [e.id, e])),
  rn = 0.6
var s_ = class {
    cell
    w
    h
    cells
    used = []
    constructor(e, t, n = 128) {
      ;((this.cell = n),
        (this.w = Math.ceil(e / n)),
        (this.h = Math.ceil(t / n)),
        (this.cells = Array.from({ length: this.w * this.h }, () => [])))
    }
    index(e, t) {
      let n = Math.min(this.w - 1, Math.max(0, Math.floor(e / this.cell)))
      return Math.min(this.h - 1, Math.max(0, Math.floor(t / this.cell))) * this.w + n
    }
    rebuild(e) {
      for (let e of this.used) this.cells[e].length = 0
      this.used.length = 0
      for (let t of e) {
        if (t.dead) continue
        let e = this.index(t.x, t.y),
          n = this.cells[e]
        ;(n.length === 0 && this.used.push(e), n.push(t))
      }
    }
    query(e, t, n, r) {
      let i = this.cell,
        a = Math.max(0, Math.floor((e - n) / i)),
        o = Math.min(this.w - 1, Math.floor((e + n) / i)),
        s = Math.max(0, Math.floor((t - n) / i)),
        c = Math.min(this.h - 1, Math.floor((t + n) / i))
      for (let e = s; e <= c; e++) {
        let t = e * this.w
        for (let e = a; e <= o; e++) {
          let n = this.cells[t + e]
          for (let e = 0; e < n.length; e++) r(n[e])
        }
      }
    }
  },
  c_ = (e, t) => [e, t]
function l_(e, t) {
  let n = t.cast
  return {
    id: t.id,
    champ: t.champId,
    team: t.team,
    pos: c_(t.x, t.y),
    radius: t.r,
    hp: t.hp,
    hpMax: t.stats.hpMax,
    shield: t.shield,
    mana: t.mana,
    manaMax: t.stats.manaMax,
    level: t.level,
    dead: t.dead,
    respawnIn: t.dead ? Math.max(0, t.respawnT) : 0,
    items: t.items.slice(),
    speed: t.dead ? 0 : e.speedOf(t),
    attackRange: t.stats.range,
    target:
      t.cast?.key === `A` ? t.cast.target : t.order.k === `attack` ? t.order.target : t.autoTarget,
    casting: n ? { key: n.key, phase: n.phase, t: n.t } : null,
    dashing: !!t.dash,
    recalling: t.recallT >= 0,
    stunned: t.stunT,
    slowed: t.slowT > 0 ? t.slowPct : 0,
    kda: [t.kills, t.deaths, t.assists],
    cs: t.cs,
  }
}
function u_(t, n) {
  let r = {},
    i = {},
    a = {}
  for (let o of e) ((r[o] = n.cd[o]), (i[o] = t.cost(o, n)), (a[o] = t.canCast(o, n)))
  let o = {}
  for (let e of l) o[e] = t.canRank(n, e)
  return {
    ...l_(t, n),
    gold: n.gold,
    xp: n.xp,
    xpNext: t.xpNext(n.level),
    skillPoints: n.skillPoints,
    ranks: { ...n.ranks },
    canRank: o,
    cooldowns: r,
    costs: i,
    canCast: a,
    attackCooldown: n.cd.A,
    stats: { ...n.stats },
    inShop: t.inShop(n),
    empowered: n.empowerT,
  }
}
function d_(e, t) {
  let r = e.champOf(t),
    a = e.champOf(n(t)) ?? r,
    o = []
  for (let t of e.minions)
    t.dead ||
      o.push({
        id: t.id,
        kind: t.kind,
        team: t.team,
        lane: t.lane,
        pos: c_(t.x, t.y),
        radius: t.r,
        hp: t.hp,
        hpMax: t.hpMax,
        target: t.target,
        attackRange: t.def.range,
        damage: t.dmg,
      })
  let s = e.structures.map((t) => ({
      id: t.id,
      name: t.name,
      kind: t.kind,
      team: t.team,
      lane: t.lane,
      tier: t.tier,
      pos: c_(t.x, t.y),
      radius: t.r,
      hp: t.hp,
      hpMax: t.hpMax,
      alive: t.alive,
      damageable: e.damageable(t),
      range: t.kind === `pylon` ? e.M.pylon.range : t.kind === `fountain` ? e.M.fountain.radius : 0,
      target: t.kind === `pylon` && t.alive ? t.target : -1,
      charge: t.chargeT,
    })),
    c = []
  for (let t of e.projectiles)
    c.push({
      id: t.id,
      team: t.team,
      kind: `skill`,
      owner: t.owner,
      pos: c_(t.x, t.y),
      dir: c_(t.dx, t.dy),
      speed: t.speed,
      width: t.width,
      remaining: t.max - t.traveled,
      target: -1,
    })
  for (let t of e.shots) {
    let e = t.tx - t.x,
      n = t.ty - t.y,
      r = Math.hypot(e, n) || 1
    c.push({
      id: t.id,
      team: t.team,
      kind: t.kind,
      owner: t.owner,
      pos: c_(t.x, t.y),
      dir: c_(e / r, n / r),
      speed: t.speed,
      width: 0,
      remaining: r,
      target: t.target,
    })
  }
  let l = []
  for (let t of e.zones)
    t.erupted ||
      l.push({
        team: t.team,
        owner: t.owner,
        key: t.key,
        shape: `circle`,
        pos: c_(t.x, t.y),
        radius: t.r,
        dir: c_(0, 0),
        length: 0,
        width: 0,
        in: Math.max(0, t.delay - t.t),
      })
  for (let t of e.beams)
    l.push({
      team: t.team,
      owner: t.owner,
      key: t.key,
      shape: `line`,
      pos: c_(t.ox, t.oy),
      radius: 0,
      dir: c_(t.dx, t.dy),
      length: t.len,
      width: t.width,
      in: 0,
    })
  for (let t of e.champions) {
    if (t.dead) continue
    let e = t.cast
    if (e && e.key !== `A` && e.phase === `windup`) {
      let n = t.def.skills[e.key].effect,
        r = Math.max(0, e.wu - e.t)
      n.kind === `bolt`
        ? l.push({
            team: t.team,
            owner: t.id,
            key: e.key,
            shape: `line`,
            pos: c_(t.x, t.y),
            radius: 0,
            dir: c_(e.dx, e.dy),
            length: n.range,
            width: n.width,
            in: r,
          })
        : n.kind === `beam`
          ? l.push({
              team: t.team,
              owner: t.id,
              key: e.key,
              shape: `line`,
              pos: c_(t.x, t.y),
              radius: 0,
              dir: c_(e.dx, e.dy),
              length: n.length,
              width: n.width,
              in: r,
            })
          : n.kind === `circle`
            ? l.push({
                team: t.team,
                owner: t.id,
                key: e.key,
                shape: `circle`,
                pos: c_(t.x + Math.cos(t.facing) * n.ahead, t.y + Math.sin(t.facing) * n.ahead),
                radius: n.radius,
                dir: c_(0, 0),
                length: 0,
                width: 0,
                in: r,
              })
            : n.kind === `zone` &&
              l.push({
                team: t.team,
                owner: t.id,
                key: e.key,
                shape: `circle`,
                pos: c_(e.aimX, e.aimY),
                radius: n.radius,
                dir: c_(0, 0),
                length: 0,
                width: 0,
                in: r + n.delay,
              })
    }
    if (t.dash) {
      let e = t.def.skills[t.dash.key].effect
      e.kind === `dash` &&
        e.land &&
        l.push({
          team: t.team,
          owner: t.id,
          key: t.dash.key,
          shape: `circle`,
          pos: c_(t.dash.toX, t.dash.toY),
          radius: e.land.radius,
          dir: c_(0, 0),
          length: 0,
          width: 0,
          in: Math.max(0, t.dash.dur - t.dash.t),
        })
    }
  }
  let u = {}
  for (let t of i) u[t] = e.lanes[t].map((e) => c_(e.x, e.y))
  return {
    tick: e.tick,
    time: e.time,
    team: t,
    me: u_(e, r),
    enemy: l_(e, a),
    units: o,
    structures: s,
    projectiles: c,
    zones: l,
    lanes: u,
    fountains: {
      tide: c_(e.fountains.tide.x, e.fountains.tide.y),
      ember: c_(e.fountains.ember.x, e.fountains.ember.y),
    },
    fountainRadius: e.M.fountain.radius,
    shop: tn.map((e) => ({ ...e, stats: { ...e.stats } })),
    winner: e.winner,
  }
}
var f_ = [...e, `A`],
  p_ = { k: `none` },
  m_ = (e) => e.kind === `pylon` || e.kind === `relay` || e.kind === `core` || e.kind === `fountain`,
  h_ = (e) => e.kind === `champion`
function g_(e, t) {
  return typeof e == `number` ? e : e.length ? e[Math.max(0, Math.min(e.length - 1, t - 1))] : 0
}
var __ = class {
    T
    M
    dt
    field
    nav
    sandbox
    playerTeam
    seed
    rng
    tick = 0
    champ
    champions = []
    minions = []
    wildlife = []
    participation = new Map()
    assistance = new Map()
    squad = !1
    structures = []
    projectiles = []
    shots = []
    zones = []
    beams = []
    events = []
    gameEvents = []
    fountains
    lanes = { top: [], mid: [], bot: [] }
    waveSpawns = { tide: {}, ember: {} }
    lastPath = null
    waterTest = null
    winner = null
    endTick = -1
    waveN = 0
    wavesOn = !0
    drive = null
    bots = {}
    botErrors = 0
    stepMs = 0
    nextId = 1
    byId = new Map()
    grid
    firstBlood = !1
    coreAttackTick = -1e9
    spawnQ = []
    lastRefill = new Map()
    constructor(e, n, r = {}, i) {
      let a = `x` in r && `y` in r ? { map: null } : r
      ;((this.T = i ?? a.tuning ?? u),
        (this.M = this.T.match),
        (this.dt = 1 / this.T.sim.hz),
        (this.field = e),
        (this.nav = n),
        (this.seed = a.seed ?? 1),
        (this.rng = re(this.seed)),
        (this.playerTeam = a.playerTeam ?? `tide`),
        (this.grid = new s_(e.worldW, e.worldH, 128)))
      let o = a.map ?? null
      if (((this.sandbox = !o), `x` in r && `y` in r)) {
        let t = r
        this.fountains = { tide: { x: t.x, y: t.y }, ember: { x: e.worldW - t.x, y: e.worldH - t.y } }
      } else
        this.fountains = o
          ? {
              tide: { x: o.fountains.tide[0], y: o.fountains.tide[1] },
              ember: { x: o.fountains.ember[0], y: o.fountains.ember[1] },
            }
          : { tide: { x: 300, y: e.worldH - 300 }, ember: { x: e.worldW - 300, y: 300 } }
      o && this.buildStructures(o)
      let s = { tide: `sola`, ember: `vesk`, ...(a.champs ?? {}) }
      if (this.sandbox) {
        let e = this.makeChampion(s[this.playerTeam], this.playerTeam)
        ;((e.level = 6),
          (e.ranks = { Q: 1, W: 1, E: 1, R: 1 }),
          (e.skillPoints = 0),
          this.refreshStats(e, !0),
          this.champions.push(e),
          (this.champ = e))
      } else {
        this.squad = !!a.lineups
        for (let e of t) {
          let t = a.lineups?.[e] ?? [s[e]]
          for (let n of t) this.champions.push(this.makeChampion(n, e))
        }
        this.champ = this.champions.find((e) => e.team === this.playerTeam)
      }
      this.sandbox || this.gev(`match.start`, null)
    }
    id() {
      return this.nextId++
    }
    buildStructures(e) {
      let n = this.M
      for (let n of i) {
        let r = e.lanes[n]
        r && r.length > 1 && (this.lanes[n] = r.map((e) => ({ x: e[0], y: e[1] })))
        for (let r of t) {
          let t = e.waveSpawns?.[r]?.[n]
          t && (this.waveSpawns[r][n] = { x: t[0], y: t[1] })
        }
      }
      for (let t of e.structures) {
        let e = t.team === `ember` ? `ember` : `tide`,
          r = [`pylon`, `relay`, `core`, `fountain`].includes(t.type) ? t.type : `pylon`,
          a = t.id.split(`_`),
          o = (e) => (i.includes(e ?? ``) ? e : null),
          s = t.lane ? o(t.lane) : o(a[2]),
          c = null
        r === `pylon`
          ? t.lane === `base` || a[2] === `core`
            ? ((c = `core`), (s = null))
            : (c = [`outer`, `inner`, `gate`].includes(a[3]) ? a[3] : `outer`)
          : r !== `relay` && (s = null)
        let l =
            r === `pylon`
              ? c === `core`
                ? n.pylon.coreHp
                : n.pylon.hp
              : r === `relay`
                ? n.relay.hp
                : r === `core`
                  ? n.core.hp
                  : 1,
          u = this.field.sample(t.pos[0], t.pos[1]),
          d = r === `fountain` ? 0 : Math.max(20, Math.min(90, -u)),
          f = {
            id: this.id(),
            name: t.id,
            kind: r,
            team: e,
            lane: s,
            tier: c,
            prop: t.prop,
            x: t.pos[0],
            y: t.pos[1],
            r: d,
            hp: l,
            hpMax: l,
            alive: !0,
            dead: !1,
            armour:
              r === `pylon`
                ? n.pylon.armour
                : r === `relay`
                  ? n.relay.armour
                  : r === `core`
                    ? n.core.armour
                    : 0,
            resist:
              r === `pylon`
                ? n.pylon.resist
                : r === `relay`
                  ? n.relay.resist
                  : r === `core`
                    ? n.core.resist
                    : 0,
            requires: [],
            requireAny: !1,
            target: -1,
            chargeT: -1,
            cdT: 0,
            streak: 0,
            streakTarget: -1,
            lastHurtTick: -99999,
            hurtEvTick: -99999,
            destroyedTick: -1,
            respawnTick: -1,
            shotTick: -99999,
          }
        ;(this.structures.push(f), this.byId.set(f.id, f))
      }
      let r = (e, t, n, r) =>
        this.structures.filter(
          (i) =>
            i.team === e &&
            i.kind === t &&
            (n === null || i.lane === n) &&
            (r === null || i.tier === r),
        )
      for (let e of this.structures)
        e.kind === `pylon` && e.tier === `inner`
          ? (e.requires = r(e.team, `pylon`, e.lane, `outer`))
          : e.kind === `pylon` && e.tier === `gate`
            ? (e.requires = r(e.team, `pylon`, e.lane, `inner`))
            : e.kind === `relay`
              ? (e.requires = r(e.team, `pylon`, e.lane, `gate`))
              : e.kind === `pylon` && e.tier === `core`
                ? ((e.requires = r(e.team, `relay`, null, null)), (e.requireAny = !0))
                : e.kind === `core` && (e.requires = r(e.team, `pylon`, null, `core`))
    }
    makeChampion(e, t) {
      let n = a[e] ?? a.sola,
        r = { ...this.fountains[t] },
        i = this.field,
        o = i.isFree(r.x, r.y) ? r : (i.nearestFree(r.x, r.y, -1, 2e3, 0.5) ?? r),
        s = t === `tide` ? -Math.PI / 4 : (3 * Math.PI) / 4,
        c = {
          id: this.id(),
          kind: `champion`,
          team: t,
          def: n,
          champId: n.id,
          x: o.x,
          y: o.y,
          prevX: o.x,
          prevY: o.y,
          r: n.radius,
          hp: n.base.hp,
          dead: !1,
          deathTick: -1,
          facing: s,
          dir: ie(s),
          moving: !1,
          movedDist: 0,
          anim: `idle`,
          animStartTick: 0,
          stunT: 0,
          slowT: 0,
          slowPct: 0,
          lastHurtTick: -99999,
          goal: null,
          path: [],
          pathI: 0,
          cast: null,
          dash: null,
          landT: 0,
          hasteT: 0,
          hasteAnimT: 0,
          blinkAnimT: 0,
          recallT: -1,
          cd: { Q: 0, W: 0, E: 0, R: 0, D: 0, F: 0, B: 0, A: 0 },
          mana: n.base.mana,
          gold: this.M.startGold,
          runDist: 0,
          inWater: !1,
          respawnT: 0,
          level: 1,
          xp: 0,
          skillPoints: this.M.startSkillPoints,
          ranks: { Q: 0, W: 0, E: 0, R: 0 },
          items: [, , , , , ,].fill(null),
          stats: null,
          baseAttack: n.base.attack,
          shield: 0,
          shieldT: 0,
          shieldMax: 0,
          shieldKey: null,
          shieldRank: 0,
          empowerT: 0,
          empowerKey: null,
          empowerRank: 0,
          rootT: 0,
          markT: 0,
          airborneT: 0,
          bloomT: 0,
          powers: { speed: 0, siegebreak: 0, renewal: 0 },
          order: p_,
          autoTarget: -1,
          hurtBy: -1,
          hurtByTick: -99999,
          chasing: !1,
          chaseT: 0,
          home: r,
          kills: 0,
          deaths: 0,
          assists: 0,
          cs: 0,
          goldEarned: 0,
          damageToChampions: 0,
          pylons: 0,
          hurtEvTick: -99999,
          hitEvTick: { Q: -99999, W: -99999, E: -99999, R: -99999, A: -99999 },
          cmds: [],
          buffered: null,
        }
      return (this.refreshStats(c, !0), this.byId.set(c.id, c), c)
    }
    refreshStats(e, t = !1) {
      let n = e.def,
        r = n.base,
        i = n.growth,
        a = e.level - 1,
        o = {
          attack: 0,
          power: 0,
          speed: 0,
          armour: 0,
          resist: 0,
          hp: 0,
          hpRegen: 0,
          mana: 0,
          manaRegen: 0,
          attackSpeed: 0,
          haste: 0,
        }
      for (let t of e.items) {
        if (!t) continue
        let e = nn.get(t)?.stats
        if (e) for (let t of Object.keys(e)) o[t] += e[t] ?? 0
      }
      let s = e.stats
      ;((e.baseAttack = r.attack + i.attack * a),
        (e.stats = {
          hpMax: r.hp + i.hp * a + o.hp,
          manaMax: r.mana + i.mana * a + o.mana,
          attack: e.baseAttack + o.attack,
          bonusAttack: o.attack,
          power: o.power,
          armour: r.armour + i.armour * a + o.armour,
          resist: r.resist + i.resist * a + o.resist,
          attackSpeed: r.attackSpeed * (1 + o.attackSpeed / 100),
          range: r.range,
          speed: r.speed + o.speed,
          hpRegen: r.hpRegen + i.hpRegen * a + o.hpRegen,
          manaRegen: r.manaRegen + i.manaRegen * a + o.manaRegen,
          haste: o.haste,
        }),
        t || !s
          ? ((e.hp = e.stats.hpMax), (e.mana = e.stats.manaMax))
          : e.dead
            ? (e.mana = Math.min(e.stats.manaMax, e.mana))
            : ((e.hp = Math.max(
                1,
                Math.min(e.stats.hpMax, e.hp + Math.max(0, e.stats.hpMax - s.hpMax)),
              )),
              (e.mana = Math.min(e.stats.manaMax, e.mana + Math.max(0, e.stats.manaMax - s.manaMax)))))
    }
    get time() {
      return this.tick * this.dt
    }
    get fountain() {
      return this.champ.home
    }
    set fountain(e) {
      this.champ.home = { ...e }
    }
    get(e) {
      return e >= 0 ? this.byId.get(e) : void 0
    }
    champOf(e) {
      return this.champions.find((t) => t.team === e)
    }
    setBot(e, t) {
      t ? (this.bots[e] = t) : delete this.bots[e]
    }
    view(e) {
      return d_(this, e)
    }
    push(e, t) {
      let n = t ? this.champOf(t) : this.champ
      if (!n) return
      let r = e
      r.t === `cast` && r.key === `A`
        ? n.cmds.push({ t: `attackMove`, x: r.x ?? n.x, y: r.y ?? n.y })
        : n.cmds.push(r)
    }
    emit(e) {
      this.events.push({ ...e, tick: this.tick })
    }
    gev(e, t, n, r = !1, i) {
      let a = { type: e }
      ;(t && !e.startsWith(`announce.`) && (a.pos = [t.x, t.y]),
        n && (a.team = n),
        r && (a.mine = !0),
        i && Object.assign(a, i),
        this.gameEvents.push(a))
    }
    drainEvents() {
      let e = this.events
      return ((this.events = []), e)
    }
    drainGameEvents() {
      let e = this.gameEvents
      return ((this.gameEvents = []), e)
    }
    mine(...e) {
      let t = this.champ.id
      return e.some((e) => e === t)
    }
    voice(e, t) {
      if (e.def?.family) return
      this.gev(`voice.${e.champId}.${t}`, e, e.team, e === this.champ, { id: e.id })
    }
    isAlive(e) {
      return e ? (m_(e) ? e.alive : !e.dead) : !1
    }
    damageable(e) {
      return !e.alive || e.kind === `fountain`
        ? !1
        : e.requires.length
          ? e.requireAny
            ? e.requires.some((e) => !e.alive)
            : e.requires.every((e) => !e.alive)
          : !0
    }
    visibleTo(e, t) {
      return !0
    }
    attackable(e, t) {
      return !t || !this.isAlive(t)
        ? !1
        : m_(t)
          ? t.team !== e && this.damageable(t)
          : (t.team !== e || !!t.neutral) && this.visibleTo(e, t)
    }
    edge(e, t) {
      return Math.hypot(t.x - e.x, t.y - e.y) - e.r - t.r
    }
    xpNext(e) {
      return this.M.xpFirst + this.M.xpStep * (e - 1)
    }
    maxRankAt(e, t) {
      let n = e.def.skills[t]
      return t === `R`
        ? this.M.rLevels.filter((t) => e.level >= t).length
        : Math.min(n.maxRank, Math.floor((e.level + 1) / 2))
    }
    canRank(e, t) {
      return (
        e.skillPoints > 0 && e.ranks[t] < e.def.skills[t].maxRank && e.ranks[t] < this.maxRankAt(e, t)
      )
    }
    inShop(e) {
      if (this.sandbox || e.dead) return !0
      let t = this.fountains[e.team]
      return Math.hypot(e.x - t.x, e.y - t.y) <= this.M.fountain.radius
    }
    teleport(e, t, n = this.champ) {
      let r = this.field,
        i = -1
      for (let e = 0; e < r.compSize.length; e++) (i < 0 || r.compSize[e] > r.compSize[i]) && (i = e)
      let a =
        r.isFree(e, t) && (i < 0 || r.compAt(e, t) === i)
          ? { x: e, y: t }
          : (r.nearestFree(e, t, i, 8e3, 0.5) ?? r.nearestFree(e, t, -1, 8e3, 0.5) ?? { x: e, y: t })
      return (
        (n.impulses = void 0),
        (n.x = n.prevX = a.x),
        (n.y = n.prevY = a.y),
        (n.goal = null),
        (n.path = []),
        (n.pathI = 0),
        (n.dash = null),
        (n.landT = 0),
        (n.cast = null),
        (n.recallT = -1),
        (n.order = p_),
        (n.chasing = !1),
        (n.hasteAnimT = n.blinkAnimT = 0),
        (this.beams = this.beams.filter((e) => e.owner !== n.id)),
        this.emit({ type: `teleport`, x: a.x, y: a.y, owner: n.id }),
        a
      )
    }
    clearApproach(e) {
      ;((e.goal = null), (e.path = []), (e.pathI = 0), (e.chasing = !1))
    }
    displace(e, t, n) {
      ;(n ? ee(e, t.x, t.y, n) : (e.impulses = void 0),
        (e.x = t.x),
        (e.y = t.y),
        e.goal && ((e.path = []), (e.pathI = 0)))
    }
    setGoal(e, t, n) {
      ;((e.goal = { x: t, y: n }),
        (e.path = []),
        (e.pathI = 0),
        (e.cast && e.cast.locks) || e.dash || this.repath(e))
    }
    repath(e) {
      if (!e.goal) return
      let t = this.nav.findPath(e.x, e.y, e.goal.x, e.goal.y)
      ;(e === this.champ && (this.lastPath = t),
        (e.path = t.path),
        (e.pathI = 1),
        t.mode === `none` || t.path.length < 2
          ? ((e.goal = null), (e.path = []), (e.pathI = 0))
          : (e.goal = { x: t.goal.x, y: t.goal.y }),
        e === this.champ &&
          this.emit({ type: `path`, x: e.x, y: e.y, x2: t.goal.x, y2: t.goal.y, owner: e.id }))
    }
    cancelRecall(e) {
      e.recallT >= 0 &&
        ((e.recallT = -1),
        this.emit({ type: `bCancel`, x: e.x, y: e.y, owner: e.id }),
        this.gev(`loop.stop.recall`, e, e.team, this.mine(e.id), { id: e.id }))
    }
    aimDir(e, t, n) {
      let r = t - e.x,
        i = n - e.y,
        a = Math.hypot(r, i)
      return (
        a < 0.001 ? ((r = Math.cos(e.facing)), (i = Math.sin(e.facing))) : ((r /= a), (i /= a)),
        { dx: r, dy: i, len: a }
      )
    }
    face(e, t, n) {
      ;(Math.abs(t) < 1e-9 && Math.abs(n) < 1e-9) ||
        ((e.facing = Math.atan2(n, t)), (e.dir = ie(e.facing)))
    }
    skill(e, t) {
      return e.def.skills[t]
    }
    cost(e, t = this.champ) {
      return e === `A` || e === `D` || e === `F` || e === `B`
        ? 0
        : g_(t.def.skills[e].cost, Math.max(1, t.ranks[e]))
    }
    cooldownOf(e, t = this.champ) {
      let n = this.T.abilities
      return e === `A`
        ? 1 / t.stats.attackSpeed
        : e === `D`
          ? n.D.distance > 0
            ? n.D.cooldown
            : 0
          : e === `F`
            ? n.F.cooldown
            : e === `B`
              ? 0
              : (g_(t.def.skills[e].cooldown, Math.max(1, t.ranks[e])) * 100) /
                (100 + Math.max(0, t.stats.haste))
    }
    canCast(e, t = this.champ) {
      if (
        t.dead ||
        (e !== `A` && e !== `D` && e !== `F` && e !== `B` && t.ranks[e] < 1) ||
        t.mana < this.cost(e, t) - 1e-9 ||
        t.stunT > 0 ||
        (t.rootT > 0 &&
          (e === `D` ||
            (e !== `F` && e !== `A` && e !== `B` && t.def.skills[e].effect.kind === `dash`)))
      )
        return !1
      if (e === `F`) return t.cd.F <= 1e-9
      if (e !== `A` && e !== `D` && e !== `B` && t.def.skills[e].instant)
        return t.cd[e] <= 1e-9 && !(t.cast && t.cast.locks)
      if (t.dash) return !1
      if (t.cast) {
        if (t.cast.locks) return !1
        if (e === `D`) return t.cd.D <= 1e-9
        if (t.cast.phase !== `recovery`) return !1
      }
      return e === `B` ? t.recallT < 0 : t.cd[e] <= 1e-9
    }
    dmgOf(e, t, n) {
      return g_(t.base, n) + (t.power ?? 0) * e.stats.power + (t.bonusAttack ?? 0) * e.stats.bonusAttack
    }
    tryCast(e, t) {
      let n = t.key
      if (!this.canCast(n, e)) return !1
      let r = this.T.abilities,
        i = t.x ?? e.x + Math.cos(e.facing),
        a = t.y ?? e.y + Math.sin(e.facing)
      if (t.target !== void 0) {
        let e = this.get(t.target)
        e && ((i = e.x), (a = e.y))
      }
      n !== `F` && this.cancelRecall(e)
      let o = n === `Q` || n === `W` || n === `E` || n === `R` ? e.def.skills[n] : null
      e.cast && e.cast.phase === `recovery` && n !== `D` && !o?.instant && (e.cast = null)
      let s = this.aimDir(e, i, a)
      ;((e.mana -= this.cost(n, e)), (e.hasteAnimT = 0), (e.blinkAnimT = 0))
      let c = e === this.champ
      if (o) {
        let t = o.key
        e.champId === `nix` && e.shieldT > 0 && t !== `W` && this.endShield(e, `end`)
        let n = Math.max(1, e.ranks[t]),
          r = o.effect
        if (
          (this.gev(`cast.${e.champId}.${t.toLowerCase()}`, e, e.team, c, { id: e.id }),
          this.voice(e, t.toLowerCase()),
          (e.cd[t] = this.cooldownOf(t, e)),
          r.kind === `shield`)
        ) {
          if (
            ((e.shield = g_(r.amount, n) + r.maxHp * e.stats.hpMax),
            (e.shieldMax = e.shield),
            (e.shieldT = r.sec),
            (e.shieldKey = t),
            (e.shieldRank = n),
            r.mend && this.healArea(e, e.x, e.y, r.reach, g_(r.mend, n)),
            e.champId === `ossa`)
          )
            for (let t of this.champions)
              t.team === e.team && t !== e && !t.dead && this.edge(e, t) < 210 && this.supported(e, t)
          return (
            this.emit({
              type: `shieldUp`,
              x: e.x,
              y: e.y,
              owner: e.id,
              champ: e.champId,
              key: t,
              amount: e.shield,
            }),
            !0
          )
        }
        if (r.kind === `dash`) {
          let i
          if (r.toPoint) {
            let t = Math.min(s.len, r.distance)
            i = this.leapTarget(e.x, e.y, s.dx, s.dy, t, r.maxWallCross)
          } else i = this.glideTarget(e.x, e.y, s.dx, s.dy, r.distance, r.maxWallCross)
          let a = Math.hypot(i.x - e.x, i.y - e.y)
          if (
            (this.face(e, s.dx, s.dy),
            r.empower && ((e.empowerT = r.empower.sec), (e.empowerKey = t), (e.empowerRank = n)),
            a < 4 && !r.land)
          )
            return (this.gev(`fire.${e.champId}.${t.toLowerCase()}`, e, e.team, c, { id: e.id }), !0)
          let o = r.speed > 0 ? a / r.speed : r.air
          return (
            (e.dash = {
              key: t,
              fromX: e.x,
              fromY: e.y,
              toX: i.x,
              toY: i.y,
              t: 0,
              dur: Math.max(o, this.dt),
              dx: s.dx,
              dy: s.dy,
              arc: r.arc,
              rank: n,
            }),
            this.emit({
              type: `eStart`,
              x: e.x,
              y: e.y,
              x2: i.x,
              y2: i.y,
              dx: s.dx,
              dy: s.dy,
              owner: e.id,
              champ: e.champId,
              key: t,
              kind: `dash`,
            }),
            !0
          )
        }
        this.face(e, s.dx, s.dy)
        let l = i,
          u = a
        if (r.kind === `zone`) {
          let t = Math.min(s.len, r.range)
          ;((l = e.x + s.dx * t), (u = e.y + s.dy * t))
        }
        return (
          (e.cast = {
            key: t,
            phase: `windup`,
            t: 0,
            total: 0,
            aimX: l,
            aimY: u,
            dx: s.dx,
            dy: s.dy,
            wu: o.windup,
            rec: o.recovery,
            rank: n,
            target: -1,
            locks: !!o.locks,
            ccImmune: !!o.ccImmune,
          }),
          this.emit({
            type: `castStart`,
            key: t,
            x: e.x,
            y: e.y,
            x2: l,
            y2: u,
            dx: s.dx,
            dy: s.dy,
            owner: e.id,
            champ: e.champId,
            kind: r.kind,
          }),
          r.kind === `beam` &&
            this.emit({
              type: `rWindup`,
              x: e.x,
              y: e.y,
              dx: s.dx,
              dy: s.dy,
              owner: e.id,
              champ: e.champId,
              key: t,
            }),
          r.kind === `circle` &&
            this.emit({
              type: `circleWindup`,
              x: e.x + s.dx * r.ahead,
              y: e.y + s.dy * r.ahead,
              dx: s.dx,
              dy: s.dy,
              r: r.radius,
              owner: e.id,
              champ: e.champId,
              key: t,
            }),
          o.windup <= 0 && this.advanceCast(e, 0),
          !0
        )
      }
      switch (n) {
        case `D`: {
          let t = Math.min(s.len, r.D.distance),
            n = e.x + s.dx * t,
            i = e.y + s.dy * t,
            a = this.field,
            o = a.isFree(n, i, a.R + 0.25)
              ? { x: n, y: i }
              : (a.nearestFree(n, i, -1, 600, 0.5) ?? { x: e.x, y: e.y }),
            l = e.x,
            u = e.y
          return (
            this.displace(e, o),
            (e.prevX = o.x),
            (e.prevY = o.y),
            (e.cd.D = this.cooldownOf(`D`, e)),
            e.cast || this.face(e, s.dx, s.dy),
            this.emit({
              type: `dBlink`,
              x: l,
              y: u,
              x2: o.x,
              y2: o.y,
              dx: s.dx,
              dy: s.dy,
              owner: e.id,
              champ: e.champId,
            }),
            this.gev(`blink`, { x: l, y: u }, e.team, c, { id: e.id, to: [o.x, o.y] }),
            e.cast || (e.blinkAnimT = r.D.animSec),
            !0
          )
        }
        case `F`:
          return (
            (e.hasteT = r.F.duration),
            (e.cd.F = this.cooldownOf(`F`, e)),
            !e.moving &&
              !e.goal &&
              !e.cast &&
              !e.dash &&
              e.recallT < 0 &&
              e.landT <= 0 &&
              (e.hasteAnimT = r.F.animSec),
            this.emit({ type: `fHaste`, x: e.x, y: e.y, owner: e.id, champ: e.champId }),
            this.gev(`haste`, e, e.team, c, { id: e.id }),
            !0
          )
        case `B`:
          return (
            (e.goal = null),
            (e.path = []),
            (e.order = p_),
            (e.chasing = !1),
            (e.recallT = 0),
            this.emit({ type: `bStart`, x: e.x, y: e.y, owner: e.id, champ: e.champId }),
            this.gev(`recall.start`, e, e.team, c, { id: e.id }),
            this.gev(`loop.start.recall`, e, e.team, c, { id: e.id }),
            this.voice(e, `recall`),
            !0
          )
      }
      return !1
    }
    glideTarget(e, t, n, r, i = this.T.abilities.E.distance, a = this.T.abilities.E.maxWallCross) {
      let o = this.field,
        s = { x: e, y: t },
        c = 0
      for (let l = 2; l <= i + 1e-6; l += 2) {
        let i = e + n * l,
          u = t + r * l
        if (o.isFree(i, u, o.R + 0.25)) ((s = { x: i, y: u }), (c = 0))
        else if (((c += 2), c > a)) break
      }
      return s
    }
    leapTarget(e, t, n, r, i, a) {
      let o = this.field,
        s = e + n * i,
        c = t + r * i
      if (o.isFree(s, c, o.R + 0.25)) {
        let l = 0
        for (let s = 2; s < i; s += 2)
          if (o.isFree(e + n * s, t + r * s, o.R + 0.25)) l = 0
          else if ((l += 2) > a) return this.glideTarget(e, t, n, r, i, a)
        return { x: s, y: c }
      }
      return this.glideTarget(e, t, n, r, i, a)
    }
    bufferCast(e, t) {
      let n = e === this.champ
      if (e.dead) return
      let r = t.key
      if (r !== `D` && r !== `F` && r !== `B` && e.ranks[r] < 1) {
        n && this.gev(`ui.deny`, null, e.team, !0)
        return
      }
      if (e.mana < this.cost(r, e) - 1e-9) {
        ;(this.emit({ type: `noMana`, key: r, x: e.x, y: e.y, owner: e.id }),
          n && this.gev(`ui.deny`, null, e.team, !0))
        return
      }
      let i = this.T.input.bufferSec,
        a = Math.round(i / this.dt),
        o = 0
      if (e.cast) {
        if (e.cast.locks) return
        o = e.cast.phase === `windup` ? e.cast.wu - e.cast.t : 0
      }
      ;(e.dash && (o = Math.max(o, e.dash.dur - e.dash.t)),
        (o = Math.max(o, e.stunT)),
        (r === `B` ? 0 : e.cd[r]) > o + i + 1e-9
          ? n && this.gev(`ui.deny`, null, e.team, !0)
          : (e.buffered = { cmd: t, expire: this.tick + Math.ceil(Math.max(0, o) / this.dt) + a }))
    }
    step() {
      let e = typeof performance < `u` ? performance.now() : 0,
        n = this.dt
      for (let e of t) {
        let t = this.bots[e],
          n = this.champOf(e)
        if (t && n && (this.tick + (e === `tide` ? 0 : 3)) % 6 == 0)
          try {
            let r = t.think(this.view(e))
            if (Array.isArray(r)) for (let e of r) e && typeof e == `object` && n.cmds.push(e)
          } catch (t) {
            ;(this.botErrors++, this.botErrors <= 3 && console.warn(`[sim] bot ${e} threw`, t))
          }
      }
      for (let e of this.champions) (e.impulses && b(e), (e.prevX = e.x), (e.prevY = e.y))
      for (let e of this.minions) ((e.prevX = e.x), (e.prevY = e.y))
      for (let e of this.projectiles) ((e.px = e.x), (e.py = e.y))
      for (let e of this.shots) ((e.px = e.x), (e.py = e.y))
      ;(this.grid.rebuild(this.units()),
        !this.sandbox && this.winner === null && this.wavesOn && this.stepWaves())
      for (let e of this.champions) this.stepChampion(e)
      for (let e of this.minions) this.stepMinion(e)
      ;(!this.sandbox && !this.drive && this.stepStructures(),
        this.stepProjectiles(),
        this.stepShots(),
        this.stepZones(),
        this.stepBeams(),
        this.separate())
      for (let e of this.champions)
        if (e.moving) {
          let t = Math.hypot(e.x - e.prevX, e.y - e.prevY)
          ;((e.movedDist = t < 0.04 ? 0 : Math.min(e.movedDist, t)), (e.runDist += e.movedDist))
        }
      if (this.minions.length) {
        let e = Math.round(this.M.corpseSec / n),
          t = 0
        for (let n = 0; n < this.minions.length; n++) {
          let r = this.minions[n]
          r.dead && this.tick - r.deathTick > e ? this.byId.delete(r.id) : (this.minions[t++] = r)
        }
        this.minions.length = t
      }
      ;(this.tick++, e && (this.stepMs = this.stepMs * 0.95 + (performance.now() - e) * 0.05))
    }
    *units() {
      for (let e of this.champions) yield e
      for (let e of this.minions) yield e
      for (let e of this.wildlife) yield e
    }
    stepChampion(e) {
      let t = this.dt,
        n = this.T.abilities,
        r = this.M,
        i = e === this.champ
      if (
        ((e.movedDist = 0),
        (e.moving = !1),
        (e.gold += r.goldPerSec * t),
        (e.goldEarned += r.goldPerSec * t),
        e.dead)
      ) {
        e.respawnT -= t
        let n = e.cmds
        e.cmds = []
        for (let t of n) (t.t === `buy` || t.t === `sell` || t.t === `rank`) && this.command(e, t)
        ;(e.respawnT <= 0 && this.winner === null && this.respawn(e),
          (e.anim = e.dead ? `death` : `idle`))
        return
      }
      for (let n of f_) e.cd[n] = Math.max(0, e.cd[n] - t)
      let a = e.stats
      ;((e.mana = Math.min(a.manaMax, e.mana + a.manaRegen * t)),
        (e.hp = Math.min(a.hpMax, e.hp + a.hpRegen * t)),
        e.hasteAnimT > 0 && (e.hasteAnimT = Math.max(0, e.hasteAnimT - t)),
        e.blinkAnimT > 0 && (e.blinkAnimT = Math.max(0, e.blinkAnimT - t)),
        e.empowerT > 0 && (e.empowerT = Math.max(0, e.empowerT - t)),
        e.slowT > 0 && (e.slowT = Math.max(0, e.slowT - t)),
        e.stunT > 0 && (e.stunT = Math.max(0, e.stunT - t)),
        (e.rootT = Math.max(0, e.rootT - t)),
        (e.markT = Math.max(0, e.markT - t)),
        (e.airborneT = Math.max(0, e.airborneT - t)),
        (e.bloomT = Math.max(0, e.bloomT - t)),
        e.powers.renewal > 0 &&
          ((e.powers.renewal -= t),
          (e.hp = Math.min(a.hpMax, e.hp + t * (2.8 + 0.004 * a.hpMax))),
          (e.mana = Math.min(a.manaMax, e.mana + t * 4))),
        e.powers.speed > 0 && (e.powers.speed -= t),
        e.powers.siegebreak > 0 && (e.powers.siegebreak -= t),
        e.shieldT > 0 && ((e.shieldT -= t), e.shieldT <= 0 && this.endShield(e, `end`)),
        e.buffered &&
          (this.tick > e.buffered.expire || this.tryCast(e, e.buffered.cmd)) &&
          (e.buffered = null))
      let o = e.cmds
      e.cmds = []
      for (let t of o) this.command(e, t)
      if (
        (e.cast && this.advanceCast(e, t),
        e.landT > 0 && (e.landT = e.cast || e.recallT >= 0 ? 0 : Math.max(0, e.landT - t)),
        e.dash)
      ) {
        let n = e.dash
        n.t += t
        let r = Math.min(1, n.t / n.dur),
          a = e.x,
          o = e.y
        if (
          ((e.x = n.fromX + (n.toX - n.fromX) * r),
          (e.y = n.fromY + (n.toY - n.fromY) * r),
          (e.movedDist = Math.hypot(e.x - a, e.y - o)),
          r >= 1)
        ) {
          e.dash = null
          let t = e.def.skills[n.key].effect
          if (
            ((e.landT = t.kind === `dash` ? t.landSec : 0),
            this.emit({
              type: `eEnd`,
              x: e.x,
              y: e.y,
              dx: n.dx,
              dy: n.dy,
              owner: e.id,
              champ: e.champId,
              key: n.key,
            }),
            this.gev(`fire.${e.champId}.${n.key.toLowerCase()}`, e, e.team, i, { id: e.id }),
            t.kind === `dash` && t.land)
          ) {
            let r = this.dmgOf(e, t.land.damage, n.rank)
            this.areaHit(e, n.key, e.x, e.y, t.land.radius, r, t.land.damage.type, null, t.land.stun)
          }
          e.goal && this.repath(e)
        }
      }
      this.drive ? this.drive(e, t) : this.stepOrders(e)
      let s = e.rootT <= 0 && !e.dash && !e.cast && e.recallT < 0 && e.landT <= 0 && e.stunT <= 0
      if (
        (s && !this.drive && e.goal && !e.path.length && this.repath(e),
        s && !this.drive && e.goal && e.path.length > 1)
      ) {
        let n = this.speedOf(e) * t,
          r = 0,
          i = 0
        for (; n > 1e-9 && e.pathI < e.path.length;) {
          let t = e.path[e.pathI],
            a = t.x - e.x,
            o = t.y - e.y,
            s = Math.hypot(a, o)
          s < 1e-9
            ? e.pathI++
            : ((r = a / s),
              (i = o / s),
              s <= n
                ? ((e.x = t.x), (e.y = t.y), (n -= s), (e.movedDist += s), e.pathI++)
                : ((e.x += r * n), (e.y += i * n), (e.movedDist += n), (n = 0)))
        }
        if (
          ((r || i) && this.face(e, r, i),
          (e.moving = e.movedDist > 0),
          e.pathI >= e.path.length &&
            ((e.goal = null),
            (e.path = []),
            (e.pathI = 0),
            (e.chasing = !1),
            (e.order.k === `move` || (e.order.k === `attackMove` && e.autoTarget < 0)) &&
              (e.order = p_)),
          !this.field.isFree(e.x, e.y, this.field.R - 0.5))
        ) {
          let t = this.field.pushOut(e.x, e.y)
          ;((e.x = t.x), (e.y = t.y))
        }
      }
      if (
        (e.hasteT > 0 && (e.hasteT = Math.max(0, e.hasteT - t)),
        e.recallT >= 0 && ((e.recallT += t), e.recallT >= n.B.channel - 1e-9))
      ) {
        let t = e.x,
          n = e.y,
          r = this.field.isFree(e.home.x, e.home.y)
            ? e.home
            : (this.field.nearestFree(e.home.x, e.home.y, -1, 2e3) ?? e.home)
        ;((e.impulses = void 0),
          (e.x = e.prevX = r.x),
          (e.y = e.prevY = r.y),
          (e.recallT = -1),
          this.emit({ type: `bDone`, x: t, y: n, x2: r.x, y2: r.y, owner: e.id, champ: e.champId }),
          this.gev(`loop.stop.recall`, { x: t, y: n }, e.team, i, { id: e.id }),
          this.gev(`recall.finish`, r, e.team, i, { id: e.id }))
      }
      let c = `idle`
      if (e.stunT > 0 && !e.dash) c = `stunned`
      else if (e.recallT >= 0) c = `recall`
      else if (e.dash) c = `dash${e.dash.key}`
      else if (e.cast) {
        let t = e.cast
        c =
          t.key === `A`
            ? `attack`
            : e.def.skills[t.key].effect.kind === `beam`
              ? `cast${t.key}_${t.phase === `windup` ? `windup` : t.phase === `active` ? `loop` : `end`}`
              : `cast${t.key}`
      } else
        e.landT > 0
          ? (c = `dash${[`E`, `Q`, `W`, `R`].find((t) => e.def.skills[t].effect.kind === `dash`) ?? `E`}`)
          : e.moving
            ? (c = `run`)
            : e.blinkAnimT > 0
              ? (c = `blinkD`)
              : e.hasteAnimT > 0 && (c = `hasteF`)
      ;(c !== e.anim && ((e.anim = c), (e.animStartTick = this.tick)),
        (e.inWater = this.waterTest ? this.waterTest(e.x, e.y) : !1))
    }
    speedOf(e) {
      let t = e.stats.speed * (e.hasteT > 0 ? 1 + this.T.abilities.F.bonus : 1)
      return (
        e.shieldT > 0 && e.def.skills.W.effect.haste && (t *= 1 + e.def.skills.W.effect.haste),
        e.shieldT > 0 && e.champId === `kiri` && (t *= 1.37),
        e.shieldT > 0 && e.champId === `nix` && (t *= 1.24),
        e.powers.speed > 0 && (t *= 1.12),
        e.slowT > 0 && !this.ccImmune(e) && (t *= 1 - e.slowPct),
        t
      )
    }
    ccImmune(e) {
      return !!(e.cast && e.cast.ccImmune && e.cast.phase === `windup`)
    }
    manage(e) {
      this.winner || this.command(this.champ, e)
    }
    command(t, n) {
      let r = t === this.champ
      switch (n.t) {
        case `move`:
          if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) return
          ;(this.cancelRecall(t),
            (t.hasteAnimT = t.blinkAnimT = 0),
            t.cast &&
              t.cast.key === `A` &&
              (t.cast.phase === `windup` && (t.cd.A = 0), (t.cast = null)),
            this.bots[t.team] && t.order.k !== `move` && this.voice(t, `move`),
            (t.order = { k: `move` }),
            (t.autoTarget = -1),
            (t.chasing = !1),
            this.setGoal(t, n.x, n.y))
          return
        case `attack`: {
          let e = this.get(n.target)
          if (!this.attackable(t.team, e)) return
          ;(this.cancelRecall(t),
            (t.hasteAnimT = t.blinkAnimT = 0),
            (t.order.k !== `attack` || t.order.target !== n.target) &&
              (this.bots[t.team] && this.voice(t, `attack`),
              (t.order = { k: `attack`, target: n.target })))
          return
        }
        case `attackMove`:
          if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) return
          ;(this.cancelRecall(t),
            (t.hasteAnimT = t.blinkAnimT = 0),
            t.cast && t.cast.key === `A` && t.cast.phase === `recovery` && (t.cast = null),
            this.bots[t.team] && t.order.k !== `attackMove` && this.voice(t, `attack`),
            (t.order = { k: `attackMove`, x: n.x, y: n.y }),
            (t.autoTarget = this.pickUp(t, t.stats.range + this.M.attackMoveAcquire)),
            (t.chasing = !1),
            t.autoTarget < 0 ? this.setGoal(t, n.x, n.y) : t.goal && this.clearApproach(t))
          return
        case `stop`:
          ;(this.cancelRecall(t),
            (t.hasteAnimT = t.blinkAnimT = 0),
            this.clearApproach(t),
            (t.order = p_),
            (t.autoTarget = -1),
            (t.buffered = null))
          return
        case `recall`:
          this.command(t, { t: `cast`, key: `B` })
          return
        case `cast`:
          if (!e.includes(n.key)) return
          this.tryCast(t, n)
            ? t.buffered && t.buffered.cmd.key === n.key && (t.buffered = null)
            : this.bufferCast(t, n)
          return
        case `rank`:
          if (!l.includes(n.key) || !this.canRank(t, n.key)) {
            r && this.gev(`ui.deny`, null, t.team, !0)
            return
          }
          ;(t.ranks[n.key]++, t.skillPoints--, r && this.gev(`ui.rankup`, null, t.team, !0))
          return
        case `buy`: {
          let e = nn.get(n.item),
            i = t.items.indexOf(null)
          if (!e || !this.inShop(t) || t.gold < e.cost - 1e-9 || i < 0) {
            r && this.gev(`shop.deny`, null, t.team, !0)
            return
          }
          ;((t.gold -= e.cost),
            (t.items[i] = e.id),
            this.refreshStats(t),
            this.gev(`shop.buy`, t, t.team, r, { id: t.id }),
            this.voice(t, `buy`))
          return
        }
        case `sell`: {
          let { slot: e } = n,
            i = Number.isInteger(e) && e >= 0 && e < t.items.length ? t.items[e] : null,
            a = i ? nn.get(i) : void 0
          if (!a || !this.inShop(t)) {
            r && this.gev(`shop.deny`, null, t.team, !0)
            return
          }
          ;((t.items[e] = null),
            (t.gold += Math.round(a.cost * rn)),
            this.refreshStats(t),
            this.gev(`shop.sell`, t, t.team, r, { id: t.id }))
          return
        }
      }
    }
    pickUp(e, t) {
      let n = -1,
        r = 1 / 0,
        i = -1,
        a = 1 / 0
      if (
        (this.grid.query(e.x, e.y, t + e.r + 20, (o) => {
          if (!this.attackable(e.team, o)) return
          let s = this.edge(e, o)
          s > t || (h_(o) ? s < a && ((a = s), (i = o.id)) : s < r && ((r = s), (n = o.id)))
        }),
        n >= 0)
      )
        return n
      for (let i of this.structures) {
        if (!this.attackable(e.team, i)) continue
        let a = this.edge(e, i)
        a <= t && a < r && ((r = a), (n = i.id))
      }
      return n >= 0 ? n : i
    }
    stepOrders(e) {
      let t = this.M,
        n = e.order,
        r = !e.cast && !e.dash && e.recallT < 0 && e.landT <= 0 && e.stunT <= 0,
        i,
        a = !0
      if (n.k === `attack`)
        ((i = this.get(n.target)),
          this.attackable(e.team, i) || ((e.order = p_), this.clearApproach(e), (i = void 0)))
      else if (n.k === `attackMove`)
        ((i = this.get(e.autoTarget)),
          (!this.attackable(e.team, i) || this.edge(e, i) > e.stats.range + t.attackMoveAcquire + 60) &&
            (i = void 0),
          !i &&
            r &&
            (this.tick + e.id) % 6 == 0 &&
            (i = this.get(this.pickUp(e, e.stats.range + t.attackMoveAcquire))),
          (e.autoTarget = i ? i.id : -1),
          !i && e.chasing && this.clearApproach(e),
          !i &&
            !e.goal &&
            r &&
            (Math.hypot(e.x - n.x, e.y - n.y) > 8 && this.setGoal(e, n.x, n.y),
            e.goal || (e.order = p_)))
      else if (n.k === `none` && !e.goal && !this.sandbox) {
        if (
          ((i = this.get(e.autoTarget)),
          (!this.attackable(e.team, i) || this.edge(e, i) > e.stats.range) && (i = void 0),
          !i &&
            r &&
            (this.tick + e.id) % 10 == 0 &&
            this.tick - e.hurtByTick <= Math.round(t.retaliateSec / this.dt))
        ) {
          let t = this.get(e.hurtBy)
          this.attackable(e.team, t) && this.edge(e, t) <= e.stats.range && (i = t)
        }
        ;((e.autoTarget = i ? i.id : -1), (a = !1))
      }
      if (i) {
        if (this.edge(e, i) <= e.stats.range)
          ((e.chasing || e.goal) && this.clearApproach(e),
            r && (this.face(e, i.x - e.x, i.y - e.y), e.cd.A <= 1e-9 && this.startAttack(e, i)))
        else if (a && r) {
          e.chaseT--
          let t = e.goal
          ;(!t || !e.chasing || e.chaseT <= 0 || Math.hypot(t.x - i.x, t.y - i.y) > 30) &&
            (this.setGoal(e, i.x, i.y), (e.chasing = !0), (e.chaseT = 12))
        }
      }
    }
    startAttack(e, t) {
      e.champId === `nix` && e.shieldT > 0 && this.endShield(e, `end`)
      let n = 1 / e.stats.attackSpeed,
        r = e.def.attack.windup,
        i = e.def.attack.recovery
      if (r + i > n) {
        let e = n / (r + i)
        ;((r *= e), (i *= e))
      }
      e.cd.A = n
      let a = t.x - e.x,
        o = t.y - e.y,
        s = Math.hypot(a, o) || 1
      ;(this.face(e, a, o),
        (e.cast = {
          key: `A`,
          phase: `windup`,
          t: 0,
          total: 0,
          aimX: t.x,
          aimY: t.y,
          dx: a / s,
          dy: o / s,
          wu: r,
          rec: i,
          rank: 0,
          target: t.id,
          locks: !1,
          ccImmune: !1,
        }),
        this.emit({
          type: `castStart`,
          key: `A`,
          x: e.x,
          y: e.y,
          x2: t.x,
          y2: t.y,
          dx: a / s,
          dy: o / s,
          owner: e.id,
          champ: e.champId,
          id: t.id,
        }))
    }
    advanceCast(e, t) {
      let n = e.cast
      if (((n.t += t), (n.total += t), n.key === `A` || e.def.skills[n.key].effect.kind !== `beam`))
        (n.phase === `windup` && n.t >= n.wu - 1e-9
          ? ((n.phase = `recovery`),
            (n.t -= n.wu),
            this.release(e, n),
            n.key === `A` && e.cast && e.order.k === `move` && (e.cast = null))
          : n.phase === `recovery` && n.t >= n.rec - 1e-9 && (e.cast = null),
          e.cast && e.cast.phase === `recovery` && e.cast.t >= e.cast.rec - 1e-9 && (e.cast = null))
      else {
        let t = e.def.skills[n.key].effect
        n.phase === `windup` && n.t >= n.wu - 1e-9
          ? ((n.phase = `active`), (n.t -= n.wu), this.release(e, n))
          : n.phase === `active` && n.t >= t.duration - 1e-9
            ? ((n.phase = `end`),
              (n.t -= t.duration),
              this.emit({
                type: `rEnd`,
                x: e.x,
                y: e.y,
                dx: n.dx,
                dy: n.dy,
                owner: e.id,
                champ: e.champId,
                key: n.key,
              }),
              this.gev(`loop.stop.beam.${e.champId}`, e, e.team, e === this.champ, { id: e.id }))
            : n.phase === `end` &&
              n.t >= t.end - 1e-9 &&
              ((e.cast = null),
              this.emit({ type: `rDone`, x: e.x, y: e.y, owner: e.id, champ: e.champId, key: n.key }),
              e.goal && this.repath(e))
      }
    }
    release(e, t) {
      let n = e === this.champ
      if (t.key === `A`) {
        let r = this.get(t.target)
        if (
          (this.emit({
            type: `aRelease`,
            x: e.x,
            y: e.y,
            dx: t.dx,
            dy: t.dy,
            owner: e.id,
            champ: e.champId,
            id: t.target,
          }),
          this.gev(`attack.${e.champId}`, e, e.team, n, { id: e.id }),
          this.voice(e, `effort`),
          r && this.attackable(e.team, r) && this.edge(e, r) <= e.stats.range + 60)
        ) {
          let t = e.stats.attack * (m_(r) ? this.M.championVsStructures : 1),
            i
          if (e.empowerT > 0 && e.empowerKey && !m_(r)) {
            let t = e.empowerKey,
              n = e.def.skills[t].effect
            ;(n.kind === `dash` &&
              n.empower &&
              (i = {
                dmg: this.dmgOf(e, n.empower.damage, e.empowerRank),
                type: n.empower.damage.type,
                key: t,
              }),
              (e.empowerT = 0))
          }
          this.squad && e.stats.range >= 200
            ? this.shots.push({
                id: this.id(),
                kind: `caster`,
                team: e.team,
                owner: e.id,
                target: r.id,
                x: e.x,
                y: e.y,
                px: e.x,
                py: e.y,
                fromX: e.x,
                fromY: e.y,
                tx: r.x,
                ty: r.y,
                speed: 1310,
                dmg: t,
                dmgType: `physical`,
                bornTick: this.tick,
                done: !1,
                bonus: i,
              })
            : (this.dealDamage(e, r, t, `physical`, `A`),
              i && this.dealDamage(e, r, i.dmg, i.type, i.key),
              this.gev(`attack.${e.champId}.hit`, r, e.team, n || this.mine(r.id), {
                id: r.id,
                src: e.id,
              }))
        }
        return
      }
      let r = e.def.skills[t.key].effect,
        i = t.key.toLowerCase()
      if (r.kind === `bolt`) {
        let a = []
        for (let n of e.champId === `orro` ? [-0.205, 0, 0.205] : [0]) {
          let i = this.id(),
            o = t.dx * Math.cos(n) - t.dy * Math.sin(n),
            s = t.dx * Math.sin(n) + t.dy * Math.cos(n),
            c = e.x + o * 14,
            l = e.y + s * 14
          ;(this.projectiles.push({
            id: i,
            x: c,
            y: l,
            px: c,
            py: l,
            dx: o,
            dy: s,
            speed: r.speed,
            traveled: 14,
            max: r.range,
            bornTick: this.tick,
            owner: e.id,
            team: e.team,
            champ: e.champId,
            key: t.key,
            width: r.width,
            pierce: this.squad ? (r.squadPierce ?? r.pierce) : r.pierce,
            hit: a,
            dmg: this.dmgOf(e, r.damage, t.rank),
            dmgType: r.damage.type,
            slow: r.slow ?? null,
          }),
            this.emit({
              type: `qRelease`,
              x: e.x,
              y: e.y,
              dx: o,
              dy: s,
              id: i,
              owner: e.id,
              champ: e.champId,
              key: t.key,
              kind: `bolt`,
            }))
        }
        this.gev(`fire.${e.champId}.${i}`, e, e.team, n, { id: e.id, dir: [t.dx, t.dy] })
      } else if (r.kind === `zone`)
        for (let n of e.champId === `pip` && t.key === `R` ? [-1, 0, 1] : [0]) {
          let i = t.aimX - t.dy * n * 175,
            a = t.aimY + t.dx * n * 175,
            o = r.delay + (e.champId === `pip` && t.key === `R` ? (1 + n) * 0.13 : 0),
            s = this.id()
          ;(this.zones.push({
            id: s,
            x: i,
            y: a,
            r: r.radius,
            t: 0,
            delay: o,
            linger: r.linger,
            erupted: !1,
            bornTick: this.tick,
            owner: e.id,
            team: e.team,
            champ: e.champId,
            key: t.key,
            dmg: this.dmgOf(e, r.damage, t.rank),
            dmgType: r.damage.type,
            slow: r.slow ?? null,
          }),
            this.emit({
              type: `wRelease`,
              x: i,
              y: a,
              id: s,
              owner: e.id,
              champ: e.champId,
              key: t.key,
              kind: `zone`,
              r: r.radius,
            }))
        }
      else if (r.kind === `beam`) {
        let a = this.id(),
          o = this.dmgOf(e, r.damage, t.rank)
        ;(this.beams.push({
          id: a,
          ox: e.x,
          oy: e.y,
          dx: t.dx,
          dy: t.dy,
          len: r.length,
          width: r.width,
          t: 0,
          dur: r.duration,
          bornTick: this.tick,
          owner: e.id,
          team: e.team,
          champ: e.champId,
          key: t.key,
          dmgPerTick: o / Math.max(1, r.ticks),
          dmgType: r.damage.type,
          ticks: Math.max(1, r.ticks),
          ticksDone: 0,
        }),
          this.emit({
            type: `rRelease`,
            x: e.x,
            y: e.y,
            dx: t.dx,
            dy: t.dy,
            id: a,
            owner: e.id,
            champ: e.champId,
            key: t.key,
            kind: `beam`,
          }),
          this.gev(`fire.${e.champId}.${i}`, e, e.team, n, { id: e.id, dir: [t.dx, t.dy] }),
          this.gev(`loop.start.beam.${e.champId}`, e, e.team, n, { id: e.id }))
      } else if (r.kind === `circle`) {
        let a = e.x + Math.cos(e.facing) * r.ahead,
          o = e.y + Math.sin(e.facing) * r.ahead
        ;(this.emit({
          type: `circleStrike`,
          x: a,
          y: o,
          r: r.radius,
          dx: t.dx,
          dy: t.dy,
          owner: e.id,
          champ: e.champId,
          key: t.key,
          kind: `circle`,
        }),
          this.gev(`fire.${e.champId}.${i}`, { x: a, y: o }, e.team, n, { id: e.id }),
          (e.champId === `luma` || r.heal) && t.key === `R`
            ? this.healArea(e, a, o, r.radius, this.dmgOf(e, r.damage, t.rank), !0)
            : this.areaHit(
                e,
                t.key,
                a,
                o,
                r.radius,
                this.dmgOf(e, r.damage, t.rank),
                r.damage.type,
                null,
                r.stun,
              ))
      }
    }
    remember(e, t, n) {
      let r = e.get(t)
      ;(r || ((r = new Map()), e.set(t, r)), r.set(n, this.tick))
    }
    supported(e, t) {
      e !== t && this.remember(this.assistance, t.id, e.id)
    }
    healArea(e, t, n, r, i, a = !1) {
      for (let o of this.champions) {
        if (e.team !== o.team || o.dead || Math.hypot(o.x - t, o.y - n) > r + o.r) continue
        a && ((o.rootT = 0), (o.slowT = 0))
        let s = Math.min(o.stats.hpMax - o.hp, e === o && !a ? i * 0.8 : i)
        ;((o.bloomT = 0.65),
          s <= 0 ||
            (this.supported(e, o),
            (o.hp += s),
            this.emit({
              type: `heal`,
              x: o.x,
              y: o.y,
              id: o.id,
              amount: s,
              owner: e.id,
              champ: e.champId,
              key: a ? `R` : `W`,
            })))
      }
    }
    areaHit(e, t, n, r, i, a, o, s, c) {
      let l = []
      ;(this.grid.query(n, r, i + 36, (t) => {
        ;(!t.neutral && t.team === e.team) ||
          t.dead ||
          (Math.hypot(t.x - n, t.y - r) <= i + t.r && l.push(t))
      }),
        l.sort((e, t) => e.id - t.id))
      for (let n of l) this.skillHit(e, t, n, a, o, s, c)
    }
    skillHit(e, t, n, r, i, a, o) {
      if (n.dead) return
      const fx = e?.def.skills[t]?.effect
      if (fx && e.def.family) {
        if (fx.splash) {
          const targets = []
          this.grid.query(n.x, n.y, 165, (unit) => {
            if (
              unit !== n &&
              !unit.neutral &&
              Object.hasOwn(this.M.minions, unit.kind) &&
              unit.team !== e.team &&
              !unit.dead &&
              Math.hypot(n.x - unit.x, n.y - unit.y) <= 126 + unit.r
            )
              targets.push(unit)
          })
          for (const target of targets.sort((a, b) => a.id - b.id))
            this.dealDamage(e, target, r * fx.splash, i, t)
        }
        if (fx.slow && !a) a = fx.slow
        if (fx.siphon && h_(n) && !e.dead) e.hp = Math.min(e.stats.hpMax, e.hp + 17 + 2 * e.level)
        if (fx.guardBonus && e.shieldT > 0) r *= 1 + fx.guardBonus
        if (fx.slowBonus && n.slowT > 0) r *= 1 + fx.slowBonus
        if (fx.missing) r *= 1 + fx.missing * (1 - n.hp / (h_(n) ? n.stats.hpMax : n.hpMax))
        if (fx.far && this.edge(e, n) + e.r + n.r > 750) r *= 1 + fx.far
        if (fx.kind === 'zone' && fx.stun) o = fx.stun
        if (h_(n)) {
          if (fx.refund) e.cd[fx.refund] = Math.max(0, e.cd[fx.refund] - fx.seconds)
          if (!this.ccImmune(n)) {
            if (fx.reveal) n.markT = Math.max(n.markT, fx.reveal)
            const roots = fx.root || (n.slowT > 0 && fx.freeze)
            if (roots) n.rootT = Math.max(n.rootT, roots)
          }
        }
      }
      let s = e ?? null
      if (
        (e?.champId === `nix` &&
          t === `R` &&
          n.hp < 0.35 * (h_(n) ? n.stats.hpMax : n.hpMax) &&
          (r *= 1.4),
        this.dealDamage(s, n, r, i, t),
        e &&
          this.tick - e.hitEvTick[t] >= Math.round(this.M.hitEverySec / this.dt) &&
          ((e.hitEvTick[t] = this.tick),
          this.gev(`hit.${e.champId}.${t.toLowerCase()}`, n, e.team, this.mine(e.id, n.id), {
            id: n.id,
            src: e.id,
          })),
        !n.dead && e && n.kind === `champion` && !this.ccImmune(n)
          ? (e.champId === `rook` && t === `W` && (n.markT = 4),
            e.champId === `luma` && t === `E` && (n.rootT = 1.4),
            e.champId === `ossa` && t === `R` && (n.airborneT = 0.88))
          : !n.dead && e?.champId === `luma` && t === `E` && this.applyStun(n, 1.4),
        !n.dead &&
          (a && this.applySlow(n, a.pct, a.sec),
          o > 0 && this.applyStun(n, o),
          e?.champId === `orro` && t === `R` && n.kind === `champion` && !this.ccImmune(n)))
      ) {
        let t = 106 / (Math.hypot(n.x - e.x, n.y - e.y) || 1),
          r = this.glideTarget(n.x, n.y, ((n.x - e.x) * t) / 106, ((n.y - e.y) * t) / 106, 106, 0)
        this.displace(n, r, `push`)
      }
    }
    applySlow(e, t, n) {
      ;(h_(e) && this.ccImmune(e)) ||
        ((e.slowPct = e.slowT > 0 ? Math.max(e.slowPct, t) : t), (e.slowT = Math.max(e.slowT, n)))
    }
    applyStun(e, t) {
      if (h_(e)) {
        if (this.ccImmune(e)) return
        if (((e.stunT = Math.max(e.stunT, t)), this.cancelRecall(e), e.cast)) {
          let t = e.cast
          ;(t.key === `A`
            ? t.phase === `windup` && (e.cd.A = 0)
            : e.def.skills[t.key].effect.kind === `beam` &&
              t.phase === `active` &&
              (this.emit({
                type: `rEnd`,
                x: e.x,
                y: e.y,
                dx: t.dx,
                dy: t.dy,
                owner: e.id,
                champ: e.champId,
                key: t.key,
              }),
              this.emit({ type: `rDone`, x: e.x, y: e.y, owner: e.id, champ: e.champId, key: t.key }),
              this.gev(`loop.stop.beam.${e.champId}`, e, e.team, e === this.champ, { id: e.id }),
              (this.beams = this.beams.filter((t) => t.owner !== e.id))),
            (e.cast = null))
        }
        e.buffered = null
      } else ((e.stunT = Math.max(e.stunT, t)), (e.atkPhase = 0))
    }
    endShield(e, t) {
      let n = e.shieldKey
      if (((e.shieldT = 0), (e.shield = 0), (e.shieldKey = null), !n || e.dead)) return
      let r = e.def.skills[n].effect
      ;(this.emit({
        type: `shieldEnd`,
        x: e.x,
        y: e.y,
        owner: e.id,
        champ: e.champId,
        key: n,
        kind: t,
      }),
        r.kind === `shield` &&
          r.burst.radius > 0 &&
          (this.gev(`fire.${e.champId}.${n.toLowerCase()}`, e, e.team, e === this.champ, { id: e.id }),
          this.areaHit(
            e,
            n,
            e.x,
            e.y,
            r.burst.radius,
            this.dmgOf(e, r.burst.damage, e.shieldRank),
            r.burst.damage.type,
            null,
            0,
          )))
    }
    dealDamage(e, t, n, r, i) {
      if (n <= 0 || !this.isAlive(t) || (m_(t) && !this.damageable(t))) return 0
      if (
        (e &&
          h_(e) &&
          (h_(t) &&
            t.team !== e.team &&
            (this.remember(this.participation, t.id, e.id),
            t.markT > 0 && e.champId === `rook` && (n *= 1.2)),
          m_(t) && e.powers.siegebreak > 0 && (n *= 1.42),
          !m_(t) &&
            t.neutral &&
            (e.champId === `nix` || e.champId === `kiri` || e.def.slot === 'jungle') &&
            (n *= 1.43)),
        h_(t) && this.squad)
      ) {
        for (let e of this.champions)
          if (
            e.champId === `ossa` &&
            e.team === t.team &&
            e !== t &&
            !e.dead &&
            e.shieldT > 0 &&
            this.edge(e, t) <= 210
          ) {
            ;(this.supported(e, t), (n *= 0.65))
            break
          }
      }
      let a = r === `physical` ? this.armourOf(t) : r === `magic` ? this.resistOf(t) : 0,
        o = r === `true` ? n : (n * 100) / (100 + Math.max(0, a)),
        s = o
      if (h_(t) && t.shield > 0) {
        let e = Math.min(t.shield, o)
        ;((t.shield -= e), (o -= e), t.shield <= 1e-6 && this.endShield(t, `break`))
      }
      let c = t.hp
      ;((t.hp -= o), (t.lastHurtTick = this.tick))
      let l = e && h_(e) ? e : null
      if (
        (l && h_(t) && (l.damageToChampions += s),
        !m_(t) && !h_(t) && e && (t.lastDamagedBy = e.id),
        this.emit({
          type: `damage`,
          x: t.x,
          y: t.y,
          id: t.id,
          owner: e?.id,
          amount: s,
          dmgType: r,
          key: i,
        }),
        h_(t))
      ) {
        ;(this.cancelRecall(t),
          e && e.team !== t.team && (h_(e) || m_(e)) && ((t.hurtBy = e.id), (t.hurtByTick = this.tick)),
          t === this.champ &&
            this.tick - t.hurtEvTick >= Math.round(this.M.hurtEverySec / this.dt) &&
            ((t.hurtEvTick = this.tick),
            this.gev(`champion.hurt`, t, t.team, !0, { id: t.id, amount: s })),
          l && l.team !== t.team && this.callForHelp(l, t))
        let n = this.M.voice,
          r = t.stats.hpMax
        t.hp > 0 &&
          (o > n.hurtPct * r && this.voice(t, `hurt`),
          c >= n.lowHpPct * r && t.hp < n.lowHpPct * r && this.voice(t, `lowhp`))
      } else if (m_(t) && t.hp > 0 && t.kind !== `fountain` && o > 0) {
        t.hitBearing = e ? Math.atan2(e.y - t.y, e.x - t.x) : void 0
        let n = t.hp / t.hpMax,
          r = Wr(n),
          i = (t.fractureTicks ??= []),
          a = i.length + 1,
          s = r >= a
        for (; i.length < r;) i.push(this.tick)
        ;(s || this.tick - t.hurtEvTick >= Math.round(this.M.structureHurtEverySec / this.dt)) &&
          ((t.hurtEvTick = this.tick),
          this.gev(`structure.hurt`, t, t.team, this.mine(e?.id), {
            id: t.id,
            src: e?.id,
            amount: o,
            kind: t.kind,
            hp01: n,
            fracture: s,
            plateFrom: a,
            plateTo: r,
          }))
      }
      return (
        m_(t) &&
          t.kind === `core` &&
          t.team === this.playerTeam &&
          t.hp > 0 &&
          this.tick - this.coreAttackTick >= Math.round(this.M.voice.coreAttackEverySec / this.dt) &&
          ((this.coreAttackTick = this.tick),
          this.gev(`announce.core.attack`, t, t.team, this.mine(e?.id), { id: t.id, src: e?.id })),
        t.hp <= 0 && this.kill(t, e),
        s
      )
    }
    armourOf(e) {
      return h_(e) ? e.stats.armour : m_(e) ? e.armour : e.def.armour
    }
    resistOf(e) {
      return h_(e) ? e.stats.resist : m_(e) ? e.resist : e.def.resist
    }
    callForHelp(e, t) {
      let n = this.M,
        r = n.callForHelp,
        i = n.callForHelpSec
      this.grid.query(t.x, t.y, r + 20, (a) => {
        a.team !== t.team ||
          a.dead ||
          h_(a) ||
          Math.hypot(a.x - t.x, a.y - t.y) > r ||
          this.edge(a, e) > n.minionAcquire ||
          ((a.target = e.id), (a.forceT = i))
      })
      for (let r of this.structures)
        r.kind === `pylon` &&
          r.alive &&
          r.team === t.team &&
          (this.edge(r, e) > n.pylon.range ||
            (r.target !== e.id && ((r.target = e.id), (r.chargeT = -1))))
    }
    kill(e, t) {
      let r = this.M
      if (e.dead) return
      if (m_(e)) {
        ;((e.hp = 0),
          (e.alive = !1),
          (e.dead = !0),
          (e.target = -1),
          (e.chargeT = -1),
          (e.destroyedTick = this.tick),
          e.kind === `relay` && (e.respawnTick = this.tick + Math.round(r.relay.respawnSec / this.dt)))
        let i = n(e.team),
          a = this.champions.filter((e) => e.team === i),
          o =
            t && h_(t) && t.team === i
              ? t
              : (a.filter((e) => !e.dead).sort((t, n) => this.edge(t, e) - this.edge(n, e))[0] ?? a[0]),
          s = e.team === this.playerTeam
        if (
          (this.gev(`structure.destroyed.${e.kind}`, e, e.team, this.mine(t?.id), {
            id: e.id,
            src: t?.id,
            kind: e.kind,
            plateFrom: (e.fractureTicks?.length ?? 0) + 1,
            plateTo: 4,
          }),
          t && h_(t) && this.voice(t, `pylon`),
          e.kind === `pylon`)
        ) {
          o && (this.giveGold(o, r.pylon.gold), this.giveXp(o, r.pylon.xp), o.pylons++)
          for (let e of a)
            e !== o && (this.giveGold(e, r.pylon.gold * 0.36), this.giveXp(e, r.pylon.xp * 0.5))
          this.gev(`announce.pylon.${s ? `ally` : `enemy`}`, e, e.team, this.mine(t?.id), {
            id: e.id,
            src: t?.id,
          })
          let n =
            e.tier === `core`
              ? this.structures.find((t) => t.kind === `core` && t.team === e.team && t.alive)
              : void 0
          n &&
            this.damageable(n) &&
            this.gev(`announce.core.open.${s ? `ally` : `enemy`}`, n, e.team, this.mine(t?.id), {
              id: n.id,
              src: t?.id,
            })
        } else if (e.kind === `relay`) {
          o && (this.giveGold(o, r.relay.gold), this.giveXp(o, r.relay.xp))
          for (let e of a) e !== o && this.giveGold(e, r.relay.gold * 0.35)
          this.gev(`announce.relay.${s ? `ally` : `enemy`}`, e, e.team, this.mine(t?.id), {
            id: e.id,
            src: t?.id,
          })
        } else if (e.kind === `core` && this.winner === null) {
          ;((this.winner = i),
            (this.endTick = this.tick),
            this.gev(i === this.playerTeam ? `announce.victory` : `announce.defeat`, e, i))
          for (let e of this.champions) this.voice(e, e.team === i ? `victory` : `defeat`)
        }
        return
      }
      if (h_(e)) {
        ;((e.hp = 0),
          (e.dead = !0),
          (e.deathTick = this.tick),
          (e.respawnT = r.respawnBase + r.respawnPerLevel * e.level),
          e.deaths++,
          e.cast?.key &&
            e.cast.key !== `A` &&
            e.def.skills[e.cast.key].effect.kind === `beam` &&
            this.gev(`loop.stop.beam.${e.champId}`, e, e.team, e === this.champ, { id: e.id }),
          this.cancelRecall(e),
          (e.cast = null),
          (e.dash = null),
          (e.landT = 0),
          (e.goal = null),
          (e.path = []),
          (e.order = p_),
          (e.autoTarget = -1),
          (e.chasing = !1),
          (e.buffered = null),
          (e.shield = 0),
          (e.shieldT = 0),
          (e.shieldKey = null),
          (e.stunT = e.slowT = e.rootT = e.airborneT = e.bloomT = e.markT = 0),
          (e.powers.speed = e.powers.renewal = e.powers.siegebreak = 0),
          (e.empowerT = 0),
          (e.hasteT = 0),
          (this.beams = this.beams.filter((t) => t.owner !== e.id)),
          this.gev(`champion.death`, e, e.team, this.mine(e.id, t?.id), { id: e.id, src: t?.id }),
          this.voice(e, `death`))
        let i = this.participation.get(e.id),
          a = (t) =>
            Array.from(t ?? [])
              .filter(([, e]) => (this.tick - e) * this.dt < 10)
              .sort((e, t) => t[1] - e[1])
              .map((e) => this.get(e[0]))
              .filter((t) => !!t && h_(t) && t.team !== e.team),
          o = a(i),
          s =
            t && h_(t) && t.team !== e.team
              ? t
              : (o[0] ?? (this.squad ? void 0 : this.champOf(n(e.team))))
        if ((this.participation.delete(e.id), this.assistance.delete(e.id), s)) {
          let t = new Set(o)
          t.add(s)
          for (let e of Array.from(t)) for (let n of a(this.assistance.get(e.id))) t.add(n)
          t.delete(s)
          for (let n of t)
            (n.assists++,
              this.giveGold(n, Math.round((0.62 * r.killGold) / t.size)),
              this.giveXp(n, Math.round(0.6 * (r.killXpBase + r.killXpPerLevel * e.level))))
          this.gev(`pilot.takedown`, e, s.team, this.mine(e.id, s.id), { id: e.id, src: s.id })
        } else e === this.champ && this.gev(`announce.slain`, e, e.team, !0, { id: e.id })
        ;(s && !s.dead && this.voice(s, `kill`),
          s &&
            (s.kills++,
            this.giveGold(s, r.killGold),
            this.giveXp(s, r.killXpBase + r.killXpPerLevel * e.level),
            this.firstBlood ||
              ((this.firstBlood = !0),
              this.gev(`announce.firstblood`, e, s.team, this.mine(e.id, s.id), {
                id: e.id,
                src: s.id,
              })),
            s === this.champ &&
              this.gev(`announce.kill.${e.champId}`, e, s.team, !0, { id: e.id, src: s.id }),
            e === this.champ && this.gev(`announce.slain`, e, e.team, !0, { id: e.id, src: s.id })))
        return
      }
      if (
        ((e.hp = 0),
        (e.dead = !0),
        (e.deathTick = this.tick),
        (e.atkPhase = 0),
        (e.target = -1),
        (e.anim = `death`),
        (e.animStartTick = this.tick),
        e.neutral)
      ) {
        this.gev(`wild.defeat`, e, t?.team, this.mine(t?.id), { id: e.id, src: t?.id })
        return
      }
      this.gev(`minion.death`, e, e.team, this.mine(t?.id), { id: e.id, src: t?.id })
      let i = n(e.team)
      t &&
        h_(t) &&
        t.team === i &&
        (t.cs++,
        this.giveGold(t, e.def.gold),
        t === this.champ &&
          this.gev(`gold.gain`, e, t.team, !0, { amount: e.def.gold, id: e.id, src: t.id }))
      let a = this.champions.filter(
          (t) => t.team === i && !t.dead && Math.hypot(t.x - e.x, t.y - e.y) <= r.xpRange,
        ),
        o = a.length > 1 ? 1.47 / a.length : 1
      for (let n of a)
        (this.giveXp(n, Math.round(e.def.xp * o)),
          this.squad &&
            t !== n &&
            this.giveGold(
              n,
              Math.round(
                e.def.gold *
                  (n.champId === `luma` || n.champId === `ossa` || n.def.slot === 'support'
                    ? 0.51
                    : 0.23),
              ),
            ))
    }
    giveGold(e, t) {
      ;((e.gold += t), (e.goldEarned += t))
    }
    giveXp(e, t) {
      if (t <= 0) return
      let n = this.M
      for (e.xp += t; e.level < n.levelCap && e.xp >= this.xpNext(e.level);)
        ((e.xp -= this.xpNext(e.level)), this.levelUp(e))
      e.level >= n.levelCap && (e.xp = 0)
    }
    levelUp(e) {
      e.level >= this.M.levelCap ||
        (e.level++,
        e.skillPoints++,
        this.refreshStats(e),
        this.gev(`champion.levelup`, e, e.team, e === this.champ, { id: e.id, amount: e.level }),
        this.voice(e, `levelup`))
    }
    respawn(e) {
      let t = this.field,
        n = t.isFree(e.home.x, e.home.y)
          ? e.home
          : (t.nearestFree(e.home.x, e.home.y, -1, 2e3) ?? e.home)
      ;((e.dead = !1),
        (e.impulses = void 0),
        (e.x = e.prevX = n.x),
        (e.y = e.prevY = n.y),
        (e.hp = e.stats.hpMax),
        (e.mana = e.stats.manaMax),
        (e.respawnT = 0),
        (e.facing = e.team === `tide` ? -Math.PI / 4 : (3 * Math.PI) / 4),
        (e.dir = ie(e.facing)),
        (e.anim = `idle`),
        (e.animStartTick = this.tick),
        this.gev(`champion.respawn`, e, e.team, e === this.champ, { id: e.id }),
        this.voice(e, `respawn`))
    }
    stepWaves() {
      let e = this.M,
        r = e.waveFirst + this.waveN * e.waveEvery
      if (this.time + 1e-9 >= r) {
        this.waveN++
        let r = this.waveN
        for (let a of t)
          for (let t of i) {
            if (this.lanes[t].length < 2) continue
            let i = [],
              o = this.structures.find((e) => e.kind === `relay` && e.team === n(a) && e.lane === t)
            ;(o && !o.alive && i.push(`guardian`),
              i.push(`melee`, `melee`, `melee`),
              r % e.siegeEvery === 0 && i.push(`siege`),
              i.push(`caster`, `caster`, `caster`),
              this.spawnQ.push({ team: a, lane: t, kinds: i, next: this.tick }))
          }
        ;(this.gev(`wave.spawn`, null), r === 1 && this.gev(`announce.wave.first`, null))
      }
      let a = Math.max(1, Math.round(e.spawnGap / this.dt))
      for (let e = this.spawnQ.length - 1; e >= 0; e--) {
        let t = this.spawnQ[e]
        this.tick < t.next ||
          (this.spawnMinion(t.team, t.lane, t.kinds.shift()),
          (t.next = this.tick + a),
          t.kinds.length || this.spawnQ.splice(e, 1))
      }
    }
    queueWave(e = i, n = t, r = !1) {
      for (let t of n)
        for (let n of e) {
          if (this.lanes[n].length < 2) continue
          let e = [`melee`, `melee`, `melee`]
          ;(r && e.push(`siege`),
            e.push(`caster`, `caster`, `caster`),
            this.spawnQ.push({ team: t, lane: n, kinds: e, next: this.tick }))
        }
    }
    spawnMinion(e, t, n, r) {
      let i = this.M,
        a = i.minions[n],
        o = this.lanes[t],
        s = e === `tide` ? o : o.slice().reverse(),
        c = this.minionScale(),
        l = s.length > 1 ? Math.atan2(s[1].y - s[0].y, s[1].x - s[0].x) : 0,
        u = (this.rng.next() - 0.5) * 2 * i.spawnJitter,
        d = r ?? this.waveSpawns[e][t] ?? s[0] ?? this.fountains[e],
        f = r ? d : { x: d.x - Math.sin(l) * u, y: d.y + Math.cos(l) * u },
        p = {
          id: this.id(),
          kind: n,
          team: e,
          def: a,
          lane: t,
          path: s,
          laneI: r ? this.nearestLaneIndex(s, f.x, f.y, 0, s.length - 1) + 1 : 1,
          x: f.x,
          y: f.y,
          prevX: f.x,
          prevY: f.y,
          r: a.radius,
          hp: a.hp * c,
          hpMax: a.hp * c,
          dmg: a.damage * c,
          dead: !1,
          deathTick: -1,
          facing: l,
          dir: ie(l),
          moving: !1,
          movedDist: 0,
          anim: `walk`,
          animStartTick: this.tick,
          stunT: 0,
          slowT: 0,
          slowPct: 0,
          lastHurtTick: -99999,
          target: -1,
          forceT: 0,
          atkPhase: 0,
          atkT: 0,
          atkCd: 0,
          walkDist: 0,
          lastDamagedBy: -1,
        }
      return (this.minions.push(p), this.byId.set(p.id, p), p)
    }
    nearestLaneIndex(e, t, n, r, i) {
      let a = Math.max(0, r),
        o = 1 / 0
      for (let s = Math.max(0, r); s <= Math.min(e.length - 1, i); s++) {
        let r = (e[s].x - t) ** 2 + (e[s].y - n) ** 2
        r < o && ((o = r), (a = s))
      }
      return a
    }
    stepMinion(e) {
      if (e.dead) return
      let t = this.dt
      if (
        ((e.moving = !1),
        (e.movedDist = 0),
        e.slowT > 0 && (e.slowT = Math.max(0, e.slowT - t)),
        e.forceT > 0 && (e.forceT = Math.max(0, e.forceT - t)),
        e.atkCd > 0 && (e.atkCd -= t),
        e.stunT > 0)
      ) {
        ;((e.stunT = Math.max(0, e.stunT - t)), this.setMinionAnim(e, `idle`))
        return
      }
      if (e.atkPhase === 1) {
        e.atkT += t
        let n = this.get(e.target)
        if (!this.attackable(e.team, n)) e.atkPhase = 0
        else if (e.atkT >= e.def.windup - 1e-9) {
          ;((e.atkPhase = 0), this.minionRelease(e, n))
          return
        } else return
      }
      this.minionRetarget(e)
      let r = this.get(e.target)
      if (r) {
        let n = this.edge(e, r)
        if (n <= e.def.range) {
          ;(this.face(e, r.x - e.x, r.y - e.y),
            e.atkCd <= 1e-9
              ? ((e.atkPhase = 1),
                (e.atkT = 0),
                (e.atkCd = 1 / e.def.attackSpeed),
                this.setMinionAnim(e, `attack`, !0))
              : (e.anim !== `attack` || this.tick - e.animStartTick > Math.round(0.6 / t)) &&
                this.setMinionAnim(e, `idle`))
          return
        }
        this.minionMove(e, r.x, r.y, n - e.def.range + 2)
        return
      }
      let i = e.path
      for (
        (this.tick + e.id) % 30 == 0 &&
        e.laneI < i.length &&
        (e.laneI = this.nearestLaneIndex(i, e.x, e.y, e.laneI - 6, e.laneI + 6) + 1);
        e.laneI < i.length && Math.hypot(i[e.laneI].x - e.x, i[e.laneI].y - e.y) < 36;
      )
        e.laneI++
      let a, o
      if (e.laneI < i.length) ((a = i[e.laneI].x), (o = i[e.laneI].y))
      else {
        let t = this.structures.find((t) => t.kind === `core` && t.team !== e.team)
        ;((a = t ? t.x : this.fountains[n(e.team)].x), (o = t ? t.y : this.fountains[n(e.team)].y))
      }
      this.minionMove(e, a, o, 1 / 0)
    }
    setMinionAnim(e, t, n = !1) {
      ;(e.anim !== t || n) && ((e.anim = t), (e.animStartTick = this.tick))
    }
    minionMove(e, t, n, r) {
      let i = t - e.x,
        a = n - e.y,
        o = Math.hypot(i, a)
      if (o < 1e-6) return
      let s = e.def.speed
      e.slowT > 0 && (s *= 1 - e.slowPct)
      let c = Math.min(o, s * this.dt, Math.max(0, r))
      c <= 0 ||
        ((e.x += (i / o) * c),
        (e.y += (a / o) * c),
        (e.movedDist = c),
        (e.walkDist += c),
        (e.moving = !0),
        this.face(e, i, a),
        this.setMinionAnim(e, `walk`))
    }
    minionRetarget(e) {
      let t = this.M,
        n = this.get(e.target)
      if (e.forceT > 0 && this.attackable(e.team, n)) return
      let r = !1
      if (n && this.attackable(e.team, n)) {
        let i = this.edge(e, n)
        r = h_(n) ? i <= t.minionLeash && (this.tick + e.id) % 15 != 0 : i <= t.minionAcquire + 120
      }
      r || (e.target < 0 && (this.tick + e.id) % 6 != 0) || (e.target = this.acquire(e))
    }
    acquire(e) {
      let t = this.M.minionAcquire,
        n = -1,
        r = 1 / 0,
        i = -1,
        a = 1 / 0
      if (
        (this.grid.query(e.x, e.y, t + 30, (o) => {
          if (o.neutral || o.team === e.team || o.dead || (h_(o) && !this.visibleTo(e.team, o))) return
          let s = this.edge(e, o)
          s > t || (h_(o) ? s < a && ((a = s), (i = o.id)) : s < r && ((r = s), (n = o.id)))
        }),
        n >= 0)
      )
        return n
      for (let i of this.structures) {
        if (!this.attackable(e.team, i)) continue
        let a = this.edge(e, i)
        a <= t && a < r && ((r = a), (n = i.id))
      }
      return n >= 0 ? n : i
    }
    minionScale() {
      return 1 + this.M.scalePct * Math.floor(this.time / this.M.scaleEvery)
    }
    minionVsStructures() {
      let e = this.M.minionVsStructures,
        t = Math.max(0, Math.min(1, (this.time - e.from) / Math.max(1, e.to - e.from)))
      return e.early + (e.late - e.early) * t
    }
    minionRelease(e, t) {
      let n = e.def,
        r = this.mine(t.id)
      this.gev(`minion.attack.${e.kind}`, e, e.team, r, { id: e.id, tgt: t.id })
      let i = e.dmg * (m_(t) ? n.vsStructures * this.minionVsStructures() : 1)
      if (n.shotSpeed > 0) {
        let r = this.id(),
          a = e.x + Math.cos(e.facing) * e.r,
          o = e.y + Math.sin(e.facing) * e.r
        this.shots.push({
          id: r,
          kind: e.kind === `siege` ? `siege` : `caster`,
          team: e.team,
          owner: e.id,
          target: t.id,
          x: a,
          y: o,
          px: a,
          py: o,
          fromX: a,
          fromY: o,
          tx: t.x,
          ty: t.y,
          speed: n.shotSpeed,
          dmg: i,
          dmgType: n.type,
          bornTick: this.tick,
          done: !1,
        })
      } else
        (this.dealDamage(e, t, i, n.type),
          this.gev(`minion.hit.${e.kind}`, t, e.team, r, { id: t.id, src: e.id }))
    }
    stepStructures() {
      let e = this.M,
        t = e.pylon,
        n = this.dt
      for (let r of this.structures) {
        if (!r.alive) {
          r.kind === `relay` &&
            r.respawnTick > 0 &&
            this.tick >= r.respawnTick &&
            ((r.alive = !0),
            (r.dead = !1),
            (r.hp = r.hpMax),
            (r.respawnTick = -1),
            (r.destroyedTick = -1),
            (r.fractureTicks = void 0),
            (r.hitBearing = void 0),
            (r.lastHurtTick = r.hurtEvTick = -99999))
          continue
        }
        if (
          (r.kind === `core` &&
            this.tick - r.lastHurtTick > Math.round(e.core.regenAfterSec / n) &&
            (r.hp = Math.min(r.hpMax, r.hp + e.core.regen * n)),
          r.kind !== `pylon`)
        )
          continue
        let i = this.get(r.target)
        if (!(i && i.team !== r.team && this.isAlive(i) && !m_(i) && this.edge(r, i) <= t.range)) {
          let e = this.pylonAcquire(r)
          e !== r.target && ((r.target = e), (r.chargeT = -1))
        }
        if (((r.cdT -= n), r.chargeT >= 0)) {
          if (((r.chargeT -= n), r.chargeT <= 1e-9)) {
            r.chargeT = -1
            let e = this.get(r.target)
            ;(e && this.isAlive(e) && this.pylonFire(r, e), (r.cdT = 1 / t.attackSpeed - t.charge))
          }
        } else if (r.target >= 0 && r.cdT <= 1e-9) {
          r.chargeT = t.charge
          let e = this.get(r.target)
          this.gev(`pylon.charge`, r, r.team, this.mine(e.id), {
            id: r.id,
            src: r.id,
            tgt: e.id,
            to: [e.x, e.y],
          })
        }
      }
      ;(this.tick % Math.max(1, Math.round(e.fountain.burnEvery / n)) === 0 && this.fountainBurn(),
        this.fountainHeal())
    }
    pylonAcquire(e) {
      let t = this.M.pylon.range,
        n = -1,
        r = 1 / 0,
        i = -1,
        a = 1 / 0
      return (
        this.grid.query(e.x, e.y, t + e.r + 30, (o) => {
          if (o.neutral || o.team === e.team || o.dead || (h_(o) && !this.visibleTo(e.team, o))) return
          let s = this.edge(e, o)
          if (s > t) return
          if (h_(o)) {
            s < a && ((a = s), (i = o.id))
            return
          }
          let c = s + (o.kind === `siege` || o.kind === `guardian` ? 0 : 1e5)
          c < r && ((r = c), (n = o.id))
        }),
        n >= 0 ? n : i
      )
    }
    pylonFire(e, t) {
      let n = this.M.pylon,
        r = n.damage
      h_(t)
        ? (e.streakTarget === t.id ? e.streak++ : ((e.streak = 0), (e.streakTarget = t.id)),
          (r *= 1 + Math.min(n.rampMax, n.rampPct * e.streak)))
        : ((e.streak = 0),
          (e.streakTarget = -1),
          (r = n.vsMinions * this.minionScale() * t.def.pylonTaken))
      let i = this.id()
      ;((e.shotTick = this.tick),
        this.shots.push({
          id: i,
          kind: `pylon`,
          team: e.team,
          owner: e.id,
          target: t.id,
          x: e.x,
          y: e.y,
          px: e.x,
          py: e.y,
          fromX: e.x,
          fromY: e.y,
          tx: t.x,
          ty: t.y,
          speed: n.shotSpeed,
          dmg: r,
          dmgType: `magic`,
          bornTick: this.tick,
          done: !1,
        }),
        this.gev(`pylon.shot`, e, e.team, this.mine(t.id), { id: e.id, tgt: t.id, to: [t.x, t.y] }))
    }
    fountainBurn() {
      let e = this.M.fountain
      for (let n of t) {
        let t = this.fountains[n]
        this.grid.query(t.x, t.y, e.radius + 30, (r) => {
          r.neutral ||
            r.team === n ||
            r.dead ||
            Math.hypot(r.x - t.x, r.y - t.y) > e.radius + r.r ||
            (this.gev(`fountain.burn`, r, n, this.mine(r.id), { id: r.id }),
            this.dealDamage(null, r, e.burn, `true`))
        })
      }
    }
    fountainHeal() {
      let e = this.M.fountain,
        t = this.dt
      for (let n of this.champions) {
        if (n.dead) continue
        let r = this.fountains[n.team]
        if (Math.hypot(n.x - r.x, n.y - r.y) > e.radius) continue
        let i = n.stats
        if (n.hp >= i.hpMax && n.mana >= i.manaMax) continue
        ;((n.hp = Math.min(i.hpMax, n.hp + i.hpMax * e.healPct * t)),
          (n.mana = Math.min(i.manaMax, n.mana + i.manaMax * e.healPct * t)))
        let a = this.lastRefill.get(n.id)
        ;(this.lastRefill.set(n.id, this.tick),
          (a === void 0 || this.tick - a > Math.round(1.4 / t)) &&
            this.gev(`fountain.heal`, n, n.team, n === this.champ, { id: n.id }))
      }
    }
    stepProjectiles() {
      let e = this.dt
      for (let t = this.projectiles.length - 1; t >= 0; t--) {
        let n = this.projectiles[t]
        if (n.returning) {
          let e = this.get(n.owner)
          if (!e || e.dead) {
            this.projectiles.splice(t, 1)
            continue
          }
          let r = Math.hypot(e.x - n.x, e.y - n.y) || 1e-4
          ;((n.dx = (e.x - n.x) / r), (n.dy = (e.y - n.y) / r), r < 32 && (n.max = n.traveled))
        }
        let r = Math.min(n.speed * e, n.max - n.traveled)
        if (
          n.champ === `kiri` &&
          (n.rebounds ?? 0) < 2 &&
          !this.field.isFree(n.x + n.dx * r, n.y + n.dy * r, 2)
        ) {
          let e = n.x + n.dx * r,
            t = n.y + n.dy * r,
            i = this.field.sample(e + 4, t) - this.field.sample(e - 4, t),
            a = this.field.sample(e, t + 4) - this.field.sample(e, t - 4),
            o = (2 * (i * n.dx + a * n.dy)) / (i * i + a * a || 1)
          o < 0 &&
            ((n.dx -= i * o),
            (n.dy -= a * o),
            (n.rebounds = (n.rebounds ?? 0) + 1),
            this.emit({
              type: `qEnd`,
              x: n.x,
              y: n.y,
              dx: n.dx,
              dy: n.dy,
              champ: n.champ,
              key: n.key,
              kind: `bounce`,
              owner: n.owner,
              id: n.id,
            }))
        }
        let i = n.x,
          a = n.y
        ;((n.x += n.dx * r), (n.y += n.dy * r), (n.traveled += r))
        let o = n.width / 2,
          s = (i + n.x) / 2,
          c = (a + n.y) / 2,
          l = []
        ;(this.grid.query(s, c, r / 2 + o + 36, (e) => {
          if ((!e.neutral && e.team === n.team) || e.dead || n.hit.includes(e.id)) return
          let t = e.x - i,
            s = e.y - a,
            c = t * n.dx + s * n.dy
          c < -e.r ||
            c > r + e.r ||
            (Math.abs(t * n.dy - s * n.dx) <= o + e.r && l.push({ u: e, along: c }))
        }),
          l.sort((e, t) => e.along - t.along || e.u.id - t.u.id))
        let u = this.get(n.owner),
          d = !1
        for (let e of l)
          if (
            (n.hit.push(e.u.id),
            (n.champ === `pip` && u) ||
              this.skillHit(
                u && h_(u) ? u : void 0,
                n.key,
                e.u,
                n.dmg *
                  (1 + (u?.def?.skills[n.key].effect.travel ?? 0) * Math.min(1, n.traveled / 800)),
                n.dmgType,
                n.slow,
                0,
              ),
            !n.pierce || (n.pierce === `lane` && (h_(e.u) || e.u.neutral)))
          ) {
            let t = Math.max(0, e.along - e.u.r * 0.5)
            ;((n.x = i + n.dx * t), (n.y = a + n.dy * t), (d = !0))
            break
          }
        if (d || n.traveled >= n.max - 1e-6) {
          if (n.champ === `vela` && !n.returning && u && !u.dead) {
            ;((n.returning = !0),
              (n.hit = []),
              (n.max = 1680),
              (n.traveled = 0),
              (n.dx *= -1),
              (n.dy *= -1),
              this.emit({
                type: `qEnd`,
                x: n.x,
                y: n.y,
                dx: n.dx,
                dy: n.dy,
                champ: n.champ,
                key: n.key,
                kind: `return`,
                owner: n.owner,
                id: n.id,
              }))
            continue
          }
          ;(n.champ === `pip` && u && this.areaHit(u, n.key, n.x, n.y, 91, n.dmg, n.dmgType, null, 0),
            this.emit({
              type: `qEnd`,
              x: n.x,
              y: n.y,
              id: n.id,
              dx: n.dx,
              dy: n.dy,
              owner: n.owner,
              champ: n.champ,
              key: n.key,
              kind: d ? `hit` : `end`,
            }),
            this.projectiles.splice(t, 1))
        }
      }
    }
    stepShots() {
      let e = this.dt,
        t = 0
      for (let n = 0; n < this.shots.length; n++) {
        let r = this.shots[n],
          i = this.get(r.target)
        i && this.isAlive(i) && ((r.tx = i.x), (r.ty = i.y))
        let a = r.tx - r.x,
          o = r.ty - r.y,
          s = Math.hypot(a, o),
          c = r.speed * e
        if (s - (i && this.isAlive(i) ? i.r * 0.6 : 0) <= c) {
          if (((r.x = r.tx), (r.y = r.ty), i && this.isAlive(i))) {
            let e = this.get(r.owner) ?? null
            ;(this.dealDamage(e, i, r.dmg, r.dmgType, e && h_(e) ? `A` : void 0),
              r.bonus &&
                this.isAlive(i) &&
                this.dealDamage(e, i, r.bonus.dmg, r.bonus.type, r.bonus.key),
              e && h_(e)
                ? this.gev(`attack.${e.champId}.hit`, i, r.team, this.mine(i.id, e.id), {
                    id: i.id,
                    src: e.id,
                  })
                : r.kind === `pylon`
                  ? this.gev(`pylon.hit`, i, r.team, this.mine(i.id), { id: i.id, src: r.owner })
                  : this.gev(`minion.hit.${r.kind}`, i, r.team, this.mine(i.id), {
                      id: i.id,
                      src: r.owner,
                    }))
          }
        } else ((r.x += (a / s) * c), (r.y += (o / s) * c), (this.shots[t++] = r))
      }
      this.shots.length = t
    }
    stepZones() {
      let e = this.dt
      for (let t = this.zones.length - 1; t >= 0; t--) {
        let n = this.zones[t]
        if (!(
          n.champ === `pip` &&
          n.key === `W` &&
          !n.erupted &&
          n.t + e >= n.delay - 1e-9 &&
          !this.champions.some(
            (e) => e.team !== n.team && !e.dead && Math.hypot(e.x - n.x, e.y - n.y) <= n.r + e.r,
          ) &&
          (this.tick - n.bornTick) * e < 12
        )) {
          if (((n.t += e), !n.erupted && n.t >= n.delay - 1e-9)) {
            ;((n.erupted = !0),
              this.emit({
                type: `wErupt`,
                x: n.x,
                y: n.y,
                id: n.id,
                owner: n.owner,
                champ: n.champ,
                key: n.key,
                r: n.r,
              }))
            let e = this.get(n.owner)
            if (
              (this.gev(`fire.${n.champ}.${n.key.toLowerCase()}`, n, n.team, this.mine(n.owner), {
                id: n.owner,
              }),
              e && h_(e))
            ) {
              let t = n.key === `W` ? (n.champ === `pip` ? 1 : n.champ === `orro` ? 0.85 : 0) : 0
              if (
                ((n.champ === `luma` ||
                  n.champ === 'rue' ||
                  [
                    'tess',
                    'ione',
                    'juna',
                    'zinnia',
                    'neve',
                    'meli',
                    'mara',
                    'elara',
                    'flor',
                    'anise',
                    'mallow',
                    'page',
                    'mimi',
                    'nila',
                    'berry',
                    'cleo',
                    'dove',
                    'thalia',
                  ].includes(n.champ)) &&
                n.key === `W`
                  ? this.healArea(e, n.x, n.y, n.r, n.dmg)
                  : this.areaHit(e, n.key, n.x, n.y, n.r, n.dmg, n.dmgType, n.slow, t),
                n.champ === `vela` || e.def.skills[n.key].effect.draw)
              )
                for (let t of this.champions) {
                  if (t.team === e.team || this.ccImmune(t)) continue
                  let r = Math.hypot(t.x - n.x, t.y - n.y)
                  if (!t.dead && r < n.r + t.r && r > 1 && !t.dash) {
                    let e = this.glideTarget(
                      t.x,
                      t.y,
                      (n.x - t.x) / r,
                      (n.y - t.y) / r,
                      r * (a[n.champ].skills[n.key].effect.draw ?? 0.8),
                      0,
                    )
                    this.displace(t, e, `pull`)
                  }
                }
            }
          }
          n.t >= n.delay + n.linger && this.zones.splice(t, 1)
        }
      }
    }
    stepBeams() {
      let e = this.dt
      for (let t = this.beams.length - 1; t >= 0; t--) {
        let n = this.beams[t],
          r = this.get(n.owner)
        r && ((n.ox = r.x), (n.oy = r.y))
        let i = n.dur / n.ticks
        for (; n.ticksDone < n.ticks && n.t >= n.ticksDone * i - 1e-9;)
          (n.ticksDone++, r && h_(r) && this.beamHit(r, n))
        ;((n.t += e), n.t >= n.dur - 1e-9 && this.beams.splice(t, 1))
      }
    }
    beamHit(e, t) {
      let n = t.width / 2,
        r = [],
        i = t.ox + t.dx * t.len * 0.5,
        a = t.oy + t.dy * t.len * 0.5
      ;(this.grid.query(i, a, t.len * 0.5 + n + 24, (e) => {
        if ((!e.neutral && e.team === t.team) || e.dead) return
        let i = e.x - t.ox,
          a = e.y - t.oy,
          o = i * t.dx + a * t.dy
        o < -e.r || o > t.len + e.r || (Math.abs(i * t.dy - a * t.dx) <= n + e.r && r.push(e))
      }),
        r.sort((e, t) => e.id - t.id))
      for (let n of r) this.skillHit(e, t.key, n, t.dmgPerTick, t.dmgType, null, 0)
    }
    separate() {
      if (this.squad) {
        for (let e = 0; e < this.champions.length; e++) {
          let t = this.champions[e]
          if (!(t.dead || t.dash))
            for (let n = e + 1; n < this.champions.length; n++) {
              let e = this.champions[n]
              if (e.dead || e.dash) continue
              let r = e.x - t.x,
                i = e.y - t.y,
                a = Math.hypot(r, i),
                o = t.r + e.r + 16 - a
              if (o <= 0) continue
              let s = Math.min(o * 0.5, 2.8),
                c = a < 1e-5 ? s : (r * s) / a,
                l = a < 1e-5 ? 0 : (i * s) / a
              ;(this.field.isFree(t.x - c, t.y - l, 10) && ((t.x -= c), (t.y -= l)),
                this.field.isFree(e.x + c, e.y + l, 10) && ((e.x += c), (e.y += l)))
            }
        }
        for (let e of this.champions) {
          if (
            !e.moving ||
            !e.goal ||
            e.pathI >= e.path.length ||
            (this.tick + e.id) % 12 ||
            Math.hypot(e.x - e.prevX, e.y - e.prevY) > e.movedDist * 0.4
          )
            continue
          let t = e.path[e.pathI + 1]
          if (t && this.field.los(e.x, e.y, t.x, t.y)) {
            e.pathI++
            continue
          }
          let n = e.path[e.pathI]
          this.field.los(e.x, e.y, n.x, n.y, this.field.R - 0.5) || this.repath(e)
        }
      }
      if (!this.minions.length) return
      this.grid.rebuild(this.units())
      let e = this.field
      for (let e of this.minions)
        e.dead ||
          this.grid.query(e.x, e.y, e.r + (this.squad ? 42 : 16), (t) => {
            if (t.neutral || t === e || t.dead) return
            let n = h_(t)
            if (!n && t.id < e.id) return
            let r = e.x - t.x,
              i = e.y - t.y,
              a = Math.hypot(r, i),
              o = this.squad ? (n ? 17 : 11.5) : 0,
              s = e.r + t.r + o
            if (a >= s) return
            if (a < 1e-6) {
              let t = (((e.id * 0x9e3779b1) >>> 0) / 4294967296) * Math.PI * 2
              ;((r = Math.cos(t)), (i = Math.sin(t)), (a = 1))
            } else ((r /= a), (i /= a))
            let c = Math.min(this.squad ? 3.4 : 1 / 0, (s - a) * 0.5)
            n
              ? ((e.x += r * c * 2), (e.y += i * c * 2))
              : ((e.x += r * c), (e.y += i * c), (t.x -= r * c), (t.y -= i * c))
          })
      for (let t of this.minions)
        if (!t.dead && e.sample(t.x, t.y) < t.r) {
          let n = e.pushOut(t.x, t.y, t.r)
          ;((t.x = n.x), (t.y = n.y))
        }
    }
    snapshot() {
      let e = this.champ
      return {
        tick: this.tick,
        time: this.time,
        pos: { x: e.x, y: e.y },
        facing: e.facing,
        dir: e.dir,
        anim: e.anim,
        moving: e.moving,
        goal: e.goal ? { ...e.goal } : null,
        path: e.path.slice(e.pathI > 0 ? e.pathI - 1 : 0).map((e) => ({ x: e.x, y: e.y })),
        cast: e.cast ? { key: e.cast.key, phase: e.cast.phase, t: e.cast.t } : null,
        dashing: !!e.dash,
        hasteT: e.hasteT,
        recallT: e.recallT,
        cooldowns: { ...e.cd },
        mana: e.mana,
        hp: e.hp,
        gold: e.gold,
        level: e.level,
        dead: e.dead,
        inWater: e.inWater,
        projectiles: this.projectiles.length,
        zones: this.zones.length,
        beams: this.beams.length,
        buffered: e.buffered ? e.buffered.cmd.key : null,
      }
    }
    digest() {
      let e = (e) => Math.round(e * 1e3) / 1e3,
        t = [this.tick, this.waveN, this.winner ?? `-`]
      for (let n of this.champions)
        t.push(n.id, e(n.x), e(n.y), e(n.hp), e(n.mana), e(n.gold), n.level, +!!n.dead)
      for (let n of this.minions) t.push(n.id, e(n.x), e(n.y), e(n.hp), n.target)
      for (let n of this.structures) t.push(n.id, e(n.hp), n.target)
      return t.join(`,`)
    }
  },
  v_ = 128,
  y_ = 3840 / v_,
  b_ = () => ({
    width: v_,
    height: v_,
    visible: new Uint8Array(16384),
    seen: new Uint8Array(16384),
    revision: 0,
  }),
  x_ = new WeakMap()
function S_(e) {
  let t = x_.get(e)
  if (t) return t
  let n = new Uint16Array(262144),
    r = 512 / 3840
  return (
    e.brush.forEach(({ poly: e }, t) => {
      if (e.length < 3) return
      let i = e.map((e) => e[0] * r),
        a = e.map((e) => e[1] * r),
        o = Math.max(0, Math.floor(Math.min(...i))),
        s = Math.min(512, Math.ceil(Math.max(...i))),
        c = Math.max(0, Math.floor(Math.min(...a))),
        l = Math.min(512, Math.ceil(Math.max(...a)))
      for (let e = c; e < l; e++)
        for (let r = o; r < s; r++) {
          let o = !1
          for (let t = 0, n = i.length - 1; t < i.length; n = t++)
            a[t] > e + 0.5 != a[n] > e + 0.5 &&
              r + 0.5 < ((i[n] - i[t]) * (e + 0.5 - a[t])) / (a[n] - a[t]) + i[t] &&
              (o = !o)
          o && (n[e * 512 + r] = t + 1)
        }
    }),
    x_.set(e, n),
    n
  )
}
function C_(e, t, n, r) {
  let i = t / y_ - 0.5,
    a = n / y_ - 0.5,
    o = r / y_,
    s = Math.max(0, Math.ceil(a - o)),
    c = Math.min(127, Math.floor(a + o))
  for (let t = s; t <= c; t++) {
    let n = Math.sqrt(Math.max(0, o * o - (a - t) ** 2))
    e.visible.fill(
      255,
      t * v_ + Math.max(0, Math.ceil(i - n)),
      t * v_ + Math.min(v_, Math.floor(i + n) + 1),
    )
  }
}
var w_ = class {
    map = { tide: b_(), ember: b_() }
    brush
    constructor(e) {
      this.brush = S_(e)
    }
    thicket(e) {
      return this.brush[Math.floor(e.y / 7.5) * 512 + Math.floor(e.x / 7.5)] || 0
    }
    lit(e, t) {
      return this.map[e].visible[Math.floor(t.y / y_) * v_ + Math.floor(t.x / y_)] > 0
    }
    rebuild(e, t) {
      for (let e of [this.map.tide, this.map.ember]) (e.visible.fill(0), e.revision++)
      for (let t of e.champions) t.dead || C_(this.map[t.team], t.x, t.y, 665)
      for (let t of e.minions) t.dead || C_(this.map[t.team], t.x, t.y, 395)
      for (let t of e.structures)
        t.alive && C_(this.map[t.team], t.x, t.y, t.kind === `pylon` ? 554 : 425)
      for (let e of t) C_(this.map[e.team], e.x, e.y, 545)
      for (let t of e.zones) t.champ === `rook` && t.erupted && C_(this.map[t.team], t.x, t.y, 370)
      for (let e of [this.map.tide, this.map.ember])
        for (let t = 0; t < 16384; t++) e.seen[t] |= e.visible[t]
    }
    detects(e, t, n, r) {
      if (`alive` in r || (!r.neutral && r.team === n)) return !0
      let i = r.kind === `champion`
      if (i && r.markT > 0) return !0
      if (!this.lit(n, r)) return !1
      if (!i) return !0
      let a = r.champId === `nix` && r.shieldT > 0,
        o = this.thicket(r)
      if (
        (!o && !a) ||
        (o &&
          !a &&
          ((r.cast && r.cast.phase !== `recovery`) || r.cd.A > 1 / r.stats.attackSpeed - 0.55))
      )
        return !0
      for (let t of e.champions)
        if (
          t.team === n &&
          !t.dead &&
          ((t.x - r.x) ** 2 + (t.y - r.y) ** 2 < 148 ** 2 || (!a && this.thicket(t) === o))
        )
          return !0
      for (let e of t)
        if (e.team === n && (e.x - r.x) ** 2 + (e.y - r.y) ** 2 < (a ? 205 : 410) ** 2) return !0
      return e.structures.some(
        (e) =>
          e.team === n &&
          e.kind === `pylon` &&
          e.alive &&
          (e.x - r.x) ** 2 + (e.y - r.y) ** 2 < 465 ** 2,
      )
    }
  },
  T_ = { tide: [282.8, 3557.2], ember: [3557.2, 282.8] },
  E_ = {
    top: [
      [406, 3278],
      [336.5, 3206.2],
      [278.1, 3125.1],
      [222, 3043.5],
      [241.7, 2950.7],
      [318.7, 2888.5],
      [359.1, 2805.5],
      [362.4, 2705.6],
      [362.6, 2605.7],
      [348.7, 2506.7],
      [333.1, 2407.9],
      [331.8, 2308.1],
      [339.8, 2208.4],
      [341.4, 2108.4],
      [340.2, 2008.5],
      [349.1, 1908.9],
      [364.9, 1810.2],
      [371.7, 1710.6],
      [363.1, 1611],
      [353.3, 1511.5],
      [351.6, 1411.6],
      [349.9, 1311.7],
      [338.3, 1212.4],
      [327.6, 1113],
      [333.9, 1013.4],
      [348.5, 914.5],
      [350.4, 814.6],
      [355.6, 714.9],
      [381.8, 618.7],
      [429.4, 531],
      [496.3, 457.1],
      [578.6, 400.7],
      [671.4, 364.1],
      [770.2, 350.5],
      [870.1, 354.1],
      [969.3, 366],
      [1069, 362.1],
      [1167.5, 344.9],
      [1267, 336],
      [1366.9, 338.7],
      [1466.9, 339.7],
      [1566.8, 334.9],
      [1666.6, 337.5],
      [1765.4, 352.7],
      [1864.4, 366.3],
      [1964.3, 364.9],
      [2063.8, 356.1],
      [2163.8, 357.8],
      [2263.7, 359.8],
      [2363.1, 349.2],
      [2461.8, 333.1],
      [2561.5, 327],
      [2661.1, 334.2],
      [2760.6, 343.8],
      [2857.8, 334.1],
      [2923.5, 260.1],
      [3008.1, 212.1],
      [3096.4, 249.5],
      [3173.8, 312.7],
      [3249.6, 377.6],
      [3278, 406],
    ],
    mid: [
      [598, 3302],
      [686.3, 3255.9],
      [733.6, 3171.3],
      [779, 3086.1],
      [854.7, 3020.8],
      [921.6, 2946.6],
      [983.6, 2868.1],
      [1044.1, 2788.5],
      [1105.6, 2709.6],
      [1172.9, 2635.7],
      [1243.6, 2565],
      [1316.7, 2496.7],
      [1389.7, 2428.4],
      [1461.5, 2358.8],
      [1530.2, 2286.1],
      [1597.9, 2212.6],
      [1666.6, 2139.9],
      [1738.1, 2070],
      [1813.6, 2004.5],
      [1891.6, 1941.9],
      [1970.6, 1880.5],
      [2048, 1817.2],
      [2122.5, 1750.6],
      [2192.9, 1679.6],
      [2261.2, 1606.6],
      [2328.9, 1533],
      [2398.7, 1461.4],
      [2471, 1392.3],
      [2543.9, 1323.9],
      [2616.6, 1255.2],
      [2686.5, 1183.7],
      [2752, 1108.2],
      [2813.2, 1029.1],
      [2873.8, 949.6],
      [2936.4, 871.7],
      [3006.4, 800.4],
      [3081, 734.1],
      [3113.4, 641.3],
      [3177.1, 568.5],
      [3242, 538],
    ],
    bot: [
      [562, 3434],
      [634.4, 3502.9],
      [714, 3563.4],
      [793, 3622.9],
      [886.6, 3606.6],
      [953.7, 3533.2],
      [1039.3, 3495.1],
      [1139.1, 3500.7],
      [1238.5, 3511.2],
      [1338.4, 3511.2],
      [1437.3, 3497.2],
      [1536.3, 3483],
      [1636.1, 3480.3],
      [1736, 3484.1],
      [1835.8, 3479.3],
      [1935.5, 3472.3],
      [2035.1, 3480.5],
      [2133.6, 3497.5],
      [2233.1, 3505.9],
      [2333, 3501.8],
      [2433, 3500.2],
      [2532.9, 3503.5],
      [2632.8, 3500.5],
      [2731.5, 3484.6],
      [2830.6, 3472.6],
      [2930.1, 3481.5],
      [3029.7, 3489.6],
      [3129.4, 3484],
      [3225.2, 3456.6],
      [3312.2, 3407.8],
      [3385.6, 3340.3],
      [3441.3, 3257.6],
      [3476.7, 3164.4],
      [3489.7, 3065.5],
      [3489.8, 2965.5],
      [3499.5, 2866.2],
      [3512.3, 2767.1],
      [3507.4, 2667.4],
      [3494.2, 2568.3],
      [3488, 2468.5],
      [3488.2, 2368.5],
      [3481.7, 2268.8],
      [3470.5, 2169.4],
      [3470.1, 2069.6],
      [3484.7, 1970.7],
      [3497.9, 1871.6],
      [3499.7, 1771.7],
      [3498.4, 1671.7],
      [3505.3, 1571.9],
      [3509.5, 1472.1],
      [3498.4, 1372.8],
      [3481.7, 1274.2],
      [3476.4, 1174.5],
      [3479.8, 1074.6],
      [3492.3, 977.7],
      [3571, 918.6],
      [3621.8, 835.4],
      [3587.8, 745.5],
      [3528.1, 665.5],
      [3462.4, 590.4],
      [3434, 562],
    ],
  },
  D_ = [
    { id: `tide_core`, type: `core`, team: `tide`, lane: `base`, pos: [495, 3345] },
    { id: `tide_pylon_core_top`, type: `pylon`, team: `tide`, lane: `base`, pos: [480.8, 3147] },
    { id: `tide_pylon_core_bot`, type: `pylon`, team: `tide`, lane: `base`, pos: [693, 3359.2] },
    { id: `tide_relay_top`, type: `relay`, team: `tide`, lane: `top`, pos: [353, 2988.1] },
    { id: `tide_relay_mid`, type: `relay`, team: `tide`, lane: `mid`, pos: [651.9, 3189] },
    { id: `tide_relay_bot`, type: `relay`, team: `tide`, lane: `bot`, pos: [852, 3489.5] },
    { id: `tide_pylon_top_outer`, type: `pylon`, team: `tide`, lane: `top`, pos: [424.4, 1399.8] },
    { id: `tide_pylon_top_inner`, type: `pylon`, team: `tide`, lane: `top`, pos: [414, 2059.7] },
    { id: `tide_pylon_top_gate`, type: `pylon`, team: `tide`, lane: `top`, pos: [436, 2639.4] },
    { id: `tide_pylon_bot_outer`, type: `pylon`, team: `tide`, lane: `bot`, pos: [2443.6, 3427.5] },
    { id: `tide_pylon_bot_inner`, type: `pylon`, team: `tide`, lane: `bot`, pos: [1775.1, 3409.1] },
    { id: `tide_pylon_bot_gate`, type: `pylon`, team: `tide`, lane: `bot`, pos: [1207.7, 3432] },
    { id: `tide_pylon_mid_outer`, type: `pylon`, team: `tide`, lane: `mid`, pos: [1420.8, 2296] },
    { id: `tide_pylon_mid_inner`, type: `pylon`, team: `tide`, lane: `mid`, pos: [1177.6, 2739.9] },
    { id: `tide_pylon_mid_gate`, type: `pylon`, team: `tide`, lane: `mid`, pos: [845.2, 2922.8] },
    { id: `ember_core`, type: `core`, team: `ember`, lane: `base`, pos: [3345, 495] },
    { id: `ember_pylon_core_bot`, type: `pylon`, team: `ember`, lane: `base`, pos: [3359.2, 693] },
    { id: `ember_pylon_core_top`, type: `pylon`, team: `ember`, lane: `base`, pos: [3147, 480.8] },
    { id: `ember_relay_bot`, type: `relay`, team: `ember`, lane: `bot`, pos: [3487, 851.9] },
    { id: `ember_relay_mid`, type: `relay`, team: `ember`, lane: `mid`, pos: [3188.1, 651] },
    { id: `ember_relay_top`, type: `relay`, team: `ember`, lane: `top`, pos: [2988, 350.5] },
    { id: `ember_pylon_bot_outer`, type: `pylon`, team: `ember`, lane: `bot`, pos: [3415.6, 2440.2] },
    { id: `ember_pylon_bot_inner`, type: `pylon`, team: `ember`, lane: `bot`, pos: [3426, 1780.3] },
    { id: `ember_pylon_bot_gate`, type: `pylon`, team: `ember`, lane: `bot`, pos: [3404, 1200.6] },
    { id: `ember_pylon_top_outer`, type: `pylon`, team: `ember`, lane: `top`, pos: [1396.4, 412.5] },
    { id: `ember_pylon_top_inner`, type: `pylon`, team: `ember`, lane: `top`, pos: [2064.9, 430.9] },
    { id: `ember_pylon_top_gate`, type: `pylon`, team: `ember`, lane: `top`, pos: [2632.3, 408] },
    { id: `ember_pylon_mid_outer`, type: `pylon`, team: `ember`, lane: `mid`, pos: [2419.2, 1544] },
    { id: `ember_pylon_mid_inner`, type: `pylon`, team: `ember`, lane: `mid`, pos: [2662.4, 1100.1] },
    { id: `ember_pylon_mid_gate`, type: `pylon`, team: `ember`, lane: `mid`, pos: [2994.8, 917.2] },
  ],
  O_ = class {
    id
    xs
    ys
    cum
    length
    constructor(e, t) {
      this.id = e
      let n = t.length
      ;((this.xs = new Float64Array(n)),
        (this.ys = new Float64Array(n)),
        (this.cum = new Float64Array(n)))
      for (let e = 0; e < n; e++)
        ((this.xs[e] = t[e][0]),
          (this.ys[e] = t[e][1]),
          e > 0 &&
            (this.cum[e] =
              this.cum[e - 1] + Math.hypot(this.xs[e] - this.xs[e - 1], this.ys[e] - this.ys[e - 1])))
      this.length = this.cum[n - 1]
    }
    project(e, t) {
      let n = 1 / 0,
        r = 0,
        i = this.xs.length
      for (let a = 1; a < i; a++) {
        let i = this.xs[a - 1],
          o = this.ys[a - 1],
          s = this.xs[a] - i,
          c = this.ys[a] - o,
          l = s * s + c * c,
          u = l > 0 ? ((e - i) * s + (t - o) * c) / l : 0
        u = u < 0 ? 0 : u > 1 ? 1 : u
        let d = i + s * u - e,
          f = o + c * u - t,
          p = d * d + f * f
        p < n && ((n = p), (r = this.cum[a - 1] + Math.sqrt(l) * u))
      }
      return { s: r, off: Math.sqrt(n) }
    }
    at(e) {
      let t = this.xs.length
      if (e <= 0) return { x: this.xs[0], y: this.ys[0] }
      if (e >= this.length) return { x: this.xs[t - 1], y: this.ys[t - 1] }
      let n = 0,
        r = t - 1
      for (; r - n > 1;) {
        let t = (n + r) >> 1
        this.cum[t] <= e ? (n = t) : (r = t)
      }
      let i = this.cum[r] - this.cum[n],
        a = i > 0 ? (e - this.cum[n]) / i : 0
      return {
        x: this.xs[n] + (this.xs[r] - this.xs[n]) * a,
        y: this.ys[n] + (this.ys[r] - this.ys[n]) * a,
      }
    }
    tangent(e) {
      let t = this.at(e - 40),
        n = this.at(e + 40),
        r = n.x - t.x,
        i = n.y - t.y,
        a = Math.hypot(r, i) || 1
      return { x: r / a, y: i / a }
    }
    prog(e, t) {
      return e === `tide` ? t : this.length - t
    }
    sFromProg(e, t) {
      return e === `tide` ? t : this.length - t
    }
    atProg(e, t) {
      return this.at(this.sFromProg(e, t))
    }
  },
  k_ = { top: new O_(`top`, E_.top), mid: new O_(`mid`, E_.mid), bot: new O_(`bot`, E_.bot) },
  A_ = { outer: 0, inner: 1, gate: 2 }
function j_(e, t) {
  if (t === `relay`) return 3
  if (t === `core`) return 5
  if (e.includes(`_core_`)) return 4
  let n = /_(outer|inner|gate)$/.exec(e)
  return n ? A_[n[1]] : 0
}
;(D_.map((e) => {
  let t = e.lane === `base` ? k_.mid : k_[e.lane]
  return { ...e, s: t.project(e.pos[0], e.pos[1]).s, order: j_(e.id, e.type) }
}),
  T_.tide[0],
  T_.tide[1],
  T_.ember[0],
  T_.ember[1])
var M_ = (e, t) => Math.hypot(t.x - e.x, t.y - e.y),
  N_ = (e) => e.hp / e.stats.hpMax,
  P_ = {
    mage: [`dawn_charm`, `sun_lens`, `quickstep`, `keen_shard`, `swift_band`, `sun_lens`],
    bruiser: [`quickstep`, `ember_plate`, `long_edge`, `tide_veil`, `swift_band`, `keen_shard`],
    support: [`dawn_charm`, `heartstone`, `quickstep`, `sun_lens`, `tide_veil`, `swift_band`],
    guard: [`quickstep`, `heartstone`, `ember_plate`, `tide_veil`, `swift_band`, `sun_lens`],
    marks: [`quickstep`, `long_edge`, `swift_band`, `long_edge`, `keen_shard`, `tide_veil`],
    diver: [`quickstep`, `long_edge`, `keen_shard`, `swift_band`, `heartstone`, `long_edge`],
  },
  F_ = {
    easy: { reaction: 0.39, error: 66, lead: 0.31, dodge: 0.12, bravery: 0.84, use: 0.48 },
    normal: { reaction: 0.223, error: 35, lead: 0.64, dodge: 0.46, bravery: 1, use: 0.79 },
    hard: { reaction: 0.149, error: 14, lead: 0.86, dodge: 0.82, bravery: 1.08, use: 0.96 },
  },
  I_ = {
    sola: `mage`,
    vesk: `bruiser`,
    kiri: `diver`,
    orro: `guard`,
    vela: `mage`,
    pip: `marks`,
    rook: `marks`,
    ossa: `guard`,
    luma: `support`,
    nix: `diver`,
    tor: 'bruiser',
    brin: 'guard',
    senn: 'mage',
    eira: 'mage',
    tarn: 'diver',
    ibis: 'diver',
    fen: 'marks',
    quin: 'marks',
    muir: 'guard',
    rue: 'support',
    arlo: 'bruiser',
    nera: 'guard',
    lyra: 'mage',
    elio: 'mage',
    kest: 'diver',
    zuri: 'diver',
    coda: 'marks',
    wynn: 'marks',
    paz: 'guard',
    tess: 'support',
    ...Object.fromEntries(s.filter((id) => a[id].atlas).map((id) => [id, a[id].atlas.style])),
  },
  L_ = [`R`, `Q`, `W`, `E`],
  R_ = [`R`, `W`, `Q`, `E`],
  z_ = [`R`, `Q`, `E`, `W`],
  B_ = (e, t, n) => {
    let r = n / (M_(e, t) || 1)
    return { x: e.x + (t.x - e.x) * r, y: e.y + (t.y - e.y) * r }
  },
  V_ = class {
    s
    c
    role
    prng
    p
    next = 0
    lane
    side
    goalTime = 0
    returning = !1
    hunting = null
    roamUntil = 0
    retreatUntil = 0
    retreatPoint = null
    reconsider = 0
    nextPing = 0
    orderUntil = 0
    waitingSince = -1
    lastSurvey = -1
    forwardUntil = 0
    forwardLane = null
    style
    route
    wardPoint
    constructor(e, t, n, r) {
      ;((this.s = e),
        (this.c = t),
        (this.prng = re(r)),
        (this.p = F_[n]),
        (this.role = e.slot(t)),
        (this.lane = o(this.role)),
        (this.side = t.team === `tide` ? 1 : -1),
        (this.next = this.prng.int(8)),
        (this.style = I_[t.champId]),
        (this.route = this.prng.range(0, 30)),
        (this.wardPoint = k_[this.lane].atProg(t.team, k_[this.lane].length * 0.46)))
    }
    cast(e, t = this.c) {
      return this.s.canCast(e, this.c)
        ? (this.c.cmds.push({ t: `cast`, key: e, x: t.x, y: t.y }), !0)
        : !1
    }
    move(e, t = !1) {
      let { s: n, c: r } = this
      ;(!t && (n.time < this.orderUntil || (r.cast?.key === `A` && r.cast.phase === `windup`))) ||
        (r.goal && M_(e, r.goal) < 52 && r.order.k === `move`) ||
        (M_(r, e) < 31 && r.order.k === `none`) ||
        (r.cmds.push({ t: `move`, x: e.x, y: e.y }), (this.orderUntil = n.time + 0.23))
    }
    attack(e) {
      let t = this.c
      ;(t.order.k !== `attack` || t.order.target !== e.id) && t.cmds.push({ t: `attack`, target: e.id })
    }
    spend() {
      let { c: e, s: t } = this
      if (e.skillPoints > 0) {
        let n = this.role === `support` ? R_ : this.role === `jungle` ? z_ : L_,
          r = n.find((n) => !e.ranks[n] && t.canRank(e, n)) ?? n.find((n) => t.canRank(e, n))
        r && e.cmds.push({ t: `rank`, key: r })
      }
      if (t.inShop(e)) {
        let t = P_[this.style][e.items.indexOf(null)]
        t && e.gold >= nn.get(t).cost && e.cmds.push({ t: `buy`, item: t })
      }
    }
    danger(e, t, n = 0) {
      let { c: r, s: i } = this
      for (let a of t) {
        if (M_(e, a) > a.r + r.r + i.M.pylon.range + n) continue
        let t = i.get(a.target)
        if (!t || t.dead || t === r || t.hp < 92) return a
      }
      return null
    }
    evade() {
      let { s: e, c: t, p: n, prng: r } = this
      if (r.next() >= n.dodge || t.rootT > 0) return !1
      for (let n of e.zones) {
        if (
          n.erupted ||
          n.team === t.team ||
          M_(t, n) > n.r + 17 ||
          ((n.champ === `luma` ||
            n.champ === 'rue' ||
            [
              'tess',
              'ione',
              'juna',
              'zinnia',
              'neve',
              'meli',
              'mara',
              'elara',
              'flor',
              'anise',
              'mallow',
              'page',
              'mimi',
              'nila',
              'berry',
              'cleo',
              'dove',
              'thalia',
            ].includes(n.champ)) &&
            n.key === `W`)
        )
          continue
        let e = B_(t, n, -(n.r + 78))
        return (
          (n.delay - n.t < 0.32 && t.def.skills.E.effect.kind === `dash` && this.cast(`E`, e)) ||
            this.move(e, !0),
          !0
        )
      }
      for (let n of e.champions) {
        if (
          n.team === t.team ||
          n.dead ||
          !n.cast ||
          n.cast.key !== `R` ||
          n.cast.phase !== `windup` ||
          !e.visibleTo(t.team, n)
        )
          continue
        let r = n.def.skills.R.effect
        if (r.kind !== `beam`) continue
        let { dx: i, dy: a } = n.cast,
          o = t.x - n.x,
          s = t.y - n.y,
          c = i * s - a * o
        if (i * o + a * s < 0 || M_(t, n) > r.length || Math.abs(c) > r.width / 2 + 15) continue
        let l = (Math.sign(c) || 1) * (r.width * 0.5 + 115),
          u = { x: t.x - a * l, y: t.y + i * l }
        return ((t.def.skills.E.effect.kind === `dash` && this.cast(`E`, u)) || this.move(u, !0), !0)
      }
      return !1
    }
    utility(e, t) {
      let n = this.c,
        r = this.s,
        i = t ? M_(n, t) : 1 / 0,
        a = e.filter((e) => M_(e, n) < 580).sort((e, t) => N_(e) - N_(t)),
        o = a[0]
      if (n.champId === `luma` || n.def.skills.R.effect.heal) {
        let e = a.filter((e) => N_(e) < 0.62 && M_(n, e) < n.def.skills.R.effect.radius - 18)
        if (
          ((e.length >= 2 || e.some((e) => N_(e) < 0.32)) && this.cast(`R`, n)) ||
          (o && N_(o) < 0.8 && this.cast(`W`, o))
        )
          return !0
      }
      if (
        n.def.skills.W.effect.kind === `shield` &&
        ((i < 375 && (N_(n) < 0.82 || t?.cast || i < 207)) ||
          ((n.champId === `ossa` || n.def.skills.W.effect.mend) &&
            o &&
            N_(o) < 0.74 &&
            M_(o, n) < 225) ||
          (n.champId === `nix` && i < 635 && i > 410)) &&
        this.cast(`W`)
      )
        return !0
      if (r.time > this.nextPing && r.time > 14 && (!t || i > 306)) {
        let e = M_(n, this.wardPoint)
        if (e < 500 || this.role === `jungle` || r.time > 60) {
          let t = e < 500 ? this.wardPoint : B_(n, { x: 1920, y: 1920 }, 270)
          ;(r.beacons.some((e) => e.team === n.team && M_(t, e) < 325) || r.placeBeacon(n, t.x, t.y),
            (this.nextPing = r.time + this.prng.range(16, 28)))
        }
      }
      return !1
    }
    ability(e, t, n, r, i = !1) {
      let { c: a, s: o, p: s, prng: c } = this,
        l = e.kind === `champion`,
        u = !!e.neutral,
        d = M_(a, e),
        f = a.def.family ?? a.champId
      if (!n && l && d > 570) return !1
      let p
      if (
        ((p = l
          ? f === `rook` || f === `vela` || f === `orro`
            ? [`W`, `R`, `Q`, `E`]
            : f === `luma`
              ? [`E`, `Q`]
              : f === `nix` && N_(e) > 0.42
                ? [`Q`, `E`, `R`]
                : [`R`, `E`, `Q`, `W`]
          : i
            ? [`Q`, `W`, `E`, `R`]
            : u
              ? [`Q`, `E`]
              : [`Q`, `W`]),
        l && c.next() > s.use)
      )
        return !1
      for (let m of p) {
        if (!o.canCast(m, a) || (f === `luma` && (m === `W` || m === `R`))) continue
        let p = a.def.skills[m],
          h = p.effect
        if ((!l && !u && a.mana < a.stats.manaMax * 0.31) || h.kind === `shield`) continue
        let g = h.kind === `zone` || h.kind === `circle` ? h.radius : 0
        if (h.kind === `dash`) {
          if (
            (!h.land && !h.empower) ||
            (m === `R` && (!l || d < 235)) ||
            d > h.distance + (h.land ? h.land.radius * 0.62 : 0) ||
            (d < 138 && !h.land) ||
            !n ||
            this.danger(e, r, 35) ||
            (!h.toPoint &&
              (d < h.distance - a.stats.range ||
                (l && N_(e) > 0.42) ||
                this.danger(B_(a, e, h.distance), r, 35))) ||
            (f === `vela` && N_(a) < 0.7) ||
            f === `pip` ||
            f === `rook`
          )
            continue
        } else if (h.kind === `beam`) {
          if (
            d > h.length * 0.86 ||
            (!i && !l) ||
            (d < 115 && h.length > 500) ||
            (!i && l && N_(e) > 0.79 && t < 2 && h.length > 1150)
          )
            continue
        } else if (h.kind === `bolt`) {
          if (d > h.range * 0.96 || (!l && !u && t < 2 && e.hp < 100)) continue
        } else if (h.kind === `circle`) {
          if (Math.abs(d - h.ahead) > h.radius * 0.89) continue
        } else if (h.kind === `zone` && (d > h.range + g * 0.27 || (!l && !u && t < 2))) continue
        let _ = p.windup + (h.kind === `zone` ? h.delay : h.kind === `bolt` ? d / h.speed : 0),
          v = e.stunT > 0 ? 0 : s.lead * Math.min(0.72, _),
          y = (l ? s.error : 8) * oe(d / 530, 0.23, 1.14),
          b = e.x + oe((e.x - e.prevX) / o.dt, -205, 205) * v + c.range(-y, y),
          x = e.y + oe((e.y - e.prevY) / o.dt, -205, 205) * v + c.range(-y, y)
        if (this.cast(m, { x: b, y: x })) return !0
      }
      return !1
    }
    jungle(e, t) {
      let { s: n, c: r } = this
      if (
        (e && M_(r, e) < 410) ||
        (this.hunting?.unit.dead &&
          ((this.hunting = null), (this.roamUntil = n.time + this.prng.range(4, 13))),
        !this.hunting && n.time < this.roamUntil)
      )
        return !1
      if (!this.hunting) {
        let e = n.camps.filter(
          (e) => !e.unit.dead && e.side === r.team && (!e.major || (r.level >= 9 && N_(r) > 0.84)),
        )
        ;(e.sort((e, t) => M_(e, r) - M_(t, r) - (Number(e.major) - Number(t.major)) * 310),
          (this.hunting = e[0] ?? null))
      }
      let i = this.hunting
      if (!i || (n.time > 280 && M_(r, i) > 810)) return !1
      let a = i.unit,
        o = M_(a, r)
      return (
        o > 420 || !n.visibleTo(r.team, a)
          ? (o > 917 && r.mana > 100 && this.cast(`F`), this.move(a))
          : this.ability(a, 1, !0, t, i.major) ||
            (r.def.skills.W.effect.kind === `shield` && o < 180 && N_(r) < 0.8 && this.cast(`W`),
            this.attack(a)),
        !0
      )
    }
    rotate() {
      let { s: e, c: t } = this,
        r = n(t.team),
        i = [`top`, `mid`, `bot`],
        a = o(this.role),
        s = (t) =>
          i
            .map((n) => ({
              lane: n,
              score: e.structures
                .filter((e) => e.team === t && e.lane === n && e.alive)
                .reduce((e, t) => e + t.hp / t.hpMax, 0),
            }))
            .sort((e, t) => e.score - t.score),
        c = s(t.team)[0],
        l = s(r)[0],
        u = a
      if (this.role === `jungle`) {
        let n = e.champions.filter((n) => n.team === r && !n.dead && e.visibleTo(t.team, n))
        n.sort((e, n) => N_(e) - N_(n) + 38e-5 * (M_(t, e) - M_(t, n)))
        let a = n[0]
        u = a
          ? i.slice().sort((e, t) => k_[e].project(a.x, a.y).off - k_[t].project(a.x, a.y).off)[0]
          : l.lane
      }
      ;(e.time > 100 &&
      c.score < 1.8 &&
      e.minions.some((e) => e.team === r && !e.dead && e.lane === c.lane && M_(e, t.home) < 1187)
        ? (u = c.lane)
        : e.time > 145 + this.route &&
          (l.score < 2.45 || e.time > 305) &&
          (this.role !== `top` || l.score < 1 || e.time > 437) &&
          (u = l.lane),
        (this.lane = u),
        (this.reconsider = e.time + this.prng.range(6, 10)))
    }
    lanePlay(e, t, n) {
      let { s: r, c: i } = this,
        a = k_[this.lane],
        o = a.project(i.x, i.y),
        s = a.prog(i.team, o.s),
        c = 0
      for (let e of r.minions)
        !e.dead && e.team === i.team && e.lane === this.lane && (c = Math.max(c, e.laneI * 40))
      let l = e ? a.project(e.x, e.y) : null,
        u = e?.kind === `pylon`,
        d = l ? a.prog(i.team, l.s) - 530 : a.length + 380,
        f = d + (e && !u ? 436 : 0),
        p = Math.min(d, Math.max(a.length * 0.45, c + 100))
      ;((r.time - this.lastSurvey < 0.8 && this.forwardLane === this.lane) ||
        ((this.waitingSince = -1), (this.forwardUntil = 0)),
        (this.forwardLane = this.lane),
        (this.lastSurvey = r.time))
      let m = t >= 2,
        h = this.style === `guard` || this.style === `bruiser` || this.style === `diver`,
        g = m ? N_(i) > 0.53 : N_(i) > 0.74 && (h || i.cd.D <= 0)
      ;(g && !n && !i.moving && Math.abs(s - p) < 103 && o.off < 156 && f - p > 129
        ? (this.waitingSince < 0 && (this.waitingSince = r.time),
          r.time - this.waitingSince > (m ? 3.65 : 5.12) &&
            (this.forwardUntil = r.time + (m ? 8.5 : 6.8)))
        : (this.waitingSince = -1),
        (n || !g) && (this.forwardUntil = 0))
      let _ = r.time < this.forwardUntil,
        v = _ ? f : p
      if ((d > a.length || (_ && !u)) && e && M_(e, i) < 1042 && !n) {
        this.move(e)
        return
      }
      if (s > v + 110 && o.off < 485) {
        this.move(a.atProg(i.team, Math.max(0, v - 69)))
        return
      }
      let y = Math.min(v, s + (o.off > 640 ? 170 : 585)),
        b = a.tangent(a.sFromProg(i.team, y)),
        x =
          (this.role === `support`
            ? -56
            : this.role === `carry`
              ? 27
              : this.role === `jungle`
                ? 47
                : 0) * this.side,
        S = a.atProg(i.team, y)
      ;((S.x -= b.y * x),
        (S.y += b.x * x),
        M_(i, S) > 42 ? this.move(S) : i.order.k === `attack` && i.cmds.push({ t: `stop` }))
    }
    tick() {
      if (this.s.tick < this.next) return
      let { s: e, c: t, p: r, prng: i } = this
      if (
        ((this.next = e.tick + Math.max(5, Math.floor((r.reaction * i.range(0.79, 1.21)) / e.dt))),
        this.spend(),
        t.dead)
      ) {
        ;((this.returning = !1),
          (this.hunting = null),
          (this.retreatUntil = 0),
          (this.retreatPoint = null))
        return
      }
      if (
        t.stunT > 0 ||
        t.dash ||
        t.recallT >= 0 ||
        (t.cast && t.cast.phase !== `recovery`) ||
        t.landT > 0
      )
        return
      e.time > this.reconsider && this.rotate()
      let a = t.team,
        o = n(a),
        s = N_(t),
        c = e.champions.filter((e) => e.team === a && !e.dead),
        l = e.champions.filter((n) => n.team === o && !n.dead && M_(t, n) < 988 && e.visibleTo(a, n))
      l.sort((e, n) => M_(t, e) - M_(t, n) + 155 * (N_(e) - N_(n)))
      let u = l[0],
        d = e.structures.filter((e) => e.team === o && e.alive && e.kind !== `fountain`),
        f = d.filter((e) => e.kind === `pylon`),
        p = this.danger(t, f, 17),
        m = d.filter(
          (n) => e.damageable(n) && (n.lane === this.lane || n.lane === null || M_(t, n) < 538),
        )
      m.sort((e, n) => M_(e, t) - M_(n, t))
      let h = m[0],
        g = c.filter((e) => M_(t, e) < 650).length,
        _ = l.filter((e) => M_(t, e) < 524).length,
        v = !!u && M_(u, t) < 534
      if (
        (e.inShop(t) && ((this.returning = !1), s < 0.87 || t.mana < t.stats.manaMax * 0.62)) ||
        this.utility(c, u) ||
        this.evade()
      )
        return
      if (
        ((s < 0.19 / r.bravery ||
          (s < 0.34 && _ > g) ||
          (!v && e.time > 40 && t.items.includes(null) && t.gold > 1630 && M_(t, t.home) > 1300)) &&
          ((this.returning = !0), (this.hunting = null)),
        e.time >= this.retreatUntil && (this.retreatPoint = null),
        ((p && (!h || h.hp > t.stats.attack * 1.08 || h !== p)) || (_ > g + 1 && s < 0.64)) &&
          (this.retreatUntil = e.time + 1.05),
        this.returning || e.time < this.retreatUntil)
      ) {
        let n = e.fountains[t.team],
          r = !v && !p && e.tick - t.lastHurtTick > 75 && M_(t, n) > 1043
        if (this.returning && r && this.cast(`B`)) return
        p ? (this.retreatPoint = B_(t, p, -420)) : v && (this.retreatPoint = B_(t, u, -415))
        let i = this.retreatPoint ?? n
        if (v || p) {
          if (
            (s < 0.44 && t.def.skills.E.effect.kind === `dash` && this.cast(`E`, i)) ||
            (s < 0.24 && this.cast(`D`, i))
          )
            return
          e.canCast(`F`, t) && this.cast(`F`)
        }
        this.move(i, !0)
        return
      }
      if (this.role === `jungle` && e.time < 360 && this.jungle(u, f)) return
      let y = e.minions
          .filter((n) => n.team === o && !n.dead && M_(t, n) < 611 && e.visibleTo(a, n))
          .filter((e) => !this.danger(e, f, -40)),
        b = (e) => M_(t, e) + Math.min(180, e.hp * 0.16) - (e.hp < t.stats.attack * 1.15 ? 248 : 0)
      y.sort((e, t) => b(e) - b(t))
      let x = y[0],
        S = !!h && e.minions.some((e) => !e.dead && e.team === a && M_(e, h) < 421),
        C = h && M_(h, t) < (S ? 630 : 440) && !this.danger(h, f, 15),
        w =
          u &&
          !this.danger(u, f, 40) &&
          (g >= _ || s > 0.74 || N_(u) < 0.24) &&
          (e.time > 12 || M_(t, u) < 370) &&
          M_(u, t) < (this.role === `jungle` ? 690 : 505)
      if (!(u && (w || M_(t, u) < 655) && this.ability(u, l.length, !!w, f))) {
        if (C && (S || h.kind !== `pylon`) && (!w || M_(u, t) > 310 || h.hp < 408)) this.attack(h)
        else if (u && w) {
          if (this.style === `marks` && t.cd.A > 0.38 && M_(t, u) < 191 && M_(t, t.home) > 240) {
            this.move(B_(t, u, -142))
            return
          }
          this.attack(u)
        } else {
          if (x && M_(x, t) < 483) {
            if (this.ability(x, y.length, !0, f)) return
            if (
              this.role !== `support` ||
              c.every((n) => e.slot(n) !== `carry` || M_(n, t) > 480) ||
              x.hp > 147
            ) {
              this.attack(x)
              return
            }
          }
          h && M_(t, h) < 562 && S && !p
            ? this.attack(h)
            : (M_(t, t.home) < 730 &&
                e.time > 13 &&
                e.time > this.goalTime &&
                !v &&
                (this.cast(`F`), (this.goalTime = e.time + 38)),
              this.lanePlay(h, g, v))
        }
      }
    }
  },
  H_ = (e, t) => Math.hypot(t.x - e.x, t.y - e.y),
  { match: U_ } = u,
  W_ = {
    ...u,
    match: {
      ...U_,
      waveFirst: 2.5,
      waveEvery: 20,
      spawnGap: 0.33,
      startGold: 625,
      goldPerSec: 3.15,
      startSkillPoints: 0,
      scaleEvery: 54,
      scalePct: 0.049,
      xpFirst: 221,
      xpStep: 67,
      xpRange: 660,
      respawnBase: 5,
      respawnPerLevel: 1.18,
      killGold: 245,
      killXpBase: 150,
      killXpPerLevel: 27,
      championVsStructures: 1.19,
      minionVsStructures: { early: 0.39, late: 2.55, from: 165, to: 665 },
      pylon: { ...U_.pylon, hp: 2425, coreHp: 1960, damage: 170 },
      relay: { ...U_.relay, hp: 1660, respawnSec: 195 },
      core: { ...U_.core, hp: 3180 },
    },
  },
  G_ = class extends __ {
    difficulty
    posts
    coaches = new Map()
    vision
    beacons = []
    beaconReady = new Map()
    camps = []
    begun = !1
    constructor(e, t = `sola`, n = `normal`, r = 1, i, a, room) {
      let { lineups: o, slots: s } = room ?? c(t, r, i, a)
      ;(super(e.field, room ? new MatchPaths(e.nav) : e.nav, { lineups: o, map: e.map, seed: r }, W_),
        (this.difficulty = n),
        (this.posts = s),
        (this.champ = this.champions.find((p) => p.champId === t) ?? this.champ),
        (this.playerTeam = this.champ.team),
        (this.vision = new w_(e.map)),
        (this.waterTest = e.wet ?? null))
      let l = [0, -1, 1, -2, 2],
        u = { tide: 0, ember: 0 }
      for (let e of this.champions) {
        let t = u[e.team]++,
          r = e.team === `tide` ? 1 : -1,
          i = l[t],
          a = i * 74,
          o = -Math.abs(i) * 46,
          s = this.fountains[e.team],
          c = s.x + r * (a + 32),
          d = s.y + r * (o + 15),
          f = this.field.isFree(c, d) ? { x: c, y: d } : (this.field.nearestFree(c, d, -1, 220) ?? s)
        ;((e.x = e.prevX = f.x),
          (e.y = e.prevY = f.y),
          (e.home = { ...f }),
          (e.ranks.Q = 1),
          (room ? !room.players.some((p) => p.pilot === e.champId) : e !== this.champ) &&
            this.automate(e, room ? n : e.team === `tide` ? `normal` : n))
      }
      for (let t of e.map.dens)
        if (t.id.includes(`_base`) || t.id.includes(`_river`) || t.id.includes(`_pit`)) {
          let e = t.id.startsWith(`tide`) ? `tide` : `ember`
          this.addCamp(t.pos, e, t.id.includes(`_s_`) ? `speed` : `renewal`, !1)
        }
      for (const pit of e.map.pits) {
        this.addCamp(pit.pos, pit.id === 'pit_tide' ? 'tide' : 'ember', 'siegebreak', true)
      }
      this.vision.rebuild(this, this.beacons)
    }
    slot(e) {
      return this.posts[e.champId].slot
    }
    automate(e, t = `normal`) {
      this.coaches.set(e.id, new V_(this, e, t, this.seed * 13 + e.id * 659))
    }
    begin() {
      this.begun = !0
    }
    visibleTo(e, t) {
      return this.vision.detects(this, this.beacons, e, t)
    }
    placeBeacon(e, t, n) {
      if (
        e.dead ||
        this.winner ||
        (this.beaconReady.get(e.id) ?? 0) > this.time ||
        !Number.isFinite(t + n)
      )
        return !1
      let r = Math.hypot(t - e.x, n - e.y),
        i = r > 418 ? 418 / r : 1,
        a = e.x + (t - e.x) * i,
        o = e.y + (n - e.y) * i,
        s = this.field.isFree(a, o, 3) ? { x: a, y: o } : (this.field.nearestFree(a, o, -1, 140) ?? e),
        c = this.beacons.findIndex((t) => t.owner === e.id)
      return (
        c >= 0 && this.beacons.splice(c, 1),
        this.beacons.push({ x: s.x, y: s.y, owner: e.id, team: e.team, until: this.time + 75 }),
        this.beaconReady.set(e.id, this.time + 55),
        this.vision.rebuild(this, this.beacons),
        this.gev(`beacon.placed`, s, e.team, e === this.champ, { id: e.id }),
        !0
      )
    }
    addCamp(e, t, r, i) {
      let a = i ? 34 : 22,
        [o, s] = e,
        c = this.field.isFree(o, s, a)
          ? { x: o, y: s }
          : (this.field.nearestFree(o, s, a, 400) ?? { x: o, y: s }),
        l = this.spawnMinion(n(t), `mid`, `guardian`, c)
      ;(this.minions.pop(),
        this.wildlife.push(l),
        (l.neutral = !0),
        (l.r = a),
        (l.anim = `idle`),
        (l.facing = t === `tide` ? 0.58 : 2.58))
      let u = {
        ...c,
        side: t,
        unit: l,
        major: i,
        name: i ? `Crown sentinel` : r === `speed` ? `Wind fox` : `Bloom shell`,
        power: r,
        next: 0,
        travel: 0,
      }
      ;(this.camps.push(u), this.wake(u), i && ((l.dead = !0), (l.deathTick = -1e3), (u.next = 90)))
    }
    wake(e) {
      let t = e.unit
      ;((t.prevX = t.x = e.x),
        (t.prevY = t.y = e.y),
        (t.hp = t.hpMax = e.major ? 3210 + this.time * 3.4 : 422 + this.time * 1.12),
        (t.dmg = e.major ? 78 + 0.09 * this.time : 29 + 0.031 * this.time),
        (t.def = { ...t.def, armour: e.major ? 30 : 14, resist: e.major ? 23 : 12 }),
        (t.dead = !1),
        (t.lastDamagedBy = t.target = -1),
        (t.lastHurtTick = -1e8),
        (t.stunT = t.slowT = t.atkCd = t.atkT = t.atkPhase = 0),
        (t.anim = `idle`),
        (e.next = 0),
        (e.travel = 0))
    }
    kill(e, t) {
      if (!e.dead && (super.kill(e, t), !(`alive` in e) && e.neutral)) {
        let n = this.camps.find((t) => t.unit === e)
        n.next = this.time + (n.major ? 155 : 57)
        let r = t?.kind === `champion` ? t : this.get(e.kind === `champion` ? -1 : e.lastDamagedBy)
        if (r?.kind !== `champion`) return
        r.cs += n.major ? 6 : 3
        let i = n.major ? 265 : 76
        ;(this.giveGold(r, i),
          this.giveXp(r, n.major ? 605 : 154),
          r === this.champ && this.gev(`gold.gain`, e, r.team, !0, { amount: i, id: e.id, src: r.id }))
        let a = n.major ? 82 : 58
        for (let e of this.champions)
          if (
            !(e.team !== r.team || (!n.major && e !== r)) &&
            (e !== r && (this.giveGold(e, 130), this.giveXp(e, 218)),
            (e.powers[n.power] = a),
            e === r && !e.dead)
          ) {
            let t = Math.min(e.stats.hpMax - e.hp, e.stats.hpMax * 0.13)
            ;((e.hp += t),
              (e.mana = Math.min(e.stats.manaMax, e.mana + e.stats.manaMax * 0.17)),
              this.emit({ type: `heal`, x: e.x, y: e.y, id: e.id, amount: t, owner: e.id }))
          }
        this.gev(`wild.` + n.power, e, r.team, r === this.champ, { id: e.id, src: r.id })
      }
    }
    wildlifeTick(e) {
      let t = e.unit,
        n = this.dt
      if (t.dead) {
        this.time >= e.next && this.wake(e)
        return
      }
      if (((t.prevX = t.x), (t.prevY = t.y), (t.moving = !1), t.stunT > 0)) {
        t.stunT -= n
        return
      }
      ;((t.slowT = Math.max(0, t.slowT - n)), (t.atkCd = Math.max(0, t.atkCd - n)))
      let r = this.get(t.lastDamagedBy),
        i = r?.kind === `champion` ? r.stats.range + r.r + t.r : 0,
        a = e.major ? 410 : i > 345 ? i + 2 : 345
      if (!r || r.dead || H_(e, r) > a || (this.tick - t.lastHurtTick) * n > 5.6) {
        ;((t.lastDamagedBy = t.target = -1),
          (t.atkPhase = 0),
          t.hp < t.hpMax && (t.hp = Math.min(t.hpMax, t.hp + n * t.hpMax * 0.138)),
          H_(e, t) > 2
            ? ((t.x += (e.x - t.x) * n * 2.4),
              (t.y += (e.y - t.y) * n * 2.4),
              (t.facing = Math.atan2(e.y - t.y, e.x - t.x)),
              (t.anim = `walk`),
              (t.moving = !0))
            : (t.anim = `idle`))
        return
      }
      ;((t.target = r.id), (t.facing = Math.atan2(r.y - t.y, r.x - t.x)), (t.dir = ie(t.facing)))
      let o = this.edge(t, r),
        s = e.major ? 214 : 130
      if (t.atkPhase === 1) {
        if (
          ((t.atkT += n),
          t.atkT >= (e.major ? 0.56 : 0.34) &&
            ((t.atkPhase = 0),
            (t.atkCd = e.major ? 0.89 : 0.98),
            o < s + 54 &&
              (this.dealDamage(t, r, t.dmg, `magic`),
              this.gev(`wild.hit`, r, r.team, r === this.champ, { id: r.id, src: t.id })),
            e.major))
        )
          for (let e of this.champions)
            e !== r && !e.dead && this.edge(t, e) < 194 && this.dealDamage(t, e, t.dmg * 0.65, `magic`)
      } else if (o <= s)
        t.atkCd
          ? (t.anim = `idle`)
          : ((t.atkPhase = 1), (t.atkT = 0), (t.anim = `attack`), (t.animStartTick = this.tick))
      else {
        let r = n * (e.major ? 96 : 113) * (t.slowT > 0 ? 1 - t.slowPct : 1),
          i = t.x + r * Math.cos(t.facing),
          a = t.y + r * Math.sin(t.facing)
        this.field.isFree(i, a, 10) &&
          ((t.x = i), (t.y = a), (e.travel += r), (t.moving = !0), (t.anim = `walk`))
      }
    }
    step() {
      if (this.begun && !this.winner) {
        for (let e = this.beacons.length - 1; e >= 0; e--)
          this.beacons[e].until <= this.time && this.beacons.splice(e, 1)
        this.tick % 6 == 0 && this.vision.rebuild(this, this.beacons)
        for (let e of this.camps) this.wildlifeTick(e)
        for (let e of this.coaches.values()) e.tick()
        super.step()
      }
    }
  }
export { G_ as Match }
function b(e) {
  let t = e.impulses
  if (!t) return
  let n = 0
  for (let e of t) ++e.age < e.duration + 14 && (t[n++] = e)
  ;((t.length = n), n || (e.impulses = void 0))
}
function ee(e, t, n, r) {
  let i = t - e.x,
    a = n - e.y
  i * i + a * a < 1 ||
    (e.impulses ??= []).push({ dx: i, dy: a, age: 0, duration: r === `pull` ? 6 : 7, mode: r })
}
export { tn as items, nn as market, rn as resale, Ur as stages, Wr as fractures }

// Keep each online arena's last path independent. The immutable map and
// synchronous scratch arrays may be reused across concurrent matches.
class MatchPaths {
  constructor(nav) {
    this.nav = nav
    this.lastCorridor = null
  }
  findPath(...coordinates) {
    const nav = this.nav,
      prior = nav.lastCorridor
    nav.lastCorridor = this.lastCorridor
    try {
      const path = nav.findPath(...coordinates)
      this.lastCorridor = nav.lastCorridor
      return path
    } finally {
      nav.lastCorridor = prior
    }
  }
}
