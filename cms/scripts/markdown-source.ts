// Reads the site's old Markdown and MDX content (../../src/content/<collection>/) into the JSON shape of
// src/content/data, so the import script can hand it to site-data.ts. Used once, to move the content into the CMS.
// MDX decks (<Deck>, <Slide>, the toys) become deck blocks; pictures are returned as absolute paths.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { mdxFromMarkdown } from 'mdast-util-mdx'
import { mdxjs } from 'micromark-extension-mdxjs'

import { mergeRuns, type Block, type Inline, type Picture, type Slide } from '../src/site-data.ts'

type Node = Record<string, any>

export interface SourceItem {
  collection: string
  draft: boolean
  /** The item in the site's JSON shape. Picture fields hold absolute file paths until the import uploads them. */
  item: Record<string, any>
  file: string
}

const TOYS: Record<string, string> = {
  PomeloWheelToy: 'pomelo-wheel',
  PomeloLoopFigure: 'pomelo-loop',
  KlinkerpadPublishToy: 'klinkerpad-publish',
}

/** The small YAML subset the frontmatter uses: scalars, quoted strings and inline JSON arrays. */
function frontmatter(src: string): { data: Record<string, any>; body: string } {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) return { data: {}, body: src }
  const data: Record<string, any> = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z][\w]*):\s*(.*)$/)
    if (!kv) continue
    const raw = kv[2].trim()
    let v: any = raw
    if (/^\[.*\]$/.test(raw)) v = JSON.parse(raw.replace(/'/g, '"'))
    else if (/^".*"$/.test(raw)) v = JSON.parse(raw)
    else if (/^'.*'$/.test(raw)) v = raw.slice(1, -1).replace(/''/g, "'")
    else if (raw === 'true' || raw === 'false') v = raw === 'true'
    else if (/^-?\d+(\.\d+)?$/.test(raw)) v = Number(raw)
    data[kv[1]] = v
  }
  return { data, body: src.slice(m[0].length) }
}

/** "11/15/2024" (the old work dates) or "2026-12-04" to "2026-12-04". */
function isoDay(v: unknown): string | undefined {
  if (!v) return undefined
  const s = String(v)
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (us) return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  // Anything else ("Dec 30 2024") the way the old site read it: new Date() in local time.
  const d = new Date(s)
  if (Number.isNaN(d.valueOf())) throw new Error(`Cannot read the date "${s}".`)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function inline(nodes: Node[] | undefined, marks: Omit<Inline, 'text'> = {}): Inline[] {
  const out: Inline[] = []
  for (const n of nodes ?? []) {
    if (n.type === 'text') out.push({ text: n.value.replace(/[ \t]*\r?\n[ \t]*/g, ' '), ...marks })
    else if (n.type === 'inlineCode') out.push({ text: n.value, ...marks, code: true })
    else if (n.type === 'break') out.push({ text: '\n', ...marks })
    else if (n.type === 'emphasis') out.push(...inline(n.children, { ...marks, italic: true }))
    else if (n.type === 'strong') out.push(...inline(n.children, { ...marks, bold: true }))
    else if (n.type === 'link') out.push(...inline(n.children, { ...marks, href: n.url }))
    else if (n.type === 'html' || n.type === 'mdxJsxTextElement') throw new Error(`Inline HTML or JSX is not supported: ${JSON.stringify(n).slice(0, 120)}`)
    else if (n.children) out.push(...inline(n.children, marks))
  }
  return mergeRuns(out.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) as Inline))
}

function attrs(el: Node, scope: Record<string, string>): Record<string, any> {
  const out: Record<string, any> = {}
  for (const a of el.attributes ?? []) {
    if (a.type !== 'mdxJsxAttribute') throw new Error(`Spread attributes are not supported on <${el.name}>.`)
    if (a.value === null || a.value === undefined) out[a.name] = true
    else if (typeof a.value === 'string') out[a.name] = a.value
    else {
      const names = Object.keys(scope)
      // The expressions are the deck's own picture imports and literals, from files in this repository.
      out[a.name] = new Function(...names, `return (${a.value.value})`)(...names.map((k) => scope[k]))
    }
  }
  return out
}

function slide(el: Node, scope: Record<string, string>): Slide {
  const a = attrs(el, scope)
  const toyEl = (el.children ?? []).find((c: Node) => c.type === 'mdxJsxFlowElement')
  const layout = a.layout ?? (toyEl ? 'toy' : 'object')
  if (layout === 'toy' || layout === 'custom') {
    const toy = toyEl && TOYS[toyEl.name]
    if (!toy) throw new Error(`Slide "${a.caption}" holds <${toyEl?.name}>, which is not a known toy.`)
    return { caption: a.caption, layout: 'toy', toy }
  }
  const s: Slide = { caption: a.caption, layout }
  if (a.image) s.image = a.image
  if (a.imageDark) s.imageDark = a.imageDark
  if (a.alt) s.alt = a.alt
  if (a.frame) s.frame = true
  if (a.displayWidth) s.displayWidth = Number(a.displayWidth)
  if (a.more?.length) s.more = a.more.map((p: Picture) => ({ image: p.image, ...(p.imageDark ? { imageDark: p.imageDark } : {}), alt: p.alt }))
  if (a.phone) s.phone = a.phone
  if (a.phoneAlt) s.phoneAlt = a.phoneAlt
  return s
}

