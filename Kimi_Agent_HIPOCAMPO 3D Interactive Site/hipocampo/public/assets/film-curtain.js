(() => {
  function mount() {
    const { gsap } = window
    if (!gsap) return () => {}
    const journey = document.querySelector('.journey')
    const stage = journey.querySelector('.stage')
    const slides = [...journey.querySelectorAll('.slide')]
    const video = journey.querySelector('video')
    const opening = document.querySelector('.opening')
    const background = opening.querySelector('.opening-motion')
    const count = slides.length
    const media = gsap.matchMedia()
    const controller = new AbortController()
    const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: controller.signal, passive: true })
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
    let openingVisible = false
    const shouldPlay = () => openingVisible && !motionPreference.matches && !document.hidden
    function syncOpening() {
      if (!shouldPlay()) {
        background.pause()
        background.classList.remove('is-playing')
        return
      }
      if (!background.src) background.src = background.dataset.src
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
    const aperture = stage.querySelector('.aperture')
    for (const slide of slides) {
      const sheet = slide.firstElementChild
      slide.style.setProperty('--edge-image', 'url("' + (sheet.poster || sheet.src) + '")')
      slide.style.setProperty('--aspect', Number(sheet.getAttribute('width')) / Number(sheet.getAttribute('height')))
    }
    document.documentElement.classList.add('curtain-ready')
    let active = -1
    let resume = false
    let visible = false
    function playback() {
      if (active !== 0 || !visible || document.hidden) {
        if (!video.paused) { resume = true; video.pause() }
      } else if (resume) {
        resume = false
        video.play().catch(() => {})
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      playback()
    }, { threshold: .15 })
    observer.observe(stage)
    listen(document, 'visibilitychange', playback)
    const wrap = gsap.utils.wrap(0, count)
    media.add({ all: 'all', reduced: '(prefers-reduced-motion: reduce)' }, ctx => {
      const { reduced } = ctx.conditions
      const playhead = { phase: 0 }
      const heights = [], scales = [], half = [], y = []
      let frameHeight = 0
      function measure() {
        dock = Math.round(scrollY + stage.getBoundingClientRect().top)
        frameHeight = aperture.clientHeight
        stride = Math.max(200, frameHeight * .65)
        aperture.style.setProperty('--aperture-height', frameHeight + 'px')
        slides.forEach((slide, i) => { heights[i] = slide.offsetHeight })
        if (state === 'loop') window.scrollTo({ top: dock, behavior: 'instant' })
      }
      function paint() {
        const phase = wrap(playhead.phase)
        const from = Math.floor(phase)
        const next = wrap(from + 1)
        const fraction = gsap.utils.clamp(0, 1, (phase - from - .12) / .76)
        const t = reduced ? Math.round(fraction) : fraction * fraction * (3 - 2 * fraction)
        const selected = t < .5 ? from : next
        // Place actual image edges together, including adjacent sheets at
        // rest. Only the aperture clips. The selected sheet is never masked.
        for (let i = 0; i < count; i++) {
          scales[i] = i === from ? 1 - .045*t : i === next ? .955 + .045*t : .955
          half[i] = heights[i] * scales[i] / 2
        }
        const overlap = 12 * Math.sin(Math.PI*t)
        const span = half[from] + half[next] - overlap
        y[from] = -span * t
        y[next] = y[from] + span
        for (let n = 2; n < count; n++) {
          const i = wrap(from + n), before = wrap(i - 1)
          y[i] = y[before] + half[before] + half[i]
        }
        const circumference = half.reduce((sum, h) => sum + 2*h, 0) - overlap
        slides.forEach((slide, i) => {
          // Recycle at the far side of the ring. On tall phones a sheet
          // can span both edges; paint its opposite tip without a second player.
          if (!circumference) return
          y[i] -= Math.round(y[i] / circumference) * circumference
          const opposite = y[i] > 0 ? -circumference : circumference
          const tipVisible = Math.abs(y[i] + opposite) < frameHeight / 2 + half[i]
          slide.classList.toggle('has-edge', tipVisible)
          if (tipVisible) slide.style.setProperty('--edge-y', opposite / scales[i] + 'px')
          const inset = (1 - scales[i]) * 85
          slide.style.transform = `translate3d(${inset}%,${y[i] - heights[i]/2}px,0) scale(${scales[i]})`
          if (active !== selected) slide.style.zIndex = i === selected ? 2 : 1
        })
        if (selected !== active) {
          active = selected
          slides.forEach((slide, i) => { slide.inert = i !== active })
          playback()
        }
      }
      // Only the docked spread consumes vertical gestures. Above it and below
      // it, the browser owns the document scroll (including the footer).
      let dock = 0
      let stride = 1
      let target = 0
      let streak = 0
      let lastWheel = -Infinity
      let direction = 0
      let distance = 0
      let counted = false
      let state = 'opening'
      let alignment
      function align(destination, moving, settled) {
        alignment?.kill()
        state = moving
        const cursor = { y: scrollY }
        const finish = () => {
          window.scrollTo({ top: destination(), behavior: 'instant' })
          state = settled
        }
        if (reduced) { finish(); return }
        alignment = gsap.to(cursor, {
          y: destination(), duration: .38, ease: 'power3.out',
          onUpdate: () => window.scrollTo({ top: cursor.y, behavior: 'instant' }),
          onComplete: finish,
        })
      }
      function enter() {
        if (document.activeElement.closest('#film-nav')) {
          stage.tabIndex = -1
          stage.focus({ preventScroll: true })
        }
        streak = 0
        resetGesture()
        align(() => dock, 'entering', 'loop')
      }
      const handlers = new AbortController()
      const on = (name, callback, passive = true) =>
        window.addEventListener(name, callback, { signal: handlers.signal, passive })
      function turn(pixels) {
        target += pixels / stride
        if (reduced) {
          playhead.phase = target
          paint()
        } else easePhase(target)
      }
      const easePhase = gsap.quickTo(playhead, 'phase', {
        duration: .28, ease: 'power3.out', onUpdate: paint,
      })
      function exit() {
        streak = 0
        opening.setAttribute('tabindex', '-1')
        opening.focus({ preventScroll: true })
        align(() => 0, 'leaving', 'opening')
      }
      function resetGesture() { direction = 0; distance = 0; counted = false }
      function gesture(dy) {
        const sign = Math.sign(dy)
        if (sign !== direction) {
          distance = 0
          counted = false
          direction = sign
        }
        distance += Math.abs(dy)
        if (!counted && distance >= 18) {
          counted = true
          streak = sign < 0 ? streak + 1 : 0
          if (state === 'loop' && streak >= 3) { exit(); return }
        }
        turn(dy)
      }
      function engage(dy) {
        if (document.fullscreenElement) return false
        if (state === 'leaving') {
          if (dy <= 0) return true
          // A fresh downward gesture can interrupt the tail of the exit tween.
          alignment?.kill()
          state = 'opening'
        }
        if (state === 'opening' && dy > 0 && scrollY + dy >= dock - frameHeight * .16) enter()
        return state === 'entering' || state === 'loop'
      }
      on('wheel', e => {
        if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return
        const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1)
        if (!engage(dy)) return
        e.preventDefault()
        if (state !== 'loop') return
        if (e.timeStamp - lastWheel > 170) resetGesture()
        lastWheel = e.timeStamp
        gesture(dy)
      }, false)
      let touchY = null
      let touchX = 0
      on('touchstart', e => {
        touchY = e.touches.length === 1 ? e.touches[0].clientY : null
        touchX = e.touches[0].clientX
        resetGesture()
      })
      on('touchmove', e => {
        if (touchY === null || e.touches.length !== 1) return
        const point = e.touches[0]
        const dy = touchY - point.clientY
        const dx = touchX - point.clientX
        touchY = point.clientY
        touchX = point.clientX
        if (!dy || Math.abs(dx) > Math.abs(dy) || !e.cancelable || !engage(dy)) return
        e.preventDefault()
        if (state === 'loop') gesture(dy)
      }, false)
      on('keydown', e => {
        if ((state !== 'loop' && state !== 'entering') || e.altKey || e.ctrlKey || e.metaKey || document.fullscreenElement) return
        if (e.key === 'Escape') { e.preventDefault(); exit(); return }
        if (e.target.closest('video,button,a,input')) return
        const steps = { ArrowUp: -1, PageUp: -1, ArrowDown: 1, PageDown: 1 }
        if (steps[e.key]) { e.preventDefault(); turn(steps[e.key] * stride) }
      }, false)
      let lastY = scrollY
      on('scroll', () => {
        const position = scrollY
        const down = position > lastY
        lastY = position
        if (document.activeElement.closest('#film-nav')) {
          alignment?.kill()
          state = 'opening'
          return
        }
        if (state === 'opening' && down && position >= dock - frameHeight * .16) enter()
        // Native inertia can outlive the touch that started above the panel.
        if (state === 'loop' && position !== dock)
          window.scrollTo({ top: dock, behavior: 'instant' })
      })
      measure()
      const sizes = new ResizeObserver(() => { measure(); paint() })
      sizes.observe(opening)
      sizes.observe(aperture)
      sizes.observe(journey.querySelector('.credit-copy'))
      paint()
      return () => {
        alignment?.kill()
        handlers.abort()
        easePhase.tween.kill()
        sizes.disconnect()
      }
    })
    return () => {
      openingObserver.disconnect()
      background.pause()
      observer.disconnect(); controller.abort(); media.revert(); video.pause()
      document.documentElement.classList.remove('curtain-ready')
    }
  }
  let cleanup = mount()
  window.addEventListener('pagehide', () => cleanup())
  window.addEventListener('pageshow', e => { if (e.persisted) cleanup = mount() })
})()
