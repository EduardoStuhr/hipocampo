import assert from 'node:assert/strict'
import { createRenderBudget } from '../public/assets/render-budget.js'
globalThis.window = { devicePixelRatio: 2 }

function fixture(options) {
  const calls = []
  const renderer = {
    setDrawingBufferSize(w, h, ratio) {
      assert.ok(w > 0 && h > 0)
      calls.push(ratio)
    },
  }
  const budget = createRenderBudget(renderer, options)
  budget.resize(1366, 768)
  let now = 0
  budget.sample(now)
  return {
    budget, calls,
    tick(dt, count = 1, rendered = true) {
      for (let i = 0; i < count; i++) { now += dt; budget.sample(now, rendered) }
    },
  }
}

const sustained = fixture()
sustained.budget.resize(1366, 768)
assert.equal(sustained.calls.length, 1)
sustained.tick(16.7, 60)
sustained.tick(120)
sustained.tick(16.7, 60)
assert.equal(sustained.budget.inspect().pixelRatio, 1.25, 'one hiccup must not degrade resolution')
sustained.tick(40, 300)
assert.equal(sustained.budget.inspect().pixelRatio, .8, 'sustained render load must lower quality')
assert.ok(sustained.calls.every(r => r >= .8 && r <= 1.25))

// A held, stationary gesture still schedules RAFs, but renders no scene.
// It must neither recover quality nor contribute old idle time to the next dt.
sustained.tick(16.7, 900, false)
assert.equal(sustained.budget.inspect().pixelRatio, .8, 'idle RAFs must not count as fast renders')
sustained.tick(16.7, 179)
assert.equal(sustained.budget.inspect().pixelRatio, .8, 'recovery needs 180 rendered fast frames')
sustained.tick(16.7)
assert.equal(sustained.budget.inspect().pixelRatio, 1, '180 real fast frames must permit balanced-tier recovery')
sustained.tick(16.7, 179)
sustained.tick(6000, 1, false)
sustained.tick(16.7)
assert.equal(sustained.budget.inspect().pixelRatio, 1, 'idle frame breaks the recovery streak')

const slowAcrossIdle = fixture()
slowAcrossIdle.tick(40, 5)
slowAcrossIdle.tick(6000, 1, false)
assert.equal(slowAcrossIdle.budget.inspect().pixelRatio, 1.25, 'idle RAF must not trigger an adjustment')
slowAcrossIdle.tick(16.7)
assert.equal(slowAcrossIdle.budget.inspect().pixelRatio, 1.25, 'idle gap must not inflate the next rendered interval')
slowAcrossIdle.tick(40, 2)
assert.equal(slowAcrossIdle.budget.inspect().pixelRatio, 1, 'idle RAF must preserve prior slow-frame evidence')

const paused = fixture()
paused.tick(40, 5)
paused.budget.reset()
paused.tick(120000)
paused.tick(40)
assert.equal(paused.budget.inspect().pixelRatio, 1.25, 'reset must ignore pause and clear stale slow-frame evidence')

const islands = fixture({ maxPixelRatio: 1, minPixelRatio: .65 })
assert.equal(islands.budget.inspect().pixelRatio, 1, 'islands can cap DPR independently')
islands.tick(40, 300)
assert.equal(islands.budget.inspect().pixelRatio, .65, 'islands can use a lower floor under sustained load')
assert.ok(islands.calls.every(r => r >= .65 && r <= 1))
islands.tick(16.7, 1800)
assert.equal(islands.budget.inspect().pixelRatio, 1, 'recovery must respect configured maximum')

window.devicePixelRatio = 1
const desktop = fixture({ minPixelRatio: .55 })
desktop.tick(40, 300)
assert.equal(desktop.budget.inspect().pixelRatio, .55, 'a standard-density display must reach the low tier')
window.devicePixelRatio = .6
islands.budget.resize(800, 600)
islands.tick(100, 90)
assert.equal(islands.budget.inspect().pixelRatio, .6, 'never supersample beyond native DPR even below the configured floor')
window.devicePixelRatio = 2
const threeLevels = fixture()
assert.deepEqual(threeLevels.budget.inspect().levels, [1.25, 1, .8], 'house exposes exactly three quality levels')
assert.equal(threeLevels.budget.inspect().quality, 'high')
threeLevels.tick(40, 6)
assert.equal(threeLevels.budget.inspect().quality, 'balanced')
threeLevels.tick(40, 30)
assert.equal(threeLevels.budget.inspect().quality, 'balanced', 'cooldown prevents oscillation')
threeLevels.tick(40, 100)
assert.equal(threeLevels.budget.inspect().quality, 'low')
globalThis.document = { hidden: true }
threeLevels.tick(16.7, 600)
assert.equal(threeLevels.budget.inspect().quality, 'low', 'hidden tabs cannot establish quality recovery')
delete globalThis.document
console.log('Render budget: three stable tiers, sustained load, rendered-only recovery, hidden tabs and bounds passed')
