import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'
import { mountRelatosEnvelope } from './relatos-envelope.js?v=title-spacing-1'
import { relatos } from './relatos-data.js?v=image-mask-1'

export function prepareStoriesLetter(section) {
  const disposeEnvelope = mountRelatosEnvelope(section)
  section.insertAdjacentHTML('beforeend', `
    <div class="stories-editorial" aria-label="Depoimentos">
      <h2 class="stories-static-title">Relatos</h2>
      <div class="stories-aperture" aria-hidden="true">
        <div class="stories-window">
          <div class="stories-reel">
            ${relatos.map(({ photo }) => `
              <div class="stories-frame"><img src="${photo}" loading="lazy" decoding="async" alt=""></div>
            `).join('')}
          </div>
        </div>
      </div>
      <div class="stories-index"></div>
    </div>`)

  const aperture = section.querySelector('.stories-aperture')
  const apertureWindow = aperture.querySelector('.stories-window')
  const reel = aperture.querySelector('.stories-reel')
  const index = section.querySelector('.stories-index')
  const entries = relatos.map(({ id, name, experience, memory }, i) => {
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
    }
    index.append(article)
    return article
  })

  const scrollMotion = gsap.matchMedia()
  scrollMotion.add({ always: 'all', reduced: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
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

  scrollMotion.add('(prefers-reduced-motion: no-preference)', () => {
    const shots = new Map([...reel.children].map((frame, i) => [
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
