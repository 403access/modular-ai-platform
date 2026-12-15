import { describe, expect, test } from 'bun:test';
import {
  cosineSimilarity,
  hashRetrievalKey,
  hybridRetrieve,
  type IndexPoint,
  InMemoryIndexAdapter,
  type RerankGateway,
} from '../src';

function point(overrides: Partial<IndexPoint> & Pick<IndexPoint, 'chunkId' | 'text'>): IndexPoint {
  return {
    tenantId: 'tenant_demo',
    documentId: `doc_${overrides.chunkId}`,
    documentVersion: 1,
    pipelineVersionId: 'plv_1',
    indexGeneration: 'gen_1',
    ordinal: 0,
    tokenCount: 20,
    pageFrom: 1,
    pageTo: 1,
    sectionPath: null,
    language: 'de',
    sourceId: 'src_1',
    sourceType: 'smb',
    title: `Titel ${overrides.chunkId}`,
    canonicalUri: null,
    sourceModifiedAt: '2026-12-01T00:00:00.000Z',
    docType: 'contract',
    metadata: { title: `Titel ${overrides.chunkId}` },
    aclStatus: 'valid',
    aclVersion: '1',
    allowedPrincipals: ['user:alice'],
    deniedPrincipals: [],
    embeddingModelId: 'mock-embed',
    embedding: [1, 0, 0, 0],
    ...overrides,
  };
}

const request = (overrides: Record<string, unknown> = {}) => ({
  tenantId: 'tenant_demo',
  principalSet: new Set(['user:alice', 'everyone']),
  indexGeneration: 'gen_1',
  query: 'Haftung Rahmenvertrag',
  queryEmbedding: [1, 0, 0, 0],
  topK: 8,
  ...overrides,
});

