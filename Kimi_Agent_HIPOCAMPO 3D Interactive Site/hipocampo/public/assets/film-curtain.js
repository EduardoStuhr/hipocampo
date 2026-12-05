// A document scroll track drives a repeating timeline. One physical player
// stays mounted, including when the last photograph hands back to the film.
(() => {
  function mount() {
    const { gsap, ScrollTrigger } = window
    if (!gsap || !ScrollTrigger) return () => {}
    gsap.registerPlugin(ScrollTrigger)
    const journey = document.querySelector('.journey')
    const stage = journey.querySelector('.stage')
    const slides = [...journey.querySelectorAll('.slide')]
    const output = journey.querySelector('output')
    const video = journey.querySelector('video')
    const opening = document.querySelector('.opening')
    const photo = opening.querySelector('img')
    const count = slides.length
    const media = gsap.matchMedia()
    const controller = new AbortController()
    const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: controller.signal, passive: true })
    // A single native pass ends on the original video. Previous/next can
    // wrap indefinitely, without rebasing the visitor's document scroll.
    journey.style.setProperty('--travel', (count * 58) + 'svh')
    const aperture = stage.querySelector('.aperture')
    for (const slide of slides) {
      const sheet = slide.firstElementChild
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
    let trigger
    const wrap = gsap.utils.wrap(0, count)
    for (const button of journey.querySelectorAll('[data-step]')) {
      listen(button, 'click', () => {
        const direction = Number(button.dataset.step)
        let step = active + direction
        if (step < 0) step = count - 1
        window.scrollTo({ top: trigger.start + (trigger.end - trigger.start) * step / count, behavior: 'instant' })
        ScrollTrigger.update()
      })
    }
    media.add({ all: 'all', reduced: '(prefers-reduced-motion: reduce)', mouse: '(hover: hover) and (pointer: fine)' }, ctx => {
      const { reduced, mouse } = ctx.conditions
      const playhead = { phase: 0 }
      const timeline = gsap.timeline({ paused: true })
      const heights = []
      function measure() {
        aperture.style.setProperty('--aperture-height', aperture.clientHeight + 'px')
        slides.forEach((slide, i) => { heights[i] = slide.offsetHeight })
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
        const scales = slides.map((_, i) => i === from ? 1 - .045*t : i === next ? .955 + .045*t : .955)
        const half = heights.map((height, i) => height * scales[i] / 2)
        const overlap = 12 * Math.sin(Math.PI*t)
        const span = half[from] + half[next] - overlap
        const y = []
        y[from] = -span * t
        y[next] = y[from] + span
        const previous = wrap(from - 1)
        y[previous] = y[from] - half[from] - half[previous]
        for (let n = 2; n < count - 1; n++) {
          const i = wrap(from + n), before = wrap(i - 1)
          y[i] = y[before] + half[before] + half[i]
        }
        slides.forEach((slide, i) => {
          const inset = (1 - scales[i]) * 85
          slide.style.transform = `translate3d(${inset}%,${y[i] - heights[i]/2}px,0) scale(${scales[i]})`
          slide.style.zIndex = i === selected ? 2 : 1
        })
        if (selected !== active) {
          active = selected
          output.value = (active + 1) + ' / ' + count
          slides.forEach((slide, i) => { slide.inert = i !== active })
          playback()
        }
      }
      timeline.to(playhead, { phase: count, duration: count, ease: 'none', onUpdate: paint })
      measure()
      trigger = ScrollTrigger.create({
        trigger: journey, animation: timeline, scrub: true,
        start: () => 'top+=' + (getComputedStyle(stage).position === 'sticky' ? journey.querySelector('.credit-copy').offsetHeight : 0) + ' top',
        end: () => 'bottom ' + stage.offsetHeight + 'px',
        onRefresh() { measure(); paint() },
      })
      const sizes = new ResizeObserver(() => { measure(); paint() })
      sizes.observe(aperture)
      sizes.observe(journey.querySelector('.credit-copy'))
      paint()
      const pointer = new AbortController()
      if (!reduced && mouse) {
        gsap.set(photo, { scale: 1.045 })
        const setters = ['xPercent', 'yPercent', 'rotationX', 'rotationY'].map(key =>
          gsap.quickTo(photo, key, { duration: .55, ease: 'power3.out' }))
        function tilt(x, y) {
          setters[0](x); setters[1](y); setters[2](-y * .65); setters[3](x * .65)
        }
        opening.addEventListener('pointermove', e => {
          const box = opening.getBoundingClientRect()
          tilt(2 * (e.clientX - box.left) / box.width - 1, 2 * (e.clientY - box.top) / box.height - 1)
        }, { passive: true, signal: pointer.signal })
        opening.addEventListener('pointerleave', () => tilt(0, 0), { signal: pointer.signal })
      } else if (!reduced) {
        gsap.fromTo(photo, { scale: 1.06, yPercent: -2 }, { yPercent: 2, ease: 'none',
          scrollTrigger: { trigger: opening, start: 'top top', end: 'bottom top', scrub: true } })
      }
      return () => {
        pointer.abort()
        sizes.disconnect()
      }
    })
    return () => {
      observer.disconnect(); controller.abort(); media.revert(); video.pause()
      document.documentElement.classList.remove('curtain-ready')
    }
  }
  let cleanup = mount()
  window.addEventListener('pagehide', () => cleanup())
  window.addEventListener('pageshow', e => { if (e.persisted) cleanup = mount() })
})()
