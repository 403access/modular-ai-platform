import {
  CreateBucketCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { createDb, databaseUrl, feedback as feedbackTable, queryLogs } from '@map/db';
import { expect, test } from '@playwright/test';
import { and, eq } from 'drizzle-orm';
import {
  CONTROL_API_URL,
  cleanupWorkspace,
  queryToken,
  S3_URL,
  seedWorkspace,
  WEB_URL,
  waitFor,
} from './helpers';

const workspaceSlugA = `e2e-query-a-${Date.now().toString(36)}`;
const workspaceSlugB = `e2e-query-b-${Date.now().toString(36)}`;
let workspaceA = '';
let workspaceB = '';
const bucket = `e2e-query-${Date.now().toString(36)}`;

const hostS3 = new S3Client({
  endpoint: S3_URL,
  region: 'eu-central-1',
  forcePathStyle: true,
  credentials: { accessKeyId: 'anonymous', secretAccessKey: 'anonymous' },
});

function queryUrl(path = ''): string {
  return `${WEB_URL}/api/v1/query${path}`;
}

const aliceToken = () =>
  queryToken({ tenantId: workspaceA, userId: 'user:alice', groups: ['group:legal'] });
const bobToken = () => queryToken({ tenantId: workspaceA, userId: 'user:bob', groups: [] });
const otherTenantToken = () =>
  queryToken({ tenantId: workspaceB, userId: 'user:other', groups: ['group:legal'] });

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test.describe('H5.4 hybrid index & query API against the Compose stack', () => {
  test.beforeAll(async ({ request }) => {
    const a = await seedWorkspace({ slug: workspaceSlugA, name: 'E2E Query Workspace A' });
    const b = await seedWorkspace({ slug: workspaceSlugB, name: 'E2E Query Workspace B' });
    workspaceA = a.id;
    workspaceB = b.id;

    await hostS3.send(new CreateBucketCommand({ Bucket: bucket }));
    await hostS3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: 'docs/contracts/rahmenvertrag.txt',
        Body: 'Die Haftung im Rahmenvertrag ist auf zwölf Monatsentgelte begrenzt. Der Rahmenvertrag verlängert sich um zwölf Monate.',
        ContentType: 'text/plain',
      }),
    );
    await hostS3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: 'docs/public/bekanntmachung.txt',
        Body: 'Öffentliche Bekanntmachung: Die Frist für die Angebotsabgabe endet am 15. März 2027.',
        ContentType: 'text/plain',
      }),
    );
    const createSource = await request.post(
      `${CONTROL_API_URL}/api/v1/workspaces/${workspaceA}/sources`,
      {
        data: {
          name: 'E2E Query S3 Source',
          connectorType: 's3',
          config: {
            endpoint: 'http://object-store:8333',
            region: 'eu-central-1',
            bucket,
            prefix: 'docs/',
            forcePathStyle: true,
            publicPrefixes: ['docs/public/'],
            defaultPrincipalRefs: ['group:legal'],
          },
        },
      },
    );
    expect(createSource.status()).toBe(201);
    const source = (await createSource.json()) as { id: string };
    const sync = await request.post(
      `${CONTROL_API_URL}/api/v1/workspaces/${workspaceA}/sources/${source.id}/sync`,
      { data: { mode: 'delta' } },
    );
    expect(sync.ok()).toBe(true);
    const { db, close } = createDb(databaseUrl());
    try {
      await waitFor(
        async () => {
          const rows = await db.execute(
            `select count(*)::int as count from chunks where tenant_id = '${workspaceA}' and is_active = true and acl_status = 'valid'`,
          );
          const count = Number((rows[0] as { count?: number } | undefined)?.count ?? 0);
          return count >= 2 ? count : null;
        },
        { label: 'query fixture ingestion into Postgres chunks' },
      );
    } finally {
      await close();
    }
  });

  test.afterAll(async () => {
    await hostS3
      .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/contracts/rahmenvertrag.txt' }))
      .catch(() => undefined);
    await hostS3
      .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/public/bekanntmachung.txt' }))
      .catch(() => undefined);
    await cleanupWorkspace(workspaceSlugA);
    await cleanupWorkspace(workspaceSlugB);
  });

  test('ingests ACL-scoped S3 documents and answers with validated citations, cache hits and query log', async ({
    request,
  }) => {
    const question = 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?';
    const response = await request.post(queryUrl(), {
      headers: { ...auth(aliceToken()), 'x-request-id': 'e2e-query-answer-1' },
      data: { query: question, answer_mode: 'cited' },
    });
    expect(response.status()).toBe(200);
    expect(response.headers()['x-request-id']).toBe('e2e-query-answer-1');
    const body = (await response.json()) as {
      id: string;
      status: string;
      answer: string;
      citations: Array<{
        index: number;
        chunk_id: string;
        document_id: string;
        title: string;
        source_type: string;
        page_from: number | null;
        section_path: string | null;
        score: number;
        uri: string | null;
      }>;
      status_detail: string | null;
      usage: {
        prompt_tokens: number;
        completion_tokens: number;
        embedding_tokens: number;
        cache_hits: { query_embedding: boolean; rerank: boolean };
      };
      trace_id: string;
    };
    expect(body.status).toBe('answered');
    expect(body.answer).toContain('[1]');
    expect(body.status_detail).toBeNull();
    expect(body.trace_id).toBe('e2e-query-answer-1');
    expect(body.citations.length).toBeGreaterThanOrEqual(1);
    expect(body.citations[0]).toMatchObject({
      index: 1,
      source_type: 's3',
      page_from: 1,
    });
    expect(body.citations[0]?.title.toLowerCase()).toContain('rahmenvertrag');
    expect(body.citations[0]?.score).toBeGreaterThan(0);
    expect(body.usage.prompt_tokens).toBeGreaterThan(0);
    expect(body.usage.completion_tokens).toBeGreaterThan(0);
    expect(body.usage.cache_hits.query_embedding).toBe(false);

    const { db, close } = createDb(databaseUrl());
    try {
      const [log] = await db
        .select()
        .from(queryLogs)
        .where(and(eq(queryLogs.tenantId, workspaceA), eq(queryLogs.id, body.id)));
      expect(log).toMatchObject({
        userId: 'user:alice',
        status: 'answered',
        answerMode: 'cited',
        traceId: 'e2e-query-answer-1',
      });
      expect(log?.citationIds).toEqual(body.citations.map((citation) => citation.chunk_id));
      expect(log?.queryHash).not.toContain('Haftung');
      expect(log?.retrieval).toMatchObject({
        indexGeneration: 'gen_h5_3_default',
        rerankUsed: true,
        rerankFallback: false,
      });
    } finally {
      await close();
    }

    const second = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: { query: question, answer_mode: 'cited' },
    });
    expect(second.ok()).toBe(true);
    const secondBody = (await second.json()) as typeof body;
    expect(secondBody.id).not.toBe(body.id);
    expect(secondBody.usage.cache_hits.query_embedding).toBe(true);

    const extractive = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: { query: question, answer_mode: 'extractive' },
    });
    const extractiveBody = (await extractive.json()) as typeof body & {
      usage: { model_route: string };
    };
    expect(extractiveBody.status).toBe('answered');
    expect(extractiveBody.answer).toContain('zwölf Monatsentgelte');
    expect(extractiveBody.usage.model_route).toBe('extractive');
  });

  test('enforces ACL separation for two principals, filters, denial and cross-tenant rules', async ({
    request,
  }) => {
    const question = 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?';
    const alice = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: { query: question },
    });
    const aliceBody = (await alice.json()) as {
      status: string;
      citations: Array<{ document_id: string }>;
    };
    expect(aliceBody.status).toBe('answered');

    const bob = await request.post(queryUrl(), {
      headers: auth(bobToken()),
      data: { query: question },
    });
    const bobBody = (await bob.json()) as {
      status: string;
      answer: string;
      citations: unknown[];
      status_detail: string | null;
    };
    expect(bobBody).toMatchObject({
      status: 'insufficient_evidence',
      citations: [],
      status_detail: 'insufficient_evidence',
    });
    expect(bobBody.answer).not.toContain('zwölf Monatsentgelte');

    const publicQuestion = await request.post(queryUrl(), {
      headers: auth(bobToken()),
      data: { query: 'Bis wann endet die Frist für die öffentliche Bekanntmachung?' },
    });
    const publicBody = (await publicQuestion.json()) as {
      status: string;
      citations: Array<{ title: string }>;
    };
    expect(publicBody.status).toBe('answered');
    expect(publicBody.citations[0]?.title).toContain('bekanntmachung');

    const unanswerable = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: { query: 'Wie hoch war der Umsatz des Unternehmens im Jahr 2019?' },
    });
    expect(await unanswerable.json()).toMatchObject({
      status: 'insufficient_evidence',
      citations: [],
    });

    for (const filters of [
      { languages: ['en'] },
      { doc_types: ['invoice'] },
      { source_ids: ['00000000-0000-4000-8000-000000000999'] },
      { modified_after: '2030-01-01T00:00:00.000Z' },
    ]) {
      const filtered = await request.post(queryUrl(), {
        headers: auth(aliceToken()),
        data: { query: question, filters },
      });
      expect(await filtered.json()).toMatchObject({ status: 'insufficient_evidence' });
    }
    const contractFilter = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: {
        query: question,
        filters: {
          languages: ['de'],
          doc_types: ['contract'],
          modified_after: '2020-01-01T00:00:00.000Z',
        },
      },
    });
    expect(await contractFilter.json()).toMatchObject({ status: 'answered' });

    const crossTenant = await request.post(queryUrl(), {
      headers: auth(otherTenantToken()),
      data: { query: question },
    });
    expect(await crossTenant.json()).toMatchObject({
      status: 'insufficient_evidence',
      citations: [],
    });

    // Cross-Tenant-/Workspace-Bindung und Feedback-Isolation werden abgewiesen.
    const wrongWorkspace = await request.post(queryUrl(), {
      headers: { ...auth(otherTenantToken()), 'X-Workspace-Id': workspaceA },
      data: { query: question },
    });
    expect(wrongWorkspace.status()).toBe(403);

    const firstQuery = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: { query: question },
    });
    const firstBody = (await firstQuery.json()) as { id: string };

    const foreignFeedback = await request.post(queryUrl(`/${firstBody.id}/feedback`), {
      headers: auth(otherTenantToken()),
      data: { rating: 'down' },
    });
    expect(foreignFeedback.status()).toBe(404);

    const otherUserFeedback = await request.post(queryUrl(`/${firstBody.id}/feedback`), {
      headers: auth(bobToken()),
      data: { rating: 'down' },
    });
    expect(otherUserFeedback.status()).toBe(404);

    const ownFeedback = await request.post(queryUrl(`/${firstBody.id}/feedback`), {
      headers: auth(aliceToken()),
      data: { rating: 'up', comment: 'E2E hilfreich' },
    });
    expect(ownFeedback.status()).toBe(200);
    expect(await ownFeedback.json()).toEqual({ accepted: true });
    const { db, close } = createDb(databaseUrl());
    try {
      const rows = await db
        .select()
        .from(feedbackTable)
        .where(
          and(eq(feedbackTable.tenantId, workspaceA), eq(feedbackTable.queryLogId, firstBody.id)),
        );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        userId: 'user:alice',
        rating: 'up',
        comment: 'E2E hilfreich',
      });
    } finally {
      await close();
    }
  });

  test('streams SSE with citations before tokens and done; refuses without tokens when evidence is missing', async ({
    request,
  }) => {
    const answered = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: {
        query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?',
        stream: true,
      },
    });
    expect(answered.status()).toBe(200);
    expect(answered.headers()['content-type']).toContain('text/event-stream');
    const text = await answered.text();
    const events = [...text.matchAll(/event: (\w+)\ndata: (.+)\n\n/g)].map((match) => ({
      event: match[1] ?? '',
      data: JSON.parse(match[2] ?? '{}') as Record<string, unknown>,
    }));
    expect(events[0]).toMatchObject({ event: 'status', data: { status: 'retrieving' } });
    const citationIndex = events.findIndex((entry) => entry.event === 'citations');
    const firstTokenIndex = events.findIndex((entry) => entry.event === 'token');
    expect(citationIndex).toBeGreaterThan(-1);
    expect(firstTokenIndex).toBeGreaterThan(citationIndex);
    expect(events.at(-1)?.event).toBe('done');
    expect(events.at(-1)?.data).toMatchObject({ status: 'answered' });
    const citationEvent = events[citationIndex];
    const citationData =
      citationEvent === undefined
        ? []
        : ((citationEvent.data as { citations?: unknown[] }).citations ?? []);
    expect(citationData.length).toBeGreaterThan(0);

    const insufficient = await request.post(queryUrl(), {
      headers: auth(bobToken()),
      data: {
        query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?',
        stream: true,
      },
    });
    expect(insufficient.status()).toBe(200);
    const insufficientText = await insufficient.text();
    expect(insufficientText).not.toContain('event: token');
    expect(insufficientText).toContain('event: citations');
    expect(insufficientText).toMatch(/event: done\ndata: .*"status":"insufficient_evidence"/);
  });

  test('rejects missing/invalid tokens, missing role and invalid query bodies', async ({
    request,
  }) => {
    const missing = await request.post(queryUrl(), { data: { query: 'Haftung?' } });
    expect(missing.status()).toBe(401);

    const invalid = await request.post(queryUrl(), {
      headers: { Authorization: 'Bearer not-a-jwt' },
      data: { query: 'Haftung?' },
    });
    expect(invalid.status()).toBe(401);

    const noRole = await request.post(queryUrl(), {
      headers: auth(
        queryToken({
          tenantId: workspaceA,
          userId: 'user:alice',
          groups: ['group:legal'],
          roles: ['other:role'],
        }),
      ),
      data: { query: 'Haftung?' },
    });
    expect(noRole.status()).toBe(403);

    const validation = await request.post(queryUrl(), {
      headers: auth(aliceToken()),
      data: { query: '' },
    });
    expect(validation.status()).toBe(400);
    const problem = (await validation.json()) as { type: string; errors: Array<{ field: string }> };
    expect(problem.type).toBe('https://errors.modular-ai-platform.eu/validation_error');
    expect(problem.errors[0]?.field).toBe('query');
  });
});
