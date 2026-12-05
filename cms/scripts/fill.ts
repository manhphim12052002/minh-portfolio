// Fills an empty CMS with site items (the JSON shape of src/content/data) and their pictures.
// Shared by seed.ts (from the exported JSON) and import-markdown.ts (from the old Markdown, once).
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Payload } from 'payload'

import { collectionMaps, itemMedia, type MediaContext } from '../src/site-data'

export interface FillItem {
  collection: string
  draft: boolean
  item: Record<string, any>
}

/**
 * `picture(ref)` turns a picture reference in an item into [file on disk, name to store it under].
 * Every picture is uploaded once, then the items are created in the order given (projects: their drag-and-drop order).
 */
export async function fill(payload: Payload, items: FillItem[], picture: (ref: string) => [string, string]) {
  for (const slug of [...new Set(collectionMaps.map((m) => m.collection)), 'media']) {
    const { totalDocs } = await payload.count({ collection: slug as never })
    if (totalDocs > 0) throw new Error(`The CMS already has ${totalDocs} ${slug}. This only fills an empty database.`)
  }

  const ids = new Map<string, number>()
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'cms-media-'))
  try {
    for (const ref of new Set(items.flatMap((i) => itemMedia(i.item)))) {
      const [file, name] = picture(ref)
      const named = path.join(tmp, name)
      copyFileSync(file, named)
      const doc = await payload.create({ collection: 'media', data: {}, filePath: named })
      ids.set(ref, doc.id as number)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log(`media: ${ids.size}`)

  const media: MediaContext = { file: () => undefined, id: (ref) => (ref ? ids.get(ref) : undefined) }
  for (const m of collectionMaps) {
    const mine = items.filter((i) => i.collection === m.collection)
    for (const { item, draft } of mine) {
      await payload
        .create({
          collection: m.collection as never,
          draft,
          data: { ...m.fromSite(item, media), _status: draft ? 'draft' : 'published' } as never,
        })
        .catch((e: { data?: { errors?: unknown } }) => {
          throw new Error(`${m.collection}/${item.id}: ${JSON.stringify(e.data?.errors ?? String(e))}`)
        })
    }
    console.log(`${m.collection}: ${mine.filter((i) => !i.draft).length} published, ${mine.filter((i) => i.draft).length} drafts`)
  }
}
