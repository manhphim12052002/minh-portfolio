// The site's content. Each collection maps to one file in ../../../src/content/data (see ../site-data.ts).
import type { CollectionConfig, Field } from 'payload'

import { agentsWriteDrafts, contentAccess } from '../access'
import { rebuildOnDelete, rebuildOnPublish } from '../publish-hook'
import { editor } from '../rich-text'

/** Settings every content collection shares: drafts, access and the publish hook. */
const content = (c: CollectionConfig): CollectionConfig => ({
  ...c,
  access: contentAccess,
  versions: { drafts: true, maxPerDoc: 50 },
  hooks: {
    beforeOperation: [agentsWriteDrafts],
    afterChange: [rebuildOnPublish],
    afterDelete: [rebuildOnDelete],
  },
  admin: { group: 'Content', pagination: { defaultLimit: 50 }, ...c.admin },
})

const slug: Field = {
  name: 'slug',
  type: 'text',
  required: true,
  unique: true,
  index: true,
  admin: { position: 'sidebar', description: 'The last part of the URL, in lowercase words joined by hyphens. Never change it once published: links use it.' },
  validate: (value: unknown) =>
    typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? true : 'Lowercase letters, digits and single hyphens, for example "first-post".',
}
const title: Field = { name: 'title', type: 'text', required: true, admin: { description: 'Sentence case, no full stop.' } }
const description: Field = {
  name: 'description',
  type: 'textarea',
  required: true,
  maxLength: 220,
  admin: { description: 'One or two sentences for cards, search results and RSS. First person, plain words.' },
}
const date = (name = 'date', label = 'Date', required = true): Field => ({
  name,
  label,
  type: 'date',
  required,
  index: true,
  admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } },
})
const body = (description?: string): Field => ({ name: 'body', type: 'richText', editor, required: true, admin: { description } })
const tools: Field = {
  name: 'tools',
  type: 'text',
  hasMany: true,
  maxRows: 4,
  admin: {
    description:
      'Up to four, by their ids in the site\'s src/lib/tools.ts: typescript, react, nextjs, swift, ffmpeg, workers, payload, supabase, kafka, kubernetes, helm, azure and so on. The site check fails on an unknown id.',
  },
}
const picture = (name: string, label: string, description: string): Field => ({ name, label, type: 'upload', relationTo: 'media', admin: { description } })

export const Projects = content({
  slug: 'projects',
  orderable: true,
  labels: { singular: 'Project', plural: 'Projects' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'date', '_status'],
    description: 'Side projects. Drag to reorder: the first three lead the home page.',
  },
  fields: [
    title,
    description,
    { name: 'outcome', type: 'text', admin: { description: 'One line with a real, checkable fact. Shown on the project card.' } },
    body('The project page: what it is, why, how it works. Decks and pictures go in as blocks.'),
    slug,
    date(),
    { name: 'demoURL', label: 'Site URL', type: 'text', admin: { position: 'sidebar', description: 'Shown as "Open the site".' } },
    { name: 'repoURL', label: 'Repository URL', type: 'text', admin: { position: 'sidebar' } },
    { ...tools, admin: { ...(tools as { admin: object }).admin, position: 'sidebar' } } as Field,
    {
      type: 'collapsible',
      label: 'Pictures for cards',
      fields: [
        picture('cover', 'Card picture', 'The picture on the project card (home page and projects index).'),
        picture('coverDark', 'Card picture, dark mode', 'Optional.'),
        {
          name: 'coverLayout',
          label: 'How the card picture sits',
          type: 'select',
          defaultValue: 'window',
          options: [
            { label: 'Object: a cut-out, centred', value: 'object' },
            { label: 'Window: a screenshot running off the corner', value: 'window' },
            { label: 'Phone: a phone screen', value: 'phone' },
          ],
        },
        picture('heroImage', 'Home page wall picture', 'A different picture of the same project for the wall at the top of the home page.'),
        picture('heroImageDark', 'Home page wall picture, dark mode', 'Optional.'),
      ],
    },
  ],
})

export const Writing = content({
  slug: 'writing',
  labels: { singular: 'Essay', plural: 'Essays' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'date', '_status'], description: 'Essays: longer pieces, once an idea has settled.' },
  defaultSort: '-date',
  fields: [title, description, body(), slug, date()],
})

export const Notes = content({
  slug: 'notes',
  labels: { singular: 'Note', plural: 'Notes' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'date', '_status'], description: 'Short notes, written while I am still figuring something out.' },
  defaultSort: '-date',
  fields: [
    title,
    description,
    body(),
    slug,
    date(),
    { name: 'tags', type: 'text', hasMany: true, admin: { position: 'sidebar', description: 'Lowercase, hyphenated, for example "distributed-systems".' } },
  ],
})

export const Reading = content({
  slug: 'reading',
  labels: { singular: 'Reading entry', plural: 'Reading log' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'author', 'date', '_status'], description: 'Books and papers, with my notes on them.' },
  defaultSort: '-date',
  fields: [
    title,
    description,
    body(),
    slug,
    date(),
    { name: 'author', type: 'text', admin: { position: 'sidebar' } },
    { name: 'sourceURL', label: 'Source URL', type: 'text', admin: { position: 'sidebar' } },
  ],
})

export const Now = content({
  slug: 'now',
  labels: { singular: 'Now update', plural: 'Now' },
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'date', '_status'], description: 'What I am doing these weeks. The newest published one is the /now page.' },
  defaultSort: '-date',
  fields: [
    { ...title, admin: { description: 'The month, for example "June 2026".' } } as Field,
    description,
    body(),
    slug,
    date(),
  ],
})

export const Work = content({
  slug: 'work',
  labels: { singular: 'Role', plural: 'Work' },
  admin: { useAsTitle: 'company', defaultColumns: ['company', 'role', 'dateStart', '_status'], description: 'Jobs, newest first on the site. The CV and the About page use them.' },
  defaultSort: '-dateStart',
  fields: [
    { name: 'company', type: 'text', required: true },
    { name: 'role', type: 'text', required: true },
    body('One or two sentences on what I do or did there.'),
    slug,
    date('dateStart', 'Started'),
    { ...date('dateEnd', 'Ended', false), admin: { position: 'sidebar', description: 'Empty while I still work there.', date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } } } as Field,
    { ...tools, admin: { ...(tools as { admin: object }).admin, position: 'sidebar' } } as Field,
  ],
})

export const contentCollections: CollectionConfig[] = [Projects, Writing, Notes, Reading, Now, Work]
