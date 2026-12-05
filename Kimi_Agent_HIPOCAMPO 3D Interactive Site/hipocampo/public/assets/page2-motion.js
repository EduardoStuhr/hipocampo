import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'

gsap.registerPlugin(ScrollTrigger)

function initializePage2Motion() {
  const project = document.querySelector('#projeto')

  if (!project?.querySelector('[data-memory-map]')) {
    return false
  }

  if (project.dataset.page2MotionReady === 'true') {
    return true
  }

  window.__hipocampoPage2Cleanup?.()
  project.dataset.page2MotionReady = 'true'

  const titleWords = [...project.querySelectorAll('.page2-title-word')]
  const copyLineElements = [...project.querySelectorAll('.page2-copy-line')]
  const memoryMap = project.querySelector('.hipocampo-memory-map')
  let mapEntranceTween = null

  gsap.set(memoryMap, { opacity: 0, scale: 0.92, transformOrigin: '50% 50%' })

  const animateMemoryMap = () => {
    if (
      !memoryMap
      || memoryMap.dataset.memoryMapDecoded !== 'true'
      || project.dataset.memoryMapEntranceReady === 'true'
    ) return

    project.dataset.memoryMapEntranceReady = 'true'
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    mapEntranceTween = gsap.fromTo(memoryMap, {
      opacity: 0,
      scale: reducedMotion ? 1 : 0.92,
    }, {
      opacity: 1,
      scale: 1,
      duration: reducedMotion ? 0 : 0.9,
      ease: 'expo.out',
      scrollTrigger: {
        trigger: project,
        start: 'top 76%',
        toggleActions: 'play none none reverse',
      },
    })
  }

  project.addEventListener('hipocampo:memory-map-ready', animateMemoryMap)

  const ctx = gsap.context(() => {
    // Safari can clip the long Aquiline flourishes on transformed inline boxes.
    // On phones, reveal the complete heading without moving individual words.
    const phoneTitle = window.matchMedia('(max-width: 767px)').matches
    gsap.from(phoneTitle ? project.querySelector('.hipocampo-page2-title') : titleWords, {
      ...(phoneTitle ? {} : { yPercent: 120, rotation: 8 }),
      opacity: 0,
      stagger: 0.08,
      duration: 1.05,
      ease: 'expo.out',
      scrollTrigger: {
        trigger: project,
        start: 'top 78%',
        toggleActions: 'play none none reverse',
      },
    })

    gsap.from(copyLineElements, {
      opacity: 0,
      y: 20,
      stagger: 0.06,
      duration: 0.85,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: project,
        start: 'top 72%',
        toggleActions: 'play none none reverse',
      },
    })

    ScrollTrigger.create({
      trigger: project,
      start: 'top top',
      end: 'bottom top',
      onToggle: self => document.documentElement.classList.toggle('hipocampo-on-page2', self.isActive),
      onRefresh: self => document.documentElement.classList.toggle('hipocampo-on-page2', self.isActive),
    })
  }, project)

  animateMemoryMap()

  const refreshFrame = window.requestAnimationFrame(() => ScrollTrigger.refresh())

  const cleanup = event => {
    if (event?.persisted) return
    window.cancelAnimationFrame(refreshFrame)
    window.removeEventListener('pagehide', cleanup)
    project.removeEventListener('hipocampo:memory-map-ready', animateMemoryMap)
    mapEntranceTween?.scrollTrigger?.kill()
    mapEntranceTween?.revert()
    ctx.revert()
    document.documentElement.classList.remove('hipocampo-on-page2')
    delete project.dataset.page2MotionReady
    delete project.dataset.memoryMapEntranceReady
    delete window.__hipocampoPage2Cleanup
  }

  window.__hipocampoPage2Cleanup = cleanup
  window.addEventListener('pagehide', cleanup)
  return true
}

if (!initializePage2Motion()) {
  window.__hipocampoWhenReady?.(initializePage2Motion)
}
