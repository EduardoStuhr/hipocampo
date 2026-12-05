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
