// Run after npm run build. A changed image must never reuse an immutable URL.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

const root = new URL('../dist/', import.meta.url)
const read = path => readFileSync(new URL(path, root))
const source = new URL('../public/images/map/', import.meta.url)
const digest = createHash('sha256')
for (const file of readdirSync(source).sort()) {
  const hash = createHash('sha256').update(readFileSync(new URL(file, source))).digest('hex')
  digest.update(JSON.stringify([file, hash]))
}
const prefix = '/images/map/' + digest.digest('hex').slice(0, 16)
const rules = read('_headers').toString()
assert(rules.includes(prefix + '/*\n  Cache-Control: public, max-age=31536000, immutable'))
assert(!rules.includes('/images/map/*\n'))
const manifest = JSON.parse(read(prefix.slice(1) + '/manifest.json'))
for (const piece of manifest.pieces) {
  assert(piece.src.startsWith(prefix + '/'))
  for (const path of [piece.src, piece.src.replace('.webp', '-hd.webp')]) {
    assert.deepEqual(read(path.slice(1)), readFileSync(new URL(path.split('/').pop(), source)))
  }
}
console.log('Manifesto, miniaturas e texturas HD correspondem ao hash publicado')
