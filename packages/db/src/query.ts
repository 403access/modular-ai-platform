import { and, desc, eq } from 'drizzle-orm';
import { createDb, type Database, databaseUrl } from './client';
import { getActiveIndexGeneration } from './ingestion';
import { feedback, queryLogs } from './schema';

export type QueryLogStatus = 'answered' | 'insufficient_evidence' | 'blocked' | 'error';

export type QueryLogRecord = {
  id: string;
  tenantId: string;
  userId: string;
  queryHash: string;
  queryType: string | null;
  filters: Record<string, unknown>;
  answerMode: string;
  status: QueryLogStatus;
  statusDetail: string | null;
  latencyMs: number;
  tokenUsage: Record<string, unknown>;
  modelRoute: string;
  citationIds: string[];
  retrieval: Record<string, unknown>;
  traceId: string;
  createdAt: string;
};

export type RecordQueryLogInput = {
  id: string;
  tenantId: string;
  userId: string;
  queryHash: string;
  queryType?: string | null;
  filters: Record<string, unknown>;
  answerMode: string;
  status: QueryLogStatus;
  statusDetail?: string | null;
  latencyMs: number;
  tokenUsage: Record<string, unknown>;
  modelRoute: string;
  citationIds: readonly string[];
  retrieval: Record<string, unknown>;
  traceId: string;
};

export type FeedbackRecord = {
  id: string;
  tenantId: string;
  queryLogId: string;
  userId: string;
  rating: string;
  comment: string | null;
  createdAt: string;
};

function mapQueryLog(row: typeof queryLogs.$inferSelect): QueryLogRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    userId: row.userId,
    queryHash: row.queryHash,
    queryType: row.queryType,
    filters: row.filters,
    answerMode: row.answerMode,
    status: row.status as QueryLogStatus,
    statusDetail: row.statusDetail,
    latencyMs: row.latencyMs,
    tokenUsage: row.tokenUsage,
    modelRoute: row.modelRoute,
    citationIds: row.citationIds,
    retrieval: row.retrieval,
    traceId: row.traceId,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapFeedback(row: typeof feedback.$inferSelect): FeedbackRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    queryLogId: row.queryLogId,
    userId: row.userId,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function recordQueryLog(
  db: Database,
  input: RecordQueryLogInput,
): Promise<QueryLogRecord> {
  const [row] = await db
    .insert(queryLogs)
    .values({
      id: input.id,
      tenantId: input.tenantId,
      userId: input.userId,
      queryHash: input.queryHash,
      queryType: input.queryType ?? null,
      filters: input.filters,
      answerMode: input.answerMode,
      status: input.status,
      statusDetail: input.statusDetail ?? null,
      latencyMs: input.latencyMs,
      tokenUsage: input.tokenUsage,
      modelRoute: input.modelRoute,
      citationIds: [...input.citationIds],
      retrieval: input.retrieval,
      traceId: input.traceId,
    })
    .returning();
  if (row === undefined) throw new Error('query log insert failed');
  return mapQueryLog(row);
}

export async function getQueryLog(
  db: Database,
  tenantId: string,
  queryId: string,
): Promise<QueryLogRecord | null> {
  const [row] = await db
    .select()
    .from(queryLogs)
    .where(and(eq(queryLogs.tenantId, tenantId), eq(queryLogs.id, queryId)));
  return row === undefined ? null : mapQueryLog(row);
}

export async function createFeedbackRecord(
  db: Database,
  input: {
    tenantId: string;
    queryLogId: string;
    userId: string;
    rating: 'up' | 'down';
    comment?: string;
  },
): Promise<FeedbackRecord> {
  const [row] = await db
    .insert(feedback)
    .values({
      tenantId: input.tenantId,
      queryLogId: input.queryLogId,
      userId: input.userId,
      rating: input.rating,
      comment: input.comment ?? null,
    })
    .returning();
  if (row === undefined) throw new Error('feedback insert failed');
  return mapFeedback(row);
}

export async function listFeedbackForQuery(
  db: Database,
  tenantId: string,
  queryLogId: string,
): Promise<FeedbackRecord[]> {
  const rows = await db
    .select()
    .from(feedback)
    .where(and(eq(feedback.tenantId, tenantId), eq(feedback.queryLogId, queryLogId)))
    .orderBy(desc(feedback.createdAt));
  return rows.map(mapFeedback);
}

/** Lesezugriffe des Query-Pfads auf die Index-Generation (aktiver Pointer). */
export async function activeIndexGeneration(
  db: Database,
  tenantId: string,
): Promise<string | null> {
  return getActiveIndexGeneration(db, tenantId);
}

export interface QueryRepository {
  activeIndexGeneration(tenantId: string): Promise<string | null>;
  recordQueryLog(input: RecordQueryLogInput): Promise<QueryLogRecord>;
  getQueryLog(tenantId: string, queryId: string): Promise<QueryLogRecord | null>;
  createFeedback(input: {
    tenantId: string;
    queryLogId: string;
    userId: string;
    rating: 'up' | 'down';
    comment?: string;
  }): Promise<FeedbackRecord>;
  listFeedback(tenantId: string, queryId: string): Promise<FeedbackRecord[]>;
}

export function createDrizzleQueryRepository(url: string = databaseUrl()): QueryRepository {
  const withDb = async <T>(fn: (db: Database) => Promise<T>): Promise<T> => {
    const { db, close } = createDb(url);
    try {
      return await fn(db);
    } finally {
      await close();
    }
  };
  return {
    activeIndexGeneration: (tenantId) => withDb((db) => activeIndexGeneration(db, tenantId)),
    recordQueryLog: (input) => withDb((db) => recordQueryLog(db, input)),
    getQueryLog: (tenantId, queryId) => withDb((db) => getQueryLog(db, tenantId, queryId)),
    createFeedback: (input) => withDb((db) => createFeedbackRecord(db, input)),
    listFeedback: (tenantId, queryId) =>
      withDb((db) => listFeedbackForQuery(db, tenantId, queryId)),
  };
}
