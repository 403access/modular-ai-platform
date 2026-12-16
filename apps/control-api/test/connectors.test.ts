import { describe, expect, test } from 'bun:test';
import { type Connector, ConnectorRegistry, configValidationResult } from '@map/connector-sdk';
import {
  type AclCoverage,
  type CreateSourceRecordInput,
  type CreateSyncRunInput,
  type EnqueueJobInput,
  type FinishSyncRunInput,
  type JobQueue,
  type JobRecord,
  type SourceRecord,
  type SourceRepository,
  type SyncRunCounters as SyncCounters,
  type SyncRunRecord,
  ZERO_ACL_COVERAGE,
  ZERO_COUNTERS,
} from '@map/db';
import { z } from 'zod';
import { createControlApp } from '../src/app';

const WORKSPACE_ID = 'ws-1';

class InMemorySourceRepository implements SourceRepository {
  readonly sources = new Map<string, SourceRecord>();
  readonly runs = new Map<string, SyncRunRecord>();

  async workspaceExists(tenantId: string): Promise<boolean> {
    return tenantId === WORKSPACE_ID;
  }

  async listSources(tenantId: string): Promise<SourceRecord[]> {
    return [...this.sources.values()].filter((source) => source.tenantId === tenantId);
  }

  async getSource(tenantId: string, sourceId: string): Promise<SourceRecord | null> {
    const source = this.sources.get(sourceId);
    return source !== undefined && source.tenantId === tenantId ? source : null;
  }

  async createSource(input: CreateSourceRecordInput): Promise<SourceRecord> {
    const now = new Date().toISOString();
    const source: SourceRecord = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      name: input.name,
      connectorType: input.connectorType,
      config: input.config,
      enabled: input.enabled ?? true,
      cursor: null,
      createdAt: now,
      updatedAt: now,
    };
    this.sources.set(source.id, source);
    return source;
  }

  async deleteSource(tenantId: string, sourceId: string): Promise<boolean> {
    const source = await this.getSource(tenantId, sourceId);
    if (source === null) return false;
    this.sources.delete(sourceId);
    return true;
  }

  async updateSourceCursor(
    tenantId: string,
    sourceId: string,
    cursor: string | null,
  ): Promise<void> {
    const source = await this.getSource(tenantId, sourceId);
    if (source !== null) {
      this.sources.set(sourceId, { ...source, cursor, updatedAt: new Date().toISOString() });
    }
  }

  async createSyncRun(input: CreateSyncRunInput): Promise<SyncRunRecord> {
    const run: SyncRunRecord = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      sourceId: input.sourceId,
      connectorType: input.connectorType,
      mode: input.mode,
      status: 'running',
      counters: ZERO_COUNTERS,
      aclCoverage: ZERO_ACL_COVERAGE,
      error: null,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      durationMs: null,
    };
    this.runs.set(run.id, run);
    return run;
  }

  async finishSyncRun(
    tenantId: string,
    syncRunId: string,
    patch: FinishSyncRunInput,
  ): Promise<SyncRunRecord | null> {
    const run = await this.getSyncRun(tenantId, syncRunId);
    if (run === null) return null;
    const finished: SyncRunRecord = {
      ...run,
      status: patch.status,
      counters: patch.counters,
      aclCoverage: patch.aclCoverage,
      error: patch.error ?? null,
      durationMs: patch.durationMs,
      finishedAt: patch.finishedAt ?? new Date().toISOString(),
    };
    this.runs.set(syncRunId, finished);
    return finished;
  }

  async getSyncRun(tenantId: string, syncRunId: string): Promise<SyncRunRecord | null> {
    const run = this.runs.get(syncRunId);
    return run !== undefined && run.tenantId === tenantId ? run : null;
  }

  async listSyncRuns(tenantId: string, sourceId: string, limit = 20): Promise<SyncRunRecord[]> {
    return [...this.runs.values()]
      .filter((run) => run.tenantId === tenantId && run.sourceId === sourceId)
      .slice(0, limit);
  }
}

