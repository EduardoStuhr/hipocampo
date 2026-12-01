import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=galeria-1'

export const films = [
  { id: 'ioio', title: 'Ioiô', width: 640, height: 446, opening: 7.84, poster: '/media/yolanda-capa.webp', video: '/media/yolanda.mp4' },
  { id: 'marta-clarisse', title: 'Marta, Clarisse', width: 816, height: 576, opening: 3.04, poster: '/media/marta-clarisse.webp', video: '/media/marta-clarisse.mp4' },
  { id: 'pendente', title: 'Pendente', width: 1024, height: 576, opening: 3.5, poster: '/media/pendente.webp', video: '/media/pendente.mp4' },
]

function watchGallery(track, sync) {
  let pending = 0
  function schedule() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; sync() })
  }
  const visibility = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) window.addEventListener('scroll', schedule, { passive: true })
    else window.removeEventListener('scroll', schedule)
    schedule()
  })
  visibility.observe(track)
  ScrollTrigger.addEventListener('refresh', schedule)
  window.addEventListener('resize', schedule)
  document.addEventListener('visibilitychange', sync)
  document.addEventListener('fullscreenchange', schedule)
  sync()
  return () => {
    visibility.disconnect()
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
  function selectVideo(candidate) {
    const fullscreen = videos.find(v => v === document.fullscreenElement || v.webkitDisplayingFullscreen)
    const next = document.hidden ? null : fullscreen || candidate
    // Only act on a change of focus. A manual pause or unmute survives scroll updates.
    if (next === current) return
    current?.pause()
    current = next
    if (!next) return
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
      const stopWatching = watchGallery(track, () => {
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
    const stopWatching = watchGallery(track, () => {
      const distance = track.offsetHeight - stage.offsetHeight
      if (distance <= 0) return
      const offset = -track.getBoundingClientRect().top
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
        moveX[i](clamp(2 * Math.abs(i - position)) * sideOffset)
        moveY[i](centers[i] - center)
      })
      // Keep the current film playing throughout its active interval, even during the handoff.
      selectVideo(offset >= -stage.offsetHeight * .25 && offset <= distance + stage.offsetHeight * .25 ? videos[active] : null)
    })
    return () => {
      stopWatching()
      selectVideo(null)
      track.classList.remove('is-scrubbed')
      panels.forEach(panel => { panel.inert = false })
      gsap.set(layers, { clearProps: 'transform' })
    }
  })
  return () => {
    media.revert()
    track.removeEventListener('play', onPlay, true)
    videos.forEach(video => video.pause())
  }
}

export function createFilmGallery({ createElement: h, useRef, useLayoutEffect }) {
  function Film({ film }) {
    function updateCover(event) {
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
        h('video', { className: 'film-screen', muted: true, controls: true, playsInline: true,
          preload: 'none', poster: film.poster, src: film.video, width: film.width, height: film.height,
          'aria-labelledby': 'film-' + film.id, onTimeUpdate: updateCover, onPlaying: updateCover,
          onWaiting: updateCover, onSeeking: updateCover, onSeeked: updateCover, onError: updateCover }),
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
        h('div', { className: 'film-stage' }, collection.map(film => h(Film, { key: film.id, film })))))
  }
}
