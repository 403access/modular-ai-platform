import { describe, expect, test } from 'bun:test';
import { signServiceToken } from '@map/core';
import type { FeedbackRecord, QueryLogRecord, QueryRepository, RecordQueryLogInput } from '@map/db';
import { type IndexPoint, InMemoryIndexAdapter } from '@map/index-adapters';
import { createQueryApp } from '../src/app';
import { createMemoryCache, type QueryGateway } from '../src/service';

const SECRET = 'test-secret';
const TENANT = '00000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '00000000-0000-4000-8000-000000000002';
const GEN = 'gen_1';

type TokenInput = {
  sub?: string;
  tenantId?: string;
  groups?: string[];
  roles?: string[];
};

function token(input: TokenInput = {}): string {
  return signServiceToken(
    {
      sub: input.sub ?? 'user:alice',
      tenantId: input.tenantId ?? TENANT,
      groups: input.groups ?? ['group:legal'],
      roles: input.roles ?? ['query:read'],
      expiresInSeconds: 3600,
    },
    SECRET,
  );
}

function basePoint(
  overrides: Partial<IndexPoint> & Pick<IndexPoint, 'chunkId' | 'text'>,
): IndexPoint {
  return {
    tenantId: TENANT,
    documentId: 'doc_contract',
    documentVersion: 1,
    pipelineVersionId: 'plv_1',
    indexGeneration: GEN,
    ordinal: 0,
    tokenCount: 20,
    pageFrom: 4,
    pageTo: 4,
    sectionPath: '2.1 Haftung',
    language: 'de',
    sourceId: 'source-1',
    sourceType: 'smb',
    title: 'Rahmenvertrag 2026',
    canonicalUri: 'smb://fileserver/contracts/rahmenvertrag.pdf',
    sourceModifiedAt: '2026-11-03T09:12:00.000Z',
    docType: 'contract',
    metadata: { title: 'Rahmenvertrag 2026' },
    aclStatus: 'valid',
    aclVersion: 'acl-1',
    allowedPrincipals: ['group:legal', 'user:alice'],
    deniedPrincipals: [],
    embeddingModelId: 'mock-embed',
    embedding: [1, 0, 0, 0, 0, 0, 0, 0],
    ...overrides,
  };
}

function embedQuery(text: string): number[] {
  const lower = text.toLowerCase();
  if (/haftung|rahmenvertrag|monatsentgelt/.test(lower)) return [1, 0, 0, 0, 0, 0, 0, 0];
  if (/gehalt|hr|vertraulich/.test(lower)) return [0, 1, 0, 0, 0, 0, 0, 0];
  if (/ausschreibung|frist|angebot/.test(lower)) return [0, 0, 1, 0, 0, 0, 0, 0];
  if (/vermerk|vergleich|partner/.test(lower)) return [1, 0, 0, 0, 0, 0, 0, 0];
  if (/partialdokument|geheimnis/.test(lower)) return [0, 0, 0, 1, 0, 0, 0, 0];
  return [0, 0, 0, 0, 1, 0, 0, 0];
}

function words(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9äöü]+/u)
      .filter((word) => word.length >= 2),
  );
}

function overlapScore(query: string, document: string): number {
  const queryWords = words(query);
  if (queryWords.size === 0) return 0;
  const docWords = words(document);
  let matches = 0;
  for (const word of queryWords) if (docWords.has(word)) matches += 1;
  return matches / queryWords.size;
}

class FakeRepository implements QueryRepository {
  readonly logs = new Map<string, QueryLogRecord>();
  readonly feedback: FeedbackRecord[] = [];

  async activeIndexGeneration(tenantId: string): Promise<string | null> {
    return tenantId === TENANT || tenantId === OTHER_TENANT ? GEN : null;
  }

  async recordQueryLog(input: RecordQueryLogInput): Promise<QueryLogRecord> {
    const record: QueryLogRecord = {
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
      createdAt: new Date().toISOString(),
    };
    this.logs.set(input.id, record);
    return record;
  }

  async getQueryLog(tenantId: string, queryId: string): Promise<QueryLogRecord | null> {
    const log = this.logs.get(queryId);
    return log !== undefined && log.tenantId === tenantId ? log : null;
  }

