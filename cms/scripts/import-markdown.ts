// One-time move of the site's old Markdown and MDX content (src/content/<collection>/) into an empty CMS.
// Published entries stay published, drafts (draft: true) become CMS drafts, and every picture is uploaded to media
// under "<entry slug>-<file name>". Run: npm run import:markdown (local) or npm run import:markdown:live (production).
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { fill } from './fill'
import { readMarkdownContent } from './markdown-source'

const contentDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/content')
const sources = readMarkdownContent(contentDir)

// Picture names: the entry slug in front, so "admin.jpg" from VN-AMS Badminton is stored as vn-ams-badminton-admin.jpg.
const names = new Map<string, string>()
for (const s of sources)
  for (const v of JSON.stringify(s.item).match(/"\/[^"]+\.(?:png|jpe?g|webp|gif|svg)"/g) ?? []) {
    const file = JSON.parse(v) as string
    if (!names.has(file)) names.set(file, `${s.item.id}-${path.basename(file)}`)
  }

// Projects in their old home-page order, the rest as they are.
const items = [...sources].sort((a, b) => (a.collection === 'projects' && b.collection === 'projects' ? (a.item.order ?? 99) - (b.item.order ?? 99) : 0))
for (const i of items) delete i.item.order

const payload = await getPayload({ config })
await fill(payload, items, (file) => [file, names.get(file)!])
process.exit(0)
