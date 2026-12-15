import { makeServer } from './host.mjs'
const env = process.env
const external = env.PUBLIC_ORIGIN
const origins = external ? [external, 'https://kevintngo.github.io'] : []
const address = env.BIND || '127.0.0.1'
if (
  address !== '127.0.0.1' &&
  (!external || !external.startsWith('https://') || new URL(external).origin !== external)
) {
  throw new Error('Set PUBLIC_ORIGIN to the public HTTPS origin before enabling a network listener.')
}
const limit = Number(env.MAX_MATCHES || 2)
if (!Number.isInteger(limit) || limit < 1 || limit > 16) throw new Error('MAX_MATCHES must be 1–16')
const server = makeServer({
  origins,
  trustProxy: env.TRUST_PROXY === '1',
  serveGame: env.SERVE_GAME !== '0',
  options: { matches: limit, rooms: limit + 8 },
  maxClients: limit * 10 + 44,
})
const local = await server.listen(Number(env.PORT || 3000), address)
console.log('Starglade ready', external || local, 'maximum simultaneous matches', limit)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, async () => {
    await server.close()
    process.exit(0)
  })
