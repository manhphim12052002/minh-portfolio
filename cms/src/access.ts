// Who may do what. Roles: admin (everything), editor (write and publish content), agent (write drafts only).
import type { Access, CollectionBeforeOperationHook, FieldAccess } from 'payload'
import { APIError } from 'payload'

type Role = 'admin' | 'editor' | 'agent'
const roleOf = (user: unknown): Role | undefined => (user as { role?: Role } | null)?.role

export const signedIn: Access = ({ req }) => Boolean(req.user)
export const isAdmin: Access = ({ req }) => roleOf(req.user) === 'admin'
export const isAdminField: FieldAccess = ({ req }) => roleOf(req.user) === 'admin'
export const humanEditor: Access = ({ req }) => ['admin', 'editor'].includes(roleOf(req.user) ?? '')

/** Access for every content collection: any signed-in role reads and writes, only admins delete. */
export const contentAccess = { read: signedIn, create: signedIn, update: signedIn, delete: isAdmin }

/**
 * Agents may only save drafts. A person reviews the draft in the admin panel and publishes it, so nothing an agent
 * writes reaches the site unreviewed. Over MCP this means passing `draft: true` to create and update.
 */
export const agentsWriteDrafts: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (roleOf(req.user) !== 'agent') return args
  if (operation !== 'create' && operation !== 'update' && operation !== 'updateByID') return args
  const publishing = (args as { data?: { _status?: string } }).data?._status === 'published'
  if (!(args as { draft?: boolean }).draft || publishing) {
    throw new APIError('Agents can only save drafts: pass draft: true. An editor publishes the change in the admin panel.', 403)
  }
  return args
}
