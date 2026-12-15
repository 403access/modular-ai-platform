import { describe, expect, test } from 'bun:test';
import { type IndexPoint, InMemoryIndexAdapter } from '../src';

function point(overrides: Partial<IndexPoint> & Pick<IndexPoint, 'chunkId' | 'text'>): IndexPoint {
  return {
    tenantId: 'tenant_demo',
    documentId: `doc_${overrides.chunkId}`,
    documentVersion: 1,
    pipelineVersionId: 'plv_1',
    indexGeneration: 'gen_1',
    ordinal: 0,
    tokenCount: 10,
    pageFrom: 1,
    pageTo: 1,
    sectionPath: null,
    language: 'de',
    sourceId: 'src_smb',
    metadata: { title: 'Fixture' },
    aclStatus: 'valid',
    aclVersion: '1',
    allowedPrincipals: ['user:alice'],
    deniedPrincipals: [],
    embeddingModelId: 'mock-embed',
    ...overrides,
  };
}

describe('in-memory index adapter', () => {
  test('search enforces tenant, ACL, deny and generation filters', async () => {
    const adapter = new InMemoryIndexAdapter();
    await adapter.upsert([
      point({ chunkId: 'chk_alice', text: 'Haftung begrenzt auf zwölf Monatsentgelte' }),
      point({
        chunkId: 'chk_bob',
        text: 'Haftung begrenzt auf zwölf Monatsentgelte',
        allowedPrincipals: ['user:bob'],
      }),
      point({
        chunkId: 'chk_denied',
        text: 'Haftung begrenzt auf zwölf Monatsentgelte',
        allowedPrincipals: ['user:alice'],
        deniedPrincipals: ['user:alice'],
      }),
      point({
        chunkId: 'chk_partial',
        text: 'Haftung begrenzt auf zwölf Monatsentgelte',
        aclStatus: 'partial',
      }),
      point({
        chunkId: 'chk_old_gen',
        text: 'Haftung begrenzt auf zwölf Monatsentgelte',
        indexGeneration: 'gen_old',
      }),
    ]);

    const results = await adapter.search({
      tenantId: 'tenant_demo',
      principalSet: new Set(['user:alice']),
      indexGeneration: 'gen_1',
      query: 'Haftung Monatsentgelte',
      topK: 10,
    });
    expect(results.map((result) => result.point.chunkId)).toEqual(['chk_alice']);

    await adapter.delete('tenant_demo', 'gen_1', ['chk_alice']);
    const afterDelete = await adapter.search({
      tenantId: 'tenant_demo',
      principalSet: new Set(['user:alice']),
      indexGeneration: 'gen_1',
      query: 'Haftung Monatsentgelte',
      topK: 10,
    });
    expect(afterDelete).toEqual([]);
  });
});
