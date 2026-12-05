(() => {
  function mount() {
    const opening = document.querySelector('.opening')
    const background = opening.querySelector('.opening-motion')
    const controller = new AbortController()
    const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: controller.signal })
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
    let openingVisible = false
    const shouldPlay = () => openingVisible && !motionPreference.matches && !document.hidden
    function syncOpening() {
      if (!shouldPlay()) {
        background.pause()
        background.classList.remove('is-playing')
        return
      }
      const desktopSrc = matchMedia('(min-width: 769px)').matches && background.dataset.desktopSrc
      if ((desktopSrc || !background.currentSrc) && !background.src) {
        background.src = desktopSrc || background.querySelector('source').src
      }
      background.play().catch(() => {
        if (background.paused) background.classList.remove('is-playing')
      })
    }
    listen(background, 'playing', () => {
      if (shouldPlay()) background.classList.add('is-playing')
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
