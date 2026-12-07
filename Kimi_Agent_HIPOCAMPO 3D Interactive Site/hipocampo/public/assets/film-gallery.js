import { mountFilmControls } from './film-controls.js'
import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=galeria-1'

import { films } from './films.js'
export { films }

// Only the gallery near the viewport subscribes to scroll. Measure dimensions
// on layout changes, then share one viewport read across header and playback.
function watchGallery(track, measure, sync) {
  let frame = 0
  let near = false
  let dirty = true
  function render() {
    frame = 0
    if (dirty) {
      measure()
      dirty = false
    }
    sync(track.getBoundingClientRect())
  }
  function schedule() {
    if (near && !document.hidden && !frame) frame = requestAnimationFrame(render)
  }
  function onVisibility() {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; render() }
    else schedule()
  }
  function invalidate() { dirty = true; schedule() }
  const visibility = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1]
    near = entry.isIntersecting
    if (near) {
      window.addEventListener('scroll', schedule, { passive: true })
    } else window.removeEventListener('scroll', schedule)
    invalidate()
    if (!near) sync({ top: entry.boundingClientRect.top, bottom: entry.boundingClientRect.bottom })
  }, { rootMargin: '100% 0px' })
  // Programmatic return can cross the observer margin and land on the
  // sticky stage in one frame. Measure after the anchor scroll is applied.
  function onAlign() {
    dirty = true
    if (!frame) frame = requestAnimationFrame(render)
  }
  track.addEventListener('hipocampo:align-film', onAlign)
  visibility.observe(track)
  const sizes = new ResizeObserver(invalidate)
  for (const el of [document.body, track, track.previousElementSibling, ...track.querySelectorAll('.film-stage,.film-layer')]) sizes.observe(el)
  ScrollTrigger.addEventListener('refresh', invalidate)
  window.addEventListener('resize', invalidate)
  document.addEventListener('visibilitychange', onVisibility)
  document.addEventListener('fullscreenchange', invalidate)
  // A gallery deep link can be the first painted content. Establish its hit
  // targets synchronously instead of waiting for an intersection notification.
  if (location.hash.startsWith('#galeria-') || history.state?.hipocampoReturnFilm) render()
  return () => {
    visibility.disconnect()
    track.removeEventListener('hipocampo:align-film', onAlign)
    sizes.disconnect()
    ScrollTrigger.removeEventListener('refresh', invalidate)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', invalidate)
    document.removeEventListener('visibilitychange', onVisibility)
    document.removeEventListener('fullscreenchange', invalidate)
    cancelAnimationFrame(frame)
  }
}

export function filmEntryOffset(video) {
  const layer = video.parentElement
  if (!layer.parentElement.classList.contains('film-entry')) return 0
  return parseFloat(getComputedStyle(layer).translate.split(' ')[1]) || 0
}

// Measure stationary articles only when the gallery invalidates its layout.
function mobileFilmEntrances(panels) {
  const entries = panels.map(panel => ({ panel, layers: Array.from(panel.children), side: 0, offset: 0 }))
  let previousTop

  function measure(trackTop) {
    for (const entry of entries) {
      const rect = entry.panel.getBoundingClientRect()
      entry.top = rect.top - trackTop
      entry.height = rect.height
    }
  }

  function sync(trackTop, viewport) {
    if (!entries.length || entries[0].top === undefined) return
    for (const entry of entries) {
      const top = trackTop + entry.top
      const bottom = top + entry.height
      let offset = 0
      if (top >= viewport || bottom <= 0) {
        // Arm the next entry only beyond an edge, including jumps over a card.
        entry.side = top >= viewport ? 1 : -1
        offset = entry.side * 48
      } else {
        if (previousTop === undefined) {
          entry.side = top > 0 ? 1 : bottom < viewport ? -1 : 0
        }
        const movedOut = (trackTop - previousTop) * entry.side > 0
        if (movedOut) entry.side = 0
        if (entry.side) {
          const depth = entry.side > 0 ? viewport - top : bottom
          const travel = Math.min(viewport * .24, entry.height / 2)
          const remaining = Math.max(0, 1 - depth / travel)
          offset = Math.round(entry.side * 48 * remaining)
          if (!offset) entry.side = 0
        }
      }
      if (entry.offset !== offset) {
        const translate = offset ? '0 ' + offset + 'px' : ''
        for (const layer of entry.layers) layer.style.translate = translate
        entry.offset = offset
      }
    }
    previousTop = trackTop
  }

  for (const panel of panels) panel.classList.add('film-entry')
  function stop() {
    for (const { panel, layers } of entries) {
      panel.classList.remove('film-entry')
      for (const layer of layers) layer.style.removeProperty('translate')
    }
  }
  return { measure, sync, stop }
}

