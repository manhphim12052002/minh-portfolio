// Tells GitHub that content was published. The "content-sync" workflow then exports the published content to
// src/content/data, commits it, and the push deploys the site. The workflow collapses bursts of edits into one run.
//
// Settings (wrangler.jsonc vars and Worker secrets): GITHUB_REPO ("owner/name") and GITHUB_DISPATCH_TOKEN (a
// fine-grained token for that repository with Contents: read and write). Without them, nothing is sent: run
// `npm run content:publish` in the site yourself.
import { getCloudflareContext } from '@opennextjs/cloudflare'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, GlobalAfterChangeHook, PayloadRequest } from 'payload'

function requestSync(req: PayloadRequest, what: string) {
  const env = process.env as Record<string, string | undefined>
  const repo = env.GITHUB_REPO
  const auth = env.GITHUB_DISPATCH_TOKEN
  if (!repo || !auth) return
  const send = fetch(`https://api.github.com/repos/${repo}/dispatches`, {
    method: 'POST',
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${auth}`,
      'user-agent': 'minh-portfolio-cms',
      'x-github-api-version': '2022-11-28',
    },
    body: JSON.stringify({ event_type: 'content-published', client_payload: { what } }),
  })
    .then((r) => req.payload.logger.info(`Content sync requested for ${what} (${r.status}).`))
    .catch((e: unknown) => req.payload.logger.error(`Content sync request failed: ${String(e)}`))
  // In the Worker, keep it running after the response is sent. Elsewhere (scripts, next dev) just let it finish.
  try {
    getCloudflareContext().ctx.waitUntil(send)
  } catch {
    void send
  }
}

const isPublished = (doc: unknown) => (doc as { _status?: string })?._status === 'published'

export const rebuildOnPublish: CollectionAfterChangeHook = ({ collection, doc, previousDoc, req }) => {
  if (isPublished(doc) || isPublished(previousDoc)) requestSync(req, collection.slug)
  return doc
}

export const rebuildOnDelete: CollectionAfterDeleteHook = ({ collection, doc, req }) => {
  if (isPublished(doc)) requestSync(req, collection.slug)
  return doc
}

export const rebuildOnGlobalPublish: GlobalAfterChangeHook = ({ doc, global, req }) => {
  if (isPublished(doc)) requestSync(req, global.slug)
  return doc
}
