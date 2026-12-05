// The rich-text editor every body uses, and the blocks it offers. The site renders the same blocks in
// ../../src/components/RichText.astro, from the compact form ./site-data.ts exports. Add a block in all three places.
import {
  BlockquoteFeature,
  BlocksFeature,
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineCodeFeature,
  InlineToolbarFeature,
  ItalicFeature,
  lexicalEditor,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  UnorderedListFeature,
} from '@payloadcms/richtext-lexical'
import type { Block, Field } from 'payload'

/** The interactive pieces written in code. The site maps each key to its component (src/components/deck). */
export const TOYS = [
  { label: 'Pomelo: the wheel you can drag a file onto', value: 'pomelo-wheel' },
  { label: 'Pomelo: the 20 ms loop and its state machine', value: 'pomelo-loop' },
  { label: 'Klinkerpad: publish as an editor, then as an agent', value: 'klinkerpad-publish' },
] as const

const ALT_HELP = 'Say what the picture shows, the way you would to someone who cannot see it. One or two sentences.'
const DARK_HELP = 'Optional. The same picture in dark mode; the site swaps it in when the reader uses dark mode.'

const picture = (name: string, label: string, required: boolean, description?: string): Field => ({
  name,
  label,
  type: 'upload',
  relationTo: 'media',
  required,
  admin: description ? { description } : undefined,
})
const alt = (name = 'alt', required = true): Field => ({ name, label: 'Alt text', type: 'textarea', required, admin: { description: ALT_HELP } })

/** A picture in the flow of the text. No caption: the text around it says what to notice. */
export const ImageBlock: Block = {
  slug: 'image',
  labels: { singular: 'Picture', plural: 'Pictures' },
  fields: [picture('image', 'Picture', true), picture('imageDark', 'Dark-mode picture', false, DARK_HELP), alt()],
}

/** A short deck of slides: each slide is a caption over a 16:9 stage with pictures or a toy. */
export const DeckBlock: Block = {
  slug: 'deck',
  labels: { singular: 'Deck', plural: 'Decks' },
  fields: [
    { name: 'label', type: 'text', required: true, admin: { description: 'Read out by screen readers, for example "Pomelo in six slides".' } },
    {
      name: 'slides',
      type: 'array',
      required: true,
      minRows: 1,
      maxRows: 8,
      labels: { singular: 'Slide', plural: 'Slides' },
      admin: { initCollapsed: true },
      fields: [
        { name: 'caption', type: 'textarea', required: true, admin: { description: 'One sentence that says what to notice on this slide.' } },
        {
          name: 'layout',
          type: 'select',
          required: true,
          defaultValue: 'object',
          options: [
            { label: 'Object: cut-outs centred on the stage', value: 'object' },
            { label: 'Screen: a browser screenshot running off the corner', value: 'screen' },
            { label: 'Toy: an interactive piece written in code', value: 'toy' },
          ],
        },
        { ...picture('image', 'Picture', false), admin: { condition: (_, s) => s?.layout !== 'toy' } } as Field,
        { ...picture('imageDark', 'Dark-mode picture', false, DARK_HELP), admin: { condition: (_, s) => s?.layout === 'object', description: DARK_HELP } } as Field,
        { ...alt('alt', false), admin: { condition: (_, s) => s?.layout !== 'toy', description: ALT_HELP } } as Field,
        {
          name: 'frame',
          type: 'checkbox',
          admin: { condition: (_, s) => s?.layout === 'object', description: 'A hairline and rounded corners, for screenshot crops rather than cut-outs.' },
        },
        {
          name: 'displayWidth',
          type: 'number',
          min: 80,
          max: 1200,
          admin: { condition: (_, s) => s?.layout === 'object', description: 'CSS width in pixels. Empty: half the picture\'s width (a 2x render).' },
        },
        {
          name: 'more',
          label: 'More pictures',
          type: 'array',
          maxRows: 3,
          labels: { singular: 'Picture', plural: 'Pictures' },
          admin: { condition: (_, s) => s?.layout === 'object', description: 'Shown side by side with the first one.' },
          fields: [picture('image', 'Picture', true), picture('imageDark', 'Dark-mode picture', false, DARK_HELP), alt()],
        },
        { ...picture('phone', 'Phone screenshot', false, 'Optional. Overlaps the screenshot, bottom right.'), admin: { condition: (_, s) => s?.layout === 'screen' } } as Field,
        { name: 'phoneAlt', label: 'Phone alt text', type: 'textarea', admin: { condition: (_, s) => s?.layout === 'screen' } },
        {
          name: 'toy',
          type: 'select',
          options: [...TOYS],
          admin: { condition: (_, s) => s?.layout === 'toy', description: 'Toys are written in code. Ask Minh for a new one.' },
          validate: (value: unknown, { siblingData }: { siblingData: { layout?: string } }) =>
            siblingData?.layout === 'toy' && !value ? 'Pick the toy this slide shows.' : true,
        } as Field,
      ],
    },
  ],
}

/** A short aside set apart from the text. */
export const CalloutBlock: Block = {
  slug: 'callout',
  labels: { singular: 'Callout', plural: 'Callouts' },
  fields: [{ name: 'text', type: 'textarea', required: true, admin: { description: 'One to three sentences. Plain text.' } }],
}

/** A code sample. */
export const CodeBlock: Block = {
  slug: 'code',
  labels: { singular: 'Code', plural: 'Code' },
  fields: [
    { name: 'language', type: 'text', admin: { description: 'For example ts, swift, sql, bash. Empty: plain text.' } },
    { name: 'code', type: 'code', required: true },
  ],
}

export const BLOCKS = [ImageBlock, DeckBlock, CalloutBlock, CodeBlock]

/** Paragraphs, h2 and h3, bold, italic, inline code, links, lists, quotes, rules and the blocks above. Nothing else. */
export const editor = lexicalEditor({
  features: () => [
    ParagraphFeature(),
    HeadingFeature({ enabledHeadingSizes: ['h2', 'h3'] }),
    BoldFeature(),
    ItalicFeature(),
    InlineCodeFeature(),
    LinkFeature({ enabledCollections: [] }),
    UnorderedListFeature(),
    OrderedListFeature(),
    BlockquoteFeature(),
    HorizontalRuleFeature(),
    BlocksFeature({ blocks: BLOCKS }),
    FixedToolbarFeature(),
    InlineToolbarFeature(),
  ],
})
