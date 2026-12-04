import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

export function readJoVideo() {
  const directory = new URL('../media-source/jo/', import.meta.url)
  const parts = readdirSync(directory).filter(name => /^part-\d+$/.test(name)).sort()
  const video = Buffer.concat(parts.map(name => readFileSync(new URL(name, directory))))
  if (createHash('sha256').update(video).digest('hex') !== '145e4e62c4b67d441ac5fd7567d95c7a6d7f5dc6a8924a7d2a03cae4da5972ad') {
    throw new Error('O MP4 de Jo está incompleto.')
  }
  return video
}
