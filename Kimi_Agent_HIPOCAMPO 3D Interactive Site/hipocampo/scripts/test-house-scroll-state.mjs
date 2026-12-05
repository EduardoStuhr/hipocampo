import assert from 'node:assert/strict'
import { houseScrollProgress } from '../public/assets/house-scroll-state.js'

// Rapid descent: the next drawn frame must use the current scroll position.
for (const value of [0, .12, .85, 1]) assert.equal(houseScrollProgress(value), value)
// Rapid ascent must not depend on a prior entrance or on elapsed time.
for (const value of [1, .7, .05, 0]) assert.equal(houseScrollProgress(value), value)
// Loading/restoration halfway through the section yields that exact pose.
assert.equal(houseScrollProgress(.63), .63)
assert.equal(houseScrollProgress(.63), .63)
assert.equal(houseScrollProgress(-1), 0)
assert.equal(houseScrollProgress(2), 1)
assert.equal(houseScrollProgress(Number.NaN), 0)
console.log('House: rapid descent, rapid ascent, middle restoration and bounded scroll passed')