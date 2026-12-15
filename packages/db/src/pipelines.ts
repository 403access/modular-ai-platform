import { createHash } from 'node:crypto';
import { and, desc, eq, max } from 'drizzle-orm';
import { createDb, type Database, databaseUrl } from './client';
import { pipelineRuns, pipelines, pipelineVersions } from './schema';

export type PipelineVersionStatus = 'draft' | 'validated' | 'published' | 'archived';

export type PipelineVersionRecord = {
  id: string;
  tenantId: string;
  pipelineId: string;
  version: number;
  apiVersion: string;
  spec: Record<string, unknown>;
  specHash: string;
  status: PipelineVersionStatus;
  validationReport: Record<string, unknown>;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PipelineRecord = {
  id: string;
  tenantId: string;
  name: string;
  activeVersionId: string | null;
  activeVersion: number | null;
  createdAt: string;
  updatedAt: string;
};

export type PipelineWithVersions = PipelineRecord & { versions: PipelineVersionRecord[] };

export interface PipelineRepository {
  list(tenantId: string): Promise<PipelineWithVersions[]>;
  get(tenantId: string, pipelineId: string): Promise<PipelineWithVersions | null>;
  create(tenantId: string, name: string): Promise<PipelineWithVersions>;
  addVersion(input: {
    tenantId: string;
    pipelineId: string;
    spec: Record<string, unknown>;
    status: 'draft' | 'validated';
    validationReport: Record<string, unknown>;
  }): Promise<PipelineVersionRecord>;
  getVersion(
    tenantId: string,
    pipelineId: string,
    version: number,
  ): Promise<PipelineVersionRecord | null>;
  publishVersion(
    tenantId: string,
    pipelineId: string,
    version: number,
  ): Promise<PipelineWithVersions | null>;
  getActiveVersion(tenantId: string): Promise<PipelineVersionRecord | null>;
  listRuns(tenantId: string, pipelineId: string, limit?: number): Promise<PipelineRunRecord[]>;
}

export function specHash(spec: unknown): string {
  return createHash('sha256').update(JSON.stringify(spec)).digest('hex');
}

function mapVersion(row: typeof pipelineVersions.$inferSelect): PipelineVersionRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    pipelineId: row.pipelineId,
    version: row.version,
    apiVersion: row.apiVersion,
    spec: row.spec,
    specHash: row.specHash,
    status: row.status as PipelineVersionStatus,
    validationReport: row.validationReport,
    publishedAt: row.publishedAt === null ? null : row.publishedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function versionsFor(db: Database, pipelineId: string): Promise<PipelineVersionRecord[]> {
  const rows = await db
    .select()
    .from(pipelineVersions)
    .where(eq(pipelineVersions.pipelineId, pipelineId))
    .orderBy(desc(pipelineVersions.version));
  return rows.map(mapVersion);
}

async function toPipelineWithVersions(
  db: Database,
  row: typeof pipelines.$inferSelect,
): Promise<PipelineWithVersions> {
  const versions = await versionsFor(db, row.id);
  const active = versions.find((version) => version.id === row.activeVersionId);
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    activeVersionId: row.activeVersionId,
    activeVersion: active?.version ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    versions,
  };
}

export async function listPipelines(
  db: Database,
  tenantId: string,
): Promise<PipelineWithVersions[]> {
  const rows = await db
    .select()
    .from(pipelines)
    .where(eq(pipelines.tenantId, tenantId))
    .orderBy(pipelines.name);
  return Promise.all(rows.map((row) => toPipelineWithVersions(db, row)));
}

export async function getPipeline(
  db: Database,
  tenantId: string,
  pipelineId: string,
): Promise<PipelineWithVersions | null> {
  const [row] = await db
    .select()
    .from(pipelines)
    .where(and(eq(pipelines.tenantId, tenantId), eq(pipelines.id, pipelineId)));
  return row === undefined ? null : toPipelineWithVersions(db, row);
}

