import { films } from '../public/assets/films.js'

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = film => '/fotofilmes/' + encodeURIComponent(film.slug)
export { films }

export function renderFilm(film, assets = {}) {
  const index = films.indexOf(film)
  const title = escape(film.title)
  const gallery = '/#galeria-' + film.slug
  const credits = film.credits.map(([role, names]) =>
    '<div><dt>' + escape(role) + '</dt>' + names.map(name => '<dd>' + escape(name) + '</dd>').join('') + '</div>').join('')
  const adjacent = (other, label) => other
    ? '<a href="' + link(other) + '"><small>' + label + '</small>' + escape(other.title) + '</a>' : ''
  const video = `<video aria-label="Fotofilme ${title}" controls muted playsinline preload="metadata" width="${film.width}" height="${film.height}" poster="${film.poster}" src="${film.video}"></video>`
  const images = (film.documents || []).map(image =>
    `<figure class="slide"><img src="${image.src}" alt="${escape(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy" decoding="async"></figure>`).join('')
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
  ${film.documents ? `<script defer src="/assets/${assets.opening || 'ioio-opening.js'}"></script>
  ${assets.curtain ? '' : '<script defer src="/assets/vendor/gsap.min.js"></script>'}
  <script defer src="/assets/${assets.curtain || 'film-curtain.js'}"></script>` : ''}
</head>
<body>
  <main>
    ${film.documents ? `<section class="opening" aria-labelledby="film-title">
      <img src="${film.openingPhoto}" width="1280" height="851" fetchpriority="high" alt="Câmera Olympus-Pen entre fotografias antigas">
      <video class="opening-motion" poster="${film.openingPhoto}" autoplay muted loop playsinline preload="none" disablepictureinpicture aria-hidden="true" tabindex="-1"><source src="/media/ioio/abertura.mp4" type="video/mp4" media="(prefers-reduced-motion: no-preference)"></video>
      <h1 id="film-title">IOIÔ</h1>
    </section>` : ''}
    <section class="credits${film.documents ? ' immersive' : ''}" aria-labelledby="credits-title">
      ${film.documents ? '<div class="journey"><div class="spread">' : ''}
      <div class="credit-copy">${film.documents ? '' : `<h1 class="work-name">${title}</h1>`}<h2 id="credits-title">Ficha técnica</h2>
      ${credits ? '<dl>' + credits + '</dl>' : '<p>Créditos a confirmar.</p>'}</div>
      ${film.documents ? `<div class="stage">
        <div class="aperture" aria-label="Mídias de ${title}">
          <figure class="slide">${video}</figure>${images}
        </div>
        <a class="loop-exit" href="${gallery}">Voltar à galeria</a>
      </div></div></div>` : `<div class="film-detail-player">${video}</div>`}
    </section>
  </main>
  <nav id="film-nav" tabindex="-1" aria-label="Navegação entre fotofilmes">${adjacent(films[index - 1], 'Fotofilme anterior')}${film.documents ? '' : `<a href="${gallery}">Voltar à galeria</a>`}${adjacent(films[index + 1], 'Próximo fotofilme')}</nav>
</body>
</html>`
}
