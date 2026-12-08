import { films, renderFilm } from './film-pages.mjs'
import { packagedFilmVideos } from './jo-media.mjs'
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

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
const release = createHash('sha256').update(output).digest('hex').slice(0, 12)
writeFileSync(path.join(outputRoot, 'index.html'), output.replace(
  'name="hipocampo-release" content="development"', `name="hipocampo-release" content="${release}"`))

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
}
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
// All remaining URLs inherit Pages' revalidation default.
const immutable = [...hashedPaths].sort()
if (immutable.length > 100) throw new Error('O build excedeu as 100 regras de cabeçalho do Pages')
writeFileSync(path.join(outputRoot, '_headers'), immutable.map(url =>
  url + '\n  Cache-Control: public, max-age=31536000, immutable\n'
).join('\n'))

console.log('Build estático criado em ' + outputRoot)
