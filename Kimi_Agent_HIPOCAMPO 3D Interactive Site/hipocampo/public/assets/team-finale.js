import { requestLayoutRefresh } from './layout-refresh.js'
import { TEAM } from './team-members.js?v=editorial-copy-1'
import { t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'

// Render the same Aquiline glyphs at the inline text baseline while the ink forms.
// The text underneath reserves its original width, including at mobile breakpoints.
function prepareSignature(brand) {
  const label = document.createElement('span')
  label.className = 'team-signature-label'
  label.textContent = brand.textContent
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  const word = document.createElementNS(ns, 'text')
  for (const [index, letter] of Array.from(label.textContent).entries()) {
    const glyph = document.createElementNS(ns, 'tspan')
    glyph.textContent = letter
    glyph.style.setProperty('--letter', index)
    word.append(glyph)
  }
  svg.append(word)
  const baseline = document.createElement('span')
  baseline.className = 'team-signature-baseline'
  baseline.append(svg)
  brand.replaceChildren(baseline, label)
}

function mount() {
  const section = document.querySelector('#informacoes')
  if (!section || document.documentElement.dataset.editorialMotionReady !== 'true') return false
  if (section.dataset.teamFinale === 'true') return true
  // Preserve navigation and reading progress on the existing section.
  ScrollTrigger.getAll().forEach(trigger => {
    if (trigger.trigger !== section && trigger.trigger instanceof Element && section.contains(trigger.trigger)) trigger.kill(true)
  })
  section.dataset.teamFinale = 'true'
  section.classList.add('team-finale')
  section.setAttribute('aria-labelledby', 'team-finale-title')
  section.replaceChildren()

  const header = document.createElement('header')
  header.className = 'team-finale-top'
  const title = document.createElement('h2')
  title.id = 'team-finale-title'
  title.textContent = 'Sobre nós'
  header.append(title)
  const intro = document.createElement('div')
  intro.className = 'team-intro'
  intro.innerHTML = '<p>Uma memória também se faz de encontros.</p><p>Direções, olhares e escutas que dão forma ao Hipocampo.</p>'
  const grid = document.createElement('ul')
  grid.className = 'team-credit-grid'
  grid.setAttribute('aria-label', 'Equipe em ordem alfabética')
  TEAM.forEach((member, i) => {
    const item = document.createElement('li')
    item.className = 'team-credit'
    item.style.setProperty('--member-angle', `${[-8, 5, -6, 9][i % 4]}deg`)
    item.style.setProperty('--member-delay', `${i % 4 * 70}ms`)
    item.style.setProperty('--member-phase', `${i * -.65}s`)
    const portrait = document.createElement(member.portrait ? 'button' : 'div')
    portrait.className = 'team-photo-window'
    if (member.portrait) {
      portrait.type = 'button'
      portrait.setAttribute('aria-label', `Animar foto de ${member.name}`)
      portrait.setAttribute('aria-pressed', 'false')
      const float = document.createElement('span')
      float.className = 'team-photo-float'
      const image = document.createElement('img')
      image.src = member.portrait
      image.alt = `Retrato de ${member.name}`
      image.loading = 'lazy'
      image.decoding = 'async'
      image.width = 720
      image.height = 960
      image.draggable = false
      float.append(image)
      portrait.append(float)
      portrait.addEventListener('click', () => {
        const active = item.classList.toggle('is-active')
        portrait.setAttribute('aria-pressed', String(active))
      })
      item.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          item.classList.remove('is-active')
          portrait.setAttribute('aria-pressed', 'false')
        }
      })
    } else {
      // Keep the text credit if a future portrait is unavailable.
      portrait.classList.add('team-photo-unavailable')
      portrait.setAttribute('aria-hidden', 'true')
    }
    const name = document.createElement('h3')
    name.textContent = member.name
    const roles = document.createElement('p')
    roles.className = 'team-credit-roles'
    roles.textContent = member.roles.join(' + ')
    item.append(portrait, name, roles)
    grid.append(item)
  })
  const bottom = document.createElement('footer')
  bottom.className = 'team-finale-bottom'
  bottom.innerHTML = '<p><span class="team-bottom-brand">Hipocampo</span><span>uma história em construção.</span></p><a href="https://www.instagram.com/hipocampo.oficina/" target="_blank" rel="noopener noreferrer">@hipocampo.oficina</a>'
  section.append(header, intro, grid, bottom)

  const signature = bottom.querySelector('.team-bottom-brand')
  prepareSignature(signature)
  bottom.classList.add('signature-pending')

  // Each row enters when reached. Only visible portraits keep floating.
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (target === signature) {
        if (isIntersecting) {
          bottom.classList.replace('signature-pending', 'signature-writing')
          observer.unobserve(signature)
        }
        return
      }
      target.classList.toggle('team-in-view', isIntersecting && !document.hidden)
      if (isIntersecting) target.classList.add('team-revealed')
    })
  }, { threshold: .08 })
  observer.observe(signature)
  grid.querySelectorAll('.team-credit').forEach(item => observer.observe(item))
  const visibility = () => {
    if (document.hidden) grid.querySelectorAll('.team-in-view').forEach(item => item.classList.remove('team-in-view'))
    else grid.querySelectorAll('.team-credit').forEach(item => {
      const rect = item.getBoundingClientRect()
      item.classList.toggle('team-in-view', rect.bottom > 0 && rect.top < innerHeight)
    })
  }
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pageshow', visibility)
  const cleanup = event => {
    if (event.persisted) { grid.querySelectorAll('.team-in-view').forEach(item => item.classList.remove('team-in-view')); return }
    observer.disconnect()
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pageshow', visibility)
    window.removeEventListener('pagehide', cleanup)
    grid.querySelectorAll('.team-in-view').forEach(item => item.classList.remove('team-in-view'))
  }
  window.addEventListener('pagehide', cleanup)
  window.__hipocampoLenis?.resize()
  requestLayoutRefresh()
  return true
}

if (!mount()) window.__hipocampoWhenReady?.(mount)
