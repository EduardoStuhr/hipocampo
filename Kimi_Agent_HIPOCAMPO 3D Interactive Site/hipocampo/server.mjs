import { films, renderFilm } from './scripts/film-pages.mjs'
import { packagedFilmVideos } from './scripts/jo-media.mjs'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { createReadStream, readFile, stat } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompress, gzip, constants as zlibConstants } from 'node:zlib'
import { promisify } from 'node:util'

const brotliCompressAsync = promisify(brotliCompress)
const gzipAsync = promisify(gzip)

const projectRoot = path.dirname(fileURLToPath(import.meta.url))
const publicRoot = path.join(projectRoot, 'public')
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 8443)

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.otf': 'font/otf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
}

const compressibleExtensions = new Set([
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.svg',
  '.html',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
])

const compressionCache = new Map()

function resolveRequest(requestUrl) {
  const pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname)

  if (pathname === '/' || pathname === '/index.html') {
    return path.join(projectRoot, 'index.html')
  }

  const requestedFile = path.resolve(publicRoot, pathname.slice(1))
  const isPublicFile =
    requestedFile === publicRoot || requestedFile.startsWith(publicRoot + path.sep)

  return isPublicFile ? requestedFile : null
}

function getCacheControl(requestUrl, requestedFile, pathname) {
  if (pathname === '/' || pathname === '/index.html' || requestedFile.endsWith('index.html')) {
    return 'no-cache'
  }

  const urlObj = new URL(requestUrl, 'http://localhost')
  if (urlObj.searchParams.has('v')) {
    return 'public, max-age=31536000, immutable'
  }

  const ext = path.extname(requestedFile).toLowerCase()
  const baseName = path.basename(requestedFile)

  if (/-[A-Za-z0-9_-]{8,}\./.test(baseName)) {
    return 'public, max-age=31536000, immutable'
  }

  if (['.woff2', '.woff', '.ttf', '.otf'].includes(ext) || pathname.startsWith('/fonts/')) {
    return 'public, max-age=31536000, immutable'
  }

  if (['.webp', '.png', '.jpg', '.jpeg', '.svg'].includes(ext) || pathname.startsWith('/images/')) {
    return 'public, max-age=31536000, immutable'
  }

  return 'no-cache'
}

async function getPayload(requestedFile, contents, ext, acceptEncoding) {
  if (!compressibleExtensions.has(ext) || contents.length < 120) {
    return { data: contents, encoding: null }
  }

  const acceptsBr = /\bbr\b/.test(acceptEncoding)
  const acceptsGzip = /\bgzip\b/.test(acceptEncoding)

  if (!acceptsBr && !acceptsGzip) {
    return { data: contents, encoding: null }
  }

  const encoding = acceptsBr ? 'br' : 'gzip'
  const cacheKey = `${requestedFile}:${encoding}`
  const cached = compressionCache.get(cacheKey)
  // Equal byte lengths do not mean equal files (e.g. 1150 -> 5000). Keep
  // one version per file/encoding and validate the actual source bytes.
  if (cached && cached.source.equals(contents)) {
    return { data: cached.compressed, encoding }
  }

  let compressed
  if (acceptsBr) {
    compressed = await brotliCompressAsync(contents, {
      params: {
        [zlibConstants.BROTLI_PARAM_QUALITY]: 5,
      },
    })
  } else {
    compressed = await gzipAsync(contents, {
      level: 6,
    })
  }

  compressionCache.set(cacheKey, { source: contents, compressed })
  return { data: compressed, encoding }
}

function serveVideo(request, response, file, cacheControl) {
  stat(file, (error, stats) => {
    if (error || !stats.isFile()) {
      response.writeHead(error && error.code !== 'ENOENT' ? 500 : 404)
      response.end()
      return
    }

    const headers = {
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
      'Content-Type': 'video/mp4',
      'Content-Length': stats.size,
    }

    let status = 200
    let streamOptions
    if (request.headers.range) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range)
      const start = range?.[1] ? Number(range[1]) : Math.max(0, stats.size - Number(range?.[2]))
      const end = range?.[1] && range[2] ? Math.min(Number(range[2]), stats.size - 1) : stats.size - 1
      if (!range || (!range[1] && !range[2]) || start > end) {
        response.writeHead(416, { 'Content-Range': `bytes */${stats.size}` })
        response.end()
        return
      }

      status = 206
      headers['Content-Range'] = `bytes ${start}-${end}/${stats.size}`
      headers['Content-Length'] = end - start + 1
      streamOptions = { start, end }
    }

    response.writeHead(status, headers)
    if (request.method === 'HEAD') {
      response.end()
      return
    }
    const stream = createReadStream(file, streamOptions)
    stream.on('error', () => response.destroy())
    response.on('close', () => stream.destroy())
    stream.pipe(response)
  })
}

// Use the same byte-range serving path as the other local videos.
const tempMedia = mkdtempSync(path.join(tmpdir(), 'hipocampo-media-'))
const packagedMedia = new Map()
for (const [filename, video] of packagedFilmVideos()) {
  const output = path.join(tempMedia, filename)
  writeFileSync(output, video)
  packagedMedia.set('/media/' + filename, output)
}
process.on('exit', () => rmSync(tempMedia, { recursive: true, force: true }))

const server = createServer((request, response) => {
  const urlObj = new URL(request.url || '/', 'http://localhost')
  const pathname = decodeURIComponent(urlObj.pathname)
  const film = films.find(item => pathname.replace(/\/$/, '') === '/fotofilmes/' + item.slug)
  if (film) {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' })
    response.end(renderFilm(film))
    return
  }
  const requestedFile = packagedMedia.get(pathname) ?? resolveRequest(request.url || '/')

  if (!requestedFile) {
    response.writeHead(403)
    response.end('Forbidden')
    return
  }

  if (path.extname(requestedFile).toLowerCase() === '.mp4') {
    serveVideo(request, response, requestedFile, getCacheControl(request.url || '/', requestedFile, pathname))
    return
  }

  readFile(requestedFile, async (error, contents) => {
    if (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500)
      response.end(error.code === 'ENOENT' ? 'Not found' : 'Internal server error')
      return
    }

    const ext = path.extname(requestedFile).toLowerCase()
    const contentType = contentTypes[ext] || 'application/octet-stream'
    const cacheControl = getCacheControl(request.url || '/', requestedFile, pathname)
    const acceptEncoding = request.headers['accept-encoding'] || ''

    try {
      const { data, encoding } = await getPayload(requestedFile, contents, ext, acceptEncoding)

      const headers = {
        'Content-Type': contentType,
        'Cache-Control': cacheControl,
        'Content-Length': data.length,
      }

      if (encoding) {
        headers['Content-Encoding'] = encoding
        headers['Vary'] = 'Accept-Encoding'
      }

      response.writeHead(200, headers)
      if (request.method === 'HEAD') {
        response.end()
      } else {
        response.end(data)
      }
    } catch {
      response.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': cacheControl,
        'Content-Length': contents.length,
      })
      response.end(contents)
    }
  })
})

server.listen(port, host, () => {
  console.log('HIPOCAMPO disponível em http://' + host + ':' + port)
})
