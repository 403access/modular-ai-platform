import {
  CreateBucketCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { chunks, createDb, databaseUrl, documents, jobs, outboxEvents } from '@map/db';
import { expect, test } from '@playwright/test';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { CONTROL_API_URL, cleanupWorkspace, seedWorkspace, WEB_URL, waitFor } from './helpers';

const workspaceSlug = `e2e-connectors-${Date.now().toString(36)}`;
const workspaceName = 'E2E Connectors Workspace';
let workspaceId = '';

function sourcesUrl(path = ''): string {
  return `${CONTROL_API_URL}/api/v1/workspaces/${workspaceId}/sources${path}`;
}

test.describe('H5.2 connectors – API + real Web/S3 sources against the Compose stack', () => {
  test.beforeAll(async () => {
    const workspace = await seedWorkspace({ slug: workspaceSlug, name: workspaceName });
    workspaceId = workspace.id;
  });

  test.afterAll(async () => {
    await cleanupWorkspace(workspaceSlug);
  });

  test('S3 connector syncs a real SeaweedFS bucket via Control API: full, delta, delete, unchanged', async ({
    request,
  }) => {
    const bucket = `e2e-connectors-${Date.now().toString(36)}`;
    const { db, close } = createDb(databaseUrl());
    const hostS3 = new S3Client({
      endpoint: 'http://127.0.0.1:9000',
      region: 'eu-central-1',
      forcePathStyle: true,
      credentials: { accessKeyId: 'anonymous', secretAccessKey: 'anonymous' },
    });

    await hostS3.send(new CreateBucketCommand({ Bucket: bucket }));
    await hostS3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: 'docs/contracts/rahmenvertrag.txt',
        Body: 'Rahmenvertrag Version 1: Haftung begrenzt auf zwölf Monatsentgelte.',
        ContentType: 'text/plain',
      }),
    );
    await hostS3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: 'docs/public/notice.txt',
        Body: 'Öffentliche Bekanntmachung: Frist endet am 15. März 2027.',
        ContentType: 'text/plain',
      }),
    );

    try {
      const createSource = await request.post(sourcesUrl(), {
        data: {
          name: 'E2E S3 SeaweedFS',
          connectorType: 's3',
          config: {
            endpoint: 'http://object-store:8333',
            region: 'eu-central-1',
            bucket,
            prefix: 'docs/',
            forcePathStyle: true,
            publicPrefixes: ['docs/public/'],
            defaultPrincipalRefs: ['group:internal'],
          },
        },
      });
      expect(createSource.status()).toBe(201);
      const source = (await createSource.json()) as { id: string; hasCursor: boolean };
      expect(source.hasCursor).toBe(false);

      const health = await request.post(sourcesUrl(`/${source.id}/test`));
      expect(health.ok()).toBe(true);
      expect(await health.json()).toMatchObject({ ok: true, issues: [] });

      const ingestionState = async () => {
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
        const outbox = await db
          .select()
          .from(outboxEvents)
          .where(
            and(
              eq(outboxEvents.tenantId, workspaceId),
              eq(outboxEvents.eventType, 'document.indexed'),
            ),
          );
        return { docs, chunkRows, jobRows, outbox };
      };

      // 1) Voll-Sync: 2 Objekte, 2 gültige ACL-Snapshots; Worker ingestiert asynchron (H5.3).
      const firstSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
        data: { mode: 'delta' },
      });
      expect(firstSync.ok()).toBe(true);
      const run1 = (await firstSync.json()) as {
        id: string;
        status: string;
        counters: { upsert: number; deleted: number; skipped: number };
        aclCoverage: { valid: number; partial: number; missing: number; stale: number };
        finishedAt: string | null;
      };
      expect(run1).toMatchObject({
        status: 'completed',
        counters: { upsert: 2, deleted: 0, skipped: 0 },
        aclCoverage: { valid: 2, partial: 0, missing: 0, stale: 0 },
      });
      expect(run1.finishedAt).not.toBeNull();

      const startedAt = Date.now();
      const firstState = await waitFor(
        async () => {
          const state = await ingestionState();
          const active = state.docs.filter((doc) => doc.status === 'active');
          const completed = state.jobRows.filter((job) => job.status === 'completed');
          return active.length === 2 && state.chunkRows.length === 2 && completed.length === 2
            ? state
            : null;
        },
        { label: 'initial S3 ingestion by worker' },
      );
      expect(Date.now() - startedAt).toBeLessThan(60_000);
      expect(firstState.chunkRows.every((chunk) => chunk.aclStatus === 'valid')).toBe(true);
      const contractChunk = firstState.chunkRows.find((chunk) =>
        chunk.text.includes('Rahmenvertrag Version 1'),
      );
      expect(contractChunk?.allowedPrincipals).toEqual(['group:internal']);
      expect(contractChunk?.embeddingModelId).toBe('mock-embed');
      const noticeChunk = firstState.chunkRows.find((chunk) =>
        chunk.text.includes('Öffentliche Bekanntmachung'),
      );
      expect(noticeChunk?.allowedPrincipals).toEqual(['everyone']);
      const embeddingRows = await db
        .select({ dims: sql<number>`vector_dims(${chunks.embedding})` })
        .from(chunks)
        .where(
          and(
            eq(chunks.tenantId, workspaceId),
            inArray(
              chunks.documentId,
              firstState.docs.map((doc) => doc.id),
            ),
          ),
        );
      expect(embeddingRows.length).toBe(2);
      expect(embeddingRows.every((row) => Number(row.dims) === 1024)).toBe(true);
      const completedAfterFirst = firstState.jobRows.filter(
        (job) => job.status === 'completed',
      ).length;

      const fetchedRun = await request.get(
        `${CONTROL_API_URL}/api/v1/workspaces/${workspaceId}/sync-runs/${run1.id}`,
      );
      expect(fetchedRun.ok()).toBe(true);
      expect(await fetchedRun.json()).toMatchObject({ id: run1.id, status: 'completed' });

      // 2) Delta: eines geändert, eines neu, eines gelöscht.
      await hostS3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: 'docs/contracts/rahmenvertrag.txt',
          Body: 'Rahmenvertrag Version 2: Haftung begrenzt auf 24 Monatsentgelte.',
          ContentType: 'text/plain',
        }),
      );
      await hostS3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: 'docs/contracts/nachtrag.txt',
          Body: 'Nachtrag zum Rahmenvertrag: Laufzeit bis 31. Dezember 2028.',
          ContentType: 'text/plain',
        }),
      );
      await hostS3.send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/public/notice.txt' }));

      const secondSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
        data: { mode: 'delta' },
      });
      const run2 = (await secondSync.json()) as {
        counters: { upsert: number; deleted: number; skipped: number };
        aclCoverage: { valid: number; partial: number; missing: number; stale: number };
      };
      expect(run2).toMatchObject({
        counters: { upsert: 2, deleted: 1, skipped: 0 },
        aclCoverage: { valid: 2, partial: 0, missing: 0, stale: 0 },
      });

      const secondState = await waitFor(
        async () => {
          const state = await ingestionState();
          const activeIds = new Set(
            state.docs.filter((doc) => doc.status === 'active').map((doc) => doc.id),
          );
          const activeChunks = state.chunkRows.filter((chunk) => activeIds.has(chunk.documentId));
          const deleted = state.docs.filter((doc) => doc.status === 'deleted');
          const completed = state.jobRows.filter((job) => job.status === 'completed').length;
          return activeIds.size === 2 &&
            deleted.length === 1 &&
            activeChunks.length === 2 &&
            completed >= completedAfterFirst + 3
            ? state
            : null;
        },
        { label: 'delta S3 ingestion + deletion by worker' },
      );
      const activeAfterDelta = secondState.docs.filter((doc) => doc.status === 'active');
      const updatedContract = activeAfterDelta.find((doc) =>
        doc.externalId.endsWith('rahmenvertrag.txt'),
      );
      expect(updatedContract?.currentVersion).toBe(2);
      expect(
        secondState.chunkRows.some((chunk) => chunk.text.includes('Rahmenvertrag Version 2')),
      ).toBe(true);
      expect(
        secondState.chunkRows.some((chunk) => chunk.text.includes('Nachtrag zum Rahmenvertrag')),
      ).toBe(true);
      expect(
        secondState.docs.some(
          (doc) => doc.status === 'deleted' && doc.externalId.endsWith('notice.txt'),
        ),
      ).toBe(true);
      const completedBeforeUnchanged = secondState.jobRows.filter(
        (job) => job.status === 'completed',
      ).length;

      // 3) Unveränderter Delta-Lauf: keine Upserts/Deletes, keine neuen Jobs/Chunks.
      const thirdSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
        data: { mode: 'delta' },
      });
      const run3 = (await thirdSync.json()) as {
        counters: { upsert: number; deleted: number; skipped: number };
      };
      expect(run3.counters).toEqual({ upsert: 0, acl_changed: 0, deleted: 0, skipped: 0 });
      await new Promise((resolve) => setTimeout(resolve, 700));
      const afterThird = await ingestionState();
      expect(afterThird.chunkRows).toHaveLength(2);
      expect(afterThird.jobRows.filter((job) => job.status === 'completed').length).toBe(
        completedBeforeUnchanged,
      );
      expect(afterThird.outbox.length).toBeGreaterThanOrEqual(4);

      // Quellenliste zeigt persistierten Cursor; Sync-Historie enthält 3 Läufe.
      const sources = await request.get(sourcesUrl());
      const listed = (await sources.json()) as { items: Array<{ id: string; hasCursor: boolean }> };
      expect(listed.items.find((item) => item.id === source.id)?.hasCursor).toBe(true);
      const runs = await request.get(sourcesUrl(`/${source.id}/sync-runs`));
      expect(((await runs.json()) as { items: unknown[] }).items).toHaveLength(3);

      // Quelle löschen.
      const deletedSource = await request.delete(sourcesUrl(`/${source.id}`));
      expect(deletedSource.status()).toBe(204);
    } finally {
      await close();
      await hostS3
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/contracts/rahmenvertrag.txt' }))
        .catch(() => undefined);
      await hostS3
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/contracts/nachtrag.txt' }))
        .catch(() => undefined);
      await hostS3
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/public/notice.txt' }))
        .catch(() => undefined);
    }
  });

  test('Web connector crawls the static fixture site through Nginx, respects robots.txt and ACL coverage', async ({
    request,
  }) => {
    const { db, close } = createDb(databaseUrl());
    // Fixture-Seite ist über Nginx erreichbar und enthält index → page-a, page-b, secret (robots-disallowed).
    const fixture = await request.get(`${WEB_URL}/e2e-site/index.html`);
    expect(fixture.ok()).toBe(true);
    expect(await fixture.text()).toContain('Seite A');

    const createSource = await request.post(sourcesUrl(), {
      data: {
        name: 'E2E Web Fixture',
        connectorType: 'web',
        config: {
          seeds: ['http://web/e2e-site/index.html'],
          allowedHosts: ['web'],
          allowPrivateNetwork: true,
          respectRobotsTxt: true,
          maxPages: 20,
          maxDepth: 2,
        },
      },
    });
    expect(createSource.status()).toBe(201);
    const source = (await createSource.json()) as { id: string };

    const health = await request.post(sourcesUrl(`/${source.id}/test`));
    expect(health.ok()).toBe(true);
    expect(await health.json()).toMatchObject({ ok: true });

    const firstSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
      data: { mode: 'delta' },
    });
    expect(firstSync.ok()).toBe(true);
    const run1 = (await firstSync.json()) as {
      status: string;
      counters: { upsert: number; deleted: number; skipped: number };
      aclCoverage: { valid: number; partial: number };
    };
    expect(run1).toMatchObject({
      status: 'completed',
      counters: { upsert: 3, deleted: 0, skipped: 1 },
      aclCoverage: { valid: 3, partial: 0 },
    });

    const webState = async () => {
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
      return { docs, chunkRows, jobRows };
    };
    const ingested = await waitFor(
      async () => {
        const state = await webState();
        const active = state.docs.filter((doc) => doc.status === 'active');
        const completed = state.jobRows.filter((job) => job.status === 'completed');
        return active.length === 3 && state.chunkRows.length === 3 && completed.length === 3
          ? state
          : null;
      },
      { label: 'Web fixture ingestion by worker' },
    );
    expect(ingested.chunkRows.every((chunk) => chunk.aclStatus === 'valid')).toBe(true);
    expect(ingested.chunkRows.every((chunk) => chunk.allowedPrincipals.includes('everyone'))).toBe(
      true,
    );
    expect(ingested.chunkRows.every((chunk) => chunk.language === 'de')).toBe(true);
    expect(
      ingested.chunkRows.some((chunk) => chunk.text.includes('Haftung im Rahmenvertrag')),
    ).toBe(true);
    expect(
      ingested.docs.every(
        (doc) => doc.title.toLowerCase().includes('seite') || doc.title.includes('E2E'),
      ),
    ).toBe(true);
    expect(ingested.chunkRows.some((chunk) => chunk.text.includes('robots.txt'))).toBe(false);

    const secondSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
      data: { mode: 'delta' },
    });
    const run2 = (await secondSync.json()) as {
      counters: { upsert: number; deleted: number; skipped: number };
    };
    expect(run2.counters).toEqual({ upsert: 0, acl_changed: 0, deleted: 0, skipped: 1 });
    await new Promise((resolve) => setTimeout(resolve, 600));
    const afterSecond = await webState();
    expect(afterSecond.chunkRows).toHaveLength(3);
    expect(afterSecond.jobRows.filter((job) => job.status === 'completed')).toHaveLength(3);

    const deleteSource = await request.delete(sourcesUrl(`/${source.id}`));
    expect(deleteSource.status()).toBe(204);
    await close();
  });

  test('Pipeline API validates, publishes and dry-runs a map/v1 spec without index side effects', async ({
    request,
  }) => {
    const spec = {
      apiVersion: 'map/v1',
      kind: 'Pipeline',
      metadata: { name: 'e2e-pipeline' },
      spec: {
        source_ref: 'e2e-source',
        index_profile_ref: 'baseline-pg',
        acl_policy: { mode: 'inherit', fail_closed: true },
        nodes: [
          { id: 'parse', type: 'parser', needs: [], config: {} },
          { id: 'enrich', type: 'metadata_enricher', needs: ['parse'], config: {} },
          {
            id: 'chunk',
            type: 'chunker',
            needs: ['enrich'],
            config: { max_tokens: 400, overlap_tokens: 50 },
          },
          {
            id: 'embed',
            type: 'embedder',
            needs: ['chunk'],
            config: { model_ref: 'mock-embed', batch_size: 16 },
          },
          { id: 'index', type: 'index_writer', needs: ['embed'], config: {} },
        ],
      },
    };
    const base = `${WEB_URL}/api/v1/workspaces/${workspaceId}/pipelines`;
    const created = await request.post(base, { data: { name: 'e2e-pipeline' } });
    expect(created.status()).toBe(201);
    const pipeline = (await created.json()) as { id: string };
    const versionResponse = await request.post(`${base}/${pipeline.id}/versions`, {
      data: { spec },
    });
    expect(versionResponse.status()).toBe(201);
    const withVersion = (await versionResponse.json()) as {
      versions: Array<{ version: number; status: string }>;
    };
    expect(withVersion.versions[0]).toMatchObject({ version: 1, status: 'validated' });

    const validated = await request.post(`${base}/${pipeline.id}/versions/1/validate`);
    expect(validated.ok()).toBe(true);
    expect(await validated.json()).toMatchObject({
      ok: true,
      orderedNodeIds: ['parse', 'enrich', 'chunk', 'embed', 'index'],
    });

    const published = await request.post(`${base}/${pipeline.id}/versions/1/publish`);
    expect(published.ok()).toBe(true);
    expect(await published.json()).toMatchObject({ activeVersion: 1 });

    const html =
      '<html><head><title>Rahmenvertrag 2026</title></head><body><h1>Haftung</h1><p>Die Haftung ist auf zwölf Monatsentgelte begrenzt.</p></body></html>';
    const dryRun = await request.post(`${base}/dry-run`, {
      data: {
        documents: [
          {
            title: 'vertrag.html',
            mimeType: 'text/html',
            contentBase64: Buffer.from(html).toString('base64'),
          },
          {
            title: 'defekt.pdf',
            mimeType: 'application/pdf',
            contentBase64: Buffer.from('kein gueltiges pdf').toString('base64'),
          },
        ],
      },
    });
    expect(dryRun.ok()).toBe(true);
    const dryBody = (await dryRun.json()) as {
      documents: Array<{
        parser: string;
        docType: string;
        language: string;
        error: string | null;
        errorClass: string | null;
        chunks: Array<{ text: string; tokenCount: number; sectionPath: string | null }>;
      }>;
      tokenCount: number;
    };
    expect(dryBody.documents[0]).toMatchObject({
      parser: 'linkedom-html',
      docType: 'contract',
      language: 'de',
      error: null,
      errorClass: null,
    });
    expect(dryBody.documents[1]).toMatchObject({
      errorClass: 'parser_error',
      chunks: [],
    });
    expect(dryBody.documents[1]?.error).toContain('PDF could not be parsed');
    expect(dryBody.documents[0]?.chunks[0]?.sectionPath).toBe('Haftung');
    expect(dryBody.documents[0]?.chunks[0]?.text).toContain('zwölf Monatsentgelte');
    expect(dryBody.tokenCount).toBeGreaterThan(0);

    const invalidSpec = {
      ...spec,
      spec: {
        ...spec.spec,
        nodes: [{ id: 'parse', type: 'parser', needs: ['missing'], config: {} }],
      },
    };
    const invalid = await request.post(`${base}/${pipeline.id}/versions`, {
      data: { spec: invalidSpec },
    });
    expect(invalid.status()).toBe(400);

    // Nach Publish läuft Ingestion über die aktive Pipeline-Version; Runs-API reportet sie.
    const createSource = await request.post(sourcesUrl(), {
      data: {
        name: 'E2E Pipeline Active Source',
        connectorType: 'web',
        config: {
          seeds: ['http://web/e2e-site/page-b.html'],
          allowedHosts: ['web'],
          allowPrivateNetwork: true,
          maxPages: 1,
          maxDepth: 0,
        },
      },
    });
    expect(createSource.status()).toBe(201);
    const source = (await createSource.json()) as { id: string };
    const sync = await request.post(sourcesUrl(`/${source.id}/sync`), { data: { mode: 'delta' } });
    expect(sync.ok()).toBe(true);
    const runs = await waitFor(
      async () => {
        const response = await request.get(`${base}/${pipeline.id}/runs`);
        if (!response.ok()) return null;
        const body = (await response.json()) as {
          items: Array<{
            status: string;
            pipelineId: string | null;
            sourceId: string | null;
            parser: string | null;
            chunkCount: number;
            tokenCount: number;
            documentId: string | null;
          }>;
        };
        const sourceRuns = body.items.filter((item) => item.sourceId === source.id);
        return sourceRuns.length > 0 && sourceRuns.some((item) => item.status === 'succeeded')
          ? sourceRuns
          : null;
      },
      { label: 'pipeline runs after active ingestion' },
    );
    const succeededRun = runs.find((item) => item.status === 'succeeded');
    expect(succeededRun).toMatchObject({
      pipelineId: pipeline.id,
      status: 'succeeded',
      parser: 'linkedom-html',
    });
    expect(succeededRun?.chunkCount).toBeGreaterThanOrEqual(1);
    expect(succeededRun?.tokenCount).toBeGreaterThan(0);
    expect(succeededRun?.documentId).not.toBeNull();
    const deleteSource = await request.delete(sourcesUrl(`/${source.id}`));
    expect(deleteSource.status()).toBe(204);
  });
});
