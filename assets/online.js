import { o as pilots, s as pilotIds } from './formation-BJ2HbTJH.js'
import { protocol, arenas } from './replica.js'
import { Session } from './session.js'
import { gameServer } from './region.js'

const official = location.hostname.endsWith('.github.io')
const local = ['localhost', '127.0.0.1'].includes(location.hostname)
const gateway = local
  ? location.origin
  : gameServer || (!official && location.protocol === 'https:' ? location.origin : '')
const storageKey = 'starglade.seat.' + protocol + '.' + gateway
const safe = (value) => String(value).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const roleNames = {
  top: 'Upper lane',
  mid: 'Crossing',
  jungle: 'Gardens',
  carry: 'Lower carry',
  support: 'Lower support',
}
const paths = {
  public: 'M2 12h20M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 2Q3 12 12 22Q21 12 12 2',
  private: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  copy: 'M9 8h12v13H9zM5 16H3V3h12v2',
  swap: 'M3 7h17l-4-4m5 14H4l4 4',
  back: 'M14 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 4l11 8-11 8Z',
  next: 'M9 5l7 7-7 7',
}
const icon = (id) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="` +
  paths[id] +
  `"/></svg>`
const errors = {
  missing: 'This room is closed or the code is incorrect.',
  expired: 'Your seat has expired. You can join another match.',
  started: 'This room has already started.',
  full: 'All ten seats are taken.',
  sideFull: 'This side is full.',
  busy: 'The arena is full. Try again shortly or play solo.',
  capacity: 'All matches are busy. Your room is saved. Try starting again shortly.',
  timeout: 'This room timed out.',
  version: 'The game has been updated. Close the other game tabs and reload.',
  server: 'The server ended this match.',
  offline: 'The server is unreachable. Check your connection or play solo.',
  limited: 'Too many requests. Please wait and try again.',
  taken: 'This pilot is already in the lineup. Choose another.',
}
function localPick(pilot, slot, round) {
  return {
    id: pilot,
    difficulty: round.difficulty,
    theme: round.theme,
    ...(slot === 'carry' || slot === 'support' ? { lane: 'bottom', role: slot } : { lane: slot }),
  }
}
function inviteCode() {
  return /^#room=([A-Z2-9]{9})$/i.exec(location.hash)?.[1].toUpperCase()
}
function banner(msg, kind = 'working') {
  return (
    '<section class="net-message"><div class="net-orbit ' +
    kind +
    '"></div><h2 id="net-heading">' +
    safe(msg) +
    '</h2></section>'
  )
}
export class Online {
  constructor(api) {
    this.api = api
    this.enabled = !!gateway && typeof WebSocket === 'function'
    this.dialog = document.createElement('dialog')
    this.dialog.id = 'net-dialog'
    this.dialog.setAttribute('aria-labelledby', 'net-heading')
    this.dialog.addEventListener('cancel', (ev) => {
      ev.preventDefault()
      this.cancel()
    })
    this.dialog.addEventListener('click', (ev) => {
      const button = ev.target.closest('[data-net]')
      if (button && !button.disabled) this.click(button.dataset.net)
    })
    this.dialog.addEventListener('submit', (ev) => {
      ev.preventDefault()
      this.click('join')
    })
    this.notice = document.createElement('div')
    this.notice.id = 'net-notice'
    this.notice.setAttribute('role', 'status')
    this.notice.hidden = true
    document.body.append(this.dialog, this.notice)
    this.mode = null
    this.session = null
    this.picker = null
    this.timer = 0
    this.retries = 0
    this.socket = null
    this.disabledPicks = []
    window.addEventListener('online', () => {
      if (this.retry) this.resume()
    })
    window.addEventListener('pageshow', (e) => {
      if (e.persisted && this.token) this.resume()
    })
    window.addEventListener('pagehide', () => {
      this.socket?.close()
    })
    window.addEventListener('hashchange', () => {
      if (
        !this.mode &&
        !this.session &&
        !this.token &&
        inviteCode() &&
        document.documentElement.dataset.screen === 'title'
      )
        this.boot()
    })
  }
  boot() {
    if (!this.enabled) return
    const code = inviteCode()
    try {
      this.token = sessionStorage.getItem(storageKey)
    } catch {}
    if (this.token) {
      this.mode = 'resume'
      this.show(banner('Rejoining your match') + this.leaveButton('Return home'))
      this.resume()
    } else if (code) this.preview(code)
  }
  save(token) {
    this.token = token
    try {
      if (token) sessionStorage.setItem(storageKey, token)
      else sessionStorage.removeItem(storageKey)
    } catch {}
  }
  clearInvite() {
    if (inviteCode()) history.replaceState(null, '', location.pathname + location.search)
  }
  leaveButton(label = 'Leave room') {
    return '<button type="button" data-net="leave" class="net-sub">' + label + '</button>'
  }
  show(content, kind = '') {
    clearInterval(this.timer)
    this.picker?.pause(true)
    this.dialog.className = kind
    this.dialog.innerHTML = '<div class="net-content">' + content + '</div>'
    if (!this.dialog.open) this.dialog.showModal()
    this.dialog.scrollTop = 0
  }
  hide() {
    clearInterval(this.timer)
    this.dialog.close()
    this.picker?.pause(false)
  }
  status(text) {
    this.notice.textContent = text
    this.notice.hidden = !text
  }
  menu(reason) {
    this.mode = 'choose'
    this.show(
      `<button data-net="cancel" class="net-x" aria-label="Close">` +
        icon('close') +
        `</button>
    <p class="net-kicker">Starglade · 5v5</p>
    <h2 id="net-heading">Play online</h2>
    <p class="net-info">Play as a guest. Bots fill the open seats.</p>
    <div class="net-modes">
     <button data-net="public">` +
        icon('public') +
        `<span><b>Public match</b><small>Find players on your map</small></span>` +
        icon('next') +
        `</button>
     <button data-net="private">` +
        icon('private') +
        `<span><b>Private room</b><small>Invite friends and pick sides</small></span>` +
        icon('next') +
        `</button>
    </div>
    <form class="net-join"><label for="net-code">Have a room code?</label>
      <div><input id="net-code" maxlength="13" placeholder="Room code" spellcheck="false" autocapitalize="characters" autocomplete="off" enterkeyhint="go">
      <button class="net-gold" type="submit">Join room</button></div>
    </form><p role="status" id="net-error">` +
        safe(reason || '') +
        `</p>`,
    )
  }
  async click(action) {
    this.api.sound()
    switch (action) {
      case 'cancel':
        return this.cancel()
      case 'leave':
        return this.exit()
      case 'private':
      case 'public':
        return this.pick(action, {})
      case 'join': {
        const code = this.dialog.querySelector('input').value.toUpperCase().replace(/[\s-]/g, '')
        if (!/^[A-Z2-9]{9}$/.test(code)) {
          this.error('Enter all nine characters.')
          return
        }
        this.preview(code)
        break
      }
      case 'switch':
      case 'start':
        this.send({ type: action })
        break
      case 'edit':
        if (!this.picker) {
          const me = this.room.people.find((p) => p.guest === this.guest)
          this.editing = true
          await this.pick('join', localPick(me.pilot, me.position, this.room))
          if (this.session || !this.editing) return
        }
        this.editing = true
        this.updatePicks()
        this.hide()
        break
      case 'copy': {
        const link = new URL(location.href)
        link.hash = 'room=' + this.room.code
        const target = this.dialog.querySelector('[data-net=copy]')
        try {
          await navigator.clipboard.writeText(link.href)
          target.textContent = 'Link copied'
          setTimeout(() => (target.innerHTML = icon('copy') + 'Copy invite'), 2200)
        } catch {
          const input = document.createElement('input')
          input.readOnly = true
          input.value = link.href
          input.setAttribute('aria-label', 'Invite link')
          target.replaceWith(input)
          input.focus()
          input.select()
          this.error('Copy the selected link to invite friends.')
        }
        break
      }
      case 'dismiss':
        this.hide()
        break
    }
  }
  error(text) {
    const p = this.dialog.querySelector('#net-error')
    if (p) p.textContent = text
    else this.status(text)
  }
  cancel() {
    if (this.ended) return this.exit()
    if (this.session || this.token) {
      if (this.editing) {
        this.editing = false
        this.lobby()
      }
      return
    }
    if (this.picker) {
      this.stopSocket()
      this.hide()
      return
    }
    this.reset()
  }
  back() {
    if (!this.mode && !this.session) return false
    if (this.editing) {
      this.editing = false
      this.lobby()
      return true
    }
    if (this.session || this.token) {
      this.exit()
      return true
    }
    this.reset()
    return false
  }
  exit() {
    const wasGame = !!this.session
    if (this.token) this.send({ type: 'leave' })
    this.reset()
    if (wasGame) {
      location.reload()
      return
    }
    this.api.home()
  }
  reset() {
    this.stopSocket()
    this.clearInvite()
    this.hide()
    this.status('')
    this.save(null)
    this.mode = null
    this.session = null
    this.picker = null
    this.guest = null
    this.room = null
    this.editing = false
    this.retries = 0
    this.disabledPicks = []
    this.observer?.disconnect()
    this.ended = false
    this.lostAt = null
    clearTimeout(this.releasePicks)
    delete document.documentElement.dataset.online
  }
  preview(code) {
    this.mode = 'join'
    this.show(banner('Looking for the room') + this.leaveButton('Cancel'))
    this.connect({ type: 'peek', code })
  }
  async pick(mode, pref) {
    this.mode = mode
    this.hide()
    const taken = this.room?.people.filter((p) => p.guest !== this.guest).map((p) => p.pilot) || []
    this.disabledPicks = taken
    try {
      const picker = await this.api.pick(pref)
      if (this.session || this.mode !== mode || !picker) return
      this.picker = picker
      if (taken.includes(picker.current.id)) picker.show(pilotIds.find((id) => !taken.includes(id)))
      const root = picker.root
      const label = { public: 'Find match', private: 'Create room', join: 'Join room' }[mode]
      root.querySelector('[data-launch] span').textContent = label
      if (mode === 'join') {
        for (const item of root.querySelectorAll('.pick-arena button,.pick-arena select'))
          item.disabled = true
      }
      if (mode !== 'private') {
        root.querySelector('.pick-rank').innerHTML =
          '<label>Match</label><div class="net-type">' +
          icon(mode === 'public' ? 'public' : 'private') +
          '<span>' +
          (mode === 'public' ? 'Public 5v5' : 'Private 5v5') +
          '</span></div>'
      }
      this.observer?.disconnect()
      this.lastTheme = picker.selection().theme
      this.observer = new MutationObserver(() => {
        const theme = picker.selection().theme
        if (theme !== this.lastTheme && this.mode === 'public') this.disabledPicks = []
        this.lastTheme = theme
        this.lockPicks()
      })
      this.observer.observe(root.querySelector('.pick-list'), {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-pressed'],
      })
      this.observer.observe(root.querySelector('.pick-arena'), {
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-pressed'],
      })
      this.lockPicks()
    } catch (err) {
      this.api.failure(err)
    }
  }
  updatePicks() {
    if (!this.picker) return
    this.disabledPicks = this.room.people.filter((p) => p.guest !== this.guest).map((p) => p.pilot)
    const root = this.picker.root
    if (this.editing) {
      root.querySelector('[data-launch] span').textContent = 'Confirm pilot'
      for (const el of root.querySelectorAll('.pick-arena button,.pick-arena select,#rank'))
        el.disabled = true
    }
    this.lockPicks()
  }
  lockPicks() {
    if (!this.picker) return
    const root = this.picker.root
    for (const b of root.querySelectorAll('.pick-list [data-pilot]')) {
      b.disabled = this.disabledPicks.includes(b.dataset.pilot)
    }
    const button = root.querySelector('[data-launch]')
    if (button) button.disabled = this.disabledPicks.includes(this.picker.current.id)
  }
  submit(choice) {
    if (this.dialog.open) return
    const pick = {
      pilot: choice.id,
      position: choice.role || choice.lane,
      theme: choice.theme,
      difficulty: choice.difficulty,
    }
    if (this.editing) {
      this.editing = false
      this.send({ type: 'change', ...pick })
      this.lobby()
      return
    }
    this.show(banner('Joining the arena') + this.leaveButton('Cancel'))
    this.connect({ type: this.mode, code: this.room?.code, ...pick })
  }
  lobby() {
    const r = this.room
    if (!r || this.editing || this.session) return
    const open = r.mode === 'public',
      me = r.people.find((p) => p.guest === this.guest)
    const faceDir = r.theme === 'aster' ? 'start' : r.theme
    const teamBlock = (team) => {
      const seats = r.people.filter((p) => p.team === team)
      let list = ''
      for (let i = 0; i < 5; i++) {
        const player = seats[i]
        if (!player) {
          list += '<li class="net-seat net-vacant"><i>✦</i><span>Open seat</span></li>'
          continue
        }
        const mine = player === me
        list +=
          '<li class="net-seat' +
          (mine ? ' net-me' : '') +
          '"><img alt="" src="./art/' +
          faceDir +
          '/' +
          player.pilot +
          '.webp">' +
          '<div><b>' +
          safe(player.guest) +
          (mine ? '<em>You</em>' : '') +
          '</b><small>' +
          safe(pilots[player.pilot].name) +
          ' · ' +
          safe(player.online ? roleNames[player.slot] : 'Reconnecting') +
          '</small></div>' +
          (player.host
            ? '<span class="net-host" aria-label="Room host" title="Room host">♛</span>'
            : '') +
          '</li>'
      }
      return (
        '<section class="net-side ' +
        team +
        '"><h3>' +
        (team === 'tide' ? 'Tide' : 'Ember') +
        '<small>' +
        seats.length +
        '/5</small></h3><ol>' +
        list +
        '</ol></section>'
      )
    }
    const invitation = open
      ? ''
      : '<div class="net-share"><span>Room code</span><strong>' +
        safe(r.code) +
        '</strong><button data-net="copy">' +
        icon('copy') +
        'Copy invite</button></div>'
    const buttons = open
      ? ''
      : `<button data-net="edit" class="net-sub">Change pilot</button>
      <button data-net="switch" class="net-sub">` +
        icon('swap') +
        `Switch sides</button>` +
        (me?.host ? '<button class="net-gold" data-net="start">Start match</button>' : '')
    this.show(
      '<header><div><p class="net-kicker">' +
        (open ? 'Public match' : 'Private room') +
        ' · ' +
        safe(arenas[r.theme]) +
        '</p><h2 id="net-heading">' +
        (open ? 'Finding players' : 'Your party') +
        '</h2></div>' +
        invitation +
        '</header><div class="net-lineup">' +
        teamBlock('tide') +
        teamBlock('ember') +
        '</div>' +
        '<p class="net-info" id="net-status" role="status"></p><footer>' +
        this.leaveButton(open ? 'Cancel search' : 'Leave room') +
        buttons +
        '</footer><p id="net-error" role="status"></p>',
      'net-room net-' + r.theme,
    )
    const until = performance.now() + r.seconds * 1000,
      info = this.dialog.querySelector('#net-status')
    const tick = () => {
      const time = Math.max(0, Math.ceil((until - performance.now()) / 1000))
      info.textContent = open
        ? r.waiting
          ? 'Arenas are full. You’re in the queue.'
          : time
            ? 'Starting in ' + time + 's · Bots fill open seats'
            : 'Preparing the match…'
        : (me?.host ? 'Start when ready.' : 'Waiting for the host.') +
          ' ' +
          (r.people.length === 10
            ? 'All seats filled.'
            : safe(r.difficulty[0].toUpperCase() + r.difficulty.slice(1)) + ' bots fill open seats.')
    }
    tick()
    if (open) this.timer = setInterval(tick, 250)
  }