  async createFeedback(input: {
    tenantId: string;
    queryLogId: string;
    userId: string;
    rating: 'up' | 'down';
    comment?: string;
  }): Promise<FeedbackRecord> {
    const record: FeedbackRecord = {
      id: `fb_${this.feedback.length + 1}`,
      ...input,
      comment: input.comment ?? null,
      createdAt: new Date().toISOString(),
    };
    this.feedback.push(record);
    return record;
  }

  async listFeedback(tenantId: string, queryId: string): Promise<FeedbackRecord[]> {
    return this.feedback.filter(
      (entry) => entry.tenantId === tenantId && entry.queryLogId === queryId,
    );
  }
}

type HarnessOptions = {
  chat?: QueryGateway['chat'];
  rerank?: QueryGateway['rerank'];
  embed?: QueryGateway['embed'];
};

async function setup(options: HarnessOptions = {}) {
  const adapter = new InMemoryIndexAdapter();
  await adapter.upsert([
    basePoint({
      chunkId: 'chk_contract',
      text: 'Die Haftung im Rahmenvertrag ist auf zwölf Monatsentgelte begrenzt.',
    }),
    basePoint({
      chunkId: 'chk_memo',
      text: 'Interner Vermerk: Vergleichsangebot über 250.000 EUR nur für Partner.',
      documentId: 'doc_memo',
      title: 'Rechtsnotiz',
      sourceId: 'source-2',
      sectionPath: 'Vermerk',
      allowedPrincipals: ['group:legal', 'user:partner'],
      deniedPrincipals: ['user:alice'],
    }),
    basePoint({
      chunkId: 'chk_partial',
      text: 'Partialdokument Geheimnis mit unvollständiger ACL.',
      documentId: 'doc_partial',
      sourceId: 'source-3',
      aclStatus: 'partial',
      allowedPrincipals: ['user:alice'],
      embedding: [0, 0, 0, 1, 0, 0, 0, 0],
    }),
    basePoint({
      chunkId: 'chk_hr',
      text: 'Gehaltsliste 2026: ausschließlich für HR vertraulich.',
      documentId: 'doc_hr',
      title: 'Gehaltsliste 2026',
      sourceId: 'source-4',
      sectionPath: 'HR',
      allowedPrincipals: ['group:hr'],
      embedding: [0, 1, 0, 0, 0, 0, 0, 0],
    }),
    basePoint({
      chunkId: 'chk_public',
      text: 'Öffentliche Ausschreibung: Frist zur Angebotsabgabe endet am 15. März 2027.',
      documentId: 'doc_public',
      title: 'Öffentliche Ausschreibung 2027',
      sourceId: 'source-5',
      sectionPath: 'Fristen',
      docType: 'tender',
      allowedPrincipals: ['everyone'],
      embedding: [0, 0, 1, 0, 0, 0, 0, 0],
    }),
    basePoint({
      chunkId: 'chk_other_tenant',
      text: 'Die Haftung im Rahmenvertrag ist auf zwölf Monatsentgelte begrenzt.',
      documentId: 'doc_other',
      tenantId: OTHER_TENANT,
      allowedPrincipals: ['everyone'],
    }),
  ]);

  const repository = new FakeRepository();
  const counts = { embed: 0, chat: 0, rerank: 0 };
  const gateway: QueryGateway = {
    async embed(input) {
      counts.embed += 1;
      if (options.embed !== undefined) return options.embed(input);
      return {
        embeddings: input.input.map((text) => embedQuery(text)),
        promptTokens: 7,
      };
    },
    async chat(input) {
      counts.chat += 1;
      if (options.chat !== undefined) return options.chat(input);
      const user = [...input.messages].reverse().find((message) => message.role === 'user');
      const match = /^\[1\]\s+(.+)$/m.exec(user?.content ?? '');
      return {
        content: `${match?.[1] ?? 'Antwort'} [1]`,
        model: 'mock-chat',
        usage: { promptTokens: 120, completionTokens: 25, totalTokens: 145 },
      };
    },
    async rerank(input) {
      counts.rerank += 1;
      if (options.rerank !== undefined) return options.rerank(input);
      return {
        results: input.documents
          .map((document, index) => ({
            index,
            relevanceScore: Number(overlapScore(input.query, document).toFixed(4)),
          }))
          .sort((a, b) => b.relevanceScore - a.relevanceScore),
      };
    },
  };
  const app = createQueryApp({
    version: '0.1.0',
    tokenSecret: SECRET,
    databaseCheck: async () => true,
    indexAdapter: adapter,
    gateway,
    queryRepository: repository,
    embeddingCache: createMemoryCache(),
    rerankCache: createMemoryCache(),
    defaultIndexGeneration: GEN,
    embeddingModel: 'mock-embed',
    chatModel: 'mock-chat',
    rerankModel: 'mock-rerank',
  });
  return { app, repository, counts, adapter };
}