function body(md: string, dir: string, mdx: boolean): Block[] {
  const tree = mdx ? fromMarkdown(md, { extensions: [mdxjs()], mdastExtensions: [mdxFromMarkdown()] }) : fromMarkdown(md)
  const scope: Record<string, string> = {}
  const out: Block[] = []
  const pic = (url: string) => path.resolve(dir, url)
  for (const n of tree.children as Node[]) {
    switch (n.type) {
      case 'mdxjsEsm':
        for (const m of String(n.value).matchAll(/import\s+(\w+)\s+from\s+["'](\.[^"']+)["']/g)) scope[m[1]] = pic(m[2])
        break
      case 'heading':
        out.push({ type: n.depth >= 3 ? 'h3' : 'h2', text: inline(n.children) })
        break
      case 'paragraph': {
        const kids = (n.children as Node[]).filter((c) => !(c.type === 'text' && !c.value.trim()))
        if (kids.length === 1 && kids[0].type === 'image') out.push({ type: 'image', image: pic(kids[0].url), alt: kids[0].alt ?? '' })
        else out.push({ type: 'p', text: inline(n.children) })
        break
      }
      case 'list':
        out.push({
          type: n.ordered ? 'ol' : 'ul',
          items: (n.children as Node[]).map((li) => inline((li.children as Node[]).flatMap((c, i) => (i ? [{ type: 'text', value: ' ' }, c] : [c])))),
        })
        break
      case 'blockquote':
        out.push({ type: 'quote', text: inline((n.children as Node[]).flatMap((c, i) => (i ? [{ type: 'break' }, c] : [c]))) })
        break
      case 'code':
        out.push({ type: 'code', ...(n.lang ? { language: n.lang } : {}), code: n.value })
        break
      case 'thematicBreak':
        out.push({ type: 'hr' })
        break
      case 'mdxJsxFlowElement': {
        if (n.name !== 'Deck') throw new Error(`<${n.name}> outside a deck is not supported.`)
        const a = attrs(n, scope)
        out.push({ type: 'deck', label: a.label, slides: (n.children as Node[]).filter((c) => c.name === 'Slide').map((c) => slide(c, scope)) })
        break
      }
      default:
        throw new Error(`Markdown node "${n.type}" is not supported by the importer.`)
    }
  }
  return out
}

/** Every entry under src/content, in the site's JSON shape. Folder entries (<slug>/index.md) and flat files (<slug>.md). */
export function readMarkdownContent(contentDir: string): SourceItem[] {
  const items: SourceItem[] = []
  for (const collection of ['projects', 'writing', 'notes', 'reading', 'now', 'work']) {
    const dir = path.join(contentDir, collection)
    for (const name of readdirSync(dir).sort()) {
      if (name.startsWith('_') || name.startsWith('.')) continue
      const full = path.join(dir, name)
      let file = full
      let slug = name.replace(/\.mdx?$/, '')
      if (statSync(full).isDirectory()) {
        file = ['index.mdx', 'index.md'].map((f) => path.join(full, f)).find((f) => { try { return statSync(f).isFile() } catch { return false } }) ?? ''
        if (!file) continue
        slug = name
      } else if (!/\.mdx?$/.test(name)) continue
      const { data, body: md } = frontmatter(readFileSync(file, 'utf8'))
      const fileDir = path.dirname(file)
      const pic = (v: unknown) => (v ? path.resolve(fileDir, String(v)) : undefined)
      const blocks = body(md, fileDir, file.endsWith('.mdx'))
      const item: Record<string, any> =
        collection === 'work'
          ? { id: slug, company: data.company, role: data.role, dateStart: isoDay(data.dateStart), dateEnd: data.dateEnd === 'Current' ? 'Current' : isoDay(data.dateEnd), tools: data.tools, body: blocks }
          : {
              id: slug,
              title: data.title,
              description: data.description,
              date: isoDay(data.date),
              ...(collection === 'projects'
                ? {
                    demoURL: data.demoURL,
                    repoURL: data.repoURL,
                    outcome: data.outcome,
                    tools: data.tools,
                    cover: pic(data.cover),
                    coverDark: pic(data.coverDark),
                    coverLayout: data.coverLayout,
                    heroImage: pic(data.heroImage),
                    heroImageDark: pic(data.heroImageDark),
                    order: data.order,
                  }
                : {}),
              ...(collection === 'notes' ? { tags: data.tags } : {}),
              ...(collection === 'reading' ? { author: data.author, sourceURL: data.sourceURL } : {}),
              body: blocks,
            }
      for (const k of Object.keys(item)) if (item[k] === undefined) delete item[k]
      items.push({ collection, draft: data.draft === true, item, file })
    }
  }
  return items
}
