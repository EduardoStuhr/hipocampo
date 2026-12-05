// The scroll position is the source of truth, not elapsed render time or an
// entrance callback. Loading, refresh, reverse scroll and restored pages all
// resolve to the same camera pose at a given position.
export function houseScrollProgress(value) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}