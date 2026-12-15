import { sql } from 'drizzle-orm';
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  vector,
} from 'drizzle-orm/pg-core';

const tsvector = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'tsvector';
  },
});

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

// ---- H5.3: Durable Job-Queue, Outbox, Dokumente/Chunks, Index-Generationen, Pipelines ----------

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    queue: varchar('queue', { length: 32 }).notNull(),
    jobType: varchar('job_type', { length: 64 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: varchar('status', { length: 16 }).notNull().default('queued'),
    dedupeKey: text('dedupe_key'),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    runAfter: timestamp('run_after', { withTimezone: true }).notNull().defaultNow(),
    lockedBy: varchar('locked_by', { length: 128 }),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    heartbeatAt: timestamp('heartbeat_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('jobs_dedupe_key_uq').on(table.dedupeKey),
    index('jobs_queue_idx').on(table.queue, table.status, table.runAfter),
    index('jobs_tenant_idx').on(table.tenantId),
  ],
);

export const outboxEvents = pgTable(
  'outbox_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    aggregateType: varchar('aggregate_type', { length: 64 }).notNull(),
    aggregateId: varchar('aggregate_id', { length: 128 }).notNull(),
    eventType: varchar('event_type', { length: 64 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    attempts: integer('attempts').notNull().default(0),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('outbox_unprocessed_idx').on(table.processedAt, table.createdAt)],
);

export const indexGenerations = pgTable(
  'index_generations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    generation: varchar('generation', { length: 64 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('index_generations_tenant_generation_uq').on(table.tenantId, table.generation),
  ],
);

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => sources.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    canonicalUri: text('canonical_uri').notNull(),
    title: text('title').notNull(),
    mimeType: varchar('mime_type', { length: 128 }).notNull(),
    language: varchar('language', { length: 16 }),
    docType: varchar('doc_type', { length: 32 }),
    currentVersion: integer('current_version').notNull().default(0),
    contentHash: varchar('content_hash', { length: 64 }),
    sourceModifiedAt: timestamp('source_modified_at', { withTimezone: true }),
    aclStatus: varchar('acl_status', { length: 16 }).notNull().default('missing'),
    status: varchar('status', { length: 16 }).notNull().default('active'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('documents_source_external_uq').on(
      table.tenantId,
      table.sourceId,
      table.externalId,
    ),
    index('documents_tenant_idx').on(table.tenantId),
  ],
);

export const documentVersions = pgTable(
  'document_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    contentHash: varchar('content_hash', { length: 64 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    parserName: varchar('parser_name', { length: 64 }).notNull(),
    parserVersion: varchar('parser_version', { length: 32 }).notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('document_versions_doc_version_uq').on(table.documentId, table.version)],
);

