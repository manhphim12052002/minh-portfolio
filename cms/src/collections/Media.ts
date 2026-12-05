// Pictures used in the content. Files live in R2 (see payload.config.ts); the export copies the ones the published
// content uses into ../../../src/content/media, where the site's image pipeline resizes them.
import type { CollectionConfig } from 'payload'

import { contentAccess } from '../access'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Picture', plural: 'Pictures' },
  access: contentAccess,
  admin: {
    group: 'Content',
    description: 'Screenshots and photos. Alt text is written where a picture is used, so the same file can be described per page.',
    defaultColumns: ['filename', 'width', 'height', 'updatedAt'],
  },
  upload: {
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'],
    // Workers have no sharp: no resizing or cropping here. The site makes the sizes it needs at build time.
    crop: false,
    focalPoint: false,
  },
  fields: [{ name: 'note', type: 'text', admin: { description: 'Optional. What this file is, for finding it later.' } }],
}
