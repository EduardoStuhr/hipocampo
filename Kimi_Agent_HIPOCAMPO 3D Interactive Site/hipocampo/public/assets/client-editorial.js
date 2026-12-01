import { prepareStoriesLetter } from './stories-letter.js?v=fotofilme-1'

// Keep the editorial navigation in sync with the active sections.
export function prepareClientNavigation(header) {
  const nav = header.querySelector('nav')
  if (!nav || nav.dataset.clientNavigation) return
  nav.dataset.clientNavigation = 'true'
  const about = nav.querySelector('a[href="#oficina"]')
  if (about) {
    about.href = '#sobre'
    about.textContent = 'Simulação 3D'
  }
  const team = nav.querySelector('a[href="#informacoes"]')
  if (team) team.textContent = 'Sobre nós'
  const stories = document.createElement('a')
  stories.href = '#relatos'
  stories.className = team?.className || ''
  stories.textContent = 'Relatos'
  nav.insertBefore(stories, team)
  const orderedLinks = [['#projeto', 'Projeto'], ['#sobre', 'Simulação 3D'], ['#instalacao', 'Instalação'], ['#fotofilmes', 'Fotofilmes'], ['#relatos', 'Relatos'], ['#informacoes', 'Sobre nós']]
  orderedLinks.forEach(([href, label]) => {
    const link = nav.querySelector(`a[href="${href}"]`)
    if (link) { link.textContent = label; nav.append(link) }
  })
  // The added link participates in the existing mobile disclosure too.
  stories.addEventListener('click', () => {
    const toggle = header.querySelector('button[aria-controls="site-nav"]')
    if (toggle?.getAttribute('aria-expanded') === 'true') toggle.click()
  })
}

export function prepareClientEditorial() {
  const films = document.querySelector('#fotofilmes')
  if (!films) return
  if (films.dataset.clientEditorial) return prepareStoriesLetter(document.querySelector('#relatos'))
  films.dataset.clientEditorial = 'true'
  if (!document.querySelector('#relatos')) {
    const stories = document.createElement('section')
    stories.id = 'relatos'
    stories.className = 'client-stories'
    stories.setAttribute('aria-labelledby', 'relatos-title')
    films.after(stories)
  }
  const cleanStories = prepareStoriesLetter(document.querySelector('#relatos'))
  const footer = document.querySelector('body > #root > footer')
  if (footer) {
    footer.classList.add('client-project-footer')
    footer.innerHTML = '<a class="project-footer-brand" href="#abertura">Hipocampo</a><a href="https://www.instagram.com/hipocampo.oficina/" target="_blank" rel="noopener noreferrer">@hipocampo.oficina</a><p>Site por <a href="https://www.kisestudio.com.br/" target="_blank" rel="noopener noreferrer">Kise Studio</a></p><a href="#abertura">Voltar ao início ↑</a>'
  }
  const info = document.querySelector('#informacoes')
  const teamHeading = info?.querySelector('h2')
  if (teamHeading) teamHeading.textContent = 'Sobre nós'
  const teamEyebrow = info?.querySelector('.eyebrow')
  if (teamEyebrow) teamEyebrow.textContent = 'Sobre nós'
  document.querySelectorAll('section .eyebrow, section .installation-kicker, section .stories-eyebrow').forEach(label => {
    label.textContent = label.textContent.replace(/^\s*\d{1,2}\s*[—–-]?\s*/, '')
    if (!label.textContent.trim()) label.remove()
  })
  return cleanStories
}
