(() => {
  function mount() {
    const opening = document.querySelector('.opening')
    const background = opening.querySelector('.opening-motion')
    const controller = new AbortController()
    const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: controller.signal })
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
    const startOnMount = background.preload === 'auto'
    const fallback = opening.querySelector('.opening-play')
    let openingVisible = false
    let starting = false
    const shouldPlay = () => openingVisible && !motionPreference.matches && !document.hidden
    function syncOpening() {
      if (!shouldPlay()) {
        background.pause()
        background.classList.remove('is-playing')
        if (fallback) fallback.hidden = true
        return
      }
      const desktopSrc = matchMedia('(min-width: 769px)').matches && background.dataset.desktopSrc
      if ((desktopSrc || !background.currentSrc) && !background.src) {
        background.src = desktopSrc || background.querySelector('source').src
      }
      if (startOnMount) {
        if (!background.paused) {
          if (background.readyState >= 3) showPlayback()
          return
        }
        if (starting) return
        background.muted = true
        starting = true
      }
      background.play().catch(error => {
        if (background.paused) background.classList.remove('is-playing')
        if (fallback && error.name === 'NotAllowedError' && shouldPlay()) fallback.hidden = false
      }).finally(() => { starting = false })
    }
    function showPlayback() {
      background.classList.add('is-playing')
      if (fallback) fallback.hidden = true
    }
    listen(background, 'playing', () => {
      if (shouldPlay()) showPlayback()
      else syncOpening()
    })
    listen(background, 'error', () => background.classList.remove('is-playing'))
    listen(motionPreference, 'change', syncOpening)
    listen(document, 'visibilitychange', syncOpening)
    const openingObserver = new IntersectionObserver(([entry]) => {
      openingVisible = entry.isIntersecting && entry.intersectionRatio > 0
      syncOpening()
    }, { threshold: [0, .001] })
    openingObserver.observe(opening)
    if (startOnMount) {
      listen(background, 'canplay', syncOpening)
      if (fallback) listen(fallback, 'click', syncOpening)
      // Initial playback must also work before the observer has delivered
      // its first entry. Later starts and pauses still track visibility.
      const bounds = opening.getBoundingClientRect()
      openingVisible = bounds.bottom > 0 && bounds.top < innerHeight
      syncOpening()
    }
    return () => {
      openingObserver.disconnect()
      controller.abort()
      background.pause()
    }
  }
  let cleanup = mount()
  window.addEventListener('pagehide', () => {
    cleanup?.()
    cleanup = null
  })
  window.addEventListener('pageshow', e => { if (e.persisted && !cleanup) cleanup = mount() })
})()