export async function createPipeline(
  db: Database,
  tenantId: string,
  name: string,
): Promise<PipelineWithVersions> {
  const [row] = await db
    .insert(pipelines)
    .values({ tenantId, name, updatedAt: new Date() })
    .returning();
  if (row === undefined) throw new Error('pipeline insert failed');
  return toPipelineWithVersions(db, row);
}

export async function addPipelineVersion(
  db: Database,
  input: {
    tenantId: string;
    pipelineId: string;
    spec: Record<string, unknown>;
    status: 'draft' | 'validated';
    validationReport: Record<string, unknown>;
  },
): Promise<PipelineVersionRecord> {
  const [maxRow] = await db
    .select({ maxVersion: max(pipelineVersions.version) })
    .from(pipelineVersions)
    .where(eq(pipelineVersions.pipelineId, input.pipelineId));
  const nextVersion = (maxRow?.maxVersion ?? 0) + 1;
  const [row] = await db
    .insert(pipelineVersions)
    .values({
      tenantId: input.tenantId,
      pipelineId: input.pipelineId,
      version: nextVersion,
      apiVersion: 'map/v1',
      spec: input.spec,
      specHash: specHash(input.spec),
      status: input.status,
      validationReport: input.validationReport,
      updatedAt: new Date(),
    })
    .returning();
  if (row === undefined) throw new Error('pipeline version insert failed');
  return mapVersion(row);
}

export async function getPipelineVersion(
  db: Database,
  tenantId: string,
  pipelineId: string,
  version: number,
): Promise<PipelineVersionRecord | null> {
  const [row] = await db
    .select()
    .from(pipelineVersions)
    .where(
      and(
        eq(pipelineVersions.tenantId, tenantId),
        eq(pipelineVersions.pipelineId, pipelineId),
        eq(pipelineVersions.version, version),
      ),
    );
  return row === undefined ? null : mapVersion(row);
}

export async function publishPipelineVersion(
  db: Database,
  tenantId: string,
  pipelineId: string,
  version: number,
): Promise<PipelineWithVersions | null> {
  return db.transaction(async (tx) => {
    const [pipeline] = await tx
      .select()
      .from(pipelines)
      .where(and(eq(pipelines.tenantId, tenantId), eq(pipelines.id, pipelineId)));
    if (pipeline === undefined) return null;
    const [target] = await tx
      .select()
      .from(pipelineVersions)
      .where(
        and(
          eq(pipelineVersions.tenantId, tenantId),
          eq(pipelineVersions.pipelineId, pipelineId),
          eq(pipelineVersions.version, version),
        ),
      );
    if (target === undefined) return null;
    const now = new Date();
    await tx
      .update(pipelineVersions)
      .set({ status: 'archived', updatedAt: now })
      .where(
        and(eq(pipelineVersions.pipelineId, pipelineId), eq(pipelineVersions.status, 'published')),
      );
    await tx
      .update(pipelineVersions)
      .set({ status: 'published', publishedAt: now, updatedAt: now })
      .where(eq(pipelineVersions.id, target.id));
    const [updated] = await tx
      .update(pipelines)
      .set({ activeVersionId: target.id, updatedAt: now })
      .where(eq(pipelines.id, pipelineId))
      .returning();
    if (updated === undefined) return null;
    return toPipelineWithVersions(tx as unknown as Database, updated);
  });
}

export async function getActivePipelineVersion(
  db: Database,
  tenantId: string,
): Promise<PipelineVersionRecord | null> {
  const [row] = await db
    .select({ version: pipelineVersions })
    .from(pipelines)
    .innerJoin(pipelineVersions, eq(pipelines.activeVersionId, pipelineVersions.id))
    .where(and(eq(pipelines.tenantId, tenantId), eq(pipelineVersions.status, 'published')))
    .limit(1);
  return row === undefined ? null : mapVersion(row.version);
}

export type PipelineRunStatus = 'succeeded' | 'failed';
export type PipelineRunRecord = {
  id: string;
  tenantId: string;
  pipelineId: string | null;
  pipelineVersionId: string;
  sourceId: string | null;
  externalId: string;
  documentId: string | null;
  status: PipelineRunStatus;
  errorClass: string | null;
  errorMessage: string | null;
  parser: string | null;
  chunkCount: number;
  tokenCount: number;
  durationMs: number;
  startedAt: string;
  completedAt: string;
};

