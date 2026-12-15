import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { loadField } from '../assets/world-nTRmKwOz.js'

export function loadWorld() {
  const read = (name) => readFileSync(new URL('../' + name, import.meta.url))
  const mask = (name) => {
    const { data, width: w, height: h } = PNG.sync.read(read('assets/map/' + name + '.png'))
    return { data, w, h }
  }
  return loadField(JSON.parse(read('art/surface/arena.json')), mask('walk'), mask('water'))
}