describe('hybrid retrieval (H5.4)', () => {
  test('memory adapter combines dense and lexical channels with mandatory ACL and filters', async () => {
    const adapter = new InMemoryIndexAdapter();
    await adapter.upsert([
      point({
        chunkId: 'chk_alice',
        text: 'Die Haftung im Rahmenvertrag ist begrenzt.',
        embedding: [1, 0, 0, 0],
      }),
      point({
        chunkId: 'chk_bob',
        text: 'Die Haftung im Rahmenvertrag ist begrenzt.',
        embedding: [1, 0, 0, 0],
        allowedPrincipals: ['user:bob'],
      }),
      point({
        chunkId: 'chk_denied',
        text: 'Die Haftung im Rahmenvertrag ist begrenzt.',
        embedding: [1, 0, 0, 0],
        deniedPrincipals: ['user:alice'],
      }),
      point({
        chunkId: 'chk_other_lang',
        text: 'Die Haftung im Rahmenvertrag ist begrenzt.',
        embedding: [1, 0, 0, 0],
        language: 'en',
      }),
      point({
        chunkId: 'chk_other_type',
        text: 'Die Haftung im Rahmenvertrag ist begrenzt.',
        embedding: [1, 0, 0, 0],
        docType: 'invoice',
      }),
    ]);

    const dense = await adapter.searchDense(request());
    expect(dense[0]?.point.chunkId).toBe('chk_alice');
    expect(dense[0]?.score).toBeCloseTo(1, 5);
    expect(dense.some((entry) => entry.point.chunkId === 'chk_denied')).toBe(false);

    const lexical = await adapter.searchLexical(
      request({ languages: ['de'], docTypes: ['contract'] }),
    );
    expect(lexical.map((entry) => entry.point.chunkId)).toEqual(['chk_alice']);
    const future = await adapter.searchLexical(
      request({ modifiedAfter: '2027-01-01T00:00:00.000Z' }),
    );
    expect(future).toEqual([]);
  });

  test('hybridRetrieve applies RRF fusion, rerank order, fallback and token budget', async () => {
    const adapter = new InMemoryIndexAdapter();
    await adapter.upsert([
      point({
        chunkId: 'chk_a',
        text: 'Haftung Rahmenvertrag zwölf Monatsentgelte',
        embedding: [1, 0, 0, 0],
      }),
      point({
        chunkId: 'chk_b',
        text: 'Haftung Rahmenvertrag Zahlungsziel',
        embedding: [0.8, 0.2, 0, 0],
      }),
      point({ chunkId: 'chk_c', text: 'Umsatz 2019', embedding: [0, 0, 0, 1] }),
      point({
        chunkId: 'chk_big',
        text: 'Haftung Rahmenvertrag gross',
        embedding: [0.9, 0.1, 0, 0],
        tokenCount: 5000,
      }),
    ]);

    const rerankCalls: Array<{ query: string; documents: readonly string[] }> = [];
    const gateway: RerankGateway = {
      async rerank(input) {
        rerankCalls.push({ query: input.query, documents: input.documents });
        return {
          results: input.documents.map((_, index) => ({
            index,
            relevanceScore: index === 1 ? 0.95 : 0.4,
          })),
        };
      },
    };
    const result = await hybridRetrieve({
      adapter,
      request: request(),
      gateway,
      options: { limit: 2, tokenBudget: 200, minEvidenceScore: 0.15 },
    });
    expect(result.rerankUsed).toBe(true);
    expect(result.rerankFallback).toBe(false);
    expect(rerankCalls).toHaveLength(1);
    expect(result.selected.length).toBe(2);
    expect(result.selected[0]?.rerankScore).toBe(0.95);
    expect(result.selected.some((entry) => entry.point.chunkId === 'chk_big')).toBe(false);
    expect(result.selected.every((entry) => entry.score >= 0.15)).toBe(true);

    const fallback = await hybridRetrieve({
      adapter,
      request: request(),
      gateway: {
        async rerank() {
          throw new Error('gateway down');
        },
      },
    });
    expect(fallback.rerankFallback).toBe(true);
    expect(fallback.rerankUsed).toBe(false);
    expect(fallback.selected.length).toBeGreaterThan(0);
    expect(fallback.selected.every((entry) => entry.lexicalRank !== undefined)).toBe(true);

    const unrelated = await hybridRetrieve({
      adapter,
      request: request({ query: 'Umsatzentwicklung 2019', queryEmbedding: [0, 0, 0, 1] }),
      gateway: {
        async rerank() {
          return { results: [{ index: 0, relevanceScore: 0 }] };
        },
      },
    });
    expect(unrelated.selected).toEqual([]);
  });

  test('rerank cache avoids repeated gateway calls and cosine/hash helpers are deterministic', async () => {
    const adapter = new InMemoryIndexAdapter();
    await adapter.upsert([
      point({ chunkId: 'chk_a', text: 'Haftung Rahmenvertrag', embedding: [1, 0, 0, 0] }),
    ]);
    const cache = new Map<string, Array<{ index: number; relevanceScore: number }>>();
    let calls = 0;
    const gateway: RerankGateway = {
      async rerank() {
        calls += 1;
        return { results: [{ index: 0, relevanceScore: 0.9 }] };
      },
    };
    const options = {
      rerankCache: {
        get: (key: string) => cache.get(key) ?? null,
        set: (key: string, value: Array<{ index: number; relevanceScore: number }>) => {
          cache.set(key, value);
        },
      },
    };
    const first = await hybridRetrieve({ adapter, request: request(), gateway, options });
    const second = await hybridRetrieve({ adapter, request: request(), gateway, options });
    expect(calls).toBe(1);
    expect(first.rerankCacheHit).toBe(false);
    expect(second.rerankCacheHit).toBe(true);
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(hashRetrievalKey({ a: 1 })).toBe(hashRetrievalKey({ a: 1 }));
    expect(hashRetrievalKey({ a: 1 })).not.toBe(hashRetrievalKey({ a: 2 }));
  });
});
