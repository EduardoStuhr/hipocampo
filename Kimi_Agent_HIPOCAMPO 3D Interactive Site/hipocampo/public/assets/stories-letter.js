import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'
import { mountRelatosEnvelope } from './relatos-envelope.js?v=title-spacing-1'
import { relatos } from './relatos-data.js'

export function prepareStoriesLetter(section) {
  const disposeEnvelope = mountRelatosEnvelope(section)
  section.insertAdjacentHTML('beforeend', `
    <div class="stories-editorial" aria-label="Depoimentos">
      <h2 class="stories-static-title">Relatos</h2>
      <div class="stories-aperture" aria-hidden="true">
        <div class="stories-window">
          <img src="/media/relatos-fotografia.png" width="440" height="615" loading="lazy" alt="">
          <img class="stories-slice" src="/media/relatos-fotografia.png" width="440" height="615" loading="lazy" alt="">
        </div>
      </div>
      <div class="stories-index"></div>
    </div>`)

  const editorial = section.querySelector('.stories-editorial')
  const aperture = section.querySelector('.stories-aperture')
  const apertureWindow = aperture.querySelector('.stories-window')
  const slice = aperture.querySelector('.stories-slice')
  const index = section.querySelector('.stories-index')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const hover = matchMedia('(hover: hover) and (pointer: fine)')
  const events = new AbortController()
  const { signal } = events
  let active = -1
  let motion
  let hoverTimer
  let pointerX
  let pointerY


  const entries = relatos.map(({ id, name, experience, memory }, i) => {
    const article = document.createElement('article')
    article.innerHTML = `
      <h3><button type="button" id="relato-nome-${id}" aria-controls="relato-${id}" aria-expanded="false"></button></h3>
      <span class="story-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <div class="story-panel" id="relato-${id}" role="region" aria-labelledby="relato-nome-${id}" inert>
        <div class="story-text"></div>
      </div>`
    const button = article.querySelector('button')
    const panel = article.querySelector('.story-panel')
    const text = article.querySelector('.story-text')
    button.textContent = name
    for (const [label, paragraphs] of [['Experiência na oficina', experience], ['Primeira memória', memory]]) {
      const heading = document.createElement('h4')
      heading.textContent = label
      text.append(heading)
      for (const paragraph of paragraphs) {
        const p = document.createElement('p')
        p.textContent = paragraph
        text.append(p)
      }
    }
    index.append(article)
    return { button, panel, text }
  })

  const scrollMotion = gsap.matchMedia()
  scrollMotion.add('(prefers-reduced-motion: no-preference)', () => {
    const setSlice = gsap.quickSetter(slice, 'clipPath')
    function mask() {
      const windowRect = apertureWindow.getBoundingClientRect()
      const middle = windowRect.top + windowRect.height / 2
      const boundary = [...index.children].map(row => row.getBoundingClientRect().bottom)
        .reduce((nearest, edge) => Math.abs(edge - middle) < Math.abs(nearest - middle) ? edge : nearest, Infinity)
      const seam = gsap.utils.clamp(0, 100, (boundary - windowRect.top) / windowRect.height * 100)
      setSlice(`inset(${seam}% 0 0)`)
    }
    gsap.fromTo(apertureWindow, { '--stories-shift': '-7%' }, {
      '--stories-shift': '7%', ease: 'none',
      scrollTrigger: { trigger: editorial, start: 'top center', end: 'bottom center', scrub: true,
        onUpdate: mask, onRefresh: mask },
    })
    return () => slice.style.removeProperty('clip-path')
  })

  function select(next) {
    clearTimeout(hoverTimer)
    if (next === active) return
    section.dispatchEvent(new CustomEvent('hipocampo:story-selection', { bubbles: true }))
    motion?.kill()
    const openingButton = entries[next]?.button
    const followsOpenStory = active >= 0 && active < next
    const wasVisible = openingButton && openingButton.getBoundingClientRect().top < innerHeight
    active = next
    const instant = reduced.matches
    motion = gsap.timeline({ defaults: { duration: instant ? 0 : .68, ease: 'power3.inOut' },
      onComplete: () => {
        if (active >= 0) entries[active].panel.style.height = 'auto'
        ScrollTrigger.refresh()
        // The previous text can collapse above a newly selected name.
        const headerHeight = document.querySelector('#root > header')?.offsetHeight || 0
        if (followsOpenStory && wasVisible && openingButton.getBoundingClientRect().bottom <= headerHeight) {
          if (window.__hipocampoLenis) {
            window.__hipocampoLenis.scrollTo(openingButton, { offset: -headerHeight - 16, immediate: instant, duration: .34 })
          } else openingButton.scrollIntoView({ behavior: instant ? 'instant' : 'smooth' })
        }
      } })

    entries.forEach(({ button, panel, text }, i) => {
      const open = i === next
      button.setAttribute('aria-expanded', String(open))
      panel.inert = !open
      const height = panel.getBoundingClientRect().height
      if (height || open) {
        motion.fromTo(panel, { height }, { height: open ? text.offsetHeight : 0 }, 0)
        motion.to(text, { opacity: open ? 1 : 0, duration: instant ? 0 : open ? .48 : .23 }, open && !instant ? .13 : 0)
      }
    })

    motion.to(apertureWindow, { xPercent: instant || next < 0 ? 0 : -8, scale: instant || next < 0 ? 1 : .9 }, 0)
  }

  entries.forEach(({ button }, i) => button.addEventListener('click', event => {
    // Keyboard and touch toggle. A mouse click does not counteract hover.
    if (!hover.matches || event.detail === 0 || event.pointerType === 'touch') {
      select(active === i ? -1 : i)
    }
  }, { signal }))
  // Layout can move a name under a stationary cursor. Only actual mouse
  // movement over a name can schedule the next selection.
  index.addEventListener('pointermove', event => {
    if (!hover.matches || event.pointerType !== 'mouse' ||
        (event.clientX === pointerX && event.clientY === pointerY)) return
    pointerX = event.clientX
    pointerY = event.clientY
    clearTimeout(hoverTimer)
    const next = entries.findIndex(({ button }) => button === event.target.closest('button'))
    if (next >= 0) hoverTimer = setTimeout(() => select(next), 85)
  }, { signal })
  index.addEventListener('pointerleave', () => {
    clearTimeout(hoverTimer)
    pointerX = pointerY = undefined
  }, { signal })

  editorial.addEventListener('pointerleave', event => {
    if (hover.matches && event.pointerType === 'mouse') select(-1)
  }, { signal })

  return () => {
    events.abort()
    clearTimeout(hoverTimer)
    motion?.kill()
    scrollMotion.revert()
    disposeEnvelope()
    section.replaceChildren()
  }
}
