import { and, desc, eq } from 'drizzle-orm';
import { createDb, type Database, databaseUrl } from './client';
import { type Source, type SyncRun, sources, syncRuns, tenants } from './schema';

export type SourceRecord = {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly connectorType: string;
  readonly config: Record<string, unknown>;
  readonly enabled: boolean;
  readonly cursor: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type CreateSourceRecordInput = {
  readonly tenantId: string;
  readonly name: string;
  readonly connectorType: string;
  readonly config: Record<string, unknown>;
  readonly enabled?: boolean;
};

export type SyncRunCounters = {
  readonly upsert: number;
  readonly acl_changed: number;
  readonly deleted: number;
  readonly skipped: number;
};

export type AclCoverage = {
  readonly valid: number;
  readonly partial: number;
  readonly missing: number;
  readonly stale: number;
};

export type SyncRunMode = 'full' | 'delta';
export type SyncRunStatus = 'running' | 'completed' | 'completed_with_errors' | 'failed';

export type SyncRunRecord = {
  readonly id: string;
  readonly tenantId: string;
  readonly sourceId: string;
  readonly connectorType: string;
  readonly mode: SyncRunMode;
  readonly status: SyncRunStatus;
  readonly counters: SyncRunCounters;
  readonly aclCoverage: AclCoverage;
  readonly error: string | null;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly durationMs: number | null;
};

export type CreateSyncRunInput = {
  readonly tenantId: string;
  readonly sourceId: string;
  readonly connectorType: string;
  readonly mode: SyncRunMode;
};

export type FinishSyncRunInput = {
  readonly status: Exclude<SyncRunStatus, 'running'>;
  readonly counters: SyncRunCounters;
  readonly aclCoverage: AclCoverage;
  readonly error?: string | null;
  readonly durationMs: number;
  readonly finishedAt?: string;
};

/** Repository-Vertrag für Quellen und Sync-Läufe (Drizzle-Implementierung + Testdoubles). */
export interface SourceRepository {
  workspaceExists(tenantId: string): Promise<boolean>;
  listSources(tenantId: string): Promise<SourceRecord[]>;
  getSource(tenantId: string, sourceId: string): Promise<SourceRecord | null>;
  createSource(input: CreateSourceRecordInput): Promise<SourceRecord>;
  deleteSource(tenantId: string, sourceId: string): Promise<boolean>;
  updateSourceCursor(tenantId: string, sourceId: string, cursor: string | null): Promise<void>;
  createSyncRun(input: CreateSyncRunInput): Promise<SyncRunRecord>;
  finishSyncRun(
    tenantId: string,
    syncRunId: string,
    patch: FinishSyncRunInput,
  ): Promise<SyncRunRecord | null>;
  getSyncRun(tenantId: string, syncRunId: string): Promise<SyncRunRecord | null>;
  listSyncRuns(tenantId: string, sourceId: string, limit?: number): Promise<SyncRunRecord[]>;
}

export const ZERO_COUNTERS: SyncRunCounters = { upsert: 0, acl_changed: 0, deleted: 0, skipped: 0 };
export const ZERO_ACL_COVERAGE: AclCoverage = { valid: 0, partial: 0, missing: 0, stale: 0 };

export function toSourceRecord(row: Source): SourceRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    connectorType: row.connectorType,
    config: row.config,
    enabled: row.enabled,
    cursor: row.cursor,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toSyncRunRecord(row: SyncRun): SyncRunRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    sourceId: row.sourceId,
    connectorType: row.connectorType,
    mode: row.mode === 'full' ? 'full' : 'delta',
    status: row.status as SyncRunStatus,
    counters: row.counters,
    aclCoverage: row.aclCoverage,
    error: row.error,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt === null ? null : row.finishedAt.toISOString(),
    durationMs: row.durationMs,
  };
}

export async function listSourceRecords(db: Database, tenantId: string): Promise<SourceRecord[]> {
  const rows = await db
    .select()
    .from(sources)
    .where(eq(sources.tenantId, tenantId))
    .orderBy(desc(sources.createdAt), sources.name);
  return rows.map(toSourceRecord);
}

export async function findSourceRecord(
  db: Database,
  tenantId: string,
  sourceId: string,
): Promise<SourceRecord | null> {
  const [row] = await db
    .select()
    .from(sources)
    .where(and(eq(sources.tenantId, tenantId), eq(sources.id, sourceId)));
  return row === undefined ? null : toSourceRecord(row);
}

export async function createSourceRecord(
  db: Database,
  input: CreateSourceRecordInput,
): Promise<SourceRecord> {
  const [row] = await db
    .insert(sources)
    .values({
      tenantId: input.tenantId,
      name: input.name,
      connectorType: input.connectorType,
      config: input.config,
      enabled: input.enabled ?? true,
    })
    .returning();
  if (row === undefined) throw new Error('Drizzle insert into sources returned no row');
  return toSourceRecord(row);
}

export async function deleteSourceRecord(
  db: Database,
  tenantId: string,
  sourceId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(sources)
    .where(and(eq(sources.tenantId, tenantId), eq(sources.id, sourceId)))
    .returning({ id: sources.id });
  return deleted.length > 0;
}

export async function updateSourceCursorRecord(
  db: Database,
  tenantId: string,
  sourceId: string,
  cursor: string | null,
): Promise<void> {
  await db
    .update(sources)
    .set({ cursor, updatedAt: new Date() })
    .where(and(eq(sources.tenantId, tenantId), eq(sources.id, sourceId)));
}

export async function createSyncRunRecord(
  db: Database,
  input: CreateSyncRunInput,
): Promise<SyncRunRecord> {
  const [row] = await db
    .insert(syncRuns)
    .values({
      tenantId: input.tenantId,
      sourceId: input.sourceId,
      connectorType: input.connectorType,
      mode: input.mode,
      status: 'running',
      counters: ZERO_COUNTERS,
      aclCoverage: ZERO_ACL_COVERAGE,
      startedAt: new Date(),
    })
    .returning();
  if (row === undefined) throw new Error('Drizzle insert into sync_runs returned no row');
  return toSyncRunRecord(row);
}

export async function finishSyncRunRecord(
  db: Database,
  tenantId: string,
  syncRunId: string,
  patch: FinishSyncRunInput,
): Promise<SyncRunRecord | null> {
  const [row] = await db
    .update(syncRuns)
    .set({
      status: patch.status,
      counters: patch.counters,
      aclCoverage: patch.aclCoverage,
      error: patch.error ?? null,
      durationMs: patch.durationMs,
      finishedAt: patch.finishedAt === undefined ? new Date() : new Date(patch.finishedAt),
    })
    .where(and(eq(syncRuns.tenantId, tenantId), eq(syncRuns.id, syncRunId)))
    .returning();
  return row === undefined ? null : toSyncRunRecord(row);
}

export async function findSyncRunRecord(
  db: Database,
  tenantId: string,
  syncRunId: string,
): Promise<SyncRunRecord | null> {
  const [row] = await db
    .select()
    .from(syncRuns)
    .where(and(eq(syncRuns.tenantId, tenantId), eq(syncRuns.id, syncRunId)));
  return row === undefined ? null : toSyncRunRecord(row);
}

export async function listSyncRunRecords(
  db: Database,
  tenantId: string,
  sourceId: string,
  limit = 20,
): Promise<SyncRunRecord[]> {
  const rows = await db
    .select()
    .from(syncRuns)
    .where(and(eq(syncRuns.tenantId, tenantId), eq(syncRuns.sourceId, sourceId)))
    .orderBy(desc(syncRuns.startedAt))
    .limit(limit);
  return rows.map(toSyncRunRecord);
}

export async function workspaceExists(db: Database, tenantId: string): Promise<boolean> {
  const [row] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, tenantId));
  return row !== undefined;
}

/**
 * Drizzle-Implementierung des SourceRepository. Jede Operation nutzt eine
 * kurzlebige Verbindung; Connection-Pooling folgt mit der Queue in H5.3/H5.5.
 */
export function createDrizzleSourceRepository(url: string = databaseUrl()): SourceRepository {
  const withDb = async <T>(fn: (db: Database) => Promise<T>): Promise<T> => {
    const { db, close } = createDb(url);
    try {
      return await fn(db);
    } finally {
      await close();
    }
  };

  return {
    workspaceExists: (tenantId) => withDb((db) => workspaceExists(db, tenantId)),
    listSources: (tenantId) => withDb((db) => listSourceRecords(db, tenantId)),
    getSource: (tenantId, sourceId) => withDb((db) => findSourceRecord(db, tenantId, sourceId)),
    createSource: (input) => withDb((db) => createSourceRecord(db, input)),
    deleteSource: (tenantId, sourceId) =>
      withDb((db) => deleteSourceRecord(db, tenantId, sourceId)),
    updateSourceCursor: (tenantId, sourceId, cursor) =>
      withDb((db) => updateSourceCursorRecord(db, tenantId, sourceId, cursor)),
    createSyncRun: (input) => withDb((db) => createSyncRunRecord(db, input)),
    finishSyncRun: (tenantId, syncRunId, patch) =>
      withDb((db) => finishSyncRunRecord(db, tenantId, syncRunId, patch)),
    getSyncRun: (tenantId, syncRunId) => withDb((db) => findSyncRunRecord(db, tenantId, syncRunId)),
    listSyncRuns: (tenantId, sourceId, limit) =>
      withDb((db) => listSyncRunRecords(db, tenantId, sourceId, limit)),
  };
}
