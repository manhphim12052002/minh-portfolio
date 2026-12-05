// How CMS documents map to the site's JSON files in ../../src/content/data, both ways.
// `toSite` turns a published CMS document into the shape src/content.config.ts reads; `fromSite` does the reverse for
// the seed and import scripts. Rich text is stored as Lexical JSON in the CMS and exported in the compact `Body` form
// below, which src/components/RichText.astro renders. Keep the key order of `toSite` stable: it keeps diffs small.
//
// This file has no Payload imports, so the checks in scripts/check-rich-text.ts run it with plain Node.
type Doc = Record<string, any>

// ---------------------------------------------------------------------------------------------------------------------
// The site's body format
// ---------------------------------------------------------------------------------------------------------------------

/** A run of text. A link is a run with `href`; neighbouring runs with the same href form one link. */
export interface Inline {
  text: string
  bold?: true
  italic?: true
  code?: true
  href?: string
}
export interface Picture {
  image: string
  imageDark?: string
  alt: string
}
export interface Slide {
  caption: string
  layout: 'object' | 'screen' | 'toy'
  image?: string
  imageDark?: string
  alt?: string
  frame?: true
  displayWidth?: number
  more?: Picture[]
  phone?: string
  phoneAlt?: string
  toy?: string
}
export type Block =
  | { type: 'p' | 'h2' | 'h3' | 'quote'; text: Inline[] }
  | { type: 'ul' | 'ol'; items: Inline[][] }
  | { type: 'hr' }
  | ({ type: 'image' } & Picture)
  | { type: 'deck'; label: string; slides: Slide[] }
  | { type: 'callout'; text: string }
  | { type: 'code'; language?: string; code: string }
export type Body = Block[]

/** Media lookups. Export resolves ids to file names; seed and import resolve file names to ids. */
export interface MediaContext {
  file: (id: unknown) => string | undefined
  id: (file: string | undefined) => number | undefined
}

const omitEmpty = <T extends Doc>(o: T): T =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false && !(Array.isArray(v) && v.length === 0)),
  ) as T
const rows = <T,>(list: T[] | null | undefined) => list ?? []

// ---------------------------------------------------------------------------------------------------------------------
// Lexical -> Body
// ---------------------------------------------------------------------------------------------------------------------

const BOLD = 1
const ITALIC = 2
const CODE = 16

function inlines(children: Doc[] | undefined, href?: string): Inline[] {
  const out: Inline[] = []
  for (const n of rows(children)) {
    if (n.type === 'text') {
      const f = Number(n.format) || 0
      out.push(omitEmpty({ text: n.text as string, bold: f & BOLD ? true : undefined, italic: f & ITALIC ? true : undefined, code: f & CODE ? true : undefined, href }) as Inline)
    } else if (n.type === 'linebreak') {
      out.push(omitEmpty({ text: '\n', href }) as Inline)
    } else if (n.type === 'link' || n.type === 'autolink') {
      out.push(...inlines(n.children, n.fields?.url ?? n.url))
    } else if (n.children) {
      out.push(...inlines(n.children, href))
    }
  }
  return mergeRuns(out)
}

const sameMarks = (a: Inline, b: Inline) => a.bold === b.bold && a.italic === b.italic && a.code === b.code && a.href === b.href
/** Joins neighbouring runs with the same marks and trims the whitespace at both ends of a block. */
export function mergeRuns(list: Inline[]): Inline[] {
  const out: Inline[] = []
  for (const r of list) {
    const last = out[out.length - 1]
    if (last && sameMarks(last, r)) last.text += r.text
    else if (r.text) out.push({ ...r })
  }
  if (out.length) {
    out[0].text = out[0].text.trimStart()
    out[out.length - 1].text = out[out.length - 1].text.trimEnd()
  }
  return out.filter((r) => r.text)
}

