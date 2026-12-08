(() => {
  // A rejected autoplay request stays on the poster, including on history restore.
  let autoplayUnavailable = false

  function mount() {
    const opening = document.querySelector('.opening')
    const background = opening.querySelector('.opening-motion')
    const controller = new AbortController()
    const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: controller.signal })
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
    const bounds = opening.getBoundingClientRect()
    let openingVisible = bounds.bottom > 0 && bounds.top < innerHeight
    let attempted = false
    let frameId
    background.defaultMuted = true
    background.muted = true

    const shouldPlay = () => openingVisible && !motionPreference.matches && !document.hidden
    function showFrame() {
      frameId = undefined
      if (shouldPlay() && !background.paused) background.classList.add('is-playing')
    }
    function waitForFrame() {
      if (typeof background.requestVideoFrameCallback === 'function' && frameId === undefined) {
        frameId = background.requestVideoFrameCallback(showFrame)
      }
    }
    function showPoster() {
      if (frameId !== undefined) background.cancelVideoFrameCallback(frameId)
      frameId = undefined
      background.classList.remove('is-playing')
    }
    function stopPlayback() {
      background.pause()
      showPoster()
    }
    function syncOpening() {
      if (!shouldPlay()) {
        attempted = false
        stopPlayback()
        return
      }
      if (autoplayUnavailable || attempted) return
      attempted = true
      if (!background.paused) {
        waitForFrame()
        return
      }
      // Some browsers leave currentSrc empty while resolving media-qualified sources.
      if (!background.currentSrc && !background.src) {
        const selected = Array.from(background.querySelectorAll('source')).find(source => matchMedia(source.media).matches)
        if (selected) background.src = selected.src
      }
      background.play().catch(error => {
        if (controller.signal.aborted || error.name === 'AbortError') return
        autoplayUnavailable = true
        stopPlayback()
        console.debug('Autoplay da abertura indisponível:', error.name)
      })
    }

    listen(background, 'playing', () => {
      if (shouldPlay() && !autoplayUnavailable) waitForFrame()
      else stopPlayback()
    })
    if (typeof background.requestVideoFrameCallback !== 'function') {
      listen(background, 'timeupdate', () => {
        if (background.readyState >= 2 && background.currentTime > 0) showFrame()
      })
    }
    listen(background, 'pause', () => {
      if (background.paused) showPoster()
    })
    listen(background, 'error', showPoster)
    listen(motionPreference, 'change', syncOpening)
    listen(document, 'visibilitychange', syncOpening)
    const observer = new IntersectionObserver(([entry]) => {
      openingVisible = entry.isIntersecting && entry.intersectionRatio > 0
      syncOpening()
    }, { threshold: [0, .001] })
    observer.observe(opening)
    syncOpening()

    return () => {
      observer.disconnect()
      controller.abort()
      stopPlayback()
    }
  }
  let cleanup = mount()
  window.addEventListener('pagehide', () => {
    cleanup?.()
    cleanup = null
  })
  window.addEventListener('pageshow', e => { if (e.persisted && !cleanup) cleanup = mount() })
})()
