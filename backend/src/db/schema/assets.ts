import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid
} from 'drizzle-orm/pg-core';

import { users } from './users.js';

export const assets = pgTable(
  'assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bucket: text('bucket').notNull(),
    key: text('key').notNull().unique(),
    mimeType: text('mime_type').notNull(),
    size: integer('size').notNull(),
    // Legacy column name in the DB — maps to the uploader user.
    // New code should use uploadedBy via the relation; this column is kept
    // as-is to avoid a DDL rename on the production table.
    uploadedBy: uuid('created_by_user_id').references(() => users.id, {
      onDelete: 'set null'
    }),
    // Legacy URL column — kept for backward compat with older rows.
    url: text('url'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
  },
  (table) => ({
    uploadedByIdx: index('assets_uploaded_by_idx').on(table.uploadedBy),
    createdAtIdx: index('assets_created_at_idx').on(table.createdAt)
  })
);
