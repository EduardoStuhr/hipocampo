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
    journey.style.setProperty('--travel', (count * 3 * 70) + 'svh')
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
    let position = 0
    let onStage = false
    let circulated = false
    const wrap = gsap.utils.wrap(0, count)
    listen(stage, 'pointerenter', () => { onStage = true })
    listen(stage, 'pointerleave', () => { onStage = false })
    listen(stage, 'touchstart', () => { onStage = true })
    function goTo(index) {
      const step = (trigger.end - trigger.start) / (count * 3)
      const next = count + wrap(index)
      window.scrollTo(0, trigger.start + next * step)
      ScrollTrigger.update()
    }
    for (const button of journey.querySelectorAll('[data-step]')) {
      listen(button, 'click', () => goTo(active + Number(button.dataset.step)))
    }
    media.add({ all: 'all', reduced: '(prefers-reduced-motion: reduce)', mouse: '(hover: hover) and (pointer: fine)' }, ctx => {
      const { reduced, mouse } = ctx.conditions
      const timeline = gsap.timeline({ paused: true, repeat: -1 })
      const reveal = { value: 0 }
      slides.forEach((_, i) => {
        timeline.set(reveal, { value: 0 }, i)
          .to(reveal, { value: 1, duration: .72, ease: 'sine.inOut' }, i + .28)
      })
      let heights = []
      function measure() { heights = slides.map(slide => slide.offsetHeight) }
      measure()
      function draw(self) {
        position = self.progress * count * 3
        // Rebase by one complete turn, preserving the precise fractional
        // position. Scrolling in the credits or using the exit link stays native.
        if (onStage && self.isActive && !document.fullscreenElement) {
          if (position >= count * 2 || (circulated && position < count * .5)) {
            const shift = position >= count * 2 ? -count : count
            circulated = true
            window.scrollTo(0, self.scroll() + shift * (self.end - self.start) / (count * 3))
            position += shift
          }
        }
        const phase = wrap(position)
        const index = Math.floor(phase)
        const next = (index + 1) % count
        const fraction = phase - index
        timeline.time(phase, true)
        const selected = fraction >= .64 ? next : index
        const t = reduced ? Number(selected === next) : reveal.value
        // Both media edges meet at this seam, even when the original
        // documents have radically different aspect ratios.
        const seam = (heights[index] * (1 - t) - heights[next] * t) / 2
        slides.forEach((slide, i) => {
          const incoming = i === next
          const showing = (i === index && t < 1) || (incoming && t > 0)
          slide.style.visibility = showing ? 'visible' : 'hidden'
          if (!showing) return
          const scale = incoming ? 1 + .025 * (1 - t) : 1 - .025 * t
          const height = heights[i] * scale
          const y = incoming ? seam : -height / 2 - heights[index] * .12 * t
          const shown = incoming ? t : gsap.utils.clamp(0, 1, (seam - y) / height)
          slide.style.transform = `translate3d(${incoming ? 2 * (1-t) : -2*t}%,${y}px,0) scale(${scale})`
          slide.style.clipPath = `inset(0 0 ${100 * (1 - shown)}% 0)`
          slide.style.zIndex = incoming ? 2 : 1
        })
        if (selected !== active) {
          active = selected
          output.value = (active + 1) + ' / ' + count
          slides.forEach((slide, i) => { slide.inert = i !== active })
          playback()
        }
      }
      trigger = ScrollTrigger.create({ trigger: journey, start: 'top top', end: 'bottom bottom', onUpdate: draw, onRefresh(self) { measure(); draw(self) } })
      draw(trigger)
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
        slides.forEach(slide => slide.removeAttribute('style'))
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