function slideToSite(s: Doc, m: MediaContext): Slide {
  const toy = s.layout === 'toy'
  return omitEmpty({
    caption: s.caption,
    layout: s.layout ?? 'object',
    image: toy ? undefined : m.file(s.image),
    imageDark: toy ? undefined : m.file(s.imageDark),
    alt: toy ? undefined : s.alt,
    frame: s.layout === 'object' && s.frame ? true : undefined,
    displayWidth: s.layout === 'object' ? (s.displayWidth ?? undefined) : undefined,
    more: s.layout === 'object' ? rows<Doc>(s.more).map((p) => pictureToSite(p, m)) : undefined,
    phone: s.layout === 'screen' ? m.file(s.phone) : undefined,
    phoneAlt: s.layout === 'screen' ? s.phoneAlt : undefined,
    toy: toy ? s.toy : undefined,
  }) as Slide
}
const pictureToSite = (p: Doc, m: MediaContext): Picture => omitEmpty({ image: m.file(p.image)!, imageDark: m.file(p.imageDark), alt: p.alt })

export function lexicalToBody(value: Doc | null | undefined, m: MediaContext): Body {
  const out: Body = []
  for (const n of rows<Doc>(value?.root?.children)) {
    switch (n.type) {
      case 'paragraph': {
        const text = inlines(n.children)
        if (text.some((r) => r.text.trim())) out.push({ type: 'p', text })
        break
      }
      case 'heading':
        out.push({ type: n.tag === 'h3' ? 'h3' : 'h2', text: inlines(n.children) })
        break
      case 'quote':
        out.push({ type: 'quote', text: inlines(n.children) })
        break
      case 'list':
        out.push({
          type: n.listType === 'number' ? 'ol' : 'ul',
          items: rows<Doc>(n.children)
            .filter((li) => !rows<Doc>(li.children).some((c) => c.type === 'list'))
            .map((li) => inlines(li.children)),
        })
        break
      case 'horizontalrule':
        out.push({ type: 'hr' })
        break
      case 'block': {
        const f = n.fields ?? {}
        if (f.blockType === 'image') out.push({ type: 'image', ...pictureToSite(f, m) })
        else if (f.blockType === 'deck') out.push({ type: 'deck', label: f.label, slides: rows<Doc>(f.slides).map((s) => slideToSite(s, m)) })
        else if (f.blockType === 'callout') out.push({ type: 'callout', text: f.text })
        else if (f.blockType === 'code') out.push(omitEmpty({ type: 'code', language: f.language, code: f.code }) as Block)
        else throw new Error(`Unknown block "${f.blockType}". Add it to site-data.ts and RichText.astro.`)
        break
      }
      default:
        throw new Error(`Rich-text node "${n.type}" has no site form. Add it to site-data.ts and RichText.astro.`)
    }
  }
  return out
}

// ---------------------------------------------------------------------------------------------------------------------
// Body -> Lexical
// ---------------------------------------------------------------------------------------------------------------------

let idSeq = 0
/** Block and array-row ids. Payload only needs them unique within a document; the export drops them. */
const newId = () => (Date.now().toString(16) + (idSeq++).toString(16).padStart(6, '0') + Math.random().toString(16).slice(2)).slice(0, 24).padEnd(24, '0')

const element = (type: string, children: Doc[], extra: Doc = {}) => ({ type, children, direction: 'ltr', format: '', indent: 0, version: 1, ...extra })
const textNode = (r: Inline) => ({
  type: 'text',
  text: r.text,
  format: (r.bold ? BOLD : 0) | (r.italic ? ITALIC : 0) | (r.code ? CODE : 0),
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
})

function inlineNodes(list: Inline[]): Doc[] {
  const out: Doc[] = []
  for (let i = 0; i < list.length; ) {
    const href = list[i].href
    const group: Inline[] = []
    while (i < list.length && list[i].href === href) group.push(list[i++])
    const kids = group.flatMap((r) =>
      r.text.split('\n').flatMap((part, n) => [...(n ? [{ type: 'linebreak', version: 1 }] : []), ...(part ? [textNode({ ...r, text: part })] : [])]),
    )
    if (href) out.push(element('link', kids, { version: 3, fields: { linkType: 'custom', url: href, newTab: false }, id: newId() }))
    else out.push(...kids)
  }
  return out
}

const blockNode = (fields: Doc) => ({ type: 'block', version: 2, format: '', fields: { id: newId(), blockName: '', ...fields } })
const pictureFromSite = (p: Picture, m: MediaContext) => omitEmpty({ image: need(m, p.image), imageDark: m.id(p.imageDark), alt: p.alt })
function need(m: MediaContext, file: string | undefined) {
  const id = m.id(file)
  if (file && id === undefined) throw new Error(`No picture named ${file} in the CMS.`)
  return id
}

