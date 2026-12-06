// Adapt only the WebGL drawing buffer after sustained slow frames. Textures,
// CSS layout and exported photographs retain their original resolution.
export function createRenderBudget(renderer, { maxPixelRatio = 1.25, minPixelRatio = .8, onQualityChange } = {}) {
  let width = 1, height = 1
  let maximum = Math.min(window.devicePixelRatio || 1, maxPixelRatio)
  let level = 0
  const tiers = () => [maximum, Math.min(maximum, Math.sqrt(maximum * minPixelRatio)), Math.min(maximum, minPixelRatio)]
  let ratio = maximum, last = null, slow = 0, fast = 0, changedAt = -Infinity
  let resized = false
  let adjustments = 0
  const apply = nextLevel => {
    level = nextLevel
    ratio = Math.round(tiers()[level] * 100) / 100
    renderer.setDrawingBufferSize(width, height, ratio)
    adjustments++
    onQualityChange?.({ level: ['high', 'balanced', 'low'][level], shadowSize: [1024, 768, 512][level] })
  }
  return {
    resize(w, h) {
      const nextMaximum = Math.min(window.devicePixelRatio || 1, maxPixelRatio)
      if (resized && width === w && height === h && maximum === nextMaximum) return
      resized = true
      width = Math.max(1, w); height = Math.max(1, h)
      maximum = nextMaximum
      ratio = Math.round(tiers()[level] * 100) / 100
      renderer.setDrawingBufferSize(width, height, ratio)
      this.reset()
    },
    reset() { last = null; slow = fast = 0 },
    sample(now, renderedPreviousFrame = true) {
      if (typeof document !== 'undefined' && document.hidden) { this.reset(); return false }
      if (last === null) { last = now; return false }
      const dt = now - last
      last = now
      // Held gestures keep RAF alive to retain one sampling sequence. Their
      // unchanged frames contain no GPU work and cannot establish recovery.
      // Advance the clock so their idle time never becomes a slow-frame sample.
      if (!renderedPreviousFrame) { fast = 0; return false }
      if (dt <= 0) return false
      slow = dt > 25 ? slow + 1 : Math.max(0, slow - 1)
      fast = dt < 19 ? fast + 1 : 0
      if (slow >= 6 && now - changedAt >= 2000 && level < 2 && ratio > tiers()[level + 1]) {
        apply(level + 1)
        slow = fast = 0; changedAt = now
        return true
      }
      // Recovery is deliberately slower to avoid repeated buffer reallocations.
      if (fast >= 180 && now - changedAt >= 6000 && level > 0 && ratio < tiers()[level - 1]) {
        apply(level - 1)
        slow = fast = 0; changedAt = now
        return true
      }
      return false
    },
    inspect: () => ({ pixelRatio: ratio, maximum, adjustments, quality: ['high', 'balanced', 'low'][level], levels: tiers() }),
  }
}
