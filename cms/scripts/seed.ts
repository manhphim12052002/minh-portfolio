// Fills an empty CMS with the published content in ../src/content/data/*.json and the pictures in
// ../src/content/media. For a fresh database (the access test in CI, or rebuilding the CMS). Drafts are not in the
// JSON, so they are not restored. Run: npm run seed.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { collectionMaps } from '../src/site-data'
import { fill, type FillItem } from './fill'

const contentDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/content')
const read = (file: string) => JSON.parse(readFileSync(path.join(contentDir, 'data', `${file}.json`), 'utf8')) as Record<string, any>[]

const items: FillItem[] = collectionMaps.flatMap((m) =>
  read(m.file).map(({ order: _order, ...item }) => ({ collection: m.collection, draft: false, item })),
)
const payload = await getPayload({ config })
await fill(payload, items, (name) => [path.join(contentDir, 'media', name), name])
process.exit(0)
