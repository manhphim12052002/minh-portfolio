// Writes the published content to ../src/content/data/*.json and the pictures it uses to ../src/content/media, the
// files the site is built from. Drafts are never exported. Run: npm run export (local CMS) or npm run export:live.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPayload } from 'payload'

import config, { cloudflare } from '../src/payload.config'
import { collectionMaps, itemMedia, type MediaContext } from '../src/site-data'

const contentDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/content')
const dataDir = path.join(contentDir, 'data')
const mediaDir = path.join(contentDir, 'media')
const payload = await getPayload({ config })

const readOr = (file: string) => {
  try {
    return readFileSync(file)
  } catch {
    return undefined
  }
}
const writeIfChanged = (file: string, next: Buffer | string, label: string) => {
  const prev = readOr(file)
  const same = prev !== undefined && Buffer.compare(prev, Buffer.from(next)) === 0
  if (!same) writeFileSync(file, next)
  return same ? 0 : (console.log(`updated    ${label}`), 1)
}

mkdirSync(dataDir, { recursive: true })
mkdirSync(mediaDir, { recursive: true })

// Pictures by id, so bodies and covers can name files instead of ids.
const { docs: mediaDocs } = await payload.find({ collection: 'media', pagination: false, depth: 0 })
const byId = new Map(mediaDocs.map((d) => [d.id, d]))
const media: MediaContext = {
  file: (v) => {
    const id = typeof v === 'object' && v ? (v as { id: number }).id : v
    if (id === undefined || id === null || id === '') return undefined
    const doc = byId.get(id as number)
    if (!doc?.filename) throw new Error(`Picture ${String(id)} is used but missing from media.`)
    return doc.filename
  },
  id: () => undefined,
}

let changed = 0
const used = new Set<string>()
for (const m of collectionMaps) {
  const { docs } = await payload.find({
    collection: m.collection as never,
    where: { _status: { equals: 'published' } },
    sort: m.sort,
    pagination: false,
    depth: 0,
    draft: false,
  })
  const items = docs.map((d, i) => m.toSite(d as Record<string, unknown>, media, i))
  if (items.length === 0) throw new Error(`No published ${m.collection} found; refusing to write an empty ${m.file}.json.`)
  for (const item of items) for (const f of itemMedia(item)) used.add(f)
  changed += writeIfChanged(path.join(dataDir, `${m.file}.json`), JSON.stringify(items, null, 2) + '\n', `data/${m.file}.json (${items.length})`)
}

// Copy the pictures the published content uses, straight from R2, and drop the ones nothing uses any more.
const bucket = (cloudflare.env as unknown as { R2: { get: (key: string) => Promise<{ arrayBuffer: () => Promise<ArrayBuffer> } | null> } }).R2
const byName = new Map(mediaDocs.map((d) => [d.filename, d]))
for (const name of [...used].sort()) {
  const doc = byName.get(name)!
  const key = path.posix.join((doc as { prefix?: string }).prefix ?? '', name)
  const object = await bucket.get(key)
  if (!object) throw new Error(`Picture ${name} is in media but its file is missing from R2 (key ${key}).`)
  changed += writeIfChanged(path.join(mediaDir, name), Buffer.from(await object.arrayBuffer()), `media/${name}`)
}
for (const name of readdirSync(mediaDir)) {
  if (!used.has(name) && !name.startsWith('.')) {
    rmSync(path.join(mediaDir, name))
    console.log(`removed    media/${name}`)
    changed++
  }
}

console.log(changed ? `${changed} file(s) changed.` : `Nothing changed (${used.size} pictures).`)
process.exit(0)
