import {
  activateIndexGeneration,
  chunks,
  claimNextJob,
  completeJob,
  createDb,
  databaseUrl,
  documents,
  enqueueJob,
  failJob,
  getActiveIndexGeneration,
  heartbeatJob,
  indexGenerations,
  jobs,
  outboxEvents,
  pipelineRuns,
  requeueStaleJobs,
} from '@map/db';
import { expect, test } from '@playwright/test';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { CONTROL_API_URL, cleanupWorkspace, seedWorkspace, waitFor } from './helpers';

const workspaceSlug = `e2e-pipeline-${Date.now().toString(36)}`;
const workspaceName = 'E2E Pipeline Workspace';
let workspaceId = '';

function sourcesUrl(path = ''): string {
  return `${CONTROL_API_URL}/api/v1/workspaces/${workspaceId}/sources${path}`;
}

test.describe('H5.3 ingestion & pipeline runner against the Compose stack', () => {
  test.beforeAll(async () => {
    const workspace = await seedWorkspace({ slug: workspaceSlug, name: workspaceName });
    workspaceId = workspace.id;
  });

  test.afterAll(async () => {
    await cleanupWorkspace(workspaceSlug);
  });

  test('durable Postgres queue: dedupe, SKIP LOCKED, retry/backoff, dead-letter, visibility timeout and index pointer', async () => {
    const { db, close } = createDb(databaseUrl());
    const createdJobIds: string[] = [];
    try {
      const dedupeKey = `e2e-dedupe-${Date.now()}`;
      const deduped = await enqueueJob(db, {
        tenantId: workspaceId,
        queue: 'maintenance',
        jobType: 'test.noop',
        payload: { marker: 'dedupe' },
        dedupeKey,
      });
      expect(deduped).not.toBeNull();
      if (deduped) createdJobIds.push(deduped.id);
      const duplicate = await enqueueJob(db, {
        tenantId: workspaceId,
        queue: 'maintenance',
        jobType: 'test.noop',
        payload: { marker: 'dedupe' },
        dedupeKey,
      });
      expect(duplicate).toBeNull();

      const evalJob1 = await enqueueJob(db, {
        tenantId: workspaceId,
        queue: 'evaluation',
        jobType: 'test.eval',
        payload: { n: 1 },
      });
      const evalJob2 = await enqueueJob(db, {
        tenantId: workspaceId,
        queue: 'evaluation',
        jobType: 'test.eval',
        payload: { n: 2 },
      });
      if (!evalJob1 || !evalJob2) throw new Error('evaluation jobs were not enqueued');
      createdJobIds.push(evalJob1.id, evalJob2.id);
      const [claimedA, claimedB] = await Promise.all([
        claimNextJob(db, 'e2e-worker-a', ['evaluation']),
        claimNextJob(db, 'e2e-worker-b', ['evaluation']),
      ]);
      expect(claimedA).not.toBeNull();
      expect(claimedB).not.toBeNull();
      expect(claimedA?.id).not.toBe(claimedB?.id);
      expect([claimedA?.id, claimedB?.id].sort()).toEqual([evalJob1.id, evalJob2.id].sort());

      const first = claimedA as NonNullable<typeof claimedA>;
      const second = claimedB as NonNullable<typeof claimedB>;
      expect(first.attempts).toBe(1);
      await heartbeatJob(db, first.id, 'e2e-worker-a');
      await completeJob(db, second.id, 'e2e-worker-b');

      // Retry mit Backoff: runAfter in der Zukunft ⇒ nicht sofort claimbar.
      const retried = await failJob(db, first.id, 'e2e-worker-a', 'transient', 60_000);
      expect(retried).toMatchObject({ status: 'queued', attempts: 1, lastError: 'transient' });
      expect(Date.parse(retried?.runAfter ?? '')).toBeGreaterThan(Date.now() + 30_000);
      expect(await claimNextJob(db, 'e2e-worker-a', ['evaluation'])).toBeNull();
      const due = await claimNextJob(
        db,
        'e2e-worker-a',
        ['evaluation'],
        new Date(Date.now() + 120_000),
      );
      expect(due?.id).toBe(first.id);
      expect(due?.attempts).toBe(2);
      await failJob(db, first.id, 'e2e-worker-a', 'transient-2', 0);
      const third = await claimNextJob(db, 'e2e-worker-a', ['evaluation']);
      expect(third?.attempts).toBe(3);
      const dead = await failJob(db, first.id, 'e2e-worker-a', 'exhausted', 0);
      expect(dead).toMatchObject({ status: 'dead_letter', attempts: 3 });

      const permanentJob = await enqueueJob(db, {
        tenantId: workspaceId,
        queue: 'ingest',
        jobType: 'test.permanent',
        payload: {},
      });
      if (!permanentJob) throw new Error('permanent job missing');
      createdJobIds.push(permanentJob.id);
      const claimedPermanent = await claimNextJob(db, 'e2e-worker-c', ['ingest']);
      expect(claimedPermanent?.id).toBe(permanentJob.id);
      const permanent = await failJob(
        db,
        permanentJob.id,
        'e2e-worker-c',
        'ParserError: bad',
        0,
        true,
      );
      expect(permanent).toMatchObject({ status: 'dead_letter', attempts: 1 });

      // Visibility Timeout: abgestürzter Worker (stale heartbeat) ⇒ Job wird wieder claimbar.
      const crashJob = await enqueueJob(db, {
        tenantId: workspaceId,
        queue: 'ingest',
        jobType: 'test.crash',
        payload: {},
      });
      if (!crashJob) throw new Error('crash job missing');
      createdJobIds.push(crashJob.id);
      const claimedCrash = await claimNextJob(db, 'e2e-dead-worker', ['ingest']);
      expect(claimedCrash?.id).toBe(crashJob.id);
      await db
        .update(jobs)
        .set({ heartbeatAt: new Date(Date.now() - 120_000) })
        .where(eq(jobs.id, crashJob.id));
      const requeued = await requeueStaleJobs(db, 60_000);
      expect(requeued).toBeGreaterThanOrEqual(1);
      const reclaimed = await claimNextJob(db, 'e2e-worker-d', ['ingest']);
      expect(reclaimed).toMatchObject({ id: crashJob.id, lockedBy: 'e2e-worker-d' });
      expect(reclaimed?.lastError).toBe('visibility_timeout');
      await completeJob(db, crashJob.id, 'e2e-worker-d');

      const genA = `e2e-gen-a-${Date.now()}`;
      const genB = `e2e-gen-b-${Date.now()}`;
      await activateIndexGeneration(db, workspaceId, genA);
      expect(await getActiveIndexGeneration(db, workspaceId)).toBe(genA);
      await activateIndexGeneration(db, workspaceId, genB);
      expect(await getActiveIndexGeneration(db, workspaceId)).toBe(genB);
      const generations = await db
        .select()
        .from(indexGenerations)
        .where(eq(indexGenerations.tenantId, workspaceId));
      expect(generations.find((row) => row.generation === genA)?.isActive).toBe(false);
      expect(generations.find((row) => row.generation === genB)?.isActive).toBe(true);
      await db
        .delete(indexGenerations)
        .where(
          and(
            eq(indexGenerations.tenantId, workspaceId),
            inArray(indexGenerations.generation, [genA, genB]),
          ),
        );
    } finally {
      if (createdJobIds.length > 0) {
        await db.delete(jobs).where(inArray(jobs.id, createdJobIds));
      }
      await close();
    }
  });

  test('parser error does not stop the run; report/error class correct; stale worker job recovers without duplicates', async ({
    request,
  }) => {
    const { db, close } = createDb(databaseUrl());
    try {
      const createSource = await request.post(sourcesUrl(), {
        data: {
          name: 'E2E Web Parser Errors',
          connectorType: 'web',
          config: {
            seeds: ['http://web/e2e-site/errors.html'],
            allowedHosts: ['web'],
            allowPrivateNetwork: true,
            respectRobotsTxt: true,
            maxPages: 5,
            maxDepth: 2,
          },
        },
      });
      expect(createSource.status()).toBe(201);
      const source = (await createSource.json()) as { id: string };

      const sync = await request.post(sourcesUrl(`/${source.id}/sync`), {
        data: { mode: 'delta' },
      });
      expect(sync.ok()).toBe(true);
      const run = (await sync.json()) as { counters: { upsert: number } };
      expect(run.counters.upsert).toBe(2);

      const state = async () => {
        const docs = await db
          .select()
          .from(documents)
          .where(and(eq(documents.tenantId, workspaceId), eq(documents.sourceId, source.id)));
        const docIds = docs.map((doc) => doc.id);
        const chunkRows =
          docIds.length === 0
            ? []
            : await db
                .select()
                .from(chunks)
                .where(and(eq(chunks.tenantId, workspaceId), inArray(chunks.documentId, docIds)));
        const jobRows = await db
          .select()
          .from(jobs)
          .where(
            and(eq(jobs.tenantId, workspaceId), sql`${jobs.payload}->>'sourceId' = ${source.id}`),
          );
        const runRows = await db
          .select()
          .from(pipelineRuns)
          .where(and(eq(pipelineRuns.tenantId, workspaceId), eq(pipelineRuns.sourceId, source.id)));
        const outboxRows = await db
          .select()
          .from(outboxEvents)
          .where(
            and(
              eq(outboxEvents.tenantId, workspaceId),
              eq(outboxEvents.eventType, 'document.indexed'),
            ),
          );
        return { docs, chunkRows, jobRows, runRows, outboxRows };
      };

      const result = await waitFor(
        async () => {
          const value = await state();
          const completed = value.jobRows.filter((job) => job.status === 'completed');
          const dead = value.jobRows.filter((job) => job.status === 'dead_letter');
          return completed.length === 1 && dead.length === 1 ? value : null;
        },
        { label: 'parser error job handling' },
      );
      const activeDocs = result.docs.filter((doc) => doc.status === 'active');
      expect(activeDocs).toHaveLength(1);
      expect(activeDocs[0]?.externalId).toContain('/e2e-site/errors.html');
      expect(result.docs.some((doc) => doc.externalId.includes('corrupt.pdf'))).toBe(false);
      expect(result.chunkRows).toHaveLength(1);
      expect(result.chunkRows[0]?.text).toContain('Rahmenvertrag');
      expect(result.chunkRows[0]?.searchVector).toBeTruthy();
      const ftsMatch = await db.execute(
        sql`select count(*)::int as count from chunks where document_id = ${activeDocs[0]?.id} and search_vector @@ plainto_tsquery('simple', 'Rahmenvertrag')`,
      );
      expect(
        Number((ftsMatch[0] as { count?: number } | undefined)?.count ?? 0),
      ).toBeGreaterThanOrEqual(1);

      const failedRun = result.runRows.find((runRow) => runRow.status === 'failed');
      expect(failedRun).toMatchObject({ errorClass: 'parser_error' });
      expect(failedRun?.errorMessage).toContain('pdf_parse_failed');
      const failedJob = result.jobRows.find((job) => job.status === 'dead_letter');
      expect(failedJob?.lastError).toContain('ParserError');
      expect(failedJob?.lastError).toContain('pdf_parse_failed');
      const succeededRun = result.runRows.find((runRow) => runRow.status === 'succeeded');
      expect(succeededRun).toMatchObject({ parser: 'linkedom-html' });
      expect(succeededRun?.chunkCount).toBeGreaterThanOrEqual(1);
      expect(succeededRun?.tokenCount).toBeGreaterThan(0);
      expect(result.outboxRows.length).toBeGreaterThanOrEqual(1);

      // Absturz mitten im Lauf simulieren: Job mit identischem Payload als stale "running" markieren.
      const goodJob = result.jobRows.find((job) => job.status === 'completed');
      if (!goodJob) throw new Error('completed job missing');
      const crashJob = await enqueueJob(db, {
        tenantId: workspaceId,
        queue: 'ingest',
        jobType: 'ingest.document',
        payload: goodJob.payload,
      });
      if (!crashJob) throw new Error('crash recovery job missing');
      const claimed = await claimNextJob(db, 'e2e-restart-dead', ['ingest']);
      expect(claimed?.id).toBe(crashJob.id);
      await db
        .update(jobs)
        .set({ heartbeatAt: new Date(Date.now() - 300_000) })
        .where(eq(jobs.id, crashJob.id));
      const recovered = await waitFor(
        async () => {
          const [row] = await db.select().from(jobs).where(eq(jobs.id, crashJob.id));
          return row?.status === 'completed' ? row : null;
        },
        { timeoutMs: 35_000, intervalMs: 500, label: 'stale job requeue + worker recovery' },
      );
      expect(recovered.lastError).toBe('visibility_timeout');
      const afterRecovery = await state();
      expect(afterRecovery.docs).toHaveLength(1);
      expect(afterRecovery.chunkRows).toHaveLength(1);
      expect(afterRecovery.docs[0]?.currentVersion).toBe(1);
      const embeddingRows = await db
        .select({ dims: sql<number>`vector_dims(${chunks.embedding})` })
        .from(chunks)
        .where(eq(chunks.documentId, activeDocs[0]?.id ?? ''));
      expect(embeddingRows).toHaveLength(1);
      expect(Number(embeddingRows[0]?.dims)).toBe(1024);
    } finally {
      await close();
    }
  });
});
