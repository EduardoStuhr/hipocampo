import { n as gsap, t as ScrollTrigger } from './index-BXEErpTi.js?v=galeria-1'

export const films = [
  { id: 'ioio', title: 'Joiô', poster: '/media/yolanda-capa.webp', video: '/media/yolanda.mp4' },
]

// The track supplies scroll distance. Its sticky stage contains one persistent player per film.
function animateFilms(track) {
  const panels = Array.from(track.querySelectorAll('.film-spread'))
  const stage = track.querySelector('.film-stage')
  const media = gsap.matchMedia()
  media.add('(prefers-reduced-motion: no-preference) and (min-height: 460px)', () => {
    track.classList.add('is-scrubbed')
    let active = -1
    function activate(index) {
      if (index === active) return
      if (active >= 0) panels[active].querySelector('video').pause()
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
      const start = index === 0 ? 0 : index - .12
      const end = index + 1
      // Adjacent reels overlap the handoff; the title travels a shorter distance.
      timeline.fromTo(frame,
        { yPercent: index ? 90 : 48, scale: .83 },
        { yPercent: 0, scale: 1, duration: index + .34 - start }, start)
      timeline.fromTo(caption, { yPercent: 55, opacity: 0.2 },
        { yPercent: 0, opacity: 1, duration: .26 }, index)
      timeline.to(frame, { yPercent: -52, scale: .83, duration: .34 }, end - .34)
      timeline.to(caption, { yPercent: -40, opacity: .2, duration: .27 }, end - .27)
      if (panels.length > 1) {
        if (index) timeline.fromTo(panel, { autoAlpha: 0 }, { autoAlpha: 1, duration: .19 }, start)
        if (index < panels.length - 1) timeline.to(panel, { autoAlpha: 0, duration: .12 }, end - .02)
      }
    })
    // Upstream pinned scenes can change the track's document offset after mount.
    // Read its actual viewport position rather than caching an absolute scroll start.
    let pending = 0
    function sync() {
      pending = 0
      const distance = track.offsetHeight - stage.offsetHeight
      if (distance > 0) timeline.progress(gsap.utils.clamp(0, 1, -track.getBoundingClientRect().top / distance))
    }
    function schedule() {
      if (!pending) pending = requestAnimationFrame(sync)
    }
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) window.addEventListener('scroll', schedule, { passive: true })
      else window.removeEventListener('scroll', schedule)
      schedule()
    })
    visibility.observe(track)
    ScrollTrigger.addEventListener('refresh', schedule)
    window.addEventListener('resize', schedule)
    sync()
    return () => {
      visibility.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      ScrollTrigger.removeEventListener('refresh', schedule)
      cancelAnimationFrame(pending)
      track.classList.remove('is-scrubbed')
      panels.forEach(panel => { panel.inert = false })
    }
  })
  return () => media.revert()
}

export function createFilmGallery({ createElement: h, useState, useRef, useLayoutEffect }) {
  function Film({ film }) {
    const video = useRef(null)
    const [started, setStarted] = useState(false)
    function play() {
      setStarted(true)
      video.current.play().catch(() => {}) // Native controls remain available for retry.
    }
    return h('article', { className: 'film-spread' },
      h('div', { className: 'film-caption' },
        h('h3', { id: 'film-' + film.id }, film.title),
        film.author && h('p', null, film.author),
        film.description && h('p', null, film.description)),
      h('div', { className: 'film-layer' },
        h('div', { className: 'client-film-frame film-screen' },
          h('video', { ref: video, controls: started, playsInline: true, preload: 'none',
            poster: film.poster, src: film.video, width: 640, height: 446,
            'aria-labelledby': 'film-' + film.id, onEnded: () => setStarted(false) }),
          !started && h('button', { type: 'button', className: 'film-play', onClick: play,
            'aria-label': 'Reproduzir ' + film.title }, h('span', { 'aria-hidden': true }, '▶')))))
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
