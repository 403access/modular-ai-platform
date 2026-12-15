import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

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

/**
 * Konfigurierte Quelle einer Workspace (H5.2). `config` enthält nur nicht-geheime
 * Einstellungen und Secret-Referenzen (`env:NAME`) – niemals aufgelöste Secrets.
 */
export const sources = pgTable(
  'sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    connectorType: varchar('connector_type', { length: 64 }).notNull(),
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    enabled: boolean('enabled').notNull().default(true),
    cursor: text('cursor'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sources_tenant_name_uq').on(table.tenantId, table.name),
    index('sources_tenant_idx').on(table.tenantId),
  ],
);

/**
 * Persistierte Sync-Läufe (H5.2) mit Zählern, ACL-Abdeckung und Fehlerklasse.
 * Die asynchrone Queue-Ausführung folgt in H5.3; H5.2 führt Syncs synchron im Request aus.
 */
export const syncRuns = pgTable(
  'sync_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    connectorType: varchar('connector_type', { length: 64 }).notNull(),
    mode: varchar('mode', { length: 16 }).notNull(),
    status: varchar('status', { length: 32 }).notNull(),
    counters: jsonb('counters')
      .$type<{ upsert: number; acl_changed: number; deleted: number; skipped: number }>()
      .notNull()
      .default({ upsert: 0, acl_changed: 0, deleted: 0, skipped: 0 }),
    aclCoverage: jsonb('acl_coverage')
      .$type<{ valid: number; partial: number; missing: number; stale: number }>()
      .notNull()
      .default({ valid: 0, partial: 0, missing: 0, stale: 0 }),
    error: text('error'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    durationMs: integer('duration_ms'),
  },
  (table) => [
    index('sync_runs_tenant_idx').on(table.tenantId),
    index('sync_runs_source_idx').on(table.sourceId),
  ],
);

export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;
export type SyncRun = typeof syncRuns.$inferSelect;
export type NewSyncRun = typeof syncRuns.$inferInsert;
