import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

const packagedFilms = {
  jo: ['media-delivery', '6db13d92c110f053b4fa1a8c16a158c6c3bafcf2c65f67776b4050ff32beb70b'],
  tereza: ['media-source', '168fa4d92359536137b5a74f6132f86fd89764882a355faebb7541bc718b6f2e'],
  neuza: ['media-source', '9bffcad838ff5ac13eb6d5490e90ab39d1f5962352f153cfe20305c3072a8f23'],
}

export function* packagedFilmVideos() {
  for (const [slug, [root, checksum]] of Object.entries(packagedFilms)) {
    const directory = new URL(`../${root}/${slug}/`, import.meta.url)
    const parts = readdirSync(directory).filter(name => /^part-\d+$/.test(name)).sort()
    const video = Buffer.concat(parts.map(name => readFileSync(new URL(name, directory))))
    if (createHash('sha256').update(video).digest('hex') !== checksum) {
      throw new Error('O MP4 de ' + slug + ' está incompleto.')
    }
    yield [slug + '.mp4', video]
  }
}
