// Checks the exported content without a database: every body survives the trip to Lexical and back unchanged (so
// seeding a fresh CMS from the JSON loses nothing), and every picture the JSON names is in src/content/media.
// Run: npm run test:rich-text (plain Node, no CMS needed).
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { bodyToLexical, collectionMaps, itemMedia, lexicalToBody, type MediaContext } from '../src/site-data.ts'

const contentDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/content')
const ids = new Map<string, number>()
const media: MediaContext = {
  id: (f) => (f ? (ids.get(f) ?? (ids.set(f, ids.size + 1), ids.size)) : undefined),
  file: (id) => [...ids].find(([, n]) => n === id)?.[0],
}

let failures = 0
const fail = (msg: string) => (failures++, console.log(`FAIL  ${msg}`))
for (const m of collectionMaps) {
  const items = JSON.parse(readFileSync(path.join(contentDir, 'data', `${m.file}.json`), 'utf8')) as Record<string, any>[]
  for (const item of items) {
    const back = lexicalToBody(bodyToLexical(item.body, media), media)
    if (JSON.stringify(back) !== JSON.stringify(item.body)) fail(`${m.file}/${item.id}: the body changes on the way through Lexical`)
    const again = m.toSite(m.fromSite(item, media), media, (item.order ?? 1) - 1)
    if (JSON.stringify(again) !== JSON.stringify(item)) fail(`${m.file}/${item.id}: fromSite and toSite are not inverses`)
    for (const f of itemMedia(item)) if (!existsSync(path.join(contentDir, 'media', f))) fail(`${m.file}/${item.id}: picture ${f} is missing from src/content/media`)
  }
  console.log(`${failures ? '    ' : 'PASS'}  ${m.file}: ${items.length}`)
}
if (failures) process.exit(1)
