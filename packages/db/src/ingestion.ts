import { createHash } from 'node:crypto';
import type { AclSnapshot, DocumentRef } from '@map/connector-sdk';
import type { EmbeddedChunk, NormalizedDocument } from '@map/pipeline';
import { and, asc, eq, inArray, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { createDb, type Database, databaseUrl } from './client';
import {
  chunks,
  documents,
  documentVersions,
  indexGenerations,
  jobs,
  outboxEvents,
} from './schema';

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed' | 'dead_letter';
export type JobRecord = {
  id: string;
  tenantId: string;
  queue: string;
  jobType: string;
  payload: Record<string, unknown>;
  status: JobStatus;
  dedupeKey: string | null;
  attempts: number;
  maxAttempts: number;
  runAfter: string;
  lockedBy: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
};
type JobRow = typeof jobs.$inferSelect;
function mapJob(row: JobRow): JobRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    queue: row.queue,
    jobType: row.jobType,
    payload: row.payload,
    status: row.status as JobStatus,
    dedupeKey: row.dedupeKey,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    runAfter: row.runAfter.toISOString(),
    lockedBy: row.lockedBy,
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type EnqueueJobInput = {
  tenantId: string;
  queue: 'ingest' | 'evaluation' | 'maintenance';
  jobType: string;
  payload: Record<string, unknown>;
  dedupeKey?: string;
  maxAttempts?: number;
  runAfter?: Date;
};

export interface JobQueue {
  enqueue(input: EnqueueJobInput): Promise<JobRecord | null>;
  claimNext(workerId: string, queues: readonly string[], now?: Date): Promise<JobRecord | null>;
  heartbeat(jobId: string, workerId: string): Promise<void>;
  complete(jobId: string, workerId: string): Promise<JobRecord | null>;
  fail(
    jobId: string,
    workerId: string,
    error: string,
    retryDelayMs?: number,
    permanent?: boolean,
  ): Promise<JobRecord | null>;
  requeueStale(visibilityTimeoutMs: number): Promise<number>;
  list(tenantId: string, limit?: number): Promise<JobRecord[]>;
}

export async function enqueueJob(db: Database, input: EnqueueJobInput): Promise<JobRecord | null> {
  const now = new Date();
  const rows = await db
    .insert(jobs)
    .values({
      tenantId: input.tenantId,
      queue: input.queue,
      jobType: input.jobType,
      payload: input.payload,
      dedupeKey: input.dedupeKey ?? null,
      maxAttempts: input.maxAttempts ?? 3,
      runAfter: input.runAfter ?? now,
      status: 'queued',
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning();
  return rows[0] === undefined ? null : mapJob(rows[0]);
}

export async function claimNextJob(
  db: Database,
  workerId: string,
  queues: readonly string[],
  now: Date = new Date(),
): Promise<JobRecord | null> {
  return db.transaction(async (tx) => {
    const [candidate] = await tx
      .select()
      .from(jobs)
      .where(
        and(eq(jobs.status, 'queued'), inArray(jobs.queue, [...queues]), lte(jobs.runAfter, now)),
      )
      .orderBy(asc(jobs.createdAt), asc(jobs.id))
      .limit(1)
      .for('update', { skipLocked: true });
    if (candidate === undefined) return null;
    const [updated] = await tx
      .update(jobs)
      .set({
        status: 'running',
        lockedBy: workerId,
        lockedAt: now,
        heartbeatAt: now,
        attempts: candidate.attempts + 1,
        updatedAt: now,
      })
      .where(eq(jobs.id, candidate.id))
      .returning();
    return updated === undefined ? null : mapJob(updated);
  });
}

export async function heartbeatJob(db: Database, jobId: string, workerId: string): Promise<void> {
  await db
    .update(jobs)
    .set({ heartbeatAt: new Date(), updatedAt: new Date() })
    .where(and(eq(jobs.id, jobId), eq(jobs.lockedBy, workerId), eq(jobs.status, 'running')));
}

export async function completeJob(
  db: Database,
  jobId: string,
  workerId: string,
): Promise<JobRecord | null> {
  const [row] = await db
    .update(jobs)
    .set({ status: 'completed', lockedBy: null, updatedAt: new Date() })
    .where(and(eq(jobs.id, jobId), eq(jobs.lockedBy, workerId)))
    .returning();
  return row === undefined ? null : mapJob(row);
}

export async function failJob(
  db: Database,
  jobId: string,
  workerId: string,
  error: string,
  retryDelayMs = 1000,
  permanent = false,
): Promise<JobRecord | null> {
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId));
  if (job === undefined) return null;
  const exhausted = permanent || job.attempts >= job.maxAttempts;
  const delay = Math.max(retryDelayMs, 0);
  const [row] = await db
    .update(jobs)
    .set({
      status: exhausted ? 'dead_letter' : 'queued',
      lockedBy: null,
      lockedAt: null,
      heartbeatAt: null,
      lastError: error.slice(0, 1000),
      runAfter: new Date(Date.now() + delay),
      updatedAt: new Date(),
    })
    .where(and(eq(jobs.id, jobId), eq(jobs.lockedBy, workerId)))
    .returning();
  return row === undefined ? null : mapJob(row);
}

export async function requeueStaleJobs(db: Database, visibilityTimeoutMs: number): Promise<number> {
  const cutoff = new Date(Date.now() - visibilityTimeoutMs);
  const rows = await db
    .update(jobs)
    .set({
      status: 'queued',
      lockedBy: null,
      lockedAt: null,
      heartbeatAt: null,
      lastError: 'visibility_timeout',
      runAfter: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(eq(jobs.status, 'running'), or(lt(jobs.heartbeatAt, cutoff), isNull(jobs.heartbeatAt))),
    )
    .returning({ id: jobs.id });
  return rows.length;
}

export async function listJobs(db: Database, tenantId: string, limit = 50): Promise<JobRecord[]> {
  const rows = await db
    .select()
    .from(jobs)
    .where(eq(jobs.tenantId, tenantId))
    .orderBy(sql`${jobs.createdAt} desc`)
    .limit(limit);
  return rows.map(mapJob);
}

export function createDrizzleJobQueue(url: string = databaseUrl()): JobQueue {
  const withDb = async <T>(fn: (db: Database) => Promise<T>): Promise<T> => {
    const { db, close } = createDb(url);
    try {
      return await fn(db);
    } finally {
      await close();
    }
  };
  return {
    enqueue: (input) => withDb((db) => enqueueJob(db, input)),
    claimNext: (workerId, queues, now) => withDb((db) => claimNextJob(db, workerId, queues, now)),
    heartbeat: (jobId, workerId) => withDb((db) => heartbeatJob(db, jobId, workerId)),
    complete: (jobId, workerId) => withDb((db) => completeJob(db, jobId, workerId)),
    fail: (jobId, workerId, error, retryDelayMs, permanent) =>
      withDb((db) => failJob(db, jobId, workerId, error, retryDelayMs, permanent)),
    requeueStale: (visibilityTimeoutMs) =>
      withDb((db) => requeueStaleJobs(db, visibilityTimeoutMs)),
    list: (tenantId, limit) => withDb((db) => listJobs(db, tenantId, limit)),
  };
}

export type MappedAcl = {
  aclStatus: 'valid' | 'partial' | 'missing' | 'stale';
  aclVersion: string;
  allowedPrincipals: string[];
  deniedPrincipals: string[];
};

/** Fail-Closed-ACL-Mapping: partial/stale/unauflösbare Referenzen ⇒ keine erlaubten Principals. */
export function mapAclForIndex(snapshot: AclSnapshot): MappedAcl {
  const unresolved = snapshot.entries.some((entry) => entry.resolved === false);
  if (snapshot.status !== 'valid' || unresolved) {
    return {
      aclStatus: snapshot.status === 'valid' ? 'partial' : snapshot.status,
      aclVersion: snapshot.sourceAclVersion,
      allowedPrincipals: [],
      deniedPrincipals: [],
    };
  }
  return {
    aclStatus: 'valid',
    aclVersion: snapshot.sourceAclVersion,
    allowedPrincipals: [
      ...new Set(
        snapshot.entries
          .filter((entry) => entry.effect === 'allow')
          .map((entry) => entry.principalRef),
      ),
    ],
    deniedPrincipals: [
      ...new Set(
        snapshot.entries
          .filter((entry) => entry.effect === 'deny')
          .map((entry) => entry.principalRef),
      ),
    ],
  };
}

export const DEFAULT_INDEX_GENERATION = 'gen_h5_3_default';

export async function ensureIndexGeneration(
  db: Database,
  tenantId: string,
  generation: string = DEFAULT_INDEX_GENERATION,
): Promise<string> {
  await db
    .insert(indexGenerations)
    .values({ tenantId, generation, isActive: true })
    .onConflictDoNothing();
  return generation;
}

/** Setzt den aktiven Index-Generation-Pointer (Grundlage Rollback/Reindex). */
export async function activateIndexGeneration(
  db: Database,
  tenantId: string,
  generation: string,
): Promise<{ generation: string; isActive: boolean }> {
  return db.transaction(async (tx) => {
    await tx
      .insert(indexGenerations)
      .values({ tenantId, generation, isActive: true })
      .onConflictDoUpdate({
        target: [indexGenerations.tenantId, indexGenerations.generation],
        set: { isActive: true },
      });
    await tx
      .update(indexGenerations)
      .set({ isActive: false })
      .where(
        and(
          eq(indexGenerations.tenantId, tenantId),
          sql`${indexGenerations.generation} <> ${generation}`,
        ),
      );
    return { generation, isActive: true };
  });
}

export async function getActiveIndexGeneration(
  db: Database,
  tenantId: string,
): Promise<string | null> {
  const [row] = await db
    .select()
    .from(indexGenerations)
    .where(and(eq(indexGenerations.tenantId, tenantId), eq(indexGenerations.isActive, true)))
    .orderBy(sql`${indexGenerations.createdAt} desc`)
    .limit(1);
  return row?.generation ?? null;
}

export type PersistDocumentInput = {
  tenantId: string;
  sourceId: string;
  externalId: string;
  canonicalUri: string;
  title: string;
  mimeType: string;
  sourceModifiedAt: string;
  contentHash: string;
  sizeBytes: number;
  document: NormalizedDocument;
  chunks: readonly EmbeddedChunk[];
  acl: MappedAcl;
  indexGeneration?: string;
  pipelineVersionId: string;
  pipelineVersionLabel?: string;
};

export type PersistDocumentResult = {
  status: 'created' | 'updated' | 'unchanged' | 'acl_updated';
  documentId: string | null;
  version: number;
  chunkCount: number;
};

/** Schreibt Dokument, Version, Chunks und Outbox-Event transaktional und idempotent. */
export async function persistIngestedDocument(
  db: Database,
  input: PersistDocumentInput,
): Promise<PersistDocumentResult> {
  const generation = input.indexGeneration ?? (await ensureIndexGeneration(db, input.tenantId));
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.tenantId, input.tenantId),
          eq(documents.sourceId, input.sourceId),
          eq(documents.externalId, input.externalId),
        ),
      );
    if (
      existing !== undefined &&
      existing.status === 'active' &&
      existing.contentHash === input.contentHash
    ) {
      const existingChunks = await tx
        .select({
          aclStatus: chunks.aclStatus,
          aclVersion: chunks.aclVersion,
          allowedPrincipals: chunks.allowedPrincipals,
          deniedPrincipals: chunks.deniedPrincipals,
        })
        .from(chunks)
        .where(eq(chunks.documentId, existing.id));
      const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
        a.length === b.length &&
        [...a].sort().every((value, index) => value === [...b].sort()[index]);
      const aclUnchanged = existingChunks.every(
        (chunk) =>
          chunk.aclStatus === input.acl.aclStatus &&
          chunk.aclVersion === input.acl.aclVersion &&
          sameSet(chunk.allowedPrincipals, input.acl.allowedPrincipals) &&
          sameSet(chunk.deniedPrincipals, input.acl.deniedPrincipals),
      );
      if (existing.aclStatus === input.acl.aclStatus && aclUnchanged) {
        return {
          status: 'unchanged' as const,
          documentId: existing.id,
          version: existing.currentVersion,
          chunkCount: 0,
        };
      }
      // Inhalt unverändert, nur ACL geändert: Chunks/Vektoren nicht neu erzeugen.
      await tx
        .update(documents)
        .set({ aclStatus: input.acl.aclStatus, updatedAt: new Date() })
        .where(eq(documents.id, existing.id));
      await tx
        .update(chunks)
        .set({
          aclStatus: input.acl.aclStatus,
          aclVersion: input.acl.aclVersion,
          allowedPrincipals: input.acl.allowedPrincipals,
          deniedPrincipals: input.acl.deniedPrincipals,
        })
        .where(eq(chunks.documentId, existing.id));
      await tx.insert(outboxEvents).values({
        tenantId: input.tenantId,
        aggregateType: 'document',
        aggregateId: existing.id,
        eventType: 'acl.changed',
        payload: {
          documentId: existing.id,
          sourceId: input.sourceId,
          externalId: input.externalId,
          aclStatus: input.acl.aclStatus,
          aclVersion: input.acl.aclVersion,
        },
      });
      return {
        status: 'acl_updated' as const,
        documentId: existing.id,
        version: existing.currentVersion,
        chunkCount: 0,
      };
    }
    const version = (existing?.currentVersion ?? 0) + 1;
    let documentId: string;
    if (existing === undefined) {
      const [created] = await tx
        .insert(documents)
        .values({
          tenantId: input.tenantId,
          sourceId: input.sourceId,
          externalId: input.externalId,
          canonicalUri: input.canonicalUri,
          title: input.document.metadata.title ?? input.title,
          mimeType: input.mimeType,
          language:
            typeof input.document.metadata.language === 'string'
              ? input.document.metadata.language
              : null,
          docType:
            typeof input.document.metadata.docType === 'string'
              ? input.document.metadata.docType
              : null,
          currentVersion: version,
          contentHash: input.contentHash,
          sourceModifiedAt: new Date(input.sourceModifiedAt),
          aclStatus: input.acl.aclStatus,
          status: 'active',
          metadata: {
            ...input.document.metadata,
            parser: input.document.parser,
            warnings: input.document.warnings,
          },
          updatedAt: new Date(),
        })
        .returning();
      if (created === undefined) throw new Error('document insert failed');
      documentId = created.id;
    } else {
      documentId = existing.id;
      await tx
        .update(documents)
        .set({
          canonicalUri: input.canonicalUri,
          title: input.document.metadata.title ?? input.title,
          mimeType: input.mimeType,
          language:
            typeof input.document.metadata.language === 'string'
              ? input.document.metadata.language
              : null,
          docType:
            typeof input.document.metadata.docType === 'string'
              ? input.document.metadata.docType
              : null,
          currentVersion: version,
          contentHash: input.contentHash,
          sourceModifiedAt: new Date(input.sourceModifiedAt),
          aclStatus: input.acl.aclStatus,
          status: 'active',
          metadata: {
            ...input.document.metadata,
            parser: input.document.parser,
            warnings: input.document.warnings,
          },
          updatedAt: new Date(),
        })
        .where(eq(documents.id, existing.id));
      await tx.delete(chunks).where(eq(chunks.documentId, existing.id));
    }
    const [versionRow] = await tx
      .insert(documentVersions)
      .values({
        tenantId: input.tenantId,
        documentId,
        version,
        contentHash: input.contentHash,
        sizeBytes: input.sizeBytes,
        parserName: input.document.parser.name,
        parserVersion: input.document.parser.version,
        metadata: input.document.metadata,
      })
      .returning();
    if (versionRow === undefined) throw new Error('document version insert failed');
    if (input.chunks.length > 0) {
      await tx.insert(chunks).values(
        input.chunks.map((chunk) => ({
          id: chunk.chunkId,
          tenantId: input.tenantId,
          documentId,
          documentVersionId: versionRow.id,
          pipelineVersionId: input.pipelineVersionId,
          indexGeneration: generation,
          ordinal: chunk.ordinal,
          text: chunk.text,
          tokenCount: chunk.tokenCount,
          pageFrom: chunk.pageFrom,
          pageTo: chunk.pageTo,
          sectionPath: chunk.sectionPath,
          language:
            typeof input.document.metadata.language === 'string'
              ? input.document.metadata.language
              : null,
          metadata: chunk.metadata,
          aclStatus: input.acl.aclStatus,
          aclVersion: input.acl.aclVersion,
          allowedPrincipals: input.acl.allowedPrincipals,
          deniedPrincipals: input.acl.deniedPrincipals,
          isActive: true,
          embedding: chunk.embedding,
          embeddingModelId: chunk.embeddingModelId,
        })),
      );
    }
    await tx.insert(outboxEvents).values({
      tenantId: input.tenantId,
      aggregateType: 'document',
      aggregateId: documentId,
      eventType: 'document.indexed',
      payload: {
        documentId,
        sourceId: input.sourceId,
        externalId: input.externalId,
        version,
        chunkCount: input.chunks.length,
        contentHash: input.contentHash,
        pipelineVersionId: input.pipelineVersionId,
        indexGeneration: generation,
      },
    });
    return {
      status: existing === undefined ? ('created' as const) : ('updated' as const),
      documentId,
      version,
      chunkCount: input.chunks.length,
    };
  });
}