class InMemoryJobQueue implements JobQueue {
  readonly jobs: JobRecord[] = [];
  async enqueue(input: EnqueueJobInput): Promise<JobRecord | null> {
    const now = new Date().toISOString();
    const job: JobRecord = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      queue: input.queue,
      jobType: input.jobType,
      payload: input.payload,
      status: 'queued',
      dedupeKey: input.dedupeKey ?? null,
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      runAfter: (input.runAfter ?? new Date()).toISOString(),
      lockedBy: null,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    };
    this.jobs.push(job);
    return job;
  }
  async claimNext() {
    return null;
  }
  async heartbeat() {}
  async complete() {
    return null;
  }
  async fail() {
    return null;
  }
  async requeueStale() {
    return 0;
  }
  async list() {
    return this.jobs;
  }
}

const fakeConfigSchema = z.object({ ok: z.boolean(), fail: z.boolean().optional() }).strict();

const fakeConnector: Connector = {
  connectorType: 'fake',
  displayName: 'Fake Connector',
  configSchema: fakeConfigSchema,
  capabilities: { acl: true, delta: true, principals: false },
  validateConfig: (config) => configValidationResult(fakeConfigSchema, config),
  async healthcheck() {
    return { ok: true, detail: 'fake reachable' };
  },
  async *discover() {
    yield { externalId: 'fake://root', name: 'Fake', kind: 'share' as const };
  },
  async *sync(ctx, cursor) {
    if (ctx.config.fail === true) {
      throw new Error('fake sync failure');
    }
    if (cursor === null) {
      yield {
        type: 'upsert' as const,
        ref: {
          externalId: 'fake://doc-1',
          canonicalUri: 'fake://doc-1',
          title: 'doc-1',
          mimeType: 'text/plain',
          sourceModifiedAt: new Date().toISOString(),
        },
      };
      yield { type: 'skipped' as const, externalId: 'fake://skipped', reason: 'filtered' };
    }
    yield { type: 'checkpoint' as const, cursor: 'fake-cursor-1' };
  },
  async fetch(_ctx, ref) {
    return { ...ref, content: new TextEncoder().encode('hello') };
  },
  async fetchAcl() {
    return {
      status: 'valid',
      entries: [{ principalRef: 'group:internal', effect: 'allow', resolved: true }],
      sourceAclVersion: 'fake-v1',
      syncedAt: new Date().toISOString(),
    };
  },
};

function setup() {
  const repository = new InMemorySourceRepository();
  const registry = new ConnectorRegistry();
  registry.register(fakeConnector);
  const jobQueue = new InMemoryJobQueue();
  const app = createControlApp({
    sourceRepository: repository,
    connectorRegistry: registry,
    jobQueue,
    version: '0.1.0',
  });
  return { app, repository, registry, jobQueue };
}

