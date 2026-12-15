import { createServer } from 'node:http'
import { createReadStream, readFileSync, statSync } from 'node:fs'
import { pipeline } from 'node:stream'
import { isIP } from 'node:net'
import { WebSocketServer, WebSocket } from 'ws'
import { loadWorld } from './world.mjs'
import { Arena } from './arena.mjs'

const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  webp: 'image/webp',
  avif: 'image/avif',
  png: 'image/png',
  svg: 'image/svg+xml',
  jpg: 'image/jpeg',
  ico: 'image/x-icon',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
}
const root = new URL('../', import.meta.url)
const files = new Set([
  ...Object.keys(JSON.parse(readFileSync(new URL('site-index.json', root)))),
  'site-index.json',
])
const staticRoot = '/starglade-astra/'
const sizes = new Map()
function bucket(rate, burst) {
  let left = burst,
    prior = performance.now()
  return (cost = 1) => {
    const now = performance.now()
    left = Math.min(burst, left + ((now - prior) * rate) / 1000)
    prior = now
    if (cost > left) return false
    left -= cost
    return true
  }
}
function reject(socket, status) {
  socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
}

export function makeServer({
  origins = [],
  trustProxy = false,
  serveGame = true,
  world = loadWorld(),
  options = {},
  maxClients = 64,
  maxPerIP = 14,
} = {}) {
  const arena = new Arena(world, options)
  const clients = new Set(),
    rates = new Map()
  const wss = new WebSocketServer({
    noServer: true,
    clientTracking: false,
    perMessageDeflate: false,
    maxPayload: 768,
    maxFragments: 8,
    maxBufferedChunks: 192,
    autoPong: false,
  })
  const globalHandshakes = bucket(10, 48)
  const globalCreates = bucket(0.7, 12)
  const totalRequests = bucket(360, 2000)
  const output = bucket(36 * 1024 * 1024, 190 * 1024 * 1024)
  const addresses = new Set(origins)
  const host = createServer(
    { maxHeaderSize: 8192, requestTimeout: 12000, headersTimeout: 8000, keepAliveTimeout: 5000 },
    (req, res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('Cache-Control', 'no-store')
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405).end()
        return
      }
      const path = req.url.split('?')[0]
      if (path === '/healthz') {
        res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Ready\n')
        return
      }
      if (!totalRequests()) {
        res.writeHead(429).end()
        return
      }
      let name = path.startsWith(staticRoot) ? path.slice(staticRoot.length) : path.slice(1)
      if (!name) name = 'index.html'
      // Neither the repository nor the operating system is a static root.
      if (!serveGame || !path.startsWith('/') || !files.has(name)) {
        res.writeHead(404).end()
        return
      }
      const file = new URL(name, root)
      if (!sizes.has(name)) {
        try {
          sizes.set(name, statSync(file).size)
        } catch {
          res.writeHead(404).end()
          return
        }
      }
      const size = sizes.get(name)
      if (req.method !== 'HEAD' && !output(size)) {
        res.writeHead(429, { 'Retry-After': '2' }).end()
        return
      }
      const mime = types[name.split('.').pop()] || 'application/octet-stream'
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': size,
        'Cache-Control': name.startsWith('art/') ? 'public, max-age=3600' : 'no-cache',
      })
      if (req.method === 'HEAD') res.end()
      else pipeline(createReadStream(file), res, () => {})
    },
  )
  host.maxConnections = 192
  host.maxRequestsPerSocket = 768
  host.setTimeout(15000)
  host.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy())
    if (
      req.url !== '/live' ||
      req.method !== 'GET' ||
      !addresses.has(req.headers.origin) ||
      req.headers['sec-websocket-extensions']?.length > 512
    ) {
      reject(socket, '403 Forbidden')
      return
    }
    // Trust forwarded addresses only behind the configured single reverse proxy.
    const ip = trustProxy
      ? req.headers['x-forwarded-for']?.split(',').at(-1)?.trim()
      : socket.remoteAddress
    if (!ip || !isIP(ip)) {
      reject(socket, '400 Bad Request')
      return
    }
    if (clients.size >= maxClients || !globalHandshakes()) {
      reject(socket, '503 Service Unavailable')
      return
    }
    const id = ip.includes(':') && !ip.includes('.') ? ip.split(':').slice(0, 4).join(':') : ip
    let rate = rates.get(id)
    if (!rate) {
      if (rates.size >= 2048) {
        reject(socket, '503 Service Unavailable')
        return
      }
      rate = { count: 0, attempt: bucket(1.5, 26), create: bucket(0.12, 5), last: Date.now() }
      rates.set(id, rate)
    }
    rate.last = Date.now()
    if (rate.count >= maxPerIP || !rate.attempt()) {
      reject(socket, '429 Too Many Requests')
      return
    }
    socket.setTimeout(0)
    socket.setNoDelay(true)
    wss.handleUpgrade(req, socket, head, (ws) => {
      let pong = true,
        closed = false
      const traffic = bucket(45, 75),
        controls = bucket(2, 10)
      const conn = {
        born: Date.now(),
        player: null,
        createRoom: () => rate.create() && globalCreates(),
        control: () => controls(),
        send(message) {
          if (closed || ws.readyState !== WebSocket.OPEN) return
          if (ws.bufferedAmount > 256 * 1024) {
            ws.terminate()
            return
          }
          ws.send(typeof message === 'string' ? message : JSON.stringify(message))
        },
        check(now) {
          if (!pong || (!conn.player && now - conn.born > 25000)) return ws.terminate()
          if (ws.readyState === WebSocket.OPEN) {
            if (conn.player && !conn.player.ready) conn.send({ type: 'pulse' })
            pong = false
            ws.ping()
          }
        },
        close() {
          if (!closed) {
            closed = true
            ws.close(1000)
            setTimeout(() => ws.terminate(), 800).unref()
          }
        },
        reject() {
          if (!closed) {
            closed = true
            ws.close(1008)
            setTimeout(() => ws.terminate(), 300).unref()
          }
        },
        terminate() {
          ws.terminate()
        },
      }
      clients.add(conn)
      rate.count++
      ws.on('pong', () => {
        if (!traffic()) return conn.reject()
        pong = true
      })
      ws.on('ping', (data) => {
        if (!traffic(5)) return conn.reject()
        ws.pong(data)
      })
      ws.on('message', (bytes, binary) => {
        if (closed || binary || !traffic()) return conn.reject()
        try {
          arena.receive(conn, JSON.parse(bytes.toString('utf8')))
        } catch {
          conn.reject()
        }
      })
      ws.on('error', () => ws.terminate())
      ws.on('close', () => {
        if (!clients.delete(conn)) return
        rate.count--
        rate.last = Date.now()
        closed = true
        arena.drop(conn)
      })
    })
  })
  const step = setInterval(() => {
    if (arena.rooms.size) arena.update()
  }, 8)
  const pulse = setInterval(() => {
    const now = Date.now()
    for (const client of clients) client.check(now)
    for (const [key, rate] of rates) if (!rate.count && now - rate.last > 120000) rates.delete(key)
  }, 10000)
  step.unref()
  pulse.unref()
  return {
    host,
    arena,
    clients,
    listen(port = 3000, address = '127.0.0.1') {
      return new Promise((resolve, reject) => {
        host.once('error', reject)
        host.listen(port, address, () => {
          const local = 'http://127.0.0.1:' + host.address().port
          if (address === '127.0.0.1') {
            addresses.add(local)
            addresses.add('http://localhost:' + host.address().port)
          }
          resolve(local)
        })
      })
    },
    close() {
      clearInterval(step)
      clearInterval(pulse)
      for (const c of clients) c.terminate()
      wss.close()
      return new Promise((resolve) => {
        host.close(resolve)
        host.closeAllConnections()
      })
    },
  }
}
