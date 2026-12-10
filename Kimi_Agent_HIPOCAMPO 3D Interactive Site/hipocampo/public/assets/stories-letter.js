import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'
import { mountRelatosEnvelope } from './relatos-envelope.js?v=title-spacing-1'
import { relatos } from './relatos-data.js?v=fotos-relatos-1'

const phoneLayout = '(max-width: 768px)'

function storyFrame({ photo, fullPhoto }) {
  return `<div class="stories-frame${fullPhoto ? ' stories-frame--full' : ''}"><img src="${photo}" loading="lazy" decoding="async" alt=""></div>`
}

export function prepareStoriesLetter(section) {
  const disposeEnvelope = mountRelatosEnvelope(section)
  section.insertAdjacentHTML('beforeend', `
    <div class="stories-editorial" aria-label="Depoimentos">
      <h2 class="stories-static-title">Relatos</h2>
      <div class="stories-aperture" aria-hidden="true">
        <div class="stories-window">
          <div class="stories-reel">
            ${relatos.map(storyFrame).join('')}
          </div>
        </div>
      </div>
      <div class="stories-index"></div>
    </div>`)

  const aperture = section.querySelector('.stories-aperture')
  const apertureWindow = aperture.querySelector('.stories-window')
  const reel = aperture.querySelector('.stories-reel')
  const index = section.querySelector('.stories-index')
  const entries = relatos.map(({ id, name, experience, memory, photo, fullPhoto }, i) => {
    const article = document.createElement('article')
    article.setAttribute('aria-labelledby', `relato-nome-${id}`)
    article.innerHTML = `
      <span class="story-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      <h3 id="relato-nome-${id}"></h3>`
    article.querySelector('h3').textContent = name
    for (const [kind, label, paragraphs] of [
      ['experience', 'Experiência na oficina', experience],
      ['memory', 'Primeira memória', memory],
    ]) {
      const text = document.createElement('div')
      text.className = `story-text story-${kind}`
      const heading = document.createElement('h4')
      heading.textContent = label
      text.append(heading)
      for (const paragraph of paragraphs) {
        const p = document.createElement('p')
        p.textContent = paragraph
        text.append(p)
      }
      article.append(text)
      if (kind === 'experience') {
        article.insertAdjacentHTML('beforeend', `
          <div class="stories-mobile-window" aria-hidden="true">
            <div class="stories-mobile-reel">${storyFrame({ photo, fullPhoto })}</div>
          </div>`)
      }
    }
    index.append(article)
    return article
  })

  const scrollMotion = gsap.matchMedia()
  scrollMotion.add({ desktop: '(min-width: 769px)', reduced: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
    if (!conditions.desktop) return
    const setReelY = gsap.quickSetter(reel, 'y', 'px')
    const clamp = gsap.utils.clamp(0, 1)
    const changes = entries.slice(1)
    let boundaries = []
    let size = 0

    function render(trigger) {
      const center = trigger.scroll() - trigger.start
      const photo = boundaries.reduce((sum, boundary) => sum + (conditions.reduced
        ? Number(center >= boundary)
        : clamp((center - boundary + size / 2) / size)), 0)
      setReelY(-photo * size)
    }

    // Keep one photo in view while reading; slide only as a seam crosses the aperture.
    const apertureTop = () => parseFloat(getComputedStyle(aperture).top)
    const trigger = ScrollTrigger.create({
      id: 'hipocampo-stories-reel',
      trigger: index,
      start: () => `top ${apertureTop()}px`,
      end: () => `bottom ${apertureTop() + apertureWindow.clientHeight}px`,
      onUpdate: render,
      onRefresh: self => {
        size = apertureWindow.clientHeight
        const inset = size / 2
        boundaries = changes.map(article => article.offsetTop - inset)
        render(self)
      },
    })

    return () => {
      trigger.kill()
      gsap.set(reel, { clearProps: 'transform' })
    }
  })

  scrollMotion.add(`${phoneLayout} and (prefers-reduced-motion: no-preference)`, () => {
    for (const window of index.querySelectorAll('.stories-mobile-window')) {
      gsap.fromTo(window.firstElementChild, { yPercent: -6 }, {
        yPercent: 6, ease: 'none',
        scrollTrigger: { trigger: window, start: 'top bottom', end: 'bottom top', scrub: true },
      })
    }
  })

  scrollMotion.add({ always: '(prefers-reduced-motion: no-preference)', phone: phoneLayout }, ({ conditions }) => {
    if (!conditions.always) return
    const frames = conditions.phone ? [...index.querySelectorAll('.stories-mobile-reel .stories-frame')] : [...reel.children]
    const shots = new Map(frames.map((frame, i) => [
      frame,
      gsap.timeline({ paused: true, repeat: -1, yoyo: true })
        .to(frame.firstElementChild, { scale: 1.12, xPercent: i % 2 ? 3 : -3, yPercent: -4.5,
          duration: 4, ease: 'sine.inOut' }),
    ]))
    // Observe each clipped frame, including both frames during a scroll transition.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) shots.get(entry.target).paused(entry.intersectionRatio < .01)
    }, { threshold: .01 })
    for (const frame of shots.keys()) observer.observe(frame)
    return () => observer.disconnect()
  })

  return () => {
    scrollMotion.revert()
    disposeEnvelope()
    section.replaceChildren()
  }
}
