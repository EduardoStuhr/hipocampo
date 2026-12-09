import { films, renderFilm } from './film-pages.mjs'
import { packagedFilmVideos } from './jo-media.mjs'
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const scriptsDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.dirname(scriptsDirectory)
const publicRoot = path.join(projectRoot, 'public')
const outputRoot = path.join(projectRoot, 'dist')

rmSync(outputRoot, { force: true, recursive: true })
mkdirSync(outputRoot, { recursive: true })
cpSync(publicRoot, outputRoot, { recursive: true })

// Keep the source paths for development. Published HTML and import maps
// address the exact bytes, including both sides of the React/gallery cycle.
const assetRoot = path.join(publicRoot, 'assets')
const assetText = name => readFileSync(path.join(assetRoot, name), 'utf8')
const hashedPaths = new Set()
// The thumbnail, HD texture and manifest belong to the same photo set.
// Include names and file digests so replacing a photo invalidates all references.
const mapRoot = path.join(publicRoot, 'images/map')
const mapHash = createHash('sha256')
for (const file of readdirSync(mapRoot).sort()) {
  const digest = createHash('sha256').update(readFileSync(path.join(mapRoot, file))).digest('hex')
  mapHash.update(JSON.stringify([file, digest]))
}
const mapPath = '/images/map/' + mapHash.digest('hex').slice(0, 16)
const mapOutput = path.join(outputRoot, mapPath)
cpSync(mapRoot, mapOutput, { recursive: true })
const manifest = JSON.parse(readFileSync(path.join(mapRoot, 'manifest.json'), 'utf8'))
for (const piece of manifest.pieces) piece.src = mapPath + '/' + path.basename(piece.src)
writeFileSync(path.join(mapOutput, 'manifest.json'), JSON.stringify(manifest))
hashedPaths.add(mapPath + '/*')
function writeVersionedAsset(name, contents = assetText(name)) {
  const hash = createHash('sha256').update(contents).digest('hex').slice(0, 12)
  const extension = path.extname(name)
  const versionedName = name.slice(0, -extension.length) + '-' + hash + extension
  writeFileSync(path.join(outputRoot, 'assets', versionedName), contents)
  hashedPaths.add('/assets/' + versionedName)
  return versionedName
}

const html = readFileSync(path.join(projectRoot, 'index.html'), 'utf8')
const mapTag = /<script type="importmap">([\s\S]*?)<\/script>/
const aliases = JSON.parse(html.match(mapTag)[1]).imports
const imports = {}
const files = new Map()
function version(url) {
  const name = (aliases[url] || url).split('?')[0].slice('/assets/'.length)
  if (!files.has(name)) {
    const source = assetText(name).replaceAll('/images/map/manifest.json', mapPath + '/manifest.json')
    files.set(name, '/assets/' + writeVersionedAsset(name, source))
    if (/\.m?js$/.test(name)) {
      // Local static imports, re-exports and literal dynamic imports in the
      // recovered bundle (which also uses backtick specifiers).
      const localImport = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"`](\.{1,2}\/[^'"`]+?\.m?js(?:\?[^'"`]*)?)['"`]/g
      for (const [, specifier] of source.matchAll(localImport)) {
        const dependency = path.posix.join('/assets', path.posix.dirname(name), specifier)
        imports[dependency] = version(dependency)
      }
    }
  }
  const resolved = files.get(name)
  if (/\.m?js$/.test(name)) imports[url] = resolved
  return resolved
}
for (const [alias, target] of Object.entries(aliases)) imports[alias] = version(target)
const entries = html.replace(/(src|href)="(\/assets\/[^"]+?)"/g,
  (_, attr, url) => `${attr}="${version(url)}"`)
const output = entries.replace(mapTag, () =>
  '<script type="importmap">\n' + JSON.stringify({ imports }, null, 2) + '\n    </script>')


