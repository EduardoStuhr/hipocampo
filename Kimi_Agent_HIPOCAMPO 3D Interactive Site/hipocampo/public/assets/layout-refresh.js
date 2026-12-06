import { t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'

// Several independently mounted chapters change flow in the same frame.
// ScrollTrigger measures every pin on refresh, so perform one pass after layout.
let frame = 0
export function requestLayoutRefresh() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    ScrollTrigger.refresh()
  })
}
window.addEventListener('pagehide', () => {
  cancelAnimationFrame(frame)
  frame = 0
})
