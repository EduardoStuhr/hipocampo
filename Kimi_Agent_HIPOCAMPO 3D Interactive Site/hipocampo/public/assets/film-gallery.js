import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=galeria-1'

export const films = [
  { id: 'ioio', title: 'Ioiô', width: 640, height: 446, poster: '/media/yolanda-capa.webp', video: '/media/yolanda.mp4' },
  { id: 'marta-clarisse', title: 'Marta, Clarisse', width: 816, height: 576, poster: '/media/marta-clarisse.webp', video: '/media/marta-clarisse.mp4' },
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
    let active = -1
    function activate(index) {
      if (index === active) return
      active = index
      panels.forEach((panel, i) => { panel.inert = i !== index })
    }
    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      paused: true,
      onUpdate() {
        activate(Math.min(panels.length - 1, Math.floor(this.time())))
      },
    })
    activate(0)
    panels.forEach((panel, index) => {
      const caption = panel.querySelector('.film-caption')
      const frame = panel.querySelector('.film-layer')
      const start = index === 0 ? 0 : index - .24
      const end = index + 1
      // Adjacent reels overlap the handoff; the title travels a shorter distance.
      timeline.fromTo(frame,
        { yPercent: index ? 108 : 48, scale: .83 },
        { yPercent: 0, scale: 1, duration: index + .34 - start }, start)
      timeline.fromTo(caption, { yPercent: 55, opacity: 0.2 },
        { yPercent: 0, opacity: 1, duration: .26 }, index)
      timeline.to(frame, { yPercent: -52, scale: .83, duration: .34 }, end - .34)
      timeline.to(caption, { yPercent: -40, opacity: .2, duration: .27 }, end - .27)
      if (panels.length > 1) {
        if (index) timeline.fromTo(panel, { autoAlpha: 0 }, { autoAlpha: 1, duration: .18 }, start)
        if (index < panels.length - 1) timeline.to(panel, { autoAlpha: 0, duration: .12 }, end - .02)
      }
    })
    const stopWatching = watchGallery(track, () => {
      const distance = track.offsetHeight - stage.offsetHeight
      if (distance <= 0) return
      const offset = -track.getBoundingClientRect().top / distance
      timeline.progress(gsap.utils.clamp(0, 1, offset))
      const phase = timeline.time() - active
      // The original animation settles at .34 and starts its exit at .66.
      selectVideo(phase >= .34 && phase <= .66 ? videos[active] : null)
    })
    return () => {
      stopWatching()
      selectVideo(null)
      track.classList.remove('is-scrubbed')
      panels.forEach(panel => { panel.inert = false })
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
    return h('article', { className: 'film-spread' },
      h('div', { className: 'film-caption' },
        h('h3', { id: 'film-' + film.id }, film.title),
        film.author && h('p', null, film.author),
        film.description && h('p', null, film.description)),
      h('div', { className: 'film-layer' },
        h('video', { className: 'film-screen', muted: true, controls: true, playsInline: true,
          preload: 'none', poster: film.poster, src: film.video, width: film.width, height: film.height,
          'aria-labelledby': 'film-' + film.id })))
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
