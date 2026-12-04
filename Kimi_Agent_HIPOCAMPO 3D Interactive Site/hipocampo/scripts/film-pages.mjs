import { films } from '../public/assets/films.js'

const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = film => '/fotofilmes/' + encodeURIComponent(film.slug)
export { films }

export function renderFilm(film) {
  const index = films.indexOf(film)
  const title = escape(film.title)
  const gallery = '/#galeria-' + film.slug
  const credits = film.credits.map(([role, names]) =>
    '<div><dt>' + escape(role) + '</dt>' + names.map(name => '<dd>' + escape(name) + '</dd>').join('') + '</div>').join('')
  const adjacent = (other, label) => other
    ? '<a href="' + link(other) + '"><small>' + label + '</small>' + escape(other.title) + '</a>' : ''
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} — Fotofilmes do Hipocampo</title>
  <link rel="icon" href="/favicon-hipocampo-rounded.png">
  <link rel="stylesheet" href="/assets/film-page.css">
</head>
<body>
  <header><a class="brand" href="/">Hipocampo</a><a href="${gallery}">Voltar à galeria</a></header>
  <main>
    <section class="screening" aria-labelledby="film-title">
      <h1 id="film-title">${title}</h1>
      <video style="--film-aspect: ${film.width} / ${film.height}" aria-label="Fotofilme ${title}" controls playsinline preload="none" width="${film.width}" height="${film.height}" poster="${film.poster}" src="${film.video}"></video>
    </section>
    <section class="credits" aria-labelledby="credits-title">
      <div><h2 id="credits-title">Ficha técnica</h2>
      ${credits ? '<dl>' + credits + '</dl>' : '<p>Créditos ainda não disponíveis.</p>'}</div>
      <img src="${film.photo}" alt="Fotografia do fotofilme ${title}" loading="lazy" decoding="async">
    </section>
  </main>
  <nav aria-label="Navegação entre fotofilmes">${adjacent(films[index - 1], 'Fotofilme anterior')}<a href="${gallery}">Voltar à galeria</a>${adjacent(films[index + 1], 'Próximo fotofilme')}</nav>
</body>
</html>`
}
