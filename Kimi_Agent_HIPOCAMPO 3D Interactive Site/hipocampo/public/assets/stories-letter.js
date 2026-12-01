import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'
import { mountRelatosEnvelope } from './relatos-envelope.js'
import { relatos } from './relatos-data.js?v=image-mask-1'

export function prepareStoriesLetter(section) {
  const disposeEnvelope = mountRelatosEnvelope(section)
  section.insertAdjacentHTML('beforeend', `
    <div class="stories-editorial" aria-label="Depoimentos">
      <h2 class="stories-static-title">Relatos</h2>
      <div class="stories-aperture" aria-hidden="true">
        <div class="stories-window">
          <div class="stories-reel">
            ${relatos.map(({ photo }) => `<img src="${photo}" loading="lazy" decoding="async" alt="">`).join('')}
          </div>
        </div>
      </div>
      <div class="stories-index"></div>
    </div>`)

  const editorial = section.querySelector('.stories-editorial')
  const aperture = section.querySelector('.stories-aperture')
  const apertureWindow = aperture.querySelector('.stories-window')
  const reel = aperture.querySelector('.stories-reel')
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
    const setReelY = gsap.quickSetter(reel, 'y', 'px')
    const headings = entries.map(({ button }) => button.closest('h3'))
    const center = heading => heading.offsetTop + heading.offsetHeight / 2
    let stops = []
    let windowHeight = 0
    function render(trigger) {
      const distance = Math.max(0, trigger.scroll() - trigger.start)
      const next = stops.findIndex(stop => stop > distance)
      if (next < 1) {
        setReelY(next === -1 ? -windowHeight * Math.max(0, stops.length - 1) : 0)
        return
      }
      const fraction = (distance - stops[next - 1]) / (stops[next] - stops[next - 1])
      setReelY(-windowHeight * (next - 1 + fraction))
    }

    const trigger = ScrollTrigger.create({
      trigger: index,
      start: () => `top+=${center(headings[0])} center`,
      end: () => `top+=${center(headings.at(-1))} center`,
      onUpdate: render,
      onRefresh: self => {
        const first = center(headings[0])
        stops = headings.map(heading => center(heading) - first)
        windowHeight = apertureWindow.clientHeight
        render(self)
      },
    })
    return () => {
      trigger.kill()
      gsap.set(reel, { clearProps: 'transform' })
    }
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
        if (active >= 0) {
          entries[active].panel.style.height = 'auto'
          ScrollTrigger.refresh()
        }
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

    if (next >= 0) {
      motion.to(aperture, { autoAlpha: 0, duration: instant ? 0 : .16 }, 0)
    } else {
      motion.call(() => ScrollTrigger.refresh(), [], instant ? 0 : .68)
      motion.to(aperture, { autoAlpha: 1, duration: instant ? 0 : .22 }, instant ? 0 : .68)
    }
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
    if (next >= 0) hoverTimer = setTimeout(() => {
      if (document.elementFromPoint(pointerX, pointerY)?.closest('button') === entries[next].button) {
        select(next)
      }
    }, 85)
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
