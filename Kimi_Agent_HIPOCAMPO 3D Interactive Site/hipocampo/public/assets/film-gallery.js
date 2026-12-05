import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=galeria-1'

import { films } from './films.js'
export { films }

// Only the gallery near the viewport subscribes to scroll. Measure dimensions
// on layout changes, then share one viewport read across header and playback.
function watchGallery(track, measure, sync) {
  let frame = 0
  let near = false
  let dirty = true
  let trackTop = 0
  let height = 0
  function render() {
    frame = 0
    if (dirty) {
      measure()
      const bounds = track.getBoundingClientRect()
      trackTop = scrollY + bounds.top
      height = bounds.height
      dirty = false
    }
    const top = trackTop - scrollY
    sync({ top, bottom: top + height })
  }
  function schedule() {
    if (near && !document.hidden && !frame) frame = requestAnimationFrame(render)
  }
  function onVisibility() {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; render() }
    else schedule()
  }
  function invalidate() { dirty = true; schedule() }
  const visibility = new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting
    if (near) window.addEventListener('scroll', schedule, { passive: true })
    else window.removeEventListener('scroll', schedule)
    invalidate()
    if (!near) render()
  }, { rootMargin: '100% 0px' })
  visibility.observe(track)
  const sizes = new ResizeObserver(invalidate)
  for (const el of [document.body, track, track.previousElementSibling, ...track.querySelectorAll('.film-stage,.film-layer')]) sizes.observe(el)
  ScrollTrigger.addEventListener('refresh', invalidate)
  window.addEventListener('resize', invalidate)
  document.addEventListener('visibilitychange', onVisibility)
  document.addEventListener('fullscreenchange', invalidate)
  render()
  return () => {
    visibility.disconnect()
    sizes.disconnect()
    ScrollTrigger.removeEventListener('refresh', invalidate)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', invalidate)
    document.removeEventListener('visibilitychange', onVisibility)
    document.removeEventListener('fullscreenchange', invalidate)
    cancelAnimationFrame(frame)
  }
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
  function selectVideo(candidate) {
    const fullscreen = videos.find(v => document.fullscreenElement?.contains(v) || v.webkitDisplayingFullscreen)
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
    next.parentElement.classList.add('film-playing-slot')
    lastFilm = next
    const adjacent = videos[videos.indexOf(next) + 1]
    if (adjacent && !navigator.connection?.saveData && adjacent.preload === 'none') adjacent.preload = 'metadata'
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    next.play().catch(error => {
      // Some browsers require a muted resume even after a previous manual unmute.
      if (current === next && !next.muted && error.name === 'NotAllowedError') {
        next.muted = true
        next.play().catch(() => {}) // Native play remains available if the device blocks autoplay.
      }
    })
  }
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
      const stopWatching = watchGallery(track, () => {
        measureHeader()
        const top = track.getBoundingClientRect().top
        frames = videos.map((video, i) => {
          const rect = video.getBoundingClientRect()
          return { video, panel: panels[i], panelTop: panels[i].getBoundingClientRect().top - top, top: rect.top - top, height: rect.height }
        })
      }, bounds => {
        updateHeader(bounds)
        const center = window.innerHeight / 2
        let nearest = null
        let shortest = Infinity
        for (const frame of frames) {
          const { video, top, height } = frame
          if (context.conditions.phoneMotion) {
            const progress = gsap.utils.clamp(0, 1, (innerHeight - bounds.top - frame.panelTop) / (.35 * innerHeight))
            if (progress !== frame.progress) {
              frame.panel.style.opacity = .78 + .22 * progress
              frame.progress = progress
            }
          }
          const start = bounds.top + top
          const distance = Math.abs(start + height / 2 - center)
          if (start + height > center * .85 && start < center * 1.15 && distance < shortest) {
            nearest = video
            shortest = distance
          }
        }
        selectVideo(nearest)
      })
      return () => {
        stopWatching()
        panels.forEach(panel => panel.style.removeProperty('opacity'))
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
        if (offset > 0 && offset < distance) queueSnap()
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
    track.removeEventListener('play', onPlay, true)
    videos.forEach(video => video.pause())
  }
}

const controlIcons = {
  play: 'M8 5l12 7-12 7z',
  pause: 'M9 5v14M15 5v14',
  back: 'M4 9v-5m0 5h5m-5 0a8 8 0 1 1 1 8',
  forward: 'M20 9v-5m0 5h-5m5 0a8 8 0 1 0-1 8',
  sound: 'M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10',
  mute: 'M4 9h4l5-4v14l-5-4H4z M16 10l5 5m0-5l-5 5',
  fullscreen: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  minimize: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
}

