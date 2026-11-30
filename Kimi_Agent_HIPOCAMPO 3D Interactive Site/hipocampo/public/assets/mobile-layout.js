import { mountMobileImmersion } from './mobile-immersion.js?v=fotofilme-1'
import { t as ScrollTrigger } from './index-BXEErpTi.js?v=fotofilme-1'
// Mobile adapters use the existing React/Three APIs; desktop keeps its DOM.
const phone = matchMedia('(max-width: 767px)')
let cleanup = () => {}

function mountPhone(root) {
  ScrollTrigger.config({ ignoreMobileResize: true })
  const disposers = []
  const listen = (target, event, callback, options) => {
    target.addEventListener(event, callback, options)
    disposers.push(() => target.removeEventListener(event, callback, options))
  }
  const disposeImmersion = mountMobileImmersion(root)
  const envelope = document.querySelector('.page4-photo--envelope')
  const envelopeLabel = envelope?.getAttribute('aria-label')
  if (envelope) {
    envelope.setAttribute('role', 'button')
    envelope.setAttribute('aria-label', 'Envelope com fotografias: toque para ver a próxima fotografia')
    listen(envelope, 'click', () => envelope.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })))
    listen(envelope, 'keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); envelope.click() }
    })
  }
  const menuToggle = document.querySelector('header > button[aria-controls="site-nav"]')
  const originalMenuLabel = menuToggle.textContent
  const labelMenu = () => {
    const label = menuToggle.getAttribute('aria-expanded') === 'true' ? 'fechar menu' : 'menu'
    if (menuToggle.textContent !== label) menuToggle.textContent = label
  }
  const menuState = new MutationObserver(labelMenu)
  menuState.observe(menuToggle, { attributes: true, attributeFilter: ['aria-expanded'], childList: true, characterData: true, subtree: true })
  labelMenu()
  const closeMenu = () => {
    if (menuToggle?.getAttribute('aria-expanded') === 'true') menuToggle.click()
  }
  listen(document, 'keydown', event => { if (event.key === 'Escape') closeMenu() })
  listen(document, 'pointerdown', event => { if (!event.target.closest('header')) closeMenu() })

  return () => {
    disposeImmersion()
    ScrollTrigger.config({ ignoreMobileResize: false })
    menuState.disconnect()
    menuToggle.textContent = originalMenuLabel
    disposers.forEach(dispose => dispose())
    if (envelope) { envelope.removeAttribute('role'); envelope.setAttribute('aria-label', envelopeLabel) }
  }
}

function update() {
  cleanup()
  cleanup = () => {}
  if (!phone.matches) return
  const ready = () => document.querySelector('#instalacao .installation-stage') && document.querySelector('#vestigios')
  const mount = () => { cleanup = mountPhone(document.querySelector('#instalacao')) }
  if (ready()) mount()
  else {
    const observer = new MutationObserver(() => {
      if (ready()) { observer.disconnect(); mount() }
    })
    observer.observe(document.querySelector('#root'), { subtree: true, childList: true })
    cleanup = () => observer.disconnect()
  }
}
phone.addEventListener('change', update)
update()