for (const [filename, video] of packagedFilmVideos()) {
  writeFileSync(path.join(outputRoot, 'media', filename), video)
}
// Keep Ioiô's markup and player assets in step across deployments. Its
// circular controller must always execute after the matching GSAP runtime.
const controls = writeVersionedAsset('film-controls.js')
const filmAssets = {
  controlsStyle: writeVersionedAsset('film-controls.css'),
  player: writeVersionedAsset('film-detail-player.js', assetText('film-detail-player.js').replace('./film-controls.js', './' + controls)),
  navigation: writeVersionedAsset('film-navigation.js'),
  opening: writeVersionedAsset('ioio-opening.js'),
  curtain: writeVersionedAsset('film-curtain.js', assetText('vendor/gsap.min.js') + '\n;\n' + assetText('film-curtain.js')),
  style: writeVersionedAsset('film-page.css'),
  diagnostics: writeVersionedAsset('release-diagnostics.js'),
}
const diagnostics = `<script type="module">if (new URLSearchParams(location.search).has('diagnostico')) import('/assets/${filmAssets.diagnostics}')</script>`
for (const film of films) {
  const directory = path.join(outputRoot, 'fotofilmes', film.slug)
  mkdirSync(directory, { recursive: true })
  writeFileSync(path.join(directory, 'index.html'), renderFilm(film, filmAssets))
}

// Some editorial photos ship with content hashes already in their names.
for (const file of readdirSync(path.join(publicRoot, 'images'), { recursive: true })) {
  const digest = file.match(/-([a-f0-9]{12})\.[a-z]+$/)?.[1]
  if (!digest) continue
  const bytes = readFileSync(path.join(publicRoot, 'images', file))
  if (createHash('sha256').update(bytes).digest('hex').startsWith(digest)) {
    hashedPaths.add('/images/' + file.split(path.sep).join('/'))
  }
}
// Hash the bytes actually shipped, including mutable images, fonts and films.
// Compute before writing release metadata so it can describe its own build.
const resources = createHash('sha256').update(output)
for (const file of readdirSync(outputRoot, { recursive: true }).sort()) {
  const filename = path.join(outputRoot, file)
  if (!statSync(filename).isFile()) continue
  resources.update(JSON.stringify([file, createHash('sha256').update(readFileSync(filename)).digest('hex')]))
}
const resourceVersion = resources.digest('hex')
const commit = process.env.CF_PAGES_COMMIT_SHA ||
  execFileSync('git', ['rev-parse', 'HEAD'], { cwd: projectRoot, encoding: 'utf8' }).trim()
const builtAt = new Date().toISOString()
const build = createHash('sha256').update(commit + resourceVersion + builtAt).digest('hex').slice(0, 12)
const release = { commit, build, builtAt, resourceVersion }
writeFileSync(path.join(outputRoot, 'versao.json'), JSON.stringify(release, null, 2) + '\n')
const stamp = html => html.replace('name="hipocampo-release" content="development"', `name="hipocampo-release" content="${build}"`)
  .replace('</head>', `  <script type="application/json" id="hipocampo-build">${JSON.stringify(release).replaceAll('<', '\\u003c')}</script>\n  ${diagnostics}\n</head>`)
writeFileSync(path.join(outputRoot, 'index.html'), stamp(output))
for (const film of films) {
  writeFileSync(path.join(outputRoot, 'fotofilmes', film.slug, 'index.html'), stamp(renderFilm(film, filmAssets)))
}

const rules = [
  ...['/', '/index.html', '/fotofilmes/*'].map(url =>
    `${url}\n  Cache-Control: public, max-age=0, must-revalidate\n  X-Hipocampo-Build: ${build}\n`),
  '/versao.json\n  Cache-Control: no-store\n',
  ...[...hashedPaths].sort().map(url => url + '\n  Cache-Control: public, max-age=31536000, immutable\n'),
]
if (rules.length > 100) throw new Error('O build excedeu as 100 regras de cabeçalho do Pages')
writeFileSync(path.join(outputRoot, '_headers'), rules.join('\n'))
console.log('Build estático criado em ' + outputRoot)
