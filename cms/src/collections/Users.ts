import type { CollectionConfig } from 'payload'

import { isAdmin, isAdminField } from '../access'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Person', plural: 'People' },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['name', 'email', 'role'],
    group: 'Settings',
    description: 'Who can sign in. An agent is a user with the Agent role; give it an MCP API key under "MCP API keys".',
  },
  auth: true,
  access: {
    // Everyone sees their own account; admins see and manage all of them.
    read: ({ req }) => (isAdmin({ req }) ? true : req.user ? { id: { equals: req.user.id } } : false),
    create: isAdmin,
    update: ({ req }) => (isAdmin({ req }) ? true : req.user ? { id: { equals: req.user.id } } : false),
    delete: isAdmin,
  },
  fields: [
    { name: 'name', type: 'text' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'editor',
      saveToJWT: true,
      access: { create: isAdminField, update: isAdminField },
      options: [
        { label: 'Admin: everything, including people and deleting', value: 'admin' },
        { label: 'Editor: writes and publishes content', value: 'editor' },
        { label: 'Agent: writes drafts only, a person publishes them', value: 'agent' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
  hooks: {
    // The first account created (on the "create first user" screen) becomes the admin.
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation !== 'create') return data
        const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true, req })
        return totalDocs === 0 ? { ...data, role: 'admin' } : data
      },
    ],
  },
}