export function bodyToLexical(body: Body, m: MediaContext): Doc {
  const children = body.map((b): Doc => {
    switch (b.type) {
      case 'p':
        return element('paragraph', inlineNodes(b.text), { textFormat: 0, textStyle: '' })
      case 'h2':
      case 'h3':
        return element('heading', inlineNodes(b.text), { tag: b.type })
      case 'quote':
        return element('quote', inlineNodes(b.text))
      case 'ul':
      case 'ol':
        return element(
          'list',
          b.items.map((item, n) => element('listitem', inlineNodes(item), { value: n + 1 })),
          { listType: b.type === 'ol' ? 'number' : 'bullet', tag: b.type, start: 1 },
        )
      case 'hr':
        return { type: 'horizontalrule', version: 1 }
      case 'image':
        return blockNode({ blockType: 'image', ...pictureFromSite(b, m) })
      case 'deck':
        return blockNode({
          blockType: 'deck',
          label: b.label,
          slides: b.slides.map((s) =>
            omitEmpty({
              id: newId(),
              caption: s.caption,
              layout: s.layout,
              image: need(m, s.image),
              imageDark: need(m, s.imageDark),
              alt: s.alt,
              frame: s.frame,
              displayWidth: s.displayWidth,
              more: rows(s.more).map((p) => ({ id: newId(), ...pictureFromSite(p, m) })),
              phone: need(m, s.phone),
              phoneAlt: s.phoneAlt,
              toy: s.toy,
            }),
          ),
        })
      case 'callout':
        return blockNode({ blockType: 'callout', text: b.text })
      case 'code':
        return blockNode(omitEmpty({ blockType: 'code', language: b.language, code: b.code }))
    }
  })
  return { root: element('root', children) }
}

/** Every media file a body uses, for the export to copy and the checks to verify. */
export function bodyMedia(body: Body): string[] {
  const files: (string | undefined)[] = []
  for (const b of body) {
    if (b.type === 'image') files.push(b.image, b.imageDark)
    if (b.type === 'deck')
      for (const s of b.slides) files.push(s.image, s.imageDark, s.phone, ...rows(s.more).flatMap((p) => [p.image, p.imageDark]))
  }
  return files.filter((f): f is string => Boolean(f))
}

// ---------------------------------------------------------------------------------------------------------------------
// Body -> Markdown, for the site's .md twins and for agents reading a draft
// ---------------------------------------------------------------------------------------------------------------------

const mdInline = (list: Inline[]) => {
  let out = ''
  for (let i = 0; i < list.length; ) {
    const href = list[i].href
    let s = ''
    while (i < list.length && list[i].href === href) {
      const r = list[i++]
      let t = r.code ? `\`${r.text}\`` : r.text
      if (r.italic) t = `*${t}*`
      if (r.bold) t = `**${t}**`
      s += t
    }
    out += href ? `[${s}](${href})` : s
  }
  return out
}

export function bodyToMarkdown(body: Body): string {
  return body
    .map((b) => {
      switch (b.type) {
        case 'p':
          return mdInline(b.text)
        case 'h2':
          return `## ${mdInline(b.text)}`
        case 'h3':
          return `### ${mdInline(b.text)}`
        case 'quote':
          return `> ${mdInline(b.text)}`
        case 'ul':
          return b.items.map((i) => `- ${mdInline(i)}`).join('\n')
        case 'ol':
          return b.items.map((i, n) => `${n + 1}. ${mdInline(i)}`).join('\n')
        case 'hr':
          return '---'
        case 'image':
          return `![${b.alt}](${b.image})`
        case 'deck':
          return `**${b.label}**\n\n${b.slides.map((s) => `- ${s.caption}`).join('\n')}`
        case 'callout':
          return `> ${b.text}`
        case 'code':
          return `\`\`\`${b.language ?? ''}\n${b.code}\n\`\`\``
      }
    })
    .join('\n\n')
}

// ---------------------------------------------------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------------------------------------------------