const postJson = (body: unknown, headers: Record<string, string> = {}) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

const auth = (input: TokenInput = {}) => ({ Authorization: `Bearer ${token(input)}` });

describe('query-api H5.4', () => {
  test('health and query health report a ready pipeline', async () => {
    const { app } = await setup();
    const health = await app.request('/healthz');
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok', service: 'query-api', version: '0.1.0' });
    const queryHealth = await app.request('/api/v1/query/health');
    expect(await queryHealth.json()).toMatchObject({
      status: 'ok',
      service: 'query-api',
      pipelineReady: true,
    });
    const ready = await app.request('/readyz');
    expect(ready.status).toBe(200);
    const notReady = createQueryApp({ databaseCheck: async () => false }).request('/readyz');
    expect((await notReady).status).toBe(503);
  });

  test('enforces authentication, role query:read, workspace binding and request validation', async () => {
    const { app } = await setup();
    const missing = await app.request('/api/v1/query', postJson({ query: 'Haftung?' }));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toMatchObject({
      type: 'https://errors.modular-ai-platform.eu/unauthenticated',
    });

    const invalidToken = await app.request(
      '/api/v1/query',
      postJson({ query: 'Haftung?' }, { Authorization: 'Bearer not-a-jwt' }),
    );
    expect(invalidToken.status).toBe(401);

    const noRole = await app.request(
      '/api/v1/query',
      postJson({ query: 'Haftung?' }, auth({ roles: ['other:role'] })),
    );
    expect(noRole.status).toBe(403);

    const crossWorkspace = await app.request(
      '/api/v1/query',
      postJson({ query: 'Haftung?' }, { ...auth(), 'X-Workspace-Id': OTHER_TENANT }),
    );
    expect(crossWorkspace.status).toBe(403);

    const empty = await app.request('/api/v1/query', postJson({ query: '' }, auth()));
    expect(empty.status).toBe(400);
    const emptyBody = (await empty.json()) as { type: string; errors: Array<{ field: string }> };
    expect(emptyBody.type).toBe('https://errors.modular-ai-platform.eu/validation_error');
    expect(emptyBody.errors[0]?.field).toBe('query');

    const invalidJson = await app.request('/api/v1/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth() },
      body: '{not-json',
    });
    expect(invalidJson.status).toBe(400);
  });

  test('answers with validated citations, usage, query log and cache hits', async () => {
    const { app, repository, counts } = await setup();
    const response = await app.request(
      '/api/v1/query',
      postJson(
        { query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?', answer_mode: 'cited' },
        { ...auth(), 'x-request-id': 'trace-query-1' },
      ),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBe('trace-query-1');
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
        uri: string | null;
        source_modified_at: string | null;
      }>;
      status_detail: string | null;
      usage: {
        prompt_tokens: number;
        completion_tokens: number;
        embedding_tokens: number;
        model_route: string;
        cache_hits: { query_embedding: boolean; rerank: boolean };
      };
      trace_id: string;
    };
    expect(body.status).toBe('answered');
    expect(body.answer).toContain('[1]');
    expect(body.status_detail).toBeNull();
    expect(body.trace_id).toBe('trace-query-1');
    expect(body.citations).toHaveLength(1);
    expect(body.citations[0]).toMatchObject({
      index: 1,
      chunk_id: 'chk_contract',
      document_id: 'doc_contract',
      title: 'Rahmenvertrag 2026',
      source_type: 'smb',
      page_from: 4,
      section_path: '2.1 Haftung',
      uri: 'smb://fileserver/contracts/rahmenvertrag.pdf',
      source_modified_at: '2026-11-03T09:12:00.000Z',
    });
    expect(body.usage).toMatchObject({
      prompt_tokens: 120,
      completion_tokens: 25,
      embedding_tokens: 7,
      model_route: 'mock-chat',
      cache_hits: { query_embedding: false, rerank: false },
    });
    expect(repository.logs.size).toBe(1);
    const log = repository.logs.get(body.id);
    expect(log).toMatchObject({
      tenantId: TENANT,
      userId: 'user:alice',
      answerMode: 'cited',
      status: 'answered',
      traceId: 'trace-query-1',
      citationIds: ['chk_contract'],
    });
    expect(JSON.stringify(log)).not.toContain('Welche Haftung');
    expect(JSON.stringify(log)).not.toContain('zwölf Monatsentgelte');

    const second = await app.request(
      '/api/v1/query',
      postJson(
        { query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?', answer_mode: 'cited' },
        auth(),
      ),
    );
    const secondBody = (await second.json()) as typeof body;
    expect(secondBody.status).toBe('answered');
    expect(secondBody.id).not.toBe(body.id);
    expect(secondBody.usage.cache_hits).toEqual({ query_embedding: true, rerank: true });
    expect(counts.embed).toBe(1);
    expect(counts.rerank).toBe(1);
    expect(counts.chat).toBe(2);
  });

  test('enforces ACL fail-closed: different principals get different content and deny/partial win', async () => {
    const { app } = await setup();
    const question = 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?';
    const alice = await app.request('/api/v1/query', postJson({ query: question }, auth()));
    const aliceBody = (await alice.json()) as {
      status: string;
      citations: Array<{ chunk_id: string }>;
    };
    expect(aliceBody.status).toBe('answered');
    expect(aliceBody.citations.map((c) => c.chunk_id)).toEqual(['chk_contract']);

    const bob = await app.request(
      '/api/v1/query',
      postJson({ query: question }, auth({ sub: 'user:bob', groups: [] })),
    );
    const bobBody = (await bob.json()) as {
      status: string;
      answer: string;
      citations: Array<{ chunk_id: string }>;
      status_detail: string | null;
    };
    expect(bobBody).toMatchObject({
      status: 'insufficient_evidence',
      citations: [],
      status_detail: 'insufficient_evidence',
    });
    expect(bobBody.answer).toContain('keine ausreichende Grundlage');

    const publicQuery = await app.request(
      '/api/v1/query',
      postJson(
        { query: 'Bis wann läuft die Frist der öffentlichen Ausschreibung?' },
        auth({ sub: 'user:bob', groups: [] }),
      ),
    );
    const publicBody = (await publicQuery.json()) as {
      status: string;
      citations: Array<{ chunk_id: string }>;
    };
    expect(publicBody.status).toBe('answered');
    expect(publicBody.citations.map((c) => c.chunk_id)).toEqual(['chk_public']);

    // Explizites Deny gewinnt gegen Gruppen-Allow (alice ist in group:legal, aber denied).
    const denied = await app.request(
      '/api/v1/query',
      postJson({ query: 'Interner Vermerk Vergleichsangebot Partner' }, auth()),
    );
    const deniedBody = (await denied.json()) as { status: string; citations: unknown[] };
    expect(deniedBody.status).toBe('insufficient_evidence');
    expect(deniedBody.citations).toEqual([]);

    // HR-Gruppe darf die Gehaltsliste sehen, alice nicht.
    const hr = await app.request(
      '/api/v1/query',
      postJson(
        { query: 'Welche Gehaltsliste ist ausschließlich für HR vertraulich?' },
        auth({ sub: 'user:carol', groups: ['group:hr'] }),
      ),
    );
    const hrBody = (await hr.json()) as {
      status: string;
      citations: Array<{ chunk_id: string }>;
    };
    expect(hrBody.status).toBe('answered');
    expect(hrBody.citations.map((c) => c.chunk_id)).toEqual(['chk_hr']);

    // Partial-ACL wird niemals ausgeliefert, auch wenn der Nutzer erlaubt wäre.
    const partial = await app.request(
      '/api/v1/query',
      postJson({ query: 'Partialdokument Geheimnis' }, auth()),
    );
    const partialBody = (await partial.json()) as { status: string; citations: unknown[] };
    expect(partialBody.status).toBe('insufficient_evidence');
    expect(partialBody.citations).toEqual([]);

    // Cross-Tenant: gleicher Text in anderem Mandanten bleibt unsichtbar.
    const crossTenant = await app.request(
      '/api/v1/query',
      postJson(
        { query: question },
        auth({ sub: 'user:other', tenantId: OTHER_TENANT, groups: [] }),
      ),
    );
    const crossBody = (await crossTenant.json()) as {
      status: string;
      citations: Array<{ chunk_id: string }>;
    };
    expect(crossBody.status).toBe('answered');
    expect(crossBody.citations.map((citation) => citation.chunk_id)).toEqual(['chk_other_tenant']);
  });

  test('refuses unanswerable questions and blocks invalid or missing citations', async () => {
    const { app } = await setup();
    const unanswerable = await app.request(
      '/api/v1/query',
      postJson({ query: 'Wie hoch war der Umsatz 2019?' }, auth()),
    );
    const body = (await unanswerable.json()) as {
      status: string;
      citations: unknown[];
      answer: string;
    };
    expect(body.status).toBe('insufficient_evidence');
    expect(body.citations).toEqual([]);
    expect(body.answer).toContain('keine ausreichende Grundlage');

    const noCitation = await setup({
      chat: async () => ({
        content: 'Die Haftung ist begrenzt, aber ohne Quellenangabe.',
        model: 'fake',
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
      }),
    });
    const blocked = await noCitation.app.request(
      '/api/v1/query',
      postJson({ query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?' }, auth()),
    );
    expect(await blocked.json()).toMatchObject({
      status: 'blocked',
      status_detail: 'citation_validation_failed',
      citations: [],
    });

    const badMarker = await setup({
      chat: async () => ({
        content: 'Die Haftung ist begrenzt [9].',
        model: 'fake',
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
      }),
    });
    const blockedMarker = await badMarker.app.request(
      '/api/v1/query',
      postJson({ query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?' }, auth()),
    );
    expect(await blockedMarker.json()).toMatchObject({
      status: 'blocked',
      status_detail: 'citation_validation_failed',
    });

    const abstain = await setup({
      chat: async () => ({
        content: 'INSUFFICIENT_EVIDENCE',
        model: 'fake',
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
      }),
    });
    const abstainResponse = await abstain.app.request(
      '/api/v1/query',
      postJson({ query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?' }, auth()),
    );
    expect(await abstainResponse.json()).toMatchObject({
      status: 'insufficient_evidence',
      citations: [],
      status_detail: 'insufficient_evidence',
    });
  });

  test('extractive mode returns cited excerpts without calling the chat model', async () => {
    const { app, counts } = await setup();
    const response = await app.request(
      '/api/v1/query',
      postJson(
        {
          query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?',
          answer_mode: 'extractive',
        },
        auth(),
      ),
    );
    const body = (await response.json()) as {
      status: string;
      answer: string;
      citations: Array<{ index: number; chunk_id: string }>;
      usage: { model_route: string; completion_tokens: number };
    };
    expect(body.status).toBe('answered');
    expect(body.answer).toContain('zwölf Monatsentgelte begrenzt.');
    expect(body.answer).toContain('[1]');
    expect(body.citations[0]?.chunk_id).toBe('chk_contract');
    expect(body.usage.model_route).toBe('extractive');
    expect(body.usage.completion_tokens).toBe(0);
    expect(counts.chat).toBe(0);
  });

  test('applies optional filters (source, language, doc type, modified_after)', async () => {
    const { app } = await setup();
    const question = 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?';
    for (const filters of [
      { source_ids: ['source-5'] },
      { languages: ['en'] },
      { doc_types: ['invoice'] },
      { modified_after: '2027-01-01T00:00:00.000Z' },
    ]) {
      const response = await app.request(
        '/api/v1/query',
        postJson({ query: question, filters }, auth()),
      );
      const body = (await response.json()) as { status: string; citations: unknown[] };
      expect(body.status).toBe('insufficient_evidence');
      expect(body.citations).toEqual([]);
    }
    const allowed = await app.request(
      '/api/v1/query',
      postJson(
        {
          query: question,
          filters: {
            source_ids: ['source-1'],
            languages: ['de'],
            doc_types: ['contract'],
            modified_after: '2026-01-01T00:00:00.000Z',
          },
        },
        auth(),
      ),
    );
    expect(await allowed.json()).toMatchObject({ status: 'answered' });
  });

  test('streams SSE with citations before the first token and a final done event', async () => {
    const { app } = await setup();
    const response = await app.request(
      '/api/v1/query',
      postJson(
        { query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?', stream: true },
        auth(),
      ),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    const text = await response.text();
    const events = [...text.matchAll(/event: (\w+)\ndata: (.+)\n\n/g)].map((match) => ({
      event: match[1],
      data: JSON.parse(match[2] ?? '{}') as Record<string, unknown>,
    }));
    expect(events[0]).toMatchObject({ event: 'status', data: { status: 'retrieving' } });
    const citationIndex = events.findIndex((entry) => entry.event === 'citations');
    const tokenIndex = events.findIndex((entry) => entry.event === 'token');
    expect(citationIndex).toBeGreaterThan(-1);
    expect(tokenIndex).toBeGreaterThan(citationIndex);
    expect(events.filter((entry) => entry.event === 'token').length).toBeGreaterThan(0);
    expect(events.at(-1)?.event).toBe('done');
    expect(events.at(-1)?.data).toMatchObject({ status: 'answered' });
    const citationEvent = events[citationIndex];
    const citationData =
      citationEvent === undefined
        ? []
        : ((citationEvent.data as { citations?: unknown[] }).citations ?? []);
    expect(citationData.length).toBeGreaterThan(0);

    const insufficient = await app.request(
      '/api/v1/query',
      postJson(
        { query: 'Wie hoch war der Umsatz 2019?', stream: true },
        auth({ sub: 'user:bob', groups: [] }),
      ),
    );
    const insufficientText = await insufficient.text();
    expect(insufficientText).not.toContain('event: token');
    expect(insufficientText).toContain('event: citations');
    expect(insufficientText).toMatch(/event: done\ndata: .*"status":"insufficient_evidence"/);
  });

  test('persists feedback for own queries and hides foreign or cross-tenant queries', async () => {
    const { app, repository } = await setup();
    const query = await app.request(
      '/api/v1/query',
      postJson({ query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?' }, auth()),
    );
    const queryBody = (await query.json()) as { id: string };

    const own = await app.request(
      `/api/v1/query/${queryBody.id}/feedback`,
      postJson({ rating: 'up', comment: 'hilfreich' }, auth()),
    );
    expect(own.status).toBe(200);
    expect(await own.json()).toEqual({ accepted: true });
    expect(repository.feedback).toHaveLength(1);
    expect(repository.feedback[0]).toMatchObject({
      queryLogId: queryBody.id,
      userId: 'user:alice',
      rating: 'up',
      comment: 'hilfreich',
    });

    const invalid = await app.request(
      `/api/v1/query/${queryBody.id}/feedback`,
      postJson({ rating: 'meh' }, auth()),
    );
    expect(invalid.status).toBe(400);

    const otherUser = await app.request(
      `/api/v1/query/${queryBody.id}/feedback`,
      postJson({ rating: 'down' }, auth({ sub: 'user:bob', groups: [] })),
    );
    expect(otherUser.status).toBe(404);

    const otherTenant = await app.request(
      `/api/v1/query/${queryBody.id}/feedback`,
      postJson({ rating: 'down' }, auth({ sub: 'user:other', tenantId: OTHER_TENANT, groups: [] })),
    );
    expect(otherTenant.status).toBe(404);

    const unknown = await app.request(
      '/api/v1/query/qry_unknown/feedback',
      postJson({ rating: 'up' }, auth()),
    );
    expect(unknown.status).toBe(404);

    const unauthenticated = await app.request(
      `/api/v1/query/${queryBody.id}/feedback`,
      postJson({ rating: 'up' }),
    );
    expect(unauthenticated.status).toBe(401);
  });

  test('returns status error when the chat gateway fails and falls back when rerank fails', async () => {
    const chatFailure = await setup({
      chat: async () => {
        throw new Error('gateway unavailable');
      },
    });
    const errorResponse = await chatFailure.app.request(
      '/api/v1/query',
      postJson({ query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?' }, auth()),
    );
    expect(await errorResponse.json()).toMatchObject({
      status: 'error',
      status_detail: 'gateway_error',
      citations: [],
      answer: '',
    });

    const rerankFailure = await setup({
      rerank: async () => {
        throw new Error('rerank unavailable');
      },
    });
    const fallbackResponse = await rerankFailure.app.request(
      '/api/v1/query',
      postJson({ query: 'Welche Haftung ist auf zwölf Monatsentgelte begrenzt?' }, auth()),
    );
    const fallbackBody = (await fallbackResponse.json()) as { status: string };
    expect(fallbackBody.status).toBe('answered');
    const log = [...rerankFailure.repository.logs.values()][0];
    expect(log?.retrieval).toMatchObject({ rerankFallback: true, rerankUsed: false });
  });

  test('unknown routes return 404 problem details', async () => {
    const { app } = await setup();
    const response = await app.request('/nope');
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ status: 404 });
  });
});
