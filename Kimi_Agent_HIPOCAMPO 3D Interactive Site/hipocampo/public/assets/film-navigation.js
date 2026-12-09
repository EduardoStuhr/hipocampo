// Reuse the exact Home entry when it is visible in the same-tab history.
// Direct entries, adjacent films and browsers without the Navigation API
// keep the ordinary deep link supplied by the server.
const backLink = document.querySelector('a[href^="/#galeria-"]')
backLink.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const navigation = window.navigation
  const previous = navigation?.entries().find(entry => entry.index === navigation.currentEntry.index - 1)
  if (previous?.url !== backLink.href) return
  event.preventDefault()
  // Unlike history.back(), traversal by key reports an aborted request.
  // Keep the deep link usable when the cached Home entry cannot be restored.
  navigation.traverseTo(previous.key).committed.catch(() => {
    if (document.visibilityState !== 'hidden') location.assign(backLink.href)
  })
})

window.addEventListener('pagehide', () => {
  document.querySelectorAll('main video').forEach(video => video.pause())
})

// Watch the button's resting footprint so a moving player can pass beneath it.
// Use a fixed observation area even while the button is raised.
window.addEventListener('DOMContentLoaded', () => {
  const controls = document.querySelector('.credits .film-controls')
  if (!controls) return

  let observer
  const updateFootprint = () => {
    observer?.disconnect()
    backLink.style.removeProperty('--return-clearance')
    const bounds = backLink.getBoundingClientRect()
    const gap = 8
    const footprint = [-Math.floor(bounds.top - gap), -Math.floor(innerWidth - bounds.right),
      0, -Math.floor(bounds.left)].map(inset => inset + 'px').join(' ')
    observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        backLink.style.setProperty('--return-clearance',
          Math.ceil(entry.boundingClientRect.height + bounds.height + gap) + 'px')
      } else {
        backLink.style.removeProperty('--return-clearance')
      }
    }, { rootMargin: footprint })
    observer.observe(controls)
  }
  const resize = new ResizeObserver(updateFootprint)
  resize.observe(backLink)
  resize.observe(controls)
  window.addEventListener('resize', updateFootprint, { passive: true })
})