/** "2026-12-04" as the day it is in Amsterdam, wherever the admin panel stored the time. */
const day = (v: unknown) => (v ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date(v as string)) : undefined)
/** Noon UTC keeps the day the same in every European time zone. */
const fromDay = (v: unknown) => (v ? `${String(v).slice(0, 10)}T12:00:00.000Z` : undefined)

// ---------------------------------------------------------------------------------------------------------------------
// The collections
// ---------------------------------------------------------------------------------------------------------------------

export interface CollectionMap {
  file: string // file name in src/content/data, without .json
  collection: string
  /** Sort for the export. `_order` is the drag-and-drop order from the admin list. */
  sort: string
  toSite: (doc: Doc, m: MediaContext, index: number) => Doc
  fromSite: (item: Doc, m: MediaContext) => Doc
}

/** Fields every dated text collection shares. */
const entry = (extra: (d: Doc) => Doc = () => ({}), extraBack: (i: Doc) => Doc = () => ({})) => ({
  toSite: (d: Doc, m: MediaContext) =>
    omitEmpty({ id: d.slug, title: d.title, description: d.description, date: day(d.date), ...extra(d), body: lexicalToBody(d.body, m) }),
  fromSite: (i: Doc, m: MediaContext) =>
    omitEmpty({ slug: i.id, title: i.title, description: i.description, date: fromDay(i.date), ...extraBack(i), body: bodyToLexical(i.body, m) }),
})

export const collectionMaps: CollectionMap[] = [
  {
    file: 'projects',
    collection: 'projects',
    sort: '_order',
    toSite: (d, m, index) =>
      omitEmpty({
        id: d.slug,
        title: d.title,
        description: d.description,
        date: day(d.date),
        demoURL: d.demoURL,
        repoURL: d.repoURL,
        outcome: d.outcome,
        tools: rows(d.tools),
        cover: m.file(d.cover),
        coverDark: m.file(d.coverDark),
        coverLayout: d.coverLayout,
        heroImage: m.file(d.heroImage),
        heroImageDark: m.file(d.heroImageDark),
        order: index + 1,
        body: lexicalToBody(d.body, m),
      }),
    fromSite: (i, m) =>
      omitEmpty({
        slug: i.id,
        title: i.title,
        description: i.description,
        date: fromDay(i.date),
        demoURL: i.demoURL,
        repoURL: i.repoURL,
        outcome: i.outcome,
        tools: i.tools,
        cover: need(m, i.cover),
        coverDark: need(m, i.coverDark),
        coverLayout: i.coverLayout,
        heroImage: need(m, i.heroImage),
        heroImageDark: need(m, i.heroImageDark),
        body: bodyToLexical(i.body, m),
      }),
  },
  { file: 'writing', collection: 'writing', sort: '-date', ...entry() },
  { file: 'notes', collection: 'notes', sort: '-date', ...entry((d) => ({ tags: rows(d.tags) }), (i) => ({ tags: i.tags })) },
  {
    file: 'reading',
    collection: 'reading',
    sort: '-date',
    ...entry((d) => ({ author: d.author, sourceURL: d.sourceURL }), (i) => ({ author: i.author, sourceURL: i.sourceURL })),
  },
  { file: 'now', collection: 'now', sort: '-date', ...entry() },
  {
    file: 'work',
    collection: 'work',
    sort: '-dateStart',
    toSite: (d, m) =>
      omitEmpty({
        id: d.slug,
        company: d.company,
        role: d.role,
        dateStart: day(d.dateStart),
        dateEnd: day(d.dateEnd) ?? 'Current',
        tools: rows(d.tools),
        body: lexicalToBody(d.body, m),
      }),
    fromSite: (i, m) =>
      omitEmpty({
        slug: i.id,
        company: i.company,
        role: i.role,
        dateStart: fromDay(i.dateStart),
        dateEnd: i.dateEnd === 'Current' ? undefined : fromDay(i.dateEnd),
        tools: i.tools,
        body: bodyToLexical(i.body, m),
      }),
  },
]

/** Every media file a site item uses (cover pictures and body pictures). */
export function itemMedia(item: Doc): string[] {
  return [item.cover, item.coverDark, item.heroImage, item.heroImageDark, ...bodyMedia(item.body ?? [])].filter(Boolean)
}