// The track supplies scroll distance. Its sticky stage contains one persistent player per film.
function animateFilms(track) {
  const panels = Array.from(track.querySelectorAll('.film-spread'))
  const stage = track.querySelector('.film-stage')
  const media = gsap.matchMedia()
  const videos = panels.map(panel => panel.querySelector('video'))
  let current = null
  let lastFilm = null
  const navigation = track.querySelector('.film-navigation')
  const root = document.documentElement
  const header = document.querySelector('#root > header')
  let lastHeaderMode
  let headingOffset = 0
  const phone = matchMedia('(max-width: 768px)')
  const heading = track.previousElementSibling.querySelector('h2')
  header?.classList.add('film-header-transition')
  function measureHeader() {
    headingOffset = heading.getBoundingClientRect().top - track.getBoundingClientRect().top - (header?.offsetHeight ?? 0)
  }
  function updateHeader({ top, bottom }) {
    const hidePhoneHeader = phone.matches && bottom > 0
      && (top <= 1 || top + headingOffset <= 0)
    const inside = !phone.matches && top <= 1 && bottom > innerHeight * .35
    const mode = hidePhoneHeader ? 'mobile' : inside ? 'desktop' : 'outside'
    if (mode === lastHeaderMode) return
    lastHeaderMode = mode
    root.classList.toggle('in-mobile-film-gallery', hidePhoneHeader)
    header?.toggleAttribute('inert', hidePhoneHeader)
    root.classList.toggle('in-film-gallery', inside)
    if (!inside && root.classList.contains('film-navigation-open')) {
      root.classList.remove('film-navigation-open')
      navigation.setAttribute('aria-expanded', 'false')
    }
  }
  function toggleNavigation() {
    const expanded = root.classList.toggle('film-navigation-open')
    navigation.setAttribute('aria-expanded', String(expanded))
    if (expanded) header?.querySelector('button[aria-controls=site-nav], a')?.focus({ preventScroll: true })
  }
  navigation.addEventListener('click', toggleNavigation)
  function selectVideo(candidate, autoplay = true) {
    const fullscreen = videos.find(v => document.fullscreenElement?.contains(v) || v.webkitDisplayingFullscreen || v.parentElement.hasAttribute('data-film-expanded'))
    const next = document.hidden ? null : fullscreen || candidate
    // Only act on a change of focus. A manual pause or unmute survives scroll updates.
    if (next === current) return
    current?.parentElement.classList.remove('film-playing-slot')
    current?.pause()
    current = next
    if (!next) return
    if (lastFilm && lastFilm !== next) {
      lastFilm.dispatchEvent(new Event('hipocampo:film-reset'))
    }
    // The lazy image covers inactive panels. Only the active native player needs a poster.
    if (!next.poster) next.poster = next.dataset.poster
    next.preload = 'metadata'
    next.parentElement.classList.add('film-playing-slot')
    lastFilm = next
    if (!autoplay || next.dataset.manualPause || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    next.play().catch(error => {
      // Some browsers require a muted resume even after a previous manual unmute.
      if (current === next && !next.muted && error.name === 'NotAllowedError') {
        next.muted = true
        next.play().catch(() => {}) // Native play remains available if the device blocks autoplay.
      }
    })
  }
  function selectManual(event) { selectVideo(event.target, false) }
  track.addEventListener('hipocampo:select-film', selectManual)
  function onPlay(event) {
    if (event.target !== current && videos.includes(event.target)) event.target.pause()
  }
  track.addEventListener('play', onPlay, true)
  media.add({
    all: 'all',
    scrubbed: '(prefers-reduced-motion: no-preference) and (min-width: 769px) and (min-height: 460px)',
    phoneMotion: '(prefers-reduced-motion: no-preference) and (max-width: 768px)',
  }, context => {
    // Hash targets follow natural panels on mobile and the scroll stops on desktop.
    const anchors = track.querySelectorAll('.film-stop')
    panels.forEach((panel, index) => {
      const id = 'galeria-' + panel.dataset.slug
      panel.removeAttribute('id')
      anchors[index].removeAttribute('id')
      const target = context.conditions.scrubbed ? anchors[index] : panel
      target.id = id
    })
    if (!context.conditions.scrubbed) {
      // Without the pinned stage, pick the visible film closest to the viewport center.
      let frames = []
      const phoneMotion = context.conditions.phoneMotion
      const entrances = phoneMotion ? mobileFilmEntrances(panels) : null
      const stopWatching = watchGallery(track, () => {
        measureHeader()
        const top = track.getBoundingClientRect().top
        entrances?.measure(top)
        frames = videos.map(video => {
          const rect = video.getBoundingClientRect()
          // Read the transient translation only when refreshing cached geometry.
          const offset = filmEntryOffset(video)
          return { video, top: rect.top - top - offset, height: rect.height }
        })
      }, bounds => {
        updateHeader(bounds)
        entrances?.sync(bounds.top, innerHeight)
        const center = window.innerHeight / 2
        let nearest = null
        let shortest = Infinity
        for (const frame of frames) {
          const { video, top, height } = frame
          const start = bounds.top + top
          const distance = Math.abs(start + height / 2 - center)
          if (start + height > 0 && start < innerHeight && distance < shortest) {
            nearest = video
            shortest = distance
          }
        }
        selectVideo(nearest)
      })
      return () => {
        stopWatching()
        entrances?.stop()
        selectVideo(null)
      }
    }
    track.classList.add('is-scrubbed')
    const layers = panels.map(panel => panel.querySelector('.film-layer'))
    const clamp = gsap.utils.clamp(0, 1)
    let active = -1
    let snapTimer = 0
    let touching = false
    let centers = []
    let distance = 0
    let stageHeight = 0
    let previousOffset = NaN
    let snap = null
    function interrupt() {
      clearTimeout(snapTimer)
      snap?.kill()
      snap = null
    }
    function settle() {
      if (touching) return
      const offset = -track.getBoundingClientRect().top
      if (offset <= 0 || offset >= distance || panels.length < 2) return
      const step = distance / (panels.length - 1)
      const delta = Math.round(offset / step) * step - offset
      if (Math.abs(delta) < 2) return
      const lenis = window.__hipocampoLenis
      // Lenis can still have a destination beyond the sticky track while
      // the last video is passing its centre. Leave that gesture to Lenis.
      const intended = offset + ((lenis?.targetScroll ?? scrollY) - scrollY)
      if (intended >= distance || intended <= 0) return
      const cursor = { y: scrollY }
      snap = gsap.to(cursor, {
        y: cursor.y + delta, duration: .25 + .18 * Math.abs(delta / step), ease: 'power2.out',
        onUpdate() {
          if (lenis) lenis.scrollTo(cursor.y, { immediate: true })
          else window.scrollTo(0, cursor.y)
        },
        onComplete() { snap = null },
      })
    }
    function queueSnap() {
      clearTimeout(snapTimer)
      if (!touching && !snap) snapTimer = setTimeout(settle, 125)
    }
    function onTouchStart() {
      touching = true
      interrupt()
    }
    function onTouchEnd(event) {
      touching = event.touches.length > 0
      queueSnap()
    }
    for (const event of ['wheel', 'keydown', 'pointerdown']) window.addEventListener(event, interrupt, { passive: true })
    track.addEventListener('hipocampo:align-film', interrupt)
    window.addEventListener('pagehide', interrupt)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    const stopWatching = watchGallery(track, () => {
      measureHeader()
      stageHeight = stage.offsetHeight
      distance = track.offsetHeight - stageHeight
      const heights = layers.map(layer => layer.offsetHeight)
      centers = heights.reduce((result, height, i) => {
        result.push(i ? result[i - 1] + (heights[i - 1] + height) / 2 + 6 : 0)
        return result
      }, [])
      previousOffset = NaN
    }, bounds => {
      updateHeader(bounds)
      if (bounds.bottom <= 0 || bounds.top >= innerHeight) {
        interrupt()
        selectVideo(null)
        return
      }
      if (distance <= 0) return
      const offset = -bounds.top
      const position = clamp(offset / distance) * (panels.length - 1)
      const index = Math.round(position)
      if (index !== active) {
        active = index
        panels.forEach((panel, i) => { panel.inert = i !== active })
      }
      if (offset !== previousOffset) {
        const before = Math.floor(position)
        const center = gsap.utils.interpolate(centers[before], centers[Math.ceil(position)], position - before)
        layers.forEach((layer, i) => {
          const depth = clamp((Math.abs(i - position) - .06) / .44)
          const x = depth * depth * (3 - 2 * depth) * 28
          layer.style.transform = `translate3d(${x}%, ${centers[i] - center}px, 0)`
        })
        if (offset <= 0 || offset >= distance) interrupt()
        else queueSnap()
        previousOffset = offset
      }
      // Keep the current film playing throughout its active interval, even during the handoff.
      selectVideo(offset >= -stageHeight * .25 && offset <= distance + stageHeight * .25 ? videos[active] : null)
    })
    return () => {
      stopWatching()
      selectVideo(null)
      interrupt()
      for (const event of ['wheel', 'keydown', 'pointerdown']) window.removeEventListener(event, interrupt)
      track.removeEventListener('hipocampo:align-film', interrupt)
      window.removeEventListener('pagehide', interrupt)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      track.classList.remove('is-scrubbed')
      panels.forEach(panel => { panel.inert = false })
      gsap.set(layers, { clearProps: 'transform' })
    }
  })
  window.dispatchEvent(new Event('hipocampo:gallery-ready'))
  return () => {
    media.revert()
    navigation.removeEventListener('click', toggleNavigation)
    header?.classList.remove('film-header-transition')
    header?.removeAttribute('inert')
    root.classList.remove('in-film-gallery', 'in-mobile-film-gallery', 'film-navigation-open')
    track.removeEventListener('hipocampo:select-film', selectManual)
    track.removeEventListener('play', onPlay, true)
    videos.forEach(video => video.pause())
  }
}

function rememberFilm(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const link = event.target.closest('a[href^="/fotofilmes/"]')
  if (!link || (link.target && link.target !== '_self')) return
  const slug = link.closest('.film-spread').dataset.slug
  // Identify this particular return, even if the visitor arrived at Home via another film.
  history.replaceState({ ...history.state, hipocampoReturnFilm: slug }, '', '#galeria-' + slug)
}

export function createFilmGallery({ createElement: h, useRef, useLayoutEffect }) {
  function Film({ film }) {
    const player = useRef(null)
    useLayoutEffect(() => mountFilmControls(player.current, film.title), [film])
    function updateCover(event) {
      const video = event.currentTarget
      video.parentElement.classList.toggle('has-picture', !video.error && video.readyState >= 2)
      if (video.error) video.parentElement.classList.add('film-failed')
    }
    return h('article', { className: 'film-spread', 'data-slug': film.slug },
      h('div', { className: 'film-caption' },
        h('h3', { id: 'film-' + film.id }, h('a', { href: '/fotofilmes/' + film.slug }, film.title)),
        h('a', { className: 'film-explore', href: '/fotofilmes/' + film.slug,
          'aria-label': 'Explorar fotofilme ' + film.title }, 'Explorar fotofilme ', h('span', { 'aria-hidden': true }, '↗')),
        film.author && h('p', null, film.author),
        film.description && h('p', null, film.description)),
      h('div', { className: 'film-layer' },
        h('img', { className: 'film-poster', src: film.poster, alt: '', loading: 'lazy', decoding: 'async', width: film.width, height: film.height }),
        h('video', { ref: player, className: 'film-screen', muted: true, playsInline: true,
          preload: 'none', 'data-poster': film.poster, src: film.video, width: film.width, height: film.height,
          'aria-labelledby': 'film-' + film.id, onTimeUpdate: updateCover, onPlaying: updateCover,
          onLoadedData: updateCover, onSeeked: updateCover, onError: updateCover }),
        h('a', {
          className: 'film-surface',
          href: '/fotofilmes/' + film.slug,
          'aria-label': 'Abrir fotofilme ' + film.title,
          onPointerDown: event => {
            event.currentTarget.dataset.tapX = String(event.clientX)
            event.currentTarget.dataset.tapY = String(event.clientY)
            event.currentTarget.dataset.tapMoved = '0'
          },
          onPointerMove: event => {
            const dx = event.clientX - Number(event.currentTarget.dataset.tapX || 0)
            const dy = event.clientY - Number(event.currentTarget.dataset.tapY || 0)
            if (Math.hypot(dx, dy) > 10) event.currentTarget.dataset.tapMoved = '1'
          },
          onClick: event => {
            if (event.currentTarget.dataset.tapMoved === '1') {
              event.preventDefault()
              event.currentTarget.dataset.tapMoved = '0'
            }
          },
        }),
        h('a', { className: 'film-fallback', href: film.video }, 'Abrir vídeo de ' + film.title)))
  }

  return function FilmGallery({ collection = films }) {
    const track = useRef(null)
    useLayoutEffect(() => {
      if (track.current && collection.length) return animateFilms(track.current)
    }, [collection])
    return h('section', { id: 'fotofilmes', className: 'client-films' },
      h('div', { className: 'film-heading' },
        h('h2', null, h('span', { className: 'film-heading-initial' }, 'F'), 'otofilmes'),
        h('p', null, 'Aqui você pode assistir aos fotofilmes realizados pelos participantes do Hipocampo. Cada um conta uma história diferente.')),
      h('div', { ref: track, className: 'film-track client-film', onClick: rememberFilm, style: { '--film-count': collection.length } },
        collection.map((film, index) => h('span', { className: 'film-stop', key: film.id,
          style: { '--stop': index / Math.max(1, collection.length - 1) }, 'aria-hidden': true })),
        h('button', { className: 'film-navigation', type: 'button', 'aria-expanded': 'false',
          'aria-controls': 'site-nav' }, 'Menu'),
        h('div', { className: 'film-stage' }, collection.map(film => h(Film, { key: film.id, film })))))
  }
}