export type RecordPipelineRunInput = {
  tenantId: string;
  pipelineId?: string | null;
  pipelineVersionId: string;
  sourceId?: string | null;
  externalId: string;
  documentId?: string | null;
  status: PipelineRunStatus;
  errorClass?: string | null;
  errorMessage?: string | null;
  parser?: string | null;
  chunkCount: number;
  tokenCount: number;
  durationMs: number;
  startedAt: Date;
  completedAt?: Date;
};

function mapRun(row: typeof pipelineRuns.$inferSelect): PipelineRunRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    pipelineId: row.pipelineId,
    pipelineVersionId: row.pipelineVersionId,
    sourceId: row.sourceId,
    externalId: row.externalId,
    documentId: row.documentId,
    status: row.status as PipelineRunStatus,
    errorClass: row.errorClass,
    errorMessage: row.errorMessage,
    parser: row.parser,
    chunkCount: row.chunkCount,
    tokenCount: row.tokenCount,
    durationMs: row.durationMs,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt.toISOString(),
  };
}

export async function recordPipelineRun(
  db: Database,
  input: RecordPipelineRunInput,
): Promise<PipelineRunRecord> {
  const [row] = await db
    .insert(pipelineRuns)
    .values({
      tenantId: input.tenantId,
      pipelineId: input.pipelineId ?? null,
      pipelineVersionId: input.pipelineVersionId,
      sourceId: input.sourceId ?? null,
      externalId: input.externalId,
      documentId: input.documentId ?? null,
      status: input.status,
      errorClass: input.errorClass ?? null,
      errorMessage:
        input.errorMessage === undefined || input.errorMessage === null
          ? null
          : input.errorMessage.slice(0, 1000),
      parser: input.parser ?? null,
      chunkCount: input.chunkCount,
      tokenCount: input.tokenCount,
      durationMs: input.durationMs,
      startedAt: input.startedAt,
      completedAt: input.completedAt ?? new Date(),
    })
    .returning();
  if (row === undefined) throw new Error('pipeline run insert failed');
  return mapRun(row);
}

export async function listPipelineRuns(
  db: Database,
  tenantId: string,
  options: { pipelineId?: string; limit?: number } = {},
): Promise<PipelineRunRecord[]> {
  const conditions = [eq(pipelineRuns.tenantId, tenantId)];
  if (options.pipelineId !== undefined)
    conditions.push(eq(pipelineRuns.pipelineId, options.pipelineId));
  const rows = await db
    .select()
    .from(pipelineRuns)
    .where(and(...conditions))
    .orderBy(desc(pipelineRuns.completedAt))
    .limit(options.limit ?? 50);
  return rows.map(mapRun);
}

export function createDrizzlePipelineRepository(url: string = databaseUrl()): PipelineRepository {
  const withDb = async <T>(fn: (db: Database) => Promise<T>): Promise<T> => {
    const { db, close } = createDb(url);
    try {
      return await fn(db);
    } finally {
      await close();
    }
  };
  return {
    list: (tenantId) => withDb((db) => listPipelines(db, tenantId)),
    get: (tenantId, pipelineId) => withDb((db) => getPipeline(db, tenantId, pipelineId)),
    create: (tenantId, name) => withDb((db) => createPipeline(db, tenantId, name)),
    addVersion: (input) => withDb((db) => addPipelineVersion(db, input)),
    getVersion: (tenantId, pipelineId, version) =>
      withDb((db) => getPipelineVersion(db, tenantId, pipelineId, version)),
    publishVersion: (tenantId, pipelineId, version) =>
      withDb((db) => publishPipelineVersion(db, tenantId, pipelineId, version)),
    getActiveVersion: (tenantId) => withDb((db) => getActivePipelineVersion(db, tenantId)),
    listRuns: (tenantId, pipelineId, limit) =>
      withDb((db) => listPipelineRuns(db, tenantId, { pipelineId, limit })),
  };
}
