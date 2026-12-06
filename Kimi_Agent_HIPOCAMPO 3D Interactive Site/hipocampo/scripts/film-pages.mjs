import { films } from '../public/assets/films.js'

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = film => '/fotofilmes/' + encodeURIComponent(film.slug)
export { films }

export function renderFilm(film, assets = {}) {
  const index = films.indexOf(film)
  const title = escape(film.title)
  const { opening } = film
  const gallery = '/#galeria-' + film.slug
  const credits = film.credits.map(([role, names]) =>
    '<div><dt>' + escape(role) + '</dt>' + names.map(name => '<dd>' + escape(name) + '</dd>').join('') + '</div>').join('')
  const adjacent = (other, label) => other
    ? '<a href="' + link(other) + '"><small>' + label + '</small>' + escape(other.title) + '</a>' : ''
  const video = `<video aria-label="Fotofilme ${title}" controls muted playsinline preload="${film.videoPreload || 'none'}" width="${film.width}" height="${film.height}" poster="${film.poster}" src="${film.video}"></video>`
  const motion = '(prefers-reduced-motion: no-preference)'
  const openingSources = (opening.desktopVideo
    ? `<source src="${opening.desktopVideo}" type="video/mp4" media="${motion} and (min-width: 769px)">` : '')
    + `<source src="${opening.video}" type="video/mp4" media="${motion}">`
  const images = (film.documents || []).map((image, index) =>
    `<figure class="slide"><img src="${image.src}"${image.small ? ` srcset="${image.small} ${image.smallWidth}w, ${image.src} ${image.width}w" sizes="(max-width: 768px) 100vw, 64vw"` : image.optimized ? ` srcset="${image.optimized}"` : ''} alt="${escape(image.alt)}" width="${image.width}" height="${image.height}" loading="${index === 0 ? 'eager' : 'lazy'}" decoding="async"></figure>`).join('')
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} — Fotofilmes do Hipocampo</title>
  <meta name="description" content="Assista a ${title}, fotofilme do projeto Hipocampo, e conheça a ficha técnica.">
  <link rel="icon" href="/favicon-hipocampo-rounded.png">
  <link rel="stylesheet" href="/assets/${assets.style || 'film-page.css'}">
  <link rel="stylesheet" href="/assets/${assets.controlsStyle || 'film-controls.css'}">
  <script type="module" src="/assets/${assets.player || 'film-detail-player.js'}"></script>
  <script defer src="/assets/${assets.navigation || 'film-navigation.js?v=gallery-return-1'}"></script>
  ${opening ? `<script defer src="/assets/${assets.opening || 'ioio-opening.js'}"></script>
  ${assets.curtain ? '' : '<script defer src="/assets/vendor/gsap.min.js"></script>'}
  <script defer src="/assets/${assets.curtain || 'film-curtain.js'}"></script>` : ''}
</head>
<body>
  <main>
    ${opening ? `<section class="opening opening--${film.slug}" aria-labelledby="film-title">
      <img src="${opening.poster}" width="${opening.width}" height="${opening.height}" fetchpriority="high" alt="${escape(opening.alt)}">
      <video class="opening-motion" poster="${opening.poster}" autoplay muted loop playsinline preload="${opening.preload || 'none'}" disablepictureinpicture aria-hidden="true" tabindex="-1">${openingSources}</video>
      <h1 id="film-title">${escape(opening.title || film.title)}</h1>
      ${opening.preload === 'auto' ? '<button class="opening-play" type="button" hidden>Reproduzir vídeo de abertura</button>' : ''}
    </section>` : ''}
    <section class="credits${opening ? ' immersive immersive--' + film.slug : ''}" aria-labelledby="credits-title">
      ${opening ? '<div class="journey"><div class="spread">' : ''}
      <div class="credit-copy">${opening ? '' : `<h1 class="work-name">${title}</h1>`}<h2 id="credits-title">Ficha técnica</h2>
      ${credits ? '<dl>' + credits + '</dl>' : '<p>Créditos a confirmar.</p>'}</div>
      ${opening ? `<div class="stage">
        <div class="aperture" aria-label="Mídias de ${title}">
          <figure class="slide">${video}</figure>${images}
        </div>
        <a class="loop-exit" href="${gallery}">Voltar à galeria</a>
      </div></div></div>` : `<div class="film-detail-player">${video}</div>`}
    </section>
  </main>
  <nav id="film-nav" tabindex="-1" aria-label="Navegação entre fotofilmes">${adjacent(films[index - 1], 'Fotofilme anterior')}${opening ? '' : `<a href="${gallery}">Voltar à galeria</a>`}${adjacent(films[index + 1], 'Próximo fotofilme')}</nav>
</body>
</html>`
}
