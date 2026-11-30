export const films = [
  { id: 'ioio', title: 'Ioiô', poster: '/media/yolanda-capa.webp', video: '/media/yolanda.mp4' },
]

// React is supplied by the recovered application entry so the gallery shares its renderer.
export function createFilmGallery({ createElement: h, useState, useRef }) {
  return function FilmGallery({ collection = films }) {
    const [index, select] = useState(0)
    const [playing, setPlaying] = useState(false)
    const article = useRef(null)
    const video = useRef(null)
    const changing = useRef(false)
    const touch = useRef(null)
    const suppressClick = useRef(false)
    const film = collection[index]
    if (!film) return null

    async function move(direction) {
      if (changing.current || collection.length < 2) return
      changing.current = true
      video.current.pause()
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await article.current.animate([
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(' + (-18 * direction) + 'px)' },
        ], { duration: 190, easing: 'ease-in' }).finished
      }
      select((index + direction + collection.length) % collection.length)
      setPlaying(false)
      changing.current = false
    }

    function start() {
      if (suppressClick.current) return
      setPlaying(true)
      video.current.play().catch(() => {}) // Native controls allow retry when playback is restricted.
    }

    return h('section', { id: 'fotofilmes', className: 'client-films' },
      h('div', { className: 'film-heading' },
        h('h2', null, 'Fotofilmes'),
        h('p', null, 'Aqui você pode assistir aos fotofilmes realizados pelos participantes do Hipocampo. Cada um conta uma história diferente.')),
      h('article', { key: film.id, ref: article, className: 'client-film film-spread',
        onTouchStart: e => {
          suppressClick.current = false
          touch.current = e.touches.length === 1 && !playing ? e.touches[0] : null
        },
        onTouchEnd: e => {
          if (!touch.current || collection.length < 2) return
          const dx = e.changedTouches[0].clientX - touch.current.clientX
          const dy = e.changedTouches[0].clientY - touch.current.clientY
          touch.current = null
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            suppressClick.current = true
            move(dx < 0 ? 1 : -1)
          }
        },
      },
        h('div', { className: 'film-caption', 'aria-live': 'polite' },
          h('h3', { id: 'active-film-title' }, film.title),
          film.author && h('p', null, film.author),
          film.description && h('p', null, film.description)),
        h('div', { className: 'client-film-frame film-screen' },
          h('video', { ref: video, controls: playing, playsInline: true, preload: 'none', poster: film.poster,
            src: film.video, width: 640, height: 446, 'aria-labelledby': 'active-film-title',
            onEnded: () => setPlaying(false) }),
          !playing && h('button', { type: 'button', className: 'film-play', onClick: start,
            'aria-label': 'Reproduzir ' + film.title }, h('span', { 'aria-hidden': true }, '▶')))),
      collection.length > 1 && h('nav', { className: 'film-nav', 'aria-label': 'Navegar pelos fotofilmes' },
        h('button', { type: 'button', onClick: () => move(-1) }, 'Anterior'),
        h('button', { type: 'button', onClick: () => move(1) }, 'Próximo')))
  }
}
