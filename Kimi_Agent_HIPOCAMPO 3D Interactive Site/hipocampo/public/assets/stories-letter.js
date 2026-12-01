import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'
import { relatos } from './relatos-data.js'

export function prepareStoriesLetter(section) {
  section.classList.add('stories-editorial')
  section.innerHTML = `
    <h2 id="relatos-title">Relatos</h2>
    <div class="stories-spread">
      <figure class="stories-figure">
        <img class="stories-photo" src="/media/relatos-fotografia.png" width="440" height="615"
          loading="lazy" decoding="async" alt="Figura em tons de bege sobre uma textura azul com pássaros">
      </figure>
      <div class="stories-index"></div>
    </div>`

  const photo = section.querySelector('.stories-photo')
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

  const entries = relatos.map(({ id, name, experience, memory }) => {
    const article = document.createElement('article')
    article.innerHTML = `
      <h3><button type="button" id="relato-nome-${id}" aria-controls="relato-${id}" aria-expanded="false"></button></h3>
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

  function select(next) {
    clearTimeout(hoverTimer)
    if (next === active) return
    motion?.kill()
    const previous = active
    active = next
    const instant = reduced.matches
    motion = gsap.timeline({ defaults: { duration: instant ? 0 : .68, ease: 'power3.inOut' },
      onComplete: () => {
        entries[active].panel.style.height = 'auto'
        ScrollTrigger.refresh()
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

    if (previous < 0) {
      section.classList.add('stories-has-selection')
      motion.fromTo(photo, { xPercent: 26, scale: .46 }, { xPercent: 0, scale: 1 }, 0)
    } else {
      // Keep the same print on the page as the composition shifts to the next account.
      const direction = Math.sign(next - previous)
      motion.to(photo, { xPercent: 5, y: -13 * direction, scale: .92, duration: instant ? 0 : .26, ease: 'power2.out' }, 0)
      motion.to(photo, { xPercent: 0, y: 0, scale: 1, duration: instant ? 0 : .42 }, instant ? 0 : .26)
    }
  }

  entries.forEach(({ button }, i) => button.addEventListener('click', () => select(i), { signal }))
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
  index.addEventListener('pointerleave', () => clearTimeout(hoverTimer), { signal })

  return () => {
    events.abort()
    clearTimeout(hoverTimer)
    motion?.kill()
    section.classList.remove('stories-has-selection')
    section.replaceChildren()
  }
}