function jsonRequest(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

async function createFakeSource(
  app: ReturnType<typeof createControlApp>,
  config: unknown = { ok: true },
) {
  const response = await app.request(
    `/api/v1/workspaces/${WORKSPACE_ID}/sources`,
    jsonRequest({ name: `Fake ${Math.random()}`, connectorType: 'fake', config }),
  );
  expect(response.status).toBe(201);
  return (await response.json()) as { id: string; hasCursor: boolean };
}

describe('connector catalog and source/sync API', () => {
  test('default catalog exposes community connectors and enterprise edition adds DocuWare/Exchange', async () => {
    const app = createControlApp();
    const response = await app.request('/api/v1/connectors');
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      items: Array<{
        connectorType: string;
        edition: string;
        maturity: string;
        capabilities: { acl: boolean; delta: boolean };
      }>;
    };
    expect(body.items.map((item) => item.connectorType).sort()).toEqual([
      'm365',
      'nfs',
      's3',
      'smb',
      'web',
      'webdav',
    ]);
    expect(body.items.every((item) => item.capabilities.acl && item.capabilities.delta)).toBe(true);
    expect(body.items.every((item) => item.edition === 'community')).toBe(true);

    const enterpriseApp = createControlApp({ edition: 'enterprise' });
    const enterpriseResponse = await enterpriseApp.request('/api/v1/connectors');
    const enterpriseBody = (await enterpriseResponse.json()) as typeof body;
    expect(enterpriseBody.items.map((item) => item.connectorType).sort()).toEqual([
      'docuware',
      'exchange',
      'm365',
      'nfs',
      's3',
      'smb',
      'web',
      'webdav',
    ]);
    expect(
      enterpriseBody.items
        .filter((item) => item.connectorType === 'docuware' || item.connectorType === 'exchange')
        .every((item) => item.edition === 'enterprise' && item.maturity === 'beta'),
    ).toBe(true);
  });

  test('creates, lists, tests and deletes a source via Drizzle repository contract', async () => {
    const { app } = setup();
    const created = await createFakeSource(app);
    expect(created.hasCursor).toBe(false);

    const list = await app.request(`/api/v1/workspaces/${WORKSPACE_ID}/sources`);
    expect(list.status).toBe(200);
    const listed = (await list.json()) as { items: Array<{ id: string; hasCursor: boolean }> };
    expect(listed.items.map((item) => item.id)).toContain(created.id);

    const testResponse = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources/${created.id}/test`,
      { method: 'POST' },
    );
    expect(testResponse.status).toBe(200);
    expect(await testResponse.json()).toEqual({
      ok: true,
      detail: 'fake reachable',
      issues: [],
    });

    const deleted = await app.request(`/api/v1/workspaces/${WORKSPACE_ID}/sources/${created.id}`, {
      method: 'DELETE',
    });
    expect(deleted.status).toBe(204);
    const after = await app.request(`/api/v1/workspaces/${WORKSPACE_ID}/sources`);
    const afterBody = (await after.json()) as { items: Array<{ id: string }> };
    expect(afterBody.items.some((item) => item.id === created.id)).toBe(false);
  });

  test('sync records counters/ACL coverage, persists cursor and returns run report', async () => {
    const { app } = setup();
    const source = await createFakeSource(app);

    const sync = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources/${source.id}/sync`,
      jsonRequest({ mode: 'delta' }),
    );
    expect(sync.status).toBe(200);
    const run = (await sync.json()) as {
      id: string;
      sourceId: string;
      status: string;
      mode: string;
      counters: SyncCounters;
      aclCoverage: AclCoverage;
      error: string | null;
      durationMs: number;
      finishedAt: string | null;
    };
    expect(run).toMatchObject({
      sourceId: source.id,
      status: 'completed',
      mode: 'delta',
      counters: { upsert: 1, acl_changed: 0, deleted: 0, skipped: 1 },
      aclCoverage: { valid: 1, partial: 0, missing: 0, stale: 0 },
      error: null,
    });
    expect(run.durationMs).toBeGreaterThanOrEqual(0);
    expect(run.finishedAt).not.toBeNull();

    const fetchedRun = await app.request(`/api/v1/workspaces/${WORKSPACE_ID}/sync-runs/${run.id}`);
    expect(fetchedRun.status).toBe(200);
    expect(await fetchedRun.json()).toMatchObject({ id: run.id, status: 'completed' });

    const runs = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources/${source.id}/sync-runs`,
    );
    expect(runs.status).toBe(200);
    expect(((await runs.json()) as { items: unknown[] }).items).toHaveLength(1);

    const sources = await app.request(`/api/v1/workspaces/${WORKSPACE_ID}/sources`);
    const listed = (await sources.json()) as { items: Array<{ id: string; hasCursor: boolean }> };
    expect(listed.items.find((item) => item.id === source.id)?.hasCursor).toBe(true);
  });

  test('second delta sync on unchanged fake source yields zero upserts', async () => {
    const { app } = setup();
    const source = await createFakeSource(app);
    await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources/${source.id}/sync`,
      jsonRequest({ mode: 'delta' }),
    );
    const second = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources/${source.id}/sync`,
      jsonRequest({ mode: 'delta' }),
    );
    const run = (await second.json()) as { counters: SyncCounters; aclCoverage: AclCoverage };
    expect(run.counters).toEqual({ upsert: 0, acl_changed: 0, deleted: 0, skipped: 0 });
    expect(run.aclCoverage).toEqual({ valid: 0, partial: 0, missing: 0, stale: 0 });
  });

  test('connector failures are persisted as failed run instead of crashing the API', async () => {
    const { app, repository } = setup();
    const source = await createFakeSource(app, { ok: true, fail: true });
    const response = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources/${source.id}/sync`,
      jsonRequest({}),
    );
    expect(response.status).toBe(200);
    const run = (await response.json()) as { id: string; status: string; error: string | null };
    expect(run.status).toBe('failed');
    expect(run.error).toContain('fake sync failure');
    expect(repository.runs.size).toBe(1);

    const sources = await app.request(`/api/v1/workspaces/${WORKSPACE_ID}/sources`);
    const listed = (await sources.json()) as { items: Array<{ id: string; hasCursor: boolean }> };
    expect(listed.items.find((item) => item.id === source.id)?.hasCursor).toBe(false);
  });

  test('dry-run returns chunks with page/section/token info without writing to the index', async () => {
    const { app } = setup();
    const html =
      '<html><head><title>Rahmenvertrag 2026</title></head><body><h1>Haftung</h1><p>Die Haftung ist auf zwölf Monatsentgelte begrenzt.</p></body></html>';
    const response = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/pipelines/dry-run`,
      jsonRequest({
        documents: [
          {
            title: 'vertrag.html',
            mimeType: 'text/html',
            contentBase64: Buffer.from(html).toString('base64'),
          },
        ],
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      documents: Array<{
        title: string;
        parser: string;
        language: string;
        docType: string;
        chunks: Array<{
          text: string;
          tokenCount: number;
          pageFrom: number;
          sectionPath: string | null;
          chunkId: string;
        }>;
        error: string | null;
      }>;
      tokenCount: number;
    };
    expect(body.documents[0]).toMatchObject({
      title: 'vertrag.html',
      parser: 'linkedom-html',
      language: 'de',
      docType: 'contract',
      error: null,
    });
    expect(body.documents[0]?.chunks[0]).toMatchObject({
      pageFrom: 1,
      sectionPath: 'Haftung',
    });
    expect(body.documents[0]?.chunks[0]?.text).toContain(
      'Die Haftung ist auf zwölf Monatsentgelte begrenzt.',
    );
    expect(body.documents[0]?.chunks[0]?.tokenCount).toBeGreaterThan(0);
    expect(body.tokenCount).toBeGreaterThan(0);
  });

  test('rejects unknown connector types, invalid config and unknown workspaces', async () => {
    const { app } = setup();
    const unknownType = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources`,
      jsonRequest({ name: 'x', connectorType: 'does-not-exist', config: {} }),
    );
    expect(unknownType.status).toBe(400);
    expect(await unknownType.json()).toMatchObject({
      type: 'https://errors.modular-ai-platform.eu/validation_error',
    });

    const invalidConfig = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources`,
      jsonRequest({ name: 'x', connectorType: 'fake', config: { ok: 'yes' } }),
    );
    expect(invalidConfig.status).toBe(400);
    const invalidBody = (await invalidConfig.json()) as { errors: Array<{ field: string }> };
    expect(invalidBody.errors[0]?.field).toBe('config');

    const unknownWorkspace = await app.request('/api/v1/workspaces/unknown/sources');
    expect(unknownWorkspace.status).toBe(404);
    const unknownWorkspaceCreate = await app.request(
      '/api/v1/workspaces/unknown/sources',
      jsonRequest({ name: 'x', connectorType: 'fake', config: { ok: true } }),
    );
    expect(unknownWorkspaceCreate.status).toBe(404);

    const missingSource = await app.request(
      `/api/v1/workspaces/${WORKSPACE_ID}/sources/${crypto.randomUUID()}/test`,
      { method: 'POST' },
    );
    expect(missingSource.status).toBe(404);
  });
});
