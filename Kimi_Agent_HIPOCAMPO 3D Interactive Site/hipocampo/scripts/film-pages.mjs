import { films, sharedFilmSheet } from '../public/assets/films.js'

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = film => '/fotofilmes/' + encodeURIComponent(film.slug)
export { films }

export function renderFilm(film) {
  const index = films.indexOf(film)
  const title = escape(film.title)
  const gallery = '/#galeria-' + film.slug
  const credits = sharedFilmSheet.credits.map(([role, names]) =>
    '<div><dt>' + escape(role) + '</dt>' + names.map(name => '<dd>' + escape(name) + '</dd>').join('') + '</div>').join('')
  const adjacent = (other, label) => other
    ? '<a href="' + link(other) + '"><small>' + label + '</small>' + escape(other.title) + '</a>' : ''
  const video = `<video aria-label="Fotofilme ${title}" controls playsinline preload="none" width="${film.width}" height="${film.height}" poster="${film.poster}" src="${film.video}"></video>`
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
  <link rel="stylesheet" href="/assets/film-page.css">
  ${film.documents ? `<script defer src="/assets/vendor/gsap.min.js"></script>
  <script defer src="/assets/vendor/ScrollTrigger.min.js"></script>
  <script defer src="/assets/film-curtain.js"></script>` : ''}
</head>
<body>
  <header><a class="brand" href="/">Hipocampo</a><a href="${gallery}">Voltar à galeria</a></header>
  <main>
    ${film.documents ? `<section class="opening" aria-labelledby="film-title">
      <img src="${film.openingPhoto}" width="873" height="1280" fetchpriority="high" alt="Carta manuscrita antiga">
      <h1 id="film-title">${title.toLocaleUpperCase('pt-BR')}</h1>
    </section>` : ''}
    <section class="credits${film.documents ? ' immersive' : ''}" aria-labelledby="credits-title">
      <div class="credit-copy">${film.documents ? '' : `<h1 class="work-name">${title}</h1>`}<h2 id="credits-title">Ficha técnica</h2>
      <dl>${credits}</dl></div>
      ${film.documents ? `<div class="journey"><div class="stage">
        <div class="aperture" aria-label="Mídias de ${title}">
          <figure class="slide">${video}</figure>${images}
        </div>
        <div class="journey-tools"><button type="button" data-step="-1" aria-label="Mídia anterior">←</button><output>1 / ${film.documents.length + 1}</output><button type="button" data-step="1" aria-label="Próxima mídia">→</button><a href="#film-nav">Sair do percurso</a></div>
      </div></div>` : video}
    </section>
  </main>
  <nav id="film-nav" tabindex="-1" aria-label="Navegação entre fotofilmes">${adjacent(films[index - 1], 'Fotofilme anterior')}<a href="${gallery}">Voltar à galeria</a>${adjacent(films[index + 1], 'Próximo fotofilme')}</nav>
</body>
</html>`
}
