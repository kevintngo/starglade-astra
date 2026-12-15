import { applyInput, signature, restore } from './replica.js'

// Buffer a few ticks of ordered input. Even when the connection is jittery,
// rendering can still interpolate at the display rate. An online client never
// advances beyond a frame the server committed or stalls the other players.
export class Session {
  constructor(round, seat, send, notify) {
    this.round = round
    this.seat = seat
    this.send = send
    this.notify = notify
    this.pending = new Map()
    this.checks = new Map()
    this.high = 0
    this.ready = false
    this.lastCorrection = -Infinity
    this.lastMove = 0
  }
  bind(game) {
    this.game = game
    const sim = game.sim
    sim.push = (action) => this.input(action)
    sim.manage = (action) => this.input(action)
    sim.guests = new Map(this.round.players.map((p) => [p.pilot, p.guest]))
    this.sim = sim
  }
  input(action) {
    if (!this.ready || this.sim.winner) return false
    // Coalesce high-frequency drag updates. Preserve the final destination.
    const moving = action.t === 'move' || action.t === 'attackMove'
    clearTimeout(this.moveTimer)
    if (moving) {
      const delay = 46 - (performance.now() - this.lastMove)
      if (delay > 0) {
        this.moveTimer = setTimeout(() => this.input(action), delay + 1)
        return true
      }
      this.lastMove = performance.now()
    }
    return this.send({ type: 'input', action })
  }
  disconnect() {
    clearTimeout(this.moveTimer)
    this.ready = false
    this.game?.controls.releaseAll()
  }
  begin() {
    this.sim.begin()
    this.ready = true
    this.notify('')
  }
  recover(data) {
    const m = this.sim,
      game = this.game
    const skipped = Math.abs(data.state.tick - m.tick)
    restore(m, data)
    this.high = m.tick
    this.pending.clear()
    this.checks.clear()
    game.a = 0
    game.renderAlpha = 1
    game.notes.length = game.sounds.length = 0
    game.dirty = true
    if (skipped > 45) {
      game.arena.reset(m)
      game.match.reset()
      game.camera(0, true)
    }
    this.begin()
  }
  requestRefresh() {
    const now = performance.now()
    if (now - this.lastCorrection < 2200) return
    this.lastCorrection = now
    this.send({ type: 'resync' })
  }
  frame([tick, inputs, hash, winner]) {
    if (!this.ready || tick <= this.high) return
    if (tick - this.sim.tick > 180) {
      this.requestRefresh()
      return
    }
    this.high = tick
    for (const [at, seat, cmd] of inputs) {
      if (at < this.sim.tick) continue
      if (!this.pending.has(at)) this.pending.set(at, [])
      this.pending.get(at).push([seat, cmd])
    }
    if (hash !== null) this.checks.set(tick, hash)
    if (winner) this.end = tick
  }
  advance(game, dt) {
    const m = this.sim
    game.notes.length = game.sounds.length = 0
    if (!this.ready) return
    const behind = this.high - m.tick
    // Correct small buffer errors gradually. On returning from a background tab
    // fast-forward short gaps without playing every missed sound.
    const scale = behind > 7 ? 1.08 : behind < 2 ? 0.975 : 1
    game.a = Math.min(game.a + dt * scale, Math.max(1, behind + 1) * m.dt)
    if (behind > 12) game.a = Math.max(game.a, (behind - 3) * m.dt)
    if (this.end) game.a = Math.max(game.a, behind * m.dt)
    while (m.tick < this.high && !m.winner && game.a + 1e-8 >= m.dt) {
      const at = m.tick
      for (const [seat, cmd] of this.pending.get(at) || []) applyInput(m, seat, cmd)
      this.pending.delete(at)
      m.step()
      game.a -= m.dt
      const events = m.drainEvents(),
        sounds = m.drainGameEvents()
      if (this.high - m.tick < 9) {
        game.notes.push(...events)
        game.sounds.push(...sounds)
      }
      if (this.checks.has(m.tick)) {
        if (this.checks.get(m.tick) !== signature(m)) this.requestRefresh()
        this.checks.delete(m.tick)
      }
    }
    if ((m.winner && m.tick !== this.end) || (this.end && m.tick === this.end && !m.winner)) {
      m.winner = null
      this.requestRefresh()
    }
    if (m.tick === this.high) game.a = Math.min(game.a, m.dt)
  }
}
