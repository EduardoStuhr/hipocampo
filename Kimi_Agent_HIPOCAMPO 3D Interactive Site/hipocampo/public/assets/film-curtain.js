(() => {
  function mount() {
    const { gsap } = window
    if (!gsap) return () => {}
    const journey = document.querySelector('.journey')
    const stage = journey.querySelector('.stage')
    const slides = [...journey.querySelectorAll('.slide')]
    const video = journey.querySelector('video')
    const opening = document.querySelector('.opening')
    const count = slides.length
    const media = gsap.matchMedia()
    const controller = new AbortController()
    const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: controller.signal, passive: true })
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
    // Decode the small document set in order as the reader approaches it.
    const prepare = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return
      prepare.disconnect()
      for (const image of aperture.querySelectorAll('img')) {
        if (controller.signal.aborted) break
        try { await image.decode() } catch { /* Native image loading can retry. */ }
      }
    }, { rootMargin: '50% 0px' })
    prepare.observe(stage)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      playback()
    }, { threshold: .15 })
    observer.observe(stage)
    listen(document, 'visibilitychange', playback)
    const wrap = gsap.utils.wrap(0, count)
    media.add({ all: 'all', mobile: '(max-width: 768px)', reduced: '(prefers-reduced-motion: reduce)' }, ctx => {
      const { mobile, reduced } = ctx.conditions
      let current = 0
      let pressure = 0
      const parked = []
      const edge = []
      const heights = [], scales = [], half = [], y = []
      let frameHeight = 0
      function measure() {
        dock = Math.round(scrollY + stage.getBoundingClientRect().top)
        frameHeight = aperture.clientHeight
        stride = Math.max(200, frameHeight * .65)
        aperture.style.setProperty('--aperture-height', frameHeight + 'px')
        parked.length = 0
        slides.forEach((slide, i) => { heights[i] = slide.offsetHeight })
        if (state === 'loop') window.scrollTo({ top: dock, behavior: 'instant' })
      }
      function paint() {
        const phase = wrap(current)
        const from = Math.floor(phase)
        const next = wrap(from + 1)
        // The input filter already provides easing. Keep phase continuous
        // through each centre, including the seam from the letter to the film.
        const fraction = phase - from
        const t = reduced ? Math.round(fraction) : fraction
        const selected = t < .5 ? from : next
        // Place actual image edges together, including adjacent sheets at
        // rest. Only the aperture clips. The selected sheet is never masked.
        for (let i = 0; i < count; i++) {
          scales[i] = mobile
            ? 1
            : (i === from ? 1 - .045*t : i === next ? .955 + .045*t : .955)
          half[i] = heights[i] * scales[i] / 2
        }
        const overlap = mobile ? 0 : 12 * Math.sin(Math.PI*t)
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
          const outside = !tipVisible && Math.abs(y[i]) > (frameHeight / 2 + half[i] + 2)
          if (pressure > .4 && outside && parked[i]) return
          parked[i] = outside
          if (edge[i] !== tipVisible) {
            slide.classList.toggle('has-edge', tipVisible)
            edge[i] = tipVisible
          }
          if (tipVisible) slide.style.setProperty('--edge-y', opposite / scales[i] + 'px')
          const inset = mobile ? 0 : (1 - scales[i]) * 85
          slide.style.transform = `translate3d(${inset}%,${y[i] - heights[i]/2}px,0) scale(${scales[i]})`

        })
        if (selected !== active) {
          active = selected
          slides.forEach((slide, i) => {
            slide.inert = i !== active
            slide.style.zIndex = i === active ? 2 : 1
          })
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
      let ticking = false
      let lastFrame = 0
      function stopMotion() {
        gsap.ticker.remove(updateMotion)
        ticking = false
      }
      function updateMotion() {
        const now = performance.now()
        const ms = Math.max(0, now - lastFrame)
        lastFrame = now
        // Sustained slow frames allow hidden sheets to remain parked.
        pressure = Math.max(0, Math.min(1, pressure + (ms > 24 ? 1 : -.45) * Math.min(ms, 80) / 1000))
        const delta = target - current
        const settled = Math.abs(delta) * stride < .05
        current = settled ? target : current + delta * -Math.expm1(-14 * Math.min(ms, 80) / 1000)
        paint()
        if (settled) {
          current = target = wrap(target)
          stopMotion()
        }
      }
      function turn(pixels) {
        target += pixels / stride
        if (reduced) {
          current = target = wrap(target)
          paint()
        } else if (!ticking) {
          lastFrame = performance.now()
          ticking = true
          gsap.ticker.add(updateMotion)
        }
      }
      const motionVisibility = () => {
        if (document.hidden) { stopMotion(); alignment?.pause() }
        else {
          alignment?.resume()
          if (!reduced && Math.abs(target - current) * stride >= .05 && !ticking) {
            lastFrame = performance.now()
            ticking = true
            gsap.ticker.add(updateMotion)
          }
        }
      }
      document.addEventListener('visibilitychange', motionVisibility, { signal: handlers.signal })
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
          if (state === 'loop' && streak >= (mobile ? 2 : 3)) { exit(); return }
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
      let touchVelocity = 0
      let lastTouchTime = 0
      on('touchstart', e => {
        touchY = e.touches.length === 1 ? e.touches[0].clientY : null
        touchX = e.touches[0].clientX
        touchVelocity = 0
        lastTouchTime = e.timeStamp
        resetGesture()
      })
      on('touchmove', e => {
        if (touchY === null || e.touches.length !== 1) return
        const point = e.touches[0]
        const dy = touchY - point.clientY
        const dx = touchX - point.clientX
        const dt = Math.max(1, e.timeStamp - lastTouchTime)
        touchY = point.clientY
        touchX = point.clientX
        lastTouchTime = e.timeStamp
        if (!dy || Math.abs(dx) > Math.abs(dy) || !e.cancelable || !engage(dy)) return
        e.preventDefault()
        touchVelocity = dy / dt
        if (state === 'loop') gesture(dy)
      }, false)
      on('touchcancel', () => { touchY = null; touchVelocity = 0; resetGesture() })
      on('touchend', () => {
        if (mobile && state === 'loop' && Math.abs(touchVelocity) > .18) {
          turn(Math.max(-frameHeight * .75, Math.min(frameHeight * .75, touchVelocity * 160)))
        }
        touchY = null
        touchVelocity = 0
      })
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
        stopMotion()
        sizes.disconnect()
      }
    })
    return () => {
      prepare.disconnect()
      observer.disconnect(); controller.abort(); media.revert(); video.pause()
      document.documentElement.classList.remove('curtain-ready')
    }
  }
  let cleanup = mount()
  window.addEventListener('pagehide', () => {
    cleanup?.()
    cleanup = null
  })
  window.addEventListener('pageshow', e => { if (e.persisted && !cleanup) cleanup = mount() })
})()
