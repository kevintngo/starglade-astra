// Rebuild the two existing offline indexes whenever the frontend is changed.
// Keep the browser asset allowlist separate from the server and its settings.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const asset = (file) => resolve(root, file)
const read = (file) => readFileSync(asset(file), 'utf8')
const fingerprint = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 16)
const option = process.argv[2]
if (option) {
  const server = option === 'local' ? '' : new URL(option).origin
  if (server && (!server.startsWith('https://') || server !== option.replace(/\/$/, ''))) {
    throw new Error('Provide an HTTPS origin without credentials, paths or query strings, or use local')
  }
  const region = 'assets/region.js'
  const config = read(region).replace(
    /^export const gameServer = .*$/m,
    'export const gameServer = ' + JSON.stringify(server),
  )
  if (!config.includes('export const gameServer = ' + JSON.stringify(server)))
    throw new Error('Missing server configuration')
  writeFileSync(asset(region), config)
}
const lines = read('sw.js').split('\n')
if (!lines[0].startsWith('const table=') || !lines[1].startsWith('const lengths='))
  throw new Error('Unexpected game manifest')
const table = JSON.parse(lines[0].slice('const table='.length))
const lengths = []
for (const file of Object.keys(table)) {
  const data = readFileSync(asset(file))
  table[file] = fingerprint(data)
  lengths.push(data.length)
}
lines[0] = 'const table=' + JSON.stringify(table)
lines[1] = 'const lengths=' + JSON.stringify(lengths)
const worker = lines.join('\n')
writeFileSync(asset('sw.js'), worker)
writeFileSync(asset('site-index.json'), JSON.stringify({ ...table, 'sw.js': fingerprint(worker) }))
console.log('Indexed', lengths.length, 'game assets')
