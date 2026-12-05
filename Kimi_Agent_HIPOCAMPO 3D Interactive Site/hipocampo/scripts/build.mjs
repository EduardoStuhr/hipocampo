import { films, renderFilm } from './film-pages.mjs'
import { readJoVideo } from './jo-media.mjs'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

// Keep source URLs available for development and older HTML, while each new
// production page loads team assets by content hash (including its manifest).
function writeVersionedAsset(name, contents) {
  const hash = createHash('sha256').update(contents).digest('hex').slice(0, 12)
  const extension = path.extname(name)
  const versionedName = `${path.basename(name, extension)}-${hash}${extension}`
  writeFileSync(path.join(outputRoot, 'assets', versionedName), contents)
  return versionedName
}
const manifest = writeVersionedAsset('team-members.js', readFileSync(path.join(publicRoot, 'assets/team-members.js'), 'utf8'))
const teamSource = readFileSync(path.join(publicRoot, 'assets/team-finale.js'), 'utf8')
  .replace(/\.\/team-members\.js(?:\?[^'"]*)?/, `./${manifest}`)
const teamScript = writeVersionedAsset('team-finale.js', teamSource)
const teamStyles = writeVersionedAsset('team-finale.css', readFileSync(path.join(publicRoot, 'assets/team-finale.css'), 'utf8'))
const html = readFileSync(path.join(projectRoot, 'index.html'), 'utf8')
  .replace(/\/assets\/team-finale\.js(?:\?[^"]*)?/, `/assets/${teamScript}`)
  .replace(/\/assets\/team-finale\.css(?:\?[^"]*)?/, `/assets/${teamStyles}`)
writeFileSync(path.join(outputRoot, 'index.html'), html)

writeFileSync(path.join(outputRoot, 'media/jo.mp4'), readJoVideo())
// Keep Ioiô's markup and player assets in step across deployments. Its
// circular controller must always execute after the matching GSAP runtime.
const assetText = name => readFileSync(path.join(publicRoot, 'assets', name), 'utf8')
const ioioAssets = {
  opening: writeVersionedAsset('ioio-opening.js', assetText('ioio-opening.js')),
  curtain: writeVersionedAsset('film-curtain.js', assetText('vendor/gsap.min.js') + '\n;\n' + assetText('film-curtain.js')),
  style: writeVersionedAsset('film-page.css', assetText('film-page.css')),
}
for (const film of films) {
  const directory = path.join(outputRoot, 'fotofilmes', film.slug)
  mkdirSync(directory, { recursive: true })
  writeFileSync(path.join(directory, 'index.html'), renderFilm(film, film.documents ? ioioAssets : undefined))
}

console.log('Build estático criado em ' + outputRoot)
