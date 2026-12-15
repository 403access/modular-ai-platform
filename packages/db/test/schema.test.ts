import { describe, expect, test } from 'bun:test';
import { getTableColumns, getTableName } from 'drizzle-orm';
import {
  chunks,
  DEFAULT_DATABASE_URL,
  databaseUrl,
  dedupeKeyForIngest,
  documents,
  feedback,
  indexGenerations,
  jobs,
  mapAclForIndex,
  outboxEvents,
  pipelineRuns,
  pipelines,
  pipelineVersions,
  queryLogs,
  tenants,
  toWorkspaceRecord,
} from '../src';

describe('database schema baseline', () => {
  test('tenants table exposes tenant/workspace fields', () => {
    expect(getTableName(tenants)).toBe('tenants');
    const columns = getTableColumns(tenants);
    expect(Object.keys(columns).sort()).toEqual([
      'createdAt',
      'edition',
      'id',
      'name',
      'settings',
      'slug',
      'updatedAt',
    ]);
  });

  test('databaseUrl falls back to local development default', () => {
    expect(databaseUrl({})).toBe(DEFAULT_DATABASE_URL);
    expect(databaseUrl({ DATABASE_URL: 'postgres://u:p@db:5432/x' })).toBe(
      'postgres://u:p@db:5432/x',
    );
  });

  test('maps Drizzle tenant rows to API workspace records', () => {
    const createdAt = new Date('2026-12-15T10:00:00.000Z');
    const record = toWorkspaceRecord({
      id: '00000000-0000-4000-8000-000000000001',
      slug: 'demo',
      name: 'Demo Workspace',
      edition: 'community',
      settings: {},
      createdAt,
      updatedAt: createdAt,
    });
    expect(record).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      slug: 'demo',
      name: 'Demo Workspace',
      edition: 'community',
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    });
  });
});

describe('H5.3 ingestion schema and ACL/queue helpers', () => {
  test('registers jobs, outbox, documents, chunks and pipeline tables/columns', () => {
    expect(getTableName(jobs)).toBe('jobs');
    expect(getTableName(outboxEvents)).toBe('outbox_events');
    expect(getTableName(documents)).toBe('documents');
    expect(getTableName(chunks)).toBe('chunks');
    expect(getTableName(pipelineRuns)).toBe('pipeline_runs');
    expect(getTableName(pipelines)).toBe('pipelines');
    expect(getTableName(pipelineVersions)).toBe('pipeline_versions');
    expect(getTableName(indexGenerations)).toBe('index_generations');
    expect(getTableName(queryLogs)).toBe('query_log');
    expect(getTableName(feedback)).toBe('feedback');
    expect(Object.keys(getTableColumns(jobs))).toEqual(
      expect.arrayContaining([
        'id',
        'tenantId',
        'queue',
        'jobType',
        'payload',
        'status',
        'dedupeKey',
        'attempts',
        'maxAttempts',
        'runAfter',
        'lockedBy',
        'heartbeatAt',
        'lastError',
      ]),
    );
    expect(Object.keys(getTableColumns(chunks))).toEqual(
      expect.arrayContaining([
        'id',
        'tenantId',
        'documentId',
        'pipelineVersionId',
        'indexGeneration',
        'ordinal',
        'text',
        'tokenCount',
        'pageFrom',
        'pageTo',
        'sectionPath',
        'aclStatus',
        'allowedPrincipals',
        'deniedPrincipals',
        'isActive',
        'embedding',
        'embeddingModelId',
        'searchVector',
      ]),
    );
  });

  test('ACL mapping fails closed for partial/unresolved snapshots', () => {
    expect(
      mapAclForIndex({
        status: 'partial',
        sourceAclVersion: 'acl-1',
        syncedAt: '2026-12-15T10:00:00.000Z',
        entries: [{ principalRef: 'everyone', effect: 'allow', resolved: true }],
      }),
    ).toEqual({
      aclStatus: 'partial',
      aclVersion: 'acl-1',
      allowedPrincipals: [],
      deniedPrincipals: [],
    });
    expect(
      mapAclForIndex({
        status: 'valid',
        sourceAclVersion: 'acl-2',
        syncedAt: '2026-12-15T10:00:00.000Z',
        entries: [
          { principalRef: 'group:internal', effect: 'allow', resolved: true },
          { principalRef: 'user:a', effect: 'allow', resolved: false },
        ],
      }),
    ).toMatchObject({ aclStatus: 'partial', allowedPrincipals: [] });
    expect(
      mapAclForIndex({
        status: 'valid',
        sourceAclVersion: 'acl-3',
        syncedAt: '2026-12-15T10:00:00.000Z',
        entries: [
          { principalRef: 'group:internal', effect: 'allow', resolved: true },
          { principalRef: 'group:internal', effect: 'allow', resolved: true },
          { principalRef: 'user:b', effect: 'deny', resolved: true },
        ],
      }),
    ).toEqual({
      aclStatus: 'valid',
      aclVersion: 'acl-3',
      allowedPrincipals: ['group:internal'],
      deniedPrincipals: ['user:b'],
    });
  });

  test('dedupe key is stable for identical document refs and changes with content identity', () => {
    const ref = {
      externalId: 'web://example.test/a',
      canonicalUri: 'web://example.test/a',
      title: 'a',
      mimeType: 'text/html',
      sizeBytes: 10,
      sourceModifiedAt: '2026-12-01T00:00:00.000Z',
      contentHash: 'hash-1',
    };
    const first = dedupeKeyForIngest('source-1', ref);
    expect(first).toBe(dedupeKeyForIngest('source-1', { ...ref }));
    expect(dedupeKeyForIngest('source-2', ref)).not.toBe(first);
    expect(dedupeKeyForIngest('source-1', { ...ref, contentHash: 'hash-2' })).not.toBe(first);
  });
});

describe('H5.4 query log and feedback schema', () => {
  test('query_log stores metadata without raw content columns; feedback references query_log', () => {
    const queryColumns = Object.keys(getTableColumns(queryLogs));
    expect(queryColumns).toEqual(
      expect.arrayContaining([
        'id',
        'tenantId',
        'userId',
        'queryHash',
        'filters',
        'answerMode',
        'status',
        'statusDetail',
        'latencyMs',
        'tokenUsage',
        'modelRoute',
        'citationIds',
        'retrieval',
        'traceId',
      ]),
    );
    expect(queryColumns).not.toContain('query');
    expect(queryColumns).not.toContain('answer');
    expect(Object.keys(getTableColumns(feedback))).toEqual(
      expect.arrayContaining(['tenantId', 'queryLogId', 'userId', 'rating', 'comment']),
    );
  });
});
