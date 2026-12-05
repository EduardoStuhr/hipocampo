import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

const packagedFilms = {
  jo: '145e4e62c4b67d441ac5fd7567d95c7a6d7f5dc6a8924a7d2a03cae4da5972ad',
  tereza: '168fa4d92359536137b5a74f6132f86fd89764882a355faebb7541bc718b6f2e',
  neuza: '9bffcad838ff5ac13eb6d5490e90ab39d1f5962352f153cfe20305c3072a8f23',
}

export function* packagedFilmVideos() {
  for (const [slug, checksum] of Object.entries(packagedFilms)) {
    const directory = new URL('../media-source/' + slug + '/', import.meta.url)
    const parts = readdirSync(directory).filter(name => /^part-\d+$/.test(name)).sort()
    const video = Buffer.concat(parts.map(name => readFileSync(new URL(name, directory))))
    if (createHash('sha256').update(video).digest('hex') !== checksum) {
      throw new Error('O MP4 de ' + slug + ' está incompleto.')
    }
    yield [slug + '.mp4', video]
  }
}
