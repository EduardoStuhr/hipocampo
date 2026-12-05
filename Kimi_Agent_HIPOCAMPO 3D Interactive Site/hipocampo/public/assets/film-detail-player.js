import { mountFilmControls } from './film-controls.js'

const video = document.querySelector('.credits video')
const dispose = mountFilmControls(video, video.getAttribute('aria-label'))
// Ioiô also tracks which of its four moving sheets is selected.
let observer
if (!video.closest('.journey')) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false
  function update() {
    if (!visible || document.hidden) video.pause()
    else if (!video.dataset.manualPause && !motion.matches) video.play().catch(() => {})
  }
  observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update() })
  observer.observe(video)
  document.addEventListener('visibilitychange', update)
  window.addEventListener('pageshow', update)
}
window.addEventListener('pagehide', event => {
  if (event.persisted) return
  observer?.disconnect()
  dispose()
})
