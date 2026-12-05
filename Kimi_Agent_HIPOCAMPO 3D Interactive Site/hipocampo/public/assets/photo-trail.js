import { yieldScenePreparation } from './scene-preparation.js?v=scroll-start-1'
// Photo trail is scoped to the opening; it does not capture clicks or scrolling.
const photoSources = [
  ...Array.from({ length: 9 }, (_, i) => ({ src: `/images/trail/photo-${i + 1}.webp`, shape: 'square' })),
  ...[3, 4, 5].map(i => ({ src: `/images/client-2026-11/foto-${i}.webp`, shape: 'square' })),
]
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const style = document.createElement('style')
style.textContent = `
.hipocampo-photo-trail { position: absolute; inset: 0; z-index: 3; overflow: hidden; pointer-events: none; contain: strict; }
.hipocampo-trail-photo { position: absolute; width: clamp(88px, 11vw, 150px); height: auto; aspect-ratio: 1; object-fit: cover; background: #f4f0e7; pointer-events: none; opacity: 0; transform: translate(-50%, -50%); }
.hipocampo-trail-photo.is-active { will-change: transform, opacity; }
@media (prefers-reduced-motion: reduce) { .hipocampo-photo-trail { display: none; } }
`
document.head.append(style)

function initializePhotoTrail() {
  const hero = document.querySelector('#abertura.hipocampo-hero')
  const visuals = hero?.querySelector('.hipocampo-hero-visuals')
  if (!hero || !visuals) return false
  if (visuals.querySelector('.hipocampo-photo-trail')) return true

  const layer = document.createElement('div')
  layer.className = 'hipocampo-photo-trail'
  layer.setAttribute('aria-hidden', 'true')
  visuals.append(layer)
  let previous = null
  let index = 0
  let lastSpawn = 0
  let preloaded = false
  const controller = new AbortController()
  let preloadIndex = 0
  let heroRect = null
  const slots = Array.from({ length: 12 }, () => {
    const image = document.createElement('img')
    image.alt = ''
    image.decoding = 'async'
    image.className = 'hipocampo-trail-photo'
    layer.append(image)
    return { image, animation: null }
  })
  let slotIndex = 0
  const invalidateRect = () => { heroRect = null }

  // Pré-carrega e decodifica as fotos fora do caminho do mouse, para não travar no primeiro hover.
  const preload = async () => {
    if (preloaded || reducedMotion.matches || document.hidden) return
    preloaded = true
    try {
      for (; preloadIndex < photoSources.length; preloadIndex++) {
        await yieldScenePreparation(controller.signal)
        const image = new Image()
        image.decoding = 'async'
        image.src = photoSources[preloadIndex].src
        await image.decode?.().catch(() => {})
      }
    } catch (error) {
      if (error.name !== 'AbortError') console.warn('Preparação das fotografias interrompida.', error)
    }
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(preload, { timeout: 2500 })
  else window.setTimeout(preload, 1200)

  function clear() {
    previous = null
    slots.forEach((slot) => {
      slot.animation?.cancel()
      slot.animation = null
      slot.image.classList.remove('is-active')
      slot.image.style.opacity = '0'
    })
  }

  function move(event, mobileEffect = false) {
    if (event.pointerType === 'touch' && innerWidth <= 767 && !mobileEffect) return
    if (reducedMotion.matches || (event.pointerType === 'touch' && event.buttons === 0)) return
    if (event.target.closest('a, button, input, select, textarea')) return
    if (!heroRect) heroRect = hero.getBoundingClientRect()
    const rect = heroRect
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const now = performance.now()
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return
    if (previous && (Math.hypot(x - previous.x, y - previous.y) < 90 || now - lastSpawn < 60)) return
    preload()
    previous = { x, y }
    lastSpawn = now
    const slot = slots[slotIndex % slots.length]
    const image = slot.image
    const photo = photoSources[index % photoSources.length]
    slotIndex += 1
    slot.animation?.cancel()
    image.src = photo.src
    image.className = `hipocampo-trail-photo hipocampo-trail-photo--${photo.shape}`
    image.style.left = `${x}px`
    image.style.top = `${y}px`
    const rotation = `${((Math.random() - .5) * 12).toFixed(2)}deg`
    index += 1
    image.classList.add('is-active')
    const animation = image.animate([
      { opacity: 0, transform: `translate(-50%, -50%) rotate(${rotation}) scale(.6)`, offset: 0 },
      { opacity: 1, transform: `translate(-50%, -50%) rotate(${rotation}) scale(1)`, offset: 0.12 },
      { opacity: 1, offset: 0.7 },
      { opacity: 0, transform: `translate(-50%, -50%) rotate(${rotation}) scale(.85)`, offset: 1 },
    ], {
      duration: 1400,
      easing: 'cubic-bezier(.2,.8,.2,1)',
      fill: 'forwards',
    })
    slot.animation = animation
    animation.onfinish = () => {
      if (slot.animation !== animation) return
      slot.animation = null
      image.classList.remove('is-active')
    }
  }

  hero.addEventListener('pointermove', move, { passive: true })
  // The phone controller distinguishes taps / horizontal exploration from
  // vertical scrolling before asking the existing pool to reveal a print.
  hero.addEventListener('hipocampo:hero-touch', event => {
    if (innerWidth > 767) return
    if (event.detail.start) previous = null
    move({ ...event.detail, target: hero, pointerType: 'touch', buttons: 1 }, true)
  })
  hero.addEventListener('pointerenter', invalidateRect, { passive: true })
  hero.addEventListener('pointerleave', () => { previous = null })
  window.addEventListener('resize', invalidateRect, { passive: true })
  window.addEventListener('scroll', () => {
    invalidateRect()
    if (previous || slots.some((slot) => slot.animation)) clear()
  }, { passive: true })
  reducedMotion.addEventListener('change', clear)
  const visibility = () => { if (document.hidden) clear() }
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', event => {
    clear()
    if (!event.persisted) {
      controller.abort()
      document.removeEventListener('visibilitychange', visibility)
    }
  })
  return true
}

if (!initializePhotoTrail()) {
  window.__hipocampoWhenReady?.(initializePhotoTrail)
}
