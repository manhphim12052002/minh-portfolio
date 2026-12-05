import fs from 'fs'
import { getCloudflareContext, type CloudflareContext } from '@opennextjs/cloudflare'
import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { r2Storage } from '@payloadcms/storage-r2'
import path from 'path'
import { buildConfig, type Field, type PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'
import type { GetPlatformProxyOptions } from 'wrangler'

import { isAdmin, isAdminField } from './access'
import { contentCollections } from './collections/content'
import { Media } from './collections/Media'
import { Users } from './collections/Users'
import { migrations } from './migrations'
import { editor } from './rich-text'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// Where the D1 binding comes from. In the deployed Worker: the request's Cloudflare context. In `next dev` and in
// `payload` commands (seed, export, migrate): Wrangler's platform proxy, which uses the local D1 in .wrangler/ and
// the remote one when NODE_ENV=production. Adapted from Payload's with-cloudflare-d1 template.
const realpath = (value: string) => {
  try {
    return fs.existsSync(value) ? fs.realpathSync(value) : undefined
  } catch {
    return undefined
  }
}
const isCLI = process.argv.some((value) => {
  const resolved = realpath(value)
  if (!resolved) return false
  return resolved.endsWith(path.join('payload', 'bin.js')) || resolved.endsWith(path.join('next', 'dist', 'bin', 'next'))
})
const isProduction = process.env.NODE_ENV === 'production'
// `next build` loads this config in worker processes that cannot sign in to Cloudflare Access, and it never reads the
// database, so it uses the local bindings. Payload commands (migrate, export) still use the remote ones in production.
const isNextBuild = process.env.CMS_NEXT_BUILD === '1' // set by `npm run build`

function getCloudflareContextFromWrangler(): Promise<CloudflareContext> {
  // The odd spelling keeps the bundler from pulling Wrangler into the Worker.
  return import(/* webpackIgnore: true */ `${'__wrangler'.replaceAll('_', '')}`).then(({ getPlatformProxy }) =>
    getPlatformProxy({
      environment: process.env.CLOUDFLARE_ENV,
      remoteBindings: isProduction && !isNextBuild,
      // The build's worker processes each start one; in memory they don't fight over the local SQLite files.
      persist: isNextBuild ? false : undefined,
    } satisfies GetPlatformProxyOptions),
  )
}

/** Exported for the scripts: the export reads picture files straight from the R2 binding. */
export const cloudflare = isCLI || isNextBuild || !isProduction ? await getCloudflareContextFromWrangler() : await getCloudflareContext({ async: true })

// Payload logs as JSON lines in the Worker, so Workers Logs can index them.
const line = (level: string, fn: typeof console.log) => (objOrMsg: object | string, msg?: string) =>
  fn(JSON.stringify(typeof objOrMsg === 'string' ? { level, msg: objOrMsg } : { level, ...objOrMsg, msg: msg ?? (objOrMsg as { msg?: string }).msg }))
const cloudflareLogger = {
  level: process.env.PAYLOAD_LOG_LEVEL || 'info',
  trace: line('trace', console.debug),
  debug: line('debug', console.debug),
  info: line('info', console.log),
  warn: line('warn', console.warn),
  error: line('error', console.error),
  fatal: line('fatal', console.error),
  silent: () => {},
} as any // eslint-disable-line @typescript-eslint/no-explicit-any -- Payload does not export its logger type

const MCP_INSTRUCTIONS = `This is the content of manhphim.com, the personal site of Minh Pham, a software engineer at TomTom in Amsterdam.
Collections: projects (side projects), writing (essays), notes, reading (reading log), now (monthly updates), work (jobs), media (pictures).
Rules for editing:
- Always pass draft: true when you create or update. Your changes are saved as drafts; Minh reviews and publishes them.
- Call getCollectionSchema before writing, and follow the field descriptions.
- Bodies are Lexical rich text: paragraphs, h2 and h3 headings, bold, italic, inline code, links, lists, quotes and the blocks image, deck, callout and code. Nothing else.
- Write in Minh's voice: informal, calm and to the point, in first person (I). Open with the concrete situation or the claim. Short sentences (about 11 words on average), paragraphs of one to three sentences. Questions to show the thinking, then the answer. A process as a short numbered list. Contractions. Sentence case for titles and headings. No exclamation marks, no em dashes, no hype words. US English spelling.
- Never invent results, employers, numbers or quotes. If you are not sure a claim about Minh's work is true, leave a note in the draft and ask.
- Never change the slug of a published document: links use it.
- Pictures need alt text that says what the picture shows. You cannot upload files: ask Minh to add a picture to media, then use it.
- You cannot delete. Ask Minh if something should be removed.`

export default buildConfig({
  serverURL: process.env.CMS_URL || (cloudflare.env as { CMS_URL?: string }).CMS_URL || 'http://localhost:3002',
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' - manhphim.com CMS' },
  },
  collections: [...contentCollections, Media, Users],
  editor,
  secret: process.env.PAYLOAD_SECRET || '',
  // Workers' PBKDF2 stops at 100,000 iterations; Payload's default (600,000) fails there when an account is created.
  auth: { passwordHashIterations: 100000 },
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: sqliteD1Adapter({ binding: cloudflare.env.D1, prodMigrations: migrations }),
  logger: isProduction ? cloudflareLogger : undefined,
  plugins: [
    // Pictures go to the R2 bucket bound as R2 (local: .wrangler/state; production: remote, like D1).
    r2Storage({ bucket: cloudflare.env.R2 as any, collections: { media: true } }), // eslint-disable-line @typescript-eslint/no-explicit-any -- workers-types and the adapter's R2Bucket differ slightly
    mcpPlugin({
      userCollection: 'users',
      // Only admins hand out keys. A key acts as the user it belongs to, so the admin picks an Agent user for it
      // when creating the key (it cannot be moved later). Agent users can only save drafts, so no key can publish.
      overrideApiKeyCollection: (c) => ({
        ...c,
        labels: { singular: 'MCP API key', plural: 'MCP API keys' },
        admin: { ...c.admin, group: 'Settings' },
        access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
        fields: c.fields.map((f) =>
          'name' in f && f.name === 'user'
            ? ({
                ...f,
                required: true,
                defaultValue: undefined, // the plugin defaults to the creating admin, which is never an agent
                access: { create: isAdminField, update: () => false },
                filterOptions: { role: { equals: 'agent' } },
                admin: { ...f.admin, description: 'The agent this key belongs to. Create a person with the Agent role first.' },
                validate: async (value: unknown, { req }: { req: PayloadRequest }) => {
                  const id = typeof value === 'object' && value ? (value as { id: number }).id : value
                  if (!id) return 'Pick the agent this key belongs to.'
                  const owner = await req.payload.findByID({ collection: 'users', id: id as number, depth: 0, req }).catch(() => null)
                  return owner?.role === 'agent' ? true : 'MCP keys can only belong to a person with the Agent role.'
                },
              } as Field)
            : f,
        ),
      }),
      collections: {
        ...Object.fromEntries(
          contentCollections.map((c) => [
            c.slug,
            {
              description: typeof c.admin?.description === 'string' ? c.admin.description : `manhphim.com ${c.slug}`,
              enabled: { find: true, create: true, update: true, delete: false },
            },
          ]),
        ),
        // Agents can look pictures up to use them in a body, but not upload or change them.
        media: { description: 'Pictures that can be used in bodies, by id.', enabled: { find: true, create: false, update: false, delete: false } },
      },
      mcp: {
        serverOptions: {
          serverInfo: { name: 'manhphim.com CMS', version: '1.0.0' },
          instructions: MCP_INSTRUCTIONS,
        },
      },
    }),
  ],
})