function rememberFilm(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const link = event.target.closest('a[href^="/fotofilmes/"]')
  if (!link || (link.target && link.target !== '_self')) return
  const slug = link.closest('.film-spread').dataset.slug
  // Identify this particular return, even if the visitor arrived at Home via another film.
  history.replaceState({ ...history.state, hipocampoReturnFilm: slug }, '', '#galeria-' + slug)
}

export function createFilmGallery({ createElement: h, useRef, useLayoutEffect, useState }) {
  function Film({ film }) {
    const progress = useRef(null)
    const player = useRef(null)
    const seekSource = useRef(null)
    const hideControls = useRef(0)
    const [touchControls, setTouchControls] = useState(false)
    const [paused, setPaused] = useState(true)
    const [muted, setMuted] = useState(true)
    const [fullscreen, setFullscreen] = useState(false)
    useLayoutEffect(() => {
      const video = player.current
      function rewind() {
        clearTimeout(hideControls.current)
        setTouchControls(false)
        const request = seekSource.current
        if (request) {
          request.target = 0
          request.resume = false
          if (!request.url) {
            request.controller.abort()
            seekSource.current = null
          }
        }
        if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = 0
        updateCover({ currentTarget: video, type: 'rewind' })
      }
      const layer = video.parentElement
      function syncFullscreen() {
        setFullscreen(document.fullscreenElement === layer || Boolean(video.webkitDisplayingFullscreen))
      }
      function exitNativeFullscreen() {
        video.controls = false
        syncFullscreen()
      }
      document.addEventListener('fullscreenchange', syncFullscreen)
      video.addEventListener('webkitbeginfullscreen', syncFullscreen)
      video.addEventListener('webkitendfullscreen', exitNativeFullscreen)
      video.addEventListener('hipocampo:film-reset', rewind)
      return () => {
        document.removeEventListener('fullscreenchange', syncFullscreen)
        video.removeEventListener('webkitbeginfullscreen', syncFullscreen)
        video.removeEventListener('webkitendfullscreen', exitNativeFullscreen)
        video.removeEventListener('hipocampo:film-reset', rewind)
        clearTimeout(hideControls.current)
        seekSource.current?.controller.abort()
        if (seekSource.current?.url) URL.revokeObjectURL(seekSource.current.url)
        seekSource.current = null
      }
    }, [film.video])
    function updateProgress(target) {
      const video = player.current
      const input = progress.current
      if (!video || !input) return
      const duration = Number.isFinite(video.duration) ? video.duration : 0
      input.disabled = duration <= 0
      input.max = duration || 1
      const time = typeof target === 'number' ? target : seekSource.current?.pending ? seekSource.current.target : video.currentTime
      input.value = time
      input.style.setProperty('--film-played', duration ? 100 * time / duration + '%' : '0%')
    }
    async function seek(target) {
      const video = player.current
      const input = progress.current
      if (!Number.isFinite(video.duration)) return
      target = Math.min(video.duration, Math.max(0, target))
      if (seekSource.current?.pending) {
        seekSource.current.target = target
        updateProgress(target)
        return
      }
      if (Array.from({ length: video.seekable.length }, (_, i) => i)
        .some(i => target >= video.seekable.start(i) && target <= video.seekable.end(i))) {
        video.currentTime = target
        updateProgress()
        return
      }

      // Some hosts return a full response for byte-range requests. Fetch the
      // selected film only when the visitor needs to seek beyond its buffer.
      if (seekSource.current) {
        seekSource.current.target = target
        if (seekSource.current.url && video.readyState >= 1) {
          video.currentTime = target
          updateProgress()
        }
        return
      }
      const request = { controller: new AbortController(), target, pending: true }
      seekSource.current = request
      input.setAttribute('aria-busy', 'true')
      updateProgress(target)
      try {
        const response = await fetch(film.video, { signal: request.controller.signal })
        if (!response.ok) throw new Error('Falha ao carregar o vídeo')
        const bytes = await response.blob()
        if (request.controller.signal.aborted) return
        request.resume = !video.paused
        request.url = URL.createObjectURL(bytes)
        video.addEventListener('loadedmetadata', () => {
          request.pending = false
          video.currentTime = request.target
          if (request.resume) video.play().catch(() => {})
          updateProgress()
        }, { once: true, signal: request.controller.signal })
        video.src = request.url
      } catch {
        if (!request.controller.signal.aborted) {
          seekSource.current = null
          video.parentElement.classList.add('film-failed')
          updateProgress()
        }
      } finally {
        if (!seekSource.current || seekSource.current === request) input.removeAttribute('aria-busy')
      }
    }
    function movePlayback(seconds) {
      const time = seekSource.current?.pending ? seekSource.current.target : player.current.currentTime
      seek(time + seconds)
    }
    function revealControls(event) {
      if (event.pointerType === 'mouse') return
      setTouchControls(true)
      clearTimeout(hideControls.current)
      hideControls.current = setTimeout(() => setTouchControls(false), 3000)
    }
    function control(label, icon, onClick, seconds = false) {
      return h('button', { type: 'button', 'aria-label': label, title: label, onClick },
        h('svg', { viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
          'aria-hidden': true }, h('path', { d: controlIcons[icon] })),
        seconds && h('span', { 'aria-hidden': true }, '10'))
    }
    function togglePlayback() {
      const video = player.current
      if (video.paused) video.play().catch(() => {})
      else video.pause()
    }
    async function toggleFullscreen() {
      const video = player.current
      const layer = video.parentElement
      try {
        if (document.fullscreenElement === layer) await document.exitFullscreen()
        else if (layer.requestFullscreen) await layer.requestFullscreen()
        else if (video.webkitEnterFullscreen) {
          video.controls = true
          video.webkitEnterFullscreen()
        }
      } catch {
        video.controls = false
      }
    }
    function updateCover(event) {
      updateProgress()
      const video = event.currentTarget
      const layer = video.parentElement
      layer.classList.toggle('has-picture', !video.error && !video.seeking
        && video.readyState >= 2 && video.currentTime >= film.opening
        && event.type !== 'waiting')
      if (video.error) layer.classList.add('film-failed')
    }
    return h('article', { className: 'film-spread', 'data-slug': film.slug },
      h('div', { className: 'film-caption' },
        h('h3', { id: 'film-' + film.id }, h('a', { href: '/fotofilmes/' + film.slug }, film.title)),
        film.author && h('p', null, film.author),
        film.description && h('p', null, film.description)),
      h('div', { className: 'film-layer', 'data-touch-controls': touchControls || undefined,
        onPointerUp: revealControls },
        h('img', { className: 'film-poster', src: film.poster, alt: '', loading: 'lazy', decoding: 'async', width: film.width, height: film.height }),
        h('video', { ref: player, className: 'film-screen', muted: true, playsInline: true,
          preload: 'none', poster: film.poster, src: film.video, width: film.width, height: film.height,
          'aria-labelledby': 'film-' + film.id, onTimeUpdate: updateCover, onPlaying: updateCover,
          onPlay: () => setPaused(false), onPause: () => setPaused(true), onEnded: () => setPaused(true),
          onVolumeChange: event => setMuted(event.currentTarget.muted),
          onLoadedMetadata: updateProgress, onDurationChange: updateProgress, onWaiting: updateCover, onSeeking: updateCover, onSeeked: updateCover, onError: updateCover }),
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
        h('button', { className: 'film-touch-menu', type: 'button', 'aria-label': 'Mostrar controles de ' + film.title,
          onClick: revealControls }, 'Controles'),
        h('div', { className: 'film-controls', role: 'group', 'aria-label': 'Controles de ' + film.title },
          control(paused ? 'Reproduzir' : 'Pausar', paused ? 'play' : 'pause', togglePlayback),
          control('Voltar 10 segundos', 'back', () => movePlayback(-10), true),
          control('Avançar 10 segundos', 'forward', () => movePlayback(10), true),
          control(muted ? 'Ativar som' : 'Silenciar', muted ? 'mute' : 'sound',
            () => { player.current.muted = !player.current.muted }),
          control(fullscreen ? 'Sair da tela cheia' : 'Tela cheia',
            fullscreen ? 'minimize' : 'fullscreen', toggleFullscreen)),
        h('input', { ref: progress, className: 'film-progress', type: 'range', min: 0, max: 1,
          step: '.1', defaultValue: 0, disabled: true, onInput: event => seek(event.currentTarget.valueAsNumber),
          'aria-label': 'Posição de reprodução de ' + film.title }),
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
