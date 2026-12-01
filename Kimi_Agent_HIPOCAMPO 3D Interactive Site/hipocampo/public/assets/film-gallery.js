import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=galeria-1'

export const films = [
  { id: 'ioio', title: 'Ioiô', width: 640, height: 446, opening: 7.84, poster: '/media/yolanda-capa.webp', video: '/media/yolanda.mp4' },
  { id: 'marta-clarisse', title: 'Marta, Clarisse', width: 816, height: 576, opening: 3.04, poster: '/media/marta-clarisse-capa.webp', video: '/media/marta-clarisse.mp4' },
]

function watchGallery(sync) {
  let pending = 0
  function schedule() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; sync() })
  }
  window.addEventListener('scroll', schedule, { passive: true })
  ScrollTrigger.addEventListener('refresh', schedule)
  window.addEventListener('resize', schedule)
  document.addEventListener('visibilitychange', sync)
  document.addEventListener('fullscreenchange', schedule)
  sync()
  return () => {
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
    document.removeEventListener('visibilitychange', sync)
    document.removeEventListener('fullscreenchange', schedule)
    ScrollTrigger.removeEventListener('refresh', schedule)
    cancelAnimationFrame(pending)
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
  header?.classList.add('film-header-transition')
  function updateHeader() {
    const { top, bottom } = track.getBoundingClientRect()
    const inside = top <= 1 && bottom > innerHeight * .35
    root.classList.toggle('in-film-gallery', inside)
    if (!inside) {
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
  const stopHeader = watchGallery(updateHeader)
  function selectVideo(candidate) {
    const fullscreen = videos.find(v => document.fullscreenElement?.contains(v) || v.webkitDisplayingFullscreen)
    const next = document.hidden ? null : fullscreen || candidate
    // Only act on a change of focus. A manual pause or unmute survives scroll updates.
    if (next === current) return
    current?.pause()
    current = next
    if (!next) return
    if (lastFilm && lastFilm !== next) {
      lastFilm.dispatchEvent(new Event('hipocampo:film-reset'))
    }
    lastFilm = next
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
  media.add({ all: 'all', scrubbed: '(prefers-reduced-motion: no-preference) and (min-height: 460px)' }, context => {
    if (!context.conditions.scrubbed) {
      // Without the pinned stage, pick the visible film closest to the viewport center.
      const stopWatching = watchGallery(() => {
        const center = window.innerHeight / 2
        let nearest = null
        let shortest = Infinity
        for (const video of videos) {
          const rect = video.getBoundingClientRect()
          const distance = Math.abs(rect.top + rect.height / 2 - center)
          if (rect.bottom > center * .85 && rect.top < center * 1.15 && distance < shortest) {
            nearest = video
            shortest = distance
          }
        }
        selectVideo(nearest)
      })
      return () => { stopWatching(); selectVideo(null) }
    }
    track.classList.add('is-scrubbed')
    const layers = panels.map(panel => panel.querySelector('.film-layer'))
    const moveX = layers.map(layer => gsap.quickSetter(layer, 'xPercent'))
    const moveY = layers.map(layer => gsap.quickSetter(layer, 'y', 'px'))
    const clamp = gsap.utils.clamp(0, 1)
    let active = -1
    let snapTimer = 0
    let touching = false
    function settle() {
      if (touching) return
      const offset = -track.getBoundingClientRect().top
      const distance = track.offsetHeight - stage.offsetHeight
      if (offset <= 0 || offset >= distance || panels.length < 2) return
      const step = distance / (panels.length - 1)
      const delta = Math.round(offset / step) * step - offset
      if (Math.abs(delta) < 2) return
      const lenis = window.__hipocampoLenis
      const target = scrollY + delta
      if (lenis) lenis.scrollTo(target, { duration: .48, easing: gsap.parseEase('power2.inOut') })
      else window.scrollTo({ top: target, behavior: 'smooth' })
    }
    function queueSnap() {
      clearTimeout(snapTimer)
      if (!touching) snapTimer = setTimeout(settle, 140)
    }
    function onTouchStart() {
      touching = true
      clearTimeout(snapTimer)
    }
    function onTouchEnd(event) {
      touching = event.touches.length > 0
      queueSnap()
    }
    window.addEventListener('scroll', queueSnap, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    const stopWatching = watchGallery(() => {
      const bounds = track.getBoundingClientRect()
      if (bounds.bottom <= 0 || bounds.top >= innerHeight) {
        selectVideo(null)
        return
      }
      const distance = track.offsetHeight - stage.offsetHeight
      if (distance <= 0) return
      const offset = -bounds.top
      const position = clamp(offset / distance) * (panels.length - 1)
      const index = Math.round(position)
      if (index !== active) {
        active = index
        panels.forEach((panel, i) => { panel.inert = i !== active })
      }
      // Each center is separated by half the height of each adjacent film and a narrow gutter.
      const heights = layers.map(layer => layer.offsetHeight)
      const centers = heights.reduce((list, height, i) => {
        list.push(i ? list[i - 1] + (heights[i - 1] + height) / 2 + 6 : 0)
        return list
      }, [])
      const before = Math.floor(position)
      const center = gsap.utils.interpolate(centers[before], centers[Math.ceil(position)], position - before)
      const sideOffset = window.innerWidth < 768 ? 14 : 28
      layers.forEach((_, i) => {
        moveX[i](clamp((Math.abs(i - position) - .06) / .44) * sideOffset)
        moveY[i](centers[i] - center)
      })
      // Keep the current film playing throughout its active interval, even during the handoff.
      selectVideo(offset >= -stage.offsetHeight * .25 && offset <= distance + stage.offsetHeight * .25 ? videos[active] : null)
    })
    return () => {
      stopWatching()
      selectVideo(null)
      clearTimeout(snapTimer)
      window.removeEventListener('scroll', queueSnap)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      track.classList.remove('is-scrubbed')
      panels.forEach(panel => { panel.inert = false })
      gsap.set(layers, { clearProps: 'transform' })
    }
  })
  return () => {
    media.revert()
    stopHeader()
    navigation.removeEventListener('click', toggleNavigation)
    header?.classList.remove('film-header-transition')
    root.classList.remove('in-film-gallery', 'film-navigation-open')
    track.removeEventListener('play', onPlay, true)
    videos.forEach(video => video.pause())
  }
}

export function createFilmGallery({ createElement: h, useRef, useLayoutEffect, useState }) {
  function Film({ film }) {
    const progress = useRef(null)
    const player = useRef(null)
    const seekSource = useRef(null)
    const [paused, setPaused] = useState(true)
    const [muted, setMuted] = useState(true)
    const [fullscreen, setFullscreen] = useState(false)
    useLayoutEffect(() => {
      const video = player.current
      function rewind() {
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
        seekSource.current?.controller.abort()
        if (seekSource.current?.url) URL.revokeObjectURL(seekSource.current.url)
        seekSource.current = null
      }
    }, [film.video])
    function updateProgress() {
      const video = player.current
      const input = progress.current
      if (!video || !input) return
      const duration = Number.isFinite(video.duration) ? video.duration : 0
      input.disabled = duration <= 0
      input.max = duration || 1
      input.value = video.currentTime
      input.style.setProperty('--film-played', duration ? 100 * video.currentTime / duration + '%' : '0%')
    }
    async function seek(target) {
      const video = player.current
      const input = progress.current
      if (!Number.isFinite(video.duration)) return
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
          video.currentTime = Math.min(target, Math.max(0, video.duration - .1))
          updateProgress()
        }
        return
      }
      const request = { controller: new AbortController(), target }
      seekSource.current = request
      input.setAttribute('aria-busy', 'true')
      try {
        const response = await fetch(film.video, { signal: request.controller.signal })
        if (!response.ok) throw new Error('Falha ao carregar o vídeo')
        const bytes = await response.blob()
        if (request.controller.signal.aborted) return
        request.resume = !video.paused
        request.url = URL.createObjectURL(bytes)
        video.addEventListener('loadedmetadata', () => {
          video.currentTime = Math.min(request.target, Math.max(0, video.duration - .1))
          if (request.resume) video.play().catch(() => {})
          updateProgress()
        }, { once: true, signal: request.controller.signal })
        video.src = request.url
      } catch {
        if (!request.controller.signal.aborted) {
          seekSource.current = null
          video.parentElement.classList.add('film-failed')
        }
      } finally {
        if (!seekSource.current || seekSource.current === request) input.removeAttribute('aria-busy')
      }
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
    return h('article', { className: 'film-spread' },
      h('div', { className: 'film-caption' },
        h('h3', { id: 'film-' + film.id }, film.title),
        film.author && h('p', null, film.author),
        film.description && h('p', null, film.description)),
      h('div', { className: 'film-layer' },
        h('img', { className: 'film-poster', src: film.poster, alt: '', width: film.width, height: film.height }),
        h('video', { ref: player, className: 'film-screen', muted: true, playsInline: true,
          preload: 'none', poster: film.poster, src: film.video, width: film.width, height: film.height,
          'aria-labelledby': 'film-' + film.id, onTimeUpdate: updateCover, onPlaying: updateCover,
          onPlay: () => setPaused(false), onPause: () => setPaused(true), onEnded: () => setPaused(true),
          onVolumeChange: event => setMuted(event.currentTarget.muted),
          onLoadedMetadata: updateProgress, onDurationChange: updateProgress, onWaiting: updateCover, onSeeking: updateCover, onSeeked: updateCover, onError: updateCover }),
        h('div', { className: 'film-controls', role: 'group', 'aria-label': 'Controles de ' + film.title },
          h('button', { type: 'button', onClick: togglePlayback }, paused ? 'Reproduzir' : 'Pausar'),
          h('button', { type: 'button', onClick: () => seek(Math.max(0, player.current.currentTime - 10)),
            'aria-label': 'Voltar 10 segundos' }, '−10 s'),
          h('button', { type: 'button', onClick: () => { player.current.muted = !player.current.muted } },
            muted ? 'Ativar som' : 'Silenciar'),
          h('button', { type: 'button', onClick: toggleFullscreen }, fullscreen ? 'Sair da tela cheia' : 'Tela cheia')),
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
        h('h2', null, 'Fotofilmes'),
        h('p', null, 'Aqui você pode assistir aos fotofilmes realizados pelos participantes do Hipocampo. Cada um conta uma história diferente.')),
      h('div', { ref: track, className: 'film-track client-film', style: { '--film-count': collection.length } },
        h('button', { className: 'film-navigation', type: 'button', 'aria-expanded': 'false',
          'aria-controls': 'site-nav' }, 'Menu'),
        h('div', { className: 'film-stage' }, collection.map(film => h(Film, { key: film.id, film })))))
  }
}
