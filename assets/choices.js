// Select-only comboboxes are shared by the draft and the in-match roster.
// The list lives outside the scrolling HUD so that a mask or CSS zoom on
// a parent can never cut off the options.
const icons = {
  top: `M4 20V7l3-3h13l-4 4H9l-1 1v7z M13 19h6v-6`,
  mid: `M3 15V4h11M10 20h11V9 M4 20l6-6m4-4 6-6 M12 8l4 4-4 4-4-4z`,
  jungle: `M12 21C5 20 3 15 3 9c6 1 9 5 9 12Zm0 0c7-1 9-6 9-12-6 1-9 5-9 12Zm0-9L9 7l3-5 3 5z`,
  carry: `M20 4v13l-3 3H4l4-4h7l1-1V8z M5 11V5h6`,
  support: `M12 21C6 18 4 14 4 6l8-3 8 3c0 8-2 12-8 15Z M12 7v8m-4-4h8`,
  easy: `m12 4 3 4-3 4-3-4z M4 18l8-4 8 4`,
  normal: `m12 2 3 4-3 4-3-4z M4 15l8-4 8 4 M4 20l8-4 8 4`,
  hard: `m12 1 2.5 3L12 7 9.5 4z M4 12l8-4 8 4 M4 16.5l8-4 8 4 M4 21l8-4 8 4`,
  pose: `m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z`,
  walk: `M6 14c-2-3-2-8 1-8s3 5 2 8zm0 3h3v3H6z M15 10c-1-3-1-8 2-8s3 5 1 8zm0 3h3v3h-3z`,
  run: `M3 6h6m-8 6h7m-5 6h6 M12 4l9 8-9 8 3-8z`,
  attack: `M3 17 17 3l4 0 0 4L7 21 M6 12l6 6 M8 16l-5 5`,
  all: 'M12 2l4 4-4 4-4-4zM6 8l4 4-4 4-4-4zm12 0 4 4-4 4-4-4zm-6 6 4 4-4 4-4-4z',
  aster: 'M2 19 8 8l4 7 4-6 6 10H2ZM11 6l2-4 2 4-2 3Z',
  palma:
    'M5 14V6a3 3 0 0 1 6 0m3 8V6a3 3 0 0 1 6 0M5 8h9m-9 4h9M2 16q2 2 5 0t5 0 5 0 5 0M2 20q2 2 5 0t5 0 5 0 5 0',
  jackpot: 'M2 9l5-6h10l5 6-10 12zM2 9h20M12 3L8 9l4 12 4-12z',
  check: 'm5 12 4 4L19 6',
  chevron: 'm5 9 7 7 7-7',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
}
const roles = {
  '': 'All roles',
  top: 'Upper lane',
  mid: 'Crossing',
  jungle: 'Gardens',
  carry: 'Carry',
  support: 'Support',
}
const narrow = {
  top: 'Upper',
  mid: 'Mid',
  jungle: 'Jungle',
  support: 'Support',
  carry: 'Carry',
  '': 'All roles',
}
function icon(name, css = 'pick-mark') {
  return (
    '<svg class="' +
    css +
    '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[name || 'all'] +
    '"/></svg>'
  )
}
function display(button, items, value) {
  button.value = value
  button.innerHTML =
    icon(value) +
    '<span class="choice-text">' +
    items[value] +
    '</span>' +
    (items === roles
      ? '<span class="choice-short" aria-hidden="true">' + narrow[value] + '</span>'
      : '') +
    icon('chevron', 'sky-ic choice-chevron') +
    icon('lock', 'choice-lock')
}
export function resetRoles(button) {
  display(button, roles, '')
}
export function roleFilter(button, change, signal) {
  bindChoice(button, roles, '', change, signal)
}
export function draftField(container, id, label, items, initial, change, signal) {
  container.innerHTML =
    (id === 'motion' ? '' : '<label for="' + id + '">' + label + '</label>') +
    '<button type="button" class="pick-trigger" id="' +
    id +
    '" aria-label="' +
    label +
    '"></button>'
  return bindChoice(container.querySelector('button'), items, initial, change, signal)
}

let closeCurrent
function position(button, list) {
  const box = button.getBoundingClientRect()
  const view = window.visualViewport
  const x = view?.offsetLeft ?? 0,
    y = view?.offsetTop ?? 0
  const width = view?.width ?? window.innerWidth,
    height = view?.height ?? window.innerHeight
  const gutter = 9,
    gap = 6
  list.style.maxWidth = Math.max(0, width - 2 * gutter) + 'px'
  list.style.maxHeight = ''
  const below = y + height - box.bottom - gutter - gap,
    above = box.top - y - gutter - gap
  const upwards = above > below && (box.top > y + height * 0.6 || below < list.scrollHeight + 2)
  const room = Math.max(0, upwards ? above : below)
  const endAlign = button.matches('.role-choice,#motion,#rank')
  const left = endAlign ? box.right - list.offsetWidth : box.left
  list.dataset.side = upwards ? 'up' : 'down'
  list.style.maxHeight = Math.floor(room) + 'px'
  list.style.left =
    Math.round(Math.max(x + gutter, Math.min(left, x + width - gutter - list.offsetWidth))) + 'px'
  list.style.top = Math.round(upwards ? box.top - gap - list.offsetHeight : box.bottom + gap) + 'px'
}