export const chunks = pgTable(
  'chunks',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    documentVersionId: uuid('document_version_id')
      .notNull()
      .references(() => documentVersions.id, { onDelete: 'cascade' }),
    pipelineVersionId: varchar('pipeline_version_id', { length: 128 }).notNull(),
    indexGeneration: varchar('index_generation', { length: 64 }).notNull(),
    ordinal: integer('ordinal').notNull(),
    text: text('text').notNull(),
    tokenCount: integer('token_count').notNull(),
    pageFrom: integer('page_from'),
    pageTo: integer('page_to'),
    sectionPath: text('section_path'),
    language: varchar('language', { length: 16 }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    aclStatus: varchar('acl_status', { length: 16 }).notNull().default('missing'),
    aclVersion: text('acl_version').notNull().default('unknown'),
    allowedPrincipals: text('allowed_principals').array().notNull().default(sql`'{}'::text[]`),
    deniedPrincipals: text('denied_principals').array().notNull().default(sql`'{}'::text[]`),
    isActive: boolean('is_active').notNull().default(true),
    embedding: vector('embedding', { dimensions: 1024 }),
    embeddingModelId: varchar('embedding_model_id', { length: 128 }).notNull(),
    searchVector: tsvector('search_vector').generatedAlwaysAs(sql`to_tsvector('simple', "text")`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('chunks_document_idx').on(table.documentId),
    index('chunks_tenant_generation_idx').on(table.tenantId, table.indexGeneration, table.isActive),
    index('chunks_search_vector_idx').using('gin', table.searchVector),
    index('chunks_embedding_hnsw_idx').using('hnsw', table.embedding.op('vector_cosine_ops')),
  ],
);

/** Ausführungsprotokoll pro Dokument durch die Ingestion-Pipeline (H5.3 Runs-API/Report). */
export const pipelineRuns = pgTable(
  'pipeline_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    pipelineId: uuid('pipeline_id'),
    pipelineVersionId: varchar('pipeline_version_id', { length: 128 }).notNull(),
    sourceId: uuid('source_id'),
    externalId: text('external_id').notNull(),
    documentId: uuid('document_id'),
    status: varchar('status', { length: 16 }).notNull(),
    errorClass: varchar('error_class', { length: 64 }),
    errorMessage: text('error_message'),
    parser: varchar('parser', { length: 64 }),
    chunkCount: integer('chunk_count').notNull().default(0),
    tokenCount: integer('token_count').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('pipeline_runs_tenant_pipeline_idx').on(
      table.tenantId,
      table.pipelineId,
      table.completedAt,
    ),
    index('pipeline_runs_source_idx').on(table.sourceId),
  ],
);

export const pipelines = pgTable(
  'pipelines',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    activeVersionId: uuid('active_version_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('pipelines_tenant_name_uq').on(table.tenantId, table.name)],
);

export const pipelineVersions = pgTable(
  'pipeline_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    pipelineId: uuid('pipeline_id')
      .notNull()
      .references(() => pipelines.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    apiVersion: varchar('api_version', { length: 16 }).notNull(),
    spec: jsonb('spec').$type<Record<string, unknown>>().notNull(),
    specHash: varchar('spec_hash', { length: 64 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('draft'),
    validationReport: jsonb('validation_report')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('pipeline_versions_pipeline_version_uq').on(table.pipelineId, table.version),
  ],
);

// ---- H5.4: Query-Logs, Feedback und Query-Pfad -----------------------------------------------

export const queryLogs = pgTable(
  'query_log',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    userId: text('user_id').notNull(),
    queryHash: varchar('query_hash', { length: 64 }).notNull(),
    queryType: varchar('query_type', { length: 32 }),
    filters: jsonb('filters').$type<Record<string, unknown>>().notNull().default({}),
    answerMode: varchar('answer_mode', { length: 16 }).notNull(),
    status: varchar('status', { length: 32 }).notNull(),
    statusDetail: text('status_detail'),
    latencyMs: integer('latency_ms').notNull().default(0),
    tokenUsage: jsonb('token_usage').$type<Record<string, unknown>>().notNull().default({}),
    modelRoute: varchar('model_route', { length: 128 }).notNull(),
    citationIds: jsonb('citation_ids').$type<string[]>().notNull().default([]),
    retrieval: jsonb('retrieval').$type<Record<string, unknown>>().notNull().default({}),
    traceId: varchar('trace_id', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('query_log_tenant_created_idx').on(table.tenantId, table.createdAt),
    index('query_log_tenant_user_idx').on(table.tenantId, table.userId),
    index('query_log_trace_idx').on(table.traceId),
  ],
);

export const feedback = pgTable(
  'feedback',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    queryLogId: varchar('query_log_id', { length: 64 })
      .notNull()
      .references(() => queryLogs.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    rating: varchar('rating', { length: 8 }).notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('feedback_tenant_query_idx').on(table.tenantId, table.queryLogId),
    index('feedback_query_idx').on(table.queryLogId),
  ],
);

// ---- H5.5: Basis-Benutzer-/Rollenverwaltung je Workspace -------------------------------

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    principal: text('principal').notNull(),
    role: varchar('role', { length: 16 }).notNull().default('query'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('workspace_members_tenant_principal_uq').on(table.tenantId, table.principal),
    index('workspace_members_tenant_idx').on(table.tenantId),
  ],
);
