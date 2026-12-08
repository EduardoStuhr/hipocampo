import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'

gsap.registerPlugin(ScrollTrigger)

export function mountRelatosEnvelope(section) {
  if (section.dataset.letterReady) return
  section.dataset.letterReady = 'true'
  section.classList.add('stories-letter-section')
  section.innerHTML = `
    <div class="stories-scroll-track">
      <div class="stories-correspondence" data-envelope-state="pending">
        <div class="stories-introduction">
          <h2 id="relatos-title">Relatos</h2>
        </div>
        <div class="stories-envelope-scene">
          <div class="stories-envelope-back" aria-hidden="true"></div>
          <div class="stories-paper-pocket">
            <article class="stories-letter-paper" id="relatos-carta" aria-hidden="true"></article>
          </div>
          <div class="stories-envelope-front" aria-hidden="true"><span class="stories-envelope-name">Hipocampo</span></div>
          <div class="stories-envelope-flap" aria-hidden="true"></div>
          <div class="stories-envelope-seal" aria-hidden="true">H</div>
        </div>
        <div class="stories-reading-room" aria-hidden="true"></div>
      </div>
    </div>`

  const track = section.querySelector('.stories-scroll-track')
  const scene = section.querySelector('.stories-envelope-scene')
  const stage = section.querySelector('.stories-correspondence')
  const intro = section.querySelector('.stories-introduction')
  const flap = section.querySelector('.stories-envelope-flap')
  const seal = section.querySelector('.stories-envelope-seal')
  const pocket = section.querySelector('.stories-paper-pocket')
  const paper = section.querySelector('.stories-letter-paper')
  const room = section.querySelector('.stories-reading-room')
  const shell = [flap, section.querySelector('.stories-envelope-back'), section.querySelector('.stories-envelope-front')]
  let lastPhase = ''
  const setPhase = phase => {
    if (phase === lastPhase) return
    lastPhase = phase
    section.dataset.letterPhase = phase
    section.dispatchEvent(new CustomEvent('hipocampo:letter-phase', { bubbles: true }))
  }
  // Cache the camera framing on refresh, including mobile browser-bar changes.
  // No geometry reads or document-wide custom properties on scroll frames.
  let geometry = {}
  const measure = () => {
    const height = stage.clientHeight
    const paperHeight = paper.offsetHeight
    const anchor = height * .58 + scene.offsetHeight / 2 - 16
    const zoom = Math.max(stage.clientWidth / paper.offsetWidth, height / paperHeight) * 1.06
    geometry = {
      paperY: Math.max(120, height * .2) - (anchor - paperHeight),
      zoom, zoomY: (height + paperHeight * zoom) / 2 - anchor,
      shellY: Math.min(height * .22, 180),
    }
  }
  const media = gsap.matchMedia()
  media.add('(prefers-reduced-motion: no-preference)', () => {
    setPhase('closed')
    measure()
    const controller = new AbortController()
    let experience = null
    stage.dataset.envelopeState = 'pending'
    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        id: 'hipocampo-stories-letter', trigger: track,
        start: 'top top', end: 'bottom bottom', scrub: true,
        invalidateOnRefresh: true, onRefreshInit: measure,
        onUpdate: self => {
          experience?.setProgress(self.progress)
          setPhase(self.progress < .06 ? 'closed' : self.progress < .8 ? 'opening' : 'open')
        },
      },
    })
    timeline
      .set(flap, { rotationX: 0, zIndex: 4, transformOrigin: '50% 0%' }, 0)
      .set(paper, { scaleX: .94, scaleY: .42, y: 0, rotationX: 0, rotationY: 0, transformOrigin: '50% 100%' }, 0)
      .set(pocket, { overflow: 'hidden' }, 0)
      .to(seal, { opacity: 0, scale: .65, duration: .1 }, .02)
      .to(flap, { rotationX: -180, duration: .2 }, .05)
      .to(intro, { opacity: 0, y: -24, duration: .17 }, .08)
      .set(flap, { zIndex: 0 }, .18)
      .set(pocket, { overflow: 'visible' }, .2)
      .to(paper, { scaleX: 1, scaleY: 1, y: () => geometry.paperY, rotationX: -7, rotationY: 3, duration: .24 }, .21)
      .to(shell, { y: () => geometry.shellY, opacity: 0, duration: .22 }, .4)
      .to(paper, { scaleX: () => geometry.zoom, scaleY: () => geometry.zoom, y: () => geometry.zoomY, rotationX: 0, rotationY: 0, duration: .32 }, .48)
      .to(room, { autoAlpha: 1, duration: .06 }, .8)
      .to({}, { duration: .14 }, .86)
    const trigger = timeline.scrollTrigger
    // On startup and restoration, the cached ScrollTrigger bounds may be
    // one layout behind the mounted track. Scroll frames still use onUpdate.
    const readProgress = () => {
      const { top, height } = track.getBoundingClientRect()
      return gsap.utils.clamp(0, 1, -top / (height - stage.clientHeight || 1))
    }
    const { signal } = controller
    const navigation = performance.getEntriesByType('navigation')[0]?.type
    const savedProgress = history.state?.hipocampoStoriesProgress
    let restoring = (navigation === 'reload' || navigation === 'back_forward')
      && (!location.hash || location.hash === '#relatos') && Number.isFinite(savedProgress)
    const restoration = restoring
      ? Promise.all([
        document.fonts.ready,
        new Promise(resolve => {
          // Native scroll restoration can run after pageshow.
          const afterRestore = () => requestAnimationFrame(resolve)
          if (document.readyState === 'complete') afterRestore()
          else window.addEventListener('pageshow', afterRestore, { once: true, signal })
          signal.addEventListener('abort', resolve, { once: true })
        }),
      ]).then(() => {
        if (signal.aborted) return
        // The section is mounted dynamically. Restoring document pixels can
        // land on the wrong fold after upstream sections settle.
        const bounds = track.getBoundingClientRect()
        const top = scrollY + bounds.top + savedProgress * (bounds.height - stage.clientHeight)
        if (Math.abs(scrollY - top) > 2) {
          const lenis = window.__hipocampoLenis
          if (lenis) {
            lenis.resize()
            lenis.scrollTo(top, { immediate: true, force: true })
          } else window.scrollTo({ top, behavior: 'instant' })
        }
        trigger.update()
        restoring = false
      })
      : Promise.resolve()
    const savePosition = () => {
      if (restoring) return
      const { hipocampoStoriesProgress, ...state } = history.state || {}
      const progress = readProgress()
      if ((!location.hash || location.hash === '#relatos') && progress > 0 && progress < 1) {
        if (hipocampoStoriesProgress !== progress) {
          history.replaceState({ ...state, hipocampoStoriesProgress: progress }, '')
        }
      } else if (hipocampoStoriesProgress !== undefined) {
        history.replaceState(state, '')
      }
    }
    // Navigation can reset the scroll before pagehide. Save only on the
    // existing settled-scroll event, before the browser takes its snapshot.
    ScrollTrigger.addEventListener('scrollEnd', savePosition)
    const loader = new IntersectionObserver(async entries => {
      if (!entries.some(entry => entry.isIntersecting) || signal.aborted) return
      loader.disconnect()
      try {
        await restoration
        signal.throwIfAborted()
        const { createEnvelopeExperience } = await import('./stories-envelope-3d.js?v=paper-wax-1')
        signal.throwIfAborted()
        const model = await createEnvelopeExperience(stage, { readProgress, signal })
        signal.throwIfAborted()
        experience = stage.envelopeExperience = model
        model.start()
      } catch {
        if (!signal.aborted) stage.dataset.envelopeState = 'fallback'
      }
    }, { rootMargin: '700px' })
    loader.observe(track)
    return () => {
      controller.abort()
      loader.disconnect()
      ScrollTrigger.removeEventListener('scrollEnd', savePosition)
      if (stage.envelopeExperience === experience) delete stage.envelopeExperience
    }
  })
  media.add('(prefers-reduced-motion: reduce)', () => setPhase('open'))

  const frame = requestAnimationFrame(() => {
    window.__hipocampoLenis?.resize()
    ScrollTrigger.refresh()
  })
  return () => {
    cancelAnimationFrame(frame)
    media.revert()
    delete section.dataset.letterReady
    delete section.dataset.letterPhase
  }
}