export function bindChoice(button, items, initial, change, signal) {
  const keys = Object.keys(items),
    list = document.createElement('div')
  list.id = button.id + '-menu'
  list.className = 'sg-list'
  list.dataset.field = button.id
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-label', button.getAttribute('aria-label'))
  button.classList.add('sg-choice')
  button.setAttribute('role', 'combobox')
  button.setAttribute('aria-haspopup', 'listbox')
  button.setAttribute('aria-expanded', 'false')
  let opened = null,
    active = 0,
    prefix = '',
    lastTyped = 0
  const set = (value) => {
    display(button, items, value)
    for (const row of rows) row.setAttribute('aria-selected', String(row.value === value))
  }
  const rows = keys.map((key, index) => {
    const row = document.createElement('button')
    row.type = 'button'
    row.value = key
    row.id = button.id + '-' + (key || 'all')
    row.tabIndex = -1
    row.setAttribute('role', 'option')
    row.innerHTML = icon(key) + '<span>' + items[key] + '</span>' + icon('check', 'choice-check')
    row.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse' && active !== index) highlight(index, false)
    })
    row.addEventListener('click', () => commit(index))
    list.append(row)
    return row
  })
  function highlight(index, scroll = true) {
    rows[active].removeAttribute('data-active')
    active = Math.max(0, Math.min(index, keys.length - 1))
    const row = rows[active]
    row.dataset.active = ''
    button.setAttribute('aria-activedescendant', row.id)
    if (!scroll) return
    const start = row.offsetTop - 6,
      end = row.offsetTop + row.offsetHeight + 6
    if (start < list.scrollTop) list.scrollTop = start
    else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight
  }
  function open() {
    if (button.disabled || opened) return
    closeCurrent?.()
    closeCurrent = close
    button.focus({ preventScroll: true })
    const draft = button.closest('.sky-draft')
    list.dataset.theme = draft
      ? draft.classList.contains('palma')
        ? 'palma'
        : draft.classList.contains('jackpot')
          ? 'jackpot'
          : 'aster'
      : document.documentElement.dataset.level || 'aster'
    const rect = button.getBoundingClientRect()
    list.style.setProperty('--trigger-width', Math.round(rect.width) + 'px')
    document.body.append(list)
    position(button, list)
    button.setAttribute('aria-expanded', 'true')
    button.setAttribute('aria-controls', list.id)
    highlight(keys.indexOf(button.value))
    opened = new AbortController()
    const opts = { signal: opened.signal }
    window.addEventListener(
      'pointerdown',
      (event) => {
        if (!button.contains(event.target) && !list.contains(event.target)) close()
      },
      { ...opts, capture: true },
    )
    window.addEventListener('resize', close, opts)
    window.addEventListener('blur', close, opts)
    // A tap after typing a search may dismiss the on-screen keyboard.
    // Keep the chosen list anchored while the usable viewport grows.
    window.visualViewport?.addEventListener(
      'resize',
      () => {
        position(button, list)
        highlight(active)
      },
      opts,
    )
    document.addEventListener(
      'scroll',
      (event) => {
        if (event.target.contains?.(button)) close()
      },
      { ...opts, capture: true },
    )
    // The pause panel can be destroyed by the game while its menu is open.
    const observer = new ResizeObserver(() => {
      if (!button.isConnected || !button.offsetWidth || button.disabled) close()
    })
    observer.observe(button)
    opened.signal.addEventListener('abort', () => observer.disconnect(), { once: true })
  }
  function close() {
    if (!opened) return
    opened.abort()
    opened = null
    closeCurrent = null
    list.remove()
    button.setAttribute('aria-expanded', 'false')
    button.removeAttribute('aria-activedescendant')
    button.removeAttribute('aria-controls')
    prefix = ''
  }
  function commit(index) {
    if (!opened || button.disabled) return close()
    close()
    const value = keys[index]
    if (button.value !== value) {
      set(value)
      change(value)
    }
    if (button.isConnected) button.focus({ preventScroll: true })
  }
  function keydown(event) {
    const key = event.key
    if (key === 'Escape' && !opened) return
    event.stopPropagation()
    if (key === 'Tab') {
      if (opened) commit(active)
      return
    }
    if (event.ctrlKey || event.metaKey) return
    if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      if (!event.repeat) opened ? commit(active) : open()
    } else if (key === 'Escape' || (event.altKey && key === 'ArrowUp')) {
      event.preventDefault()
      close()
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
      event.preventDefault()
      const wasOpen = !!opened
      if (!wasOpen) open()
      if (key === 'Home' || key === 'End') highlight(key === 'Home' ? 0 : keys.length - 1)
      else if (wasOpen) highlight(active + (key === 'ArrowDown' ? 1 : -1))
    } else if (!event.altKey && key.length === 1) {
      event.preventDefault()
      open()
      const letter = key.toLowerCase()
      prefix = event.timeStamp - lastTyped < 650 && prefix !== letter ? prefix + letter : letter
      lastTyped = event.timeStamp
      for (let i = 0; i < keys.length; i++) {
        const index = (active + i + Number(prefix.length === 1)) % keys.length
        const key = keys[index]
        if (items[key].toLowerCase().startsWith(prefix) || key.startsWith(prefix)) {
          highlight(index)
          break
        }
      }
    }
  }
  set(initial)
  list.addEventListener('pointerdown', (event) => event.preventDefault())
  button.addEventListener('click', () => (opened ? close() : open()), { signal })
  button.addEventListener('keydown', keydown, { signal })
  button.addEventListener('blur', close, { signal })
  signal?.addEventListener('abort', close, { once: true })
  return set
}