export async function deleteIngestedDocument(
  db: Database,
  input: { tenantId: string; sourceId: string; externalId: string },
): Promise<{ deleted: boolean; documentId: string | null; removedChunks: number }> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.tenantId, input.tenantId),
          eq(documents.sourceId, input.sourceId),
          eq(documents.externalId, input.externalId),
        ),
      );
    if (existing === undefined || existing.status === 'deleted') {
      return { deleted: false, documentId: existing?.id ?? null, removedChunks: 0 };
    }
    const removed = await tx
      .delete(chunks)
      .where(eq(chunks.documentId, existing.id))
      .returning({ id: chunks.id });
    await tx
      .update(documents)
      .set({ status: 'deleted', aclStatus: 'missing', updatedAt: new Date() })
      .where(eq(documents.id, existing.id));
    await tx.insert(outboxEvents).values({
      tenantId: input.tenantId,
      aggregateType: 'document',
      aggregateId: existing.id,
      eventType: 'document.deleted',
      payload: {
        documentId: existing.id,
        sourceId: input.sourceId,
        externalId: input.externalId,
        removedChunks: removed.length,
      },
    });
    return { deleted: true, documentId: existing.id, removedChunks: removed.length };
  });
}

export async function updateIngestedAcl(
  db: Database,
  input: { tenantId: string; sourceId: string; externalId: string; acl: MappedAcl },
): Promise<{ updated: boolean; documentId: string | null }> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(documents)
      .where(
        and(
          eq(documents.tenantId, input.tenantId),
          eq(documents.sourceId, input.sourceId),
          eq(documents.externalId, input.externalId),
        ),
      );
    if (existing === undefined || existing.status === 'deleted') {
      return { updated: false, documentId: existing?.id ?? null };
    }
    await tx
      .update(documents)
      .set({ aclStatus: input.acl.aclStatus, updatedAt: new Date() })
      .where(eq(documents.id, existing.id));
    await tx
      .update(chunks)
      .set({
        aclStatus: input.acl.aclStatus,
        aclVersion: input.acl.aclVersion,
        allowedPrincipals: input.acl.allowedPrincipals,
        deniedPrincipals: input.acl.deniedPrincipals,
      })
      .where(eq(chunks.documentId, existing.id));
    await tx.insert(outboxEvents).values({
      tenantId: input.tenantId,
      aggregateType: 'document',
      aggregateId: existing.id,
      eventType: 'acl.changed',
      payload: {
        documentId: existing.id,
        aclStatus: input.acl.aclStatus,
        aclVersion: input.acl.aclVersion,
      },
    });
    return { updated: true, documentId: existing.id };
  });
}

export function jobPayloadFromRef(input: {
  tenantId: string;
  sourceId: string;
  connectorType: string;
  config: Record<string, unknown>;
  ref: DocumentRef;
}): Record<string, unknown> {
  return { ...input };
}

/** Hilfsfunktion für Dedupe-Keys (Hash über stabile Event-Bestandteile). */
export function dedupeKeyForIngest(sourceId: string, ref: DocumentRef): string {
  const identity = ref.contentHash ?? ref.etag ?? ref.sourceModifiedAt;
  const hash = createHash('sha256')
    .update(`${ref.externalId}|${identity}`)
    .digest('hex')
    .slice(0, 24);
  return `ingest:${sourceId}:${hash}`;
}
