import { filmEntryOffset } from './film-gallery.js'
import { prepareClientNavigation } from './client-editorial.js?v=fotofilme-1'
import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'
import Lenis from './vendor/lenis.mjs'

// Mude para true apenas se o projeto decidir respeitar a preferência do sistema.
// Com false, todas as animações pedidas rodam; se true, só a fuga das letras é desligada.
const RESPECT_REDUCED_MOTION = true
const POINTER_RADIUS = 140
const POINTER_PUSH = 40
const MAX_POINTER_CHARS = 16
const POINTER_MOVE_THRESHOLD = 2

gsap.registerPlugin(ScrollTrigger)

const clamp = (value, minimum, maximum) => (
  Math.min(maximum, Math.max(minimum, value))
)

function splitLineIntoCharacters(line) {
  const text = line.textContent || ''
  line.setAttribute('aria-label', text)
  line.replaceChildren()

  Array.from(text).forEach((character) => {
    const span = document.createElement('span')
    span.className = 'memory-char'
    span.style.display = 'inline-block'
    span.setAttribute('aria-hidden', 'true')
    span.textContent = character === ' ' ? '\u00a0' : character
    line.append(span)
  })
}

function initializeHeroMotion() {
  const hero = document.querySelector('#abertura.hipocampo-hero')
  const field = hero?.querySelector('.hipocampo-memory-field')
  const circle = hero?.querySelector('.hipocampo-transition-circle')
  const circleFill = circle?.querySelector('.hipocampo-transition-circle-fill')
  const header = document.querySelector('body > #root > header')
  const lines = field ? [...field.querySelectorAll(':scope > .hipocampo-memory-line')] : []

  if (!hero || !field || !circle || !circleFill || !header || lines.length !== 8) {
    return false
  }

  if (field.dataset.heroMotionReady === 'true') {
    return true
  }

  prepareClientNavigation(header)
  window.__hipocampoHeroMotionCleanup?.()
  window.__hipocampoHeroTransitionCleanup?.()
  field.dataset.heroMotionReady = 'true'

  const originalLines = lines.map((line) => ({
    line,
    html: line.innerHTML,
    ariaLabel: line.getAttribute('aria-label'),
  }))

  lines.forEach(splitLineIntoCharacters)
  const chars = lines.flatMap((line) => [...line.querySelectorAll('.memory-char')])
  const headerItems = [...header.children]
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const activeChars = new Set()
  const charMotions = new Map()
  let charCenters = []
  let pointerRenderPending = false
  let pointerListening = false
  let resizePending = false
  let resizeTimer = 0
  let pointerX = 0
  let pointerY = 0
  let pointerInside = false
  let transitionActive = false
  let heroPinFinished = false
  const heroIntroComplete = true

  const canUsePointerEffect = () => (
    finePointer.matches
    && window.innerWidth >= 768
    && heroIntroComplete
    && !(RESPECT_REDUCED_MOTION && reducedMotion.matches)
  )

  const measureCharCenters = () => {
    if (!canUsePointerEffect()) { charCenters = []; return }
    charCenters = chars.map((char) => {
      const rect = char.getBoundingClientRect()
      const translateX = charMotions.has(char) ? Number.parseFloat(gsap.getProperty(char, 'x')) || 0 : 0
      const translateY = charMotions.has(char) ? Number.parseFloat(gsap.getProperty(char, 'y')) || 0 : 0
      return {
        char,
        x: rect.left + rect.width / 2 - translateX,
        y: rect.top + rect.height / 2 - translateY,
      }
    })
  }

  const getCharMotion = (char) => {
    let motion = charMotions.get(char)
    if (motion) return motion

    const config = { duration: 0.5, ease: 'power3.out', overwrite: 'auto', force3D: true }
    motion = {
      x: gsap.quickTo(char, 'x', config),
      y: gsap.quickTo(char, 'y', config),
      rotation: gsap.quickTo(char, 'rotation', config),
    }
    charMotions.set(char, motion)
    return motion
  }

  const restoreCharacter = (char) => {
    const motion = getCharMotion(char)
    motion.x(0)
    motion.y(0)
    motion.rotation(0)
  }

  const restoreAllCharacters = () => {
    activeChars.forEach(restoreCharacter)
    activeChars.clear()
  }

  const renderPointerEffect = () => {
    pointerRenderPending = false
    gsap.ticker.remove(renderPointerEffect)

    if (!pointerInside || transitionActive || !canUsePointerEffect()) {
      restoreAllCharacters()
      return
    }

    if (!charCenters.length) measureCharCenters()
    const candidates = []
    charCenters.forEach(({ char, x, y }) => {
      const deltaX = x - pointerX
      const deltaY = y - pointerY
      const distanceSquared = deltaX * deltaX + deltaY * deltaY

      if (distanceSquared < POINTER_RADIUS * POINTER_RADIUS) {
        candidates.push({ char, deltaX, deltaY, distanceSquared })
      }
    })

    candidates.sort((a, b) => a.distanceSquared - b.distanceSquared)
    const nextActive = new Set()

    candidates.slice(0, MAX_POINTER_CHARS).forEach(({ char, deltaX, deltaY, distanceSquared }) => {

      const distance = Math.sqrt(distanceSquared)
      const influence = 1 - distance / POINTER_RADIUS
      const safeDistance = Math.max(distance, 0.001)
      const push = POINTER_PUSH * influence
      const xShift = deltaX / safeDistance * push
      const yShift = deltaY / safeDistance * push
      const rotation = clamp(xShift / POINTER_PUSH * 20, -20, 20)

      nextActive.add(char)
      const motion = getCharMotion(char)
      motion.x(xShift)
      motion.y(yShift)
      motion.rotation(rotation)
    })

    activeChars.forEach((char) => {
      if (!nextActive.has(char)) {
        restoreCharacter(char)
      }
    })
    activeChars.clear()
    nextActive.forEach((char) => activeChars.add(char))
  }

  const requestPointerRender = () => {
    if (!pointerRenderPending) {
      pointerRenderPending = true
      gsap.ticker.add(renderPointerEffect)
    }
  }

  const onPointerMove = (event) => {
    if (!canUsePointerEffect()) {
      return
    }
    if (
      pointerInside
      && Math.hypot(event.clientX - pointerX, event.clientY - pointerY) <= POINTER_MOVE_THRESHOLD
    ) {
      return
    }
    pointerX = event.clientX
    pointerY = event.clientY
    pointerInside = true
    requestPointerRender()
  }

  const onPointerLeave = () => {
    pointerInside = false
    pointerRenderPending = false
    gsap.ticker.remove(renderPointerEffect)
    restoreAllCharacters()
  }

  const setPointerListening = (enabled) => {
    if (enabled === pointerListening) return
    pointerListening = enabled
    if (enabled) {
      field.addEventListener('pointermove', onPointerMove, { passive: true })
      field.addEventListener('pointerleave', onPointerLeave)
    } else {
      field.removeEventListener('pointermove', onPointerMove)
      field.removeEventListener('pointerleave', onPointerLeave)
      onPointerLeave()
      charCenters = []
    }
  }

  const resizeOnTicker = () => {
    resizePending = false
    gsap.ticker.remove(resizeOnTicker)
    charCenters = []
    lenis.resize()
    ScrollTrigger.refresh()
  }

  let previousViewportWidth = window.innerWidth
  const onResize = () => {
    // Chrome's address bar changes height during a phone swipe. Refreshing
    // every pin then would reset the scene in the middle of that same gesture.
    const phoneToolbarResize = innerWidth <= 767 && innerWidth === previousViewportWidth
    previousViewportWidth = innerWidth
    if (phoneToolbarResize) return
    window.clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => {
      if (resizePending) return
      resizePending = true
      gsap.ticker.add(resizeOnTicker)
    }, 150)
  }

  // Mede uma única vez a expansão desejada. Durante o scroll ela é reproduzida
  // por transform composto, sem relayout tipográfico a cada quadro.
  const baseLineWidths = lines.map((line) => line.getBoundingClientRect().width)
  const inlineLetterSpacing = lines.map((line) => line.style.letterSpacing)
  lines.forEach((line) => { line.style.letterSpacing = '0.3em' })
  const lineExpansionScales = lines.map((line, index) => (
    line.getBoundingClientRect().width / Math.max(1, baseLineWidths[index])
  ))
  lines.forEach((line, index) => { line.style.letterSpacing = inlineLetterSpacing[index] })

  let transitionTimeline
  const setLineTransitionLayers = (enabled) => {
    lines.forEach((line) => {
      line.style.willChange = enabled ? 'transform, opacity' : ''
    })
  }
  const ctx = gsap.context(() => {
    transitionTimeline = gsap.timeline({
      defaults: { overwrite: 'auto' },
      scrollTrigger: {
        id: 'hipocampo-page1-page2',
        trigger: hero,
        pin: true,
        scrub: true,
        start: 'top top',
        end: '+=180%',
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onEnter: () => setLineTransitionLayers(true),
        onLeave: () => setLineTransitionLayers(false),
        onEnterBack: () => setLineTransitionLayers(true),
        onLeaveBack: () => setLineTransitionLayers(false),
        onUpdate: (self) => {
          document.documentElement.classList.toggle(
            'hipocampo-transition-white',
            self.progress >= 0.92 && self.progress < 1,
          )
          const nextHeroPinFinished = self.progress >= 0.999
          if (nextHeroPinFinished !== heroPinFinished) {
            heroPinFinished = nextHeroPinFinished
            window.dispatchEvent(new CustomEvent('hipocampo:hero-pin-state', {
              detail: { finished: heroPinFinished },
            }))
          }
          const nextTransitionActive = self.progress > 0.015
          if (nextTransitionActive !== transitionActive) {
            transitionActive = nextTransitionActive
            setPointerListening(!transitionActive)
          }
        },
      },
    })

    transitionTimeline
      .to(circle, { clipPath: 'circle(calc(var(--hipocampo-circle-size) * 0.5) at 50% 100%)', duration: .08, ease: 'power1.out' }, 0)
      .to(lines, {
        y: (index) => {
          const direction = index < lines.length / 2 ? -1 : 1
          const distanceFromCenter = Math.abs(index - (lines.length - 1) / 2)
          return direction * (72 + distanceFromCenter * 18)
        },
        opacity: 0,
        scaleX: (index) => lineExpansionScales[index],
        duration: 0.58,
        ease: 'power2.in',
        stagger: { each: 0.04, from: 'center' },
      }, 0)
      .to(headerItems, {
        y: -80,
        opacity: 0,
        duration: 0.45,
        stagger: 0.025,
        ease: 'power2.in',
      }, 0.08)
      .to(circle, {
        clipPath: () => {
          const radius = Math.hypot(window.innerWidth / 2, window.innerHeight) + 2
          return `circle(${radius}px at 50% 100%)`
        },
        duration: 1,
        ease: 'power2.inOut',
      }, 0.08)
      .to(circleFill, {
        opacity: 1,
        duration: 1,
        ease: 'power2.inOut',
      }, 0.08)
  }, hero)

  const lenis = new Lenis({
    anchors: false,
    autoRaf: false,
    duration: 1.08,
    smoothWheel: true,
    syncTouch: false,
    touchMultiplier: 1,
    wheelMultiplier: 0.92,
    prevent: (node) => (
      node instanceof Element
      && Boolean(node.closest('[data-lenis-prevent], input, textarea, select'))
    ),
  })

  let lenisTime = 0, previousTick = null
  const lenisTicker = (time) => {
    // A slow first frame must not consume the whole easing duration at once,
    // jumping from the white circle to the house when the browser recovers.
    const elapsed = previousTick === null ? 0 : Math.max(0, time - previousTick)
    lenisTime += Math.min(elapsed, .05)
    previousTick = time
    lenis.raf(lenisTime * 1000)
  }
  const onLenisScroll = () => ScrollTrigger.update()
  lenis.on('scroll', onLenisScroll)
  gsap.ticker.add(lenisTicker)
  gsap.ticker.lagSmoothing(500, 33)
  window.__hipocampoLenis = lenis

  const menuAnchors = [...header.querySelectorAll('a[href^="#"]')]
  const main = document.querySelector('main')
  let activeAnchorTarget = null
  let anchorCorrectionPending = false

  // Desktop film stops describe the sticky stage's scroll distance. In the
  // natural layout the visible player, below its caption, is the return target.
  function anchorPosition(target) {
    const player = target.matches('.film-spread') && target.querySelector('video')
    const bounds = (player || target).getBoundingClientRect()
    // The mobile reveal moves the player visually before and during entry.
    return scrollY + bounds.top + (player ? (bounds.height - innerHeight) / 2 - filmEntryOffset(player) : 0)
  }

  function takeFilmReturn() {
    if (!history.state?.hipocampoReturnFilm) return ''
    const { hipocampoReturnFilm, ...state } = history.state
    history.replaceState(state, '')
    return '#galeria-' + hipocampoReturnFilm
  }
  const entry = performance.getEntriesByType('navigation')[0]
  let filmHash = takeFilmReturn() || (entry?.type !== 'back_forward' && location.hash.startsWith('#galeria-') ? location.hash : '')
  let filmFrame = 0
  let alignedPosition = null
  const alignFilm = () => {
    filmFrame = 0
    const target = document.getElementById(filmHash.slice(1))
    const track = target?.closest('.film-track')
    if (!track) return
    const position = anchorPosition(target)
    // A refresh with unchanged geometry must not undo subsequent scrolling,
    // including scrolling initiated by assistive technology.
    if (alignedPosition !== null && Math.abs(position - alignedPosition) < 1) return
    track.dispatchEvent(new Event('hipocampo:align-film'))
    lenis.resize()
    lenis.scrollTo(position, { immediate: true })
    alignedPosition = Math.abs(scrollY - position) < 2 ? position : null
    ScrollTrigger.update()
  }
  const scheduleFilm = () => {
    if (filmHash && !filmFrame && !document.hidden) filmFrame = requestAnimationFrame(alignFilm)
  }
  const scrollToHash = (hash, immediate = false) => {
    if (hash.startsWith('#galeria-')) {
      activeAnchorTarget = null
      filmHash = hash
      alignedPosition = null
      scheduleFilm()
      return true
    }
    filmHash = ''
    const target = hash && hash !== '#'
      ? document.querySelector(hash)
      : document.documentElement

    if (!target) {
      return false
    }

    activeAnchorTarget = target
    lenis.scrollTo(target, {
      immediate,
      duration: immediate ? 0 : 1.2,
      offset: 0,
      onComplete: () => {
        lenis.resize()
        ScrollTrigger.refresh()
      },
    })
    return true
  }

  const onAnchorClick = (event) => {
    if (
      event.defaultPrevented
      || event.button > 0
      || event.metaKey
      || event.ctrlKey
      || event.shiftKey
      || event.altKey
    ) {
      return
    }

    const hash = event.currentTarget.getAttribute('href')
    if (!hash || !scrollToHash(hash)) {
      return
    }

    event.preventDefault()
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash)
    }
  }

  const onHashChange = () => scrollToHash(window.location.hash)

  const clearAnchorLock = event => {
    // Tapping mobile playback controls does not leave the film opened by its anchor.
    // Keep its alignment while upstream sections finish mounting.
    if (filmHash && (event?.type === 'pointerdown' || event?.type === 'touchstart') &&
        event.target.closest?.('.film-entry .film-controls :is(button, input)')) return
    cancelAnimationFrame(filmFrame)
    filmFrame = 0
    alignedPosition = null
    filmHash = ''
    activeAnchorTarget = null
  }

  const releaseStoriesAnchor = () => {
    if (activeAnchorTarget?.id === 'relatos') clearAnchorLock()
  }

  const correctAnchorOnTicker = () => {
    anchorCorrectionPending = false
    gsap.ticker.remove(correctAnchorOnTicker)
    const distance = activeAnchorTarget?.getBoundingClientRect().top || 0
    if (Math.abs(distance) > 2) {
      lenis.scrollTo(activeAnchorTarget, { immediate: true, offset: 0 })
    }
  }

  let layoutRefreshTimer = 0
  const layoutObserver = new ResizeObserver(() => {
    // Keep the mobile player under the finger before the resized layout paints.
    // The debounced refresh still handles the full set of ScrollTriggers.
    if (filmHash && matchMedia('(max-width: 768px)').matches && !document.hidden) {
      cancelAnimationFrame(filmFrame)
      alignFilm()
    }

    window.clearTimeout(layoutRefreshTimer)
    layoutRefreshTimer = window.setTimeout(() => {
      layoutRefreshTimer = 0
      const pinProgress = transitionTimeline?.scrollTrigger?.progress ?? 0
      if (pinProgress > 0 && pinProgress < 1) return

      lenis.resize()
      ScrollTrigger.refresh()

      if (!activeAnchorTarget || anchorCorrectionPending) return

      anchorCorrectionPending = true
      gsap.ticker.add(correctAnchorOnTicker)
    }, 200)
  })

  if (main) {
    layoutObserver.observe(main)
  }

  setPointerListening(true)
  window.addEventListener('resize', onResize, { passive: true })
  window.addEventListener('hashchange', onHashChange)
  window.addEventListener('hipocampo:gallery-ready', scheduleFilm)
  ScrollTrigger.addEventListener('refresh', scheduleFilm)
  scheduleFilm()
  window.addEventListener('hipocampo:story-selection', releaseStoriesAnchor)
  window.addEventListener('wheel', clearAnchorLock, { passive: true })
  window.addEventListener('touchstart', clearAnchorLock, { passive: true })
  window.addEventListener('pointerdown', clearAnchorLock, { passive: true })
  window.addEventListener('keydown', clearAnchorLock)
  menuAnchors.forEach((anchor) => anchor.addEventListener('click', onAnchorClick))

  document.fonts?.ready.then(() => {
    charCenters = []
    lenis.resize()
    ScrollTrigger.refresh()

    // Relatos owns restoration when the history entry was saved inside its track.
    const restoredStories = location.hash === '#relatos'
      && (entry?.type === 'reload' || entry?.type === 'back_forward')
      && (scrollY > 0 || (matchMedia('(prefers-reduced-motion: no-preference)').matches
        && Number.isFinite(history.state?.hipocampoStoriesProgress)))
    if (!restoredStories && window.location.hash && !window.location.hash.startsWith('#galeria-')) {
      scrollToHash(window.location.hash, true)
    }
  })

  let restoreFrame = 0
  const onPageShow = event => {
    alignedPosition = null
    if (!event.persisted) { scheduleFilm(); return }
    filmHash = takeFilmReturn() || filmHash
    previousTick = null
    // History restores the viewport after pageshow. Discard any pre-navigation
    // easing target before restarting the ticker against the restored scroll.
    cancelAnimationFrame(restoreFrame)
    restoreFrame = requestAnimationFrame(() => {
      restoreFrame = 0
      lenis.reset()
      lenis.resize()
      ScrollTrigger.refresh()
      ScrollTrigger.update()
      scheduleFilm()
      gsap.ticker.add(lenisTicker)
    })
  }
  const onVisibility = () => {
    previousTick = null
    if (document.hidden) { gsap.ticker.remove(lenisTicker); onPointerLeave() }
    else if (!restoreFrame) gsap.ticker.add(lenisTicker)
  }
  const cleanup = event => {
    cancelAnimationFrame(restoreFrame)
    restoreFrame = 0
    clearAnchorLock()
    if (event?.persisted) { gsap.ticker.remove(lenisTicker); previousTick = null; onPointerLeave(); return }
    gsap.ticker.remove(renderPointerEffect)
    gsap.ticker.remove(resizeOnTicker)
    gsap.ticker.remove(correctAnchorOnTicker)
    restoreAllCharacters()
    charMotions.forEach((motion) => {
      motion.x.tween?.kill()
      motion.y.tween?.kill()
      motion.rotation.tween?.kill()
    })
    charMotions.clear()
    window.clearTimeout(layoutRefreshTimer)
    window.clearTimeout(resizeTimer)
    layoutObserver.disconnect()
    setPointerListening(false)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('hashchange', onHashChange)
    window.removeEventListener('hipocampo:gallery-ready', scheduleFilm)
    ScrollTrigger.removeEventListener('refresh', scheduleFilm)
    window.removeEventListener('hipocampo:story-selection', releaseStoriesAnchor)
    window.removeEventListener('wheel', clearAnchorLock)
    window.removeEventListener('touchstart', clearAnchorLock)
    window.removeEventListener('pointerdown', clearAnchorLock)
    window.removeEventListener('keydown', clearAnchorLock)
    window.removeEventListener('pagehide', cleanup)
    window.removeEventListener('pageshow', onPageShow)
    document.removeEventListener('visibilitychange', onVisibility)
    menuAnchors.forEach((anchor) => anchor.removeEventListener('click', onAnchorClick))
    lenis.off('scroll', onLenisScroll)
    gsap.ticker.remove(lenisTicker)
    gsap.ticker.lagSmoothing(500, 33)
    lenis.destroy()
    transitionTimeline?.scrollTrigger?.kill()
    ctx.revert()
    setLineTransitionLayers(false)
    document.documentElement.classList.remove('hipocampo-transition-white')
    originalLines.forEach(({ line, html, ariaLabel }) => {
      line.innerHTML = html
      if (ariaLabel === null) line.removeAttribute('aria-label')
      else line.setAttribute('aria-label', ariaLabel)
    })
    delete field.dataset.heroMotionReady
    delete window.__hipocampoLenis
    delete window.__hipocampoHeroMotionCleanup
  }

  window.__hipocampoHeroMotionCleanup = cleanup
  window.addEventListener('pagehide', cleanup)
  window.addEventListener('pageshow', onPageShow)
  document.addEventListener('visibilitychange', onVisibility)
  return true
}

if (!initializeHeroMotion()) {
  window.__hipocampoWhenReady?.(initializeHeroMotion)
}
