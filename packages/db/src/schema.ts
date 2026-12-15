import { index, jsonb, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';

/**
 * Mandant/Workspace – kleinste Isolations- und Abrechnungseinheit (H3.2/H4.6).
 * Weitere Tabellen (Principals, Quellen, Dokumente, Chunks, Jobs, Audit) folgen
 * in H5.3/H5.4/H6.3 als additive Migrationen.
 */
export const tenants = pgTable(
  'tenants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 64 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    edition: varchar('edition', { length: 32 }).notNull().default('community'),
    settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('tenants_slug_uq').on(table.slug),
    index('tenants_edition_idx').on(table.edition),
  ],
);

export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;