  send(message) {
    if (this.socket?.readyState !== WebSocket.OPEN || this.socket.bufferedAmount > 32768) return false
    this.socket.send(JSON.stringify(message))
    return true
  }
  stopSocket() {
    clearInterval(this.watch)
    clearTimeout(this.retry)
    this.retry = null
    const old = this.socket
    this.socket = null
    if (old && old.readyState < 2) old.close()
  }
  connect(message) {
    this.stopSocket()
    let url = new URL('/live', gateway)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    let socket
    try {
      socket = this.socket = new WebSocket(url)
    } catch {
      return this.lost()
    }
    let last = performance.now(),
      accepted = false
    this.watch = setInterval(() => {
      const playing = this.session?.ready && !this.session.sim.winner
      const timeout = !accepted || playing ? 11000 : 24000
      if (!this.session?.sim?.winner && performance.now() - last > timeout) {
        this.stopSocket()
        this.lost()
      }
    }, 2000)
    socket.onopen = () => {
      if (socket === this.socket) this.send({ ...message, protocol })
    }
    socket.onmessage = (event) => {
      if (socket !== this.socket) return
      last = performance.now()
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'assigned') accepted = true
        this.receive(data)
      } catch (err) {
        console.error('Match connection failed', err)
        this.fatal(errors.server)
      }
    }
    socket.onclose = () => {
      if (socket === this.socket) {
        this.stopSocket()
        this.lost()
      }
    }
  }
  lost() {
    if (this.session?.sim?.winner) {
      this.save(null)
      this.status('')
      return
    }
    if (!this.token) return this.rejected('offline')
    this.session?.disconnect()
    this.lostAt ??= Date.now()
    if (Date.now() - this.lostAt > 90000) return this.fatal(errors.expired)
    if (this.session) this.status('Reconnecting…')
    else this.show(banner('Reconnecting') + this.leaveButton('Leave room'))
    this.retry = setTimeout(
      () => this.resume(),
      Math.min(4000, 400 * Math.pow(1.55, this.retries++)) + Math.random() * 250,
    )
  }
  resume() {
    if (this.token) this.connect({ type: 'resume', token: this.token })
  }
  rejected(reason, picks) {
    if (reason === 'linked') {
      this.stopSocket()
      this.lost()
      return
    }
    const text = errors[reason] || errors.server
    if (this.token) {
      if (this.room && !this.session && ['capacity', 'sideFull', 'taken'].includes(reason)) {
        this.editing = false
        this.lobby()
        this.error(text)
        return
      }
      return this.fatal(text)
    }
    this.stopSocket()
    this.clearInvite()
    if (!this.picker) return this.menu(text)
    if (reason === 'taken') {
      this.disabledPicks = picks
      this.lockPicks()
      // The queue or private roster can turn over while this tab is picking.
      clearTimeout(this.releasePicks)
      this.releasePicks = setTimeout(() => {
        if (!this.token) {
          this.disabledPicks = []
          this.lockPicks()
        }
      }, 12000)
    }
    this.show(
      banner(text, 'warning') +
        '<button class="net-gold" data-net="dismiss">Back to selection</button>',
    )
  }
  fatal(text) {
    this.stopSocket()
    this.save(null)
    this.clearInvite()
    this.status('')
    this.ended = true
    this.session?.disconnect()
    this.show(banner(text, 'warning') + this.leaveButton('Return home'))
  }
  receive(msg) {
    if (Array.isArray(msg)) return this.session?.frame(msg)
    switch (msg.type) {
      case 'error':
        return this.rejected(msg.reason, msg.picks)
      case 'preview':
        this.stopSocket()
        this.room = msg
        return this.pick('join', { theme: msg.theme, difficulty: msg.difficulty })
      case 'assigned':
        this.clearInvite()
        clearTimeout(this.releasePicks)
        this.guest = msg.guest
        this.save(msg.token)
        this.retries = 0
        this.lostAt = null
        break
      case 'lobby':
        this.room = msg
        if (!this.editing) this.mode = msg.mode
        this.updatePicks()
        if (this.editing) this.hide()
        else this.lobby()
        break
      case 'prepare':
        return this.prepare(msg, this.socket)
      case 'go':
        this.session.begin()
        break
      case 'snapshot':
        this.session.recover(msg.data)
        break
      case 'closed':
        if (msg.reason === 'complete' && this.session?.sim?.winner) {
          this.stopSocket()
          this.save(null)
          this.status('')
        } else this.fatal(errors[msg.reason] || 'The match has ended.')
        break
    }
  }
  async prepare({ round, seat }, socket) {
    try {
      if (!this.session) {
        const player = round.players.find((p) => p.seat === seat)
        this.observer?.disconnect()
        this.hide()
        this.picker = null
        this.editing = false
        this.mode = 'match'
        document.documentElement.dataset.online = 'true'
        this.session = new Session(
          round,
          seat,
          (packet) => this.send(packet),
          (message) => this.status(message),
        )
        this.loading = this.api.start(localPick(player.pilot, player.slot, round))
      }
      await this.loading
      if (this.socket !== socket) return
      if (!this.session.game) throw new Error('Pilot could not load')
      this.loading = null
      this.status('Waiting for players…')
      this.send({ type: 'ready' })
    } catch (err) {
      console.error('Loading match', err)
      if (this.socket === socket) this.fatal('The match could not load. Reload and try again.')
    }
  }
}
