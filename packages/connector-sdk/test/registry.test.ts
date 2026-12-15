import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import {
  type Connector,
  ConnectorRegistry,
  collectSync,
  configValidationResult,
  fetchWithRetry,
  parseRetryAfterMs,
  validateConnectorConfig,
} from '../src';

const configSchema = z.object({ path: z.string().min(1) });

const demoConnector: Connector = {
  connectorType: 'demo',
  displayName: 'Demo Connector',
  configSchema,
  capabilities: { acl: true, delta: false, principals: false },
  validateConfig: (config) => configValidationResult(configSchema, config),
  async healthcheck() {
    return { ok: true, detail: 'ok' };
  },
  async *discover() {},
  async *sync(_ctx, cursor) {
    yield { type: 'checkpoint', cursor: cursor ?? 'cursor-1' };
  },
  async fetch() {
    throw new Error('not implemented in demo connector');
  },
  async fetchAcl() {
    throw new Error('not implemented in demo connector');
  },
};

const ctx = {
  sourceId: 'src_demo',
  tenantId: 'tenant_demo',
  config: {},
  resolveSecret: async () => 'secret',
  logger: { info() {}, warn() {}, error() {} },
};

describe('connector registry and helpers', () => {
  test('registers, lists and resolves connectors', () => {
    const registry = new ConnectorRegistry();
    registry.register(demoConnector);
    expect(registry.has('demo')).toBe(true);
    expect(registry.get('demo')).toBe(demoConnector);
    expect(registry.list()).toHaveLength(1);
    expect(() => registry.register(demoConnector)).toThrow('already registered');
    expect(() => registry.get('missing')).toThrow('Unknown connector type');
  });

  test('validates connector config against schema', () => {
    expect(validateConnectorConfig(demoConnector, { path: '/share' })).toEqual({
      ok: true,
      issues: [],
    });
    expect(validateConnectorConfig(demoConnector, {}).ok).toBe(false);
  });

  test('collectSync separates events and captures the last checkpoint', async () => {
    const sync = await collectSync(demoConnector, ctx, null);
    expect(sync.cursor).toBe('cursor-1');
    expect(sync.upserts).toEqual([]);
    expect(sync.deleted).toEqual([]);
  });

  test('fetchWithRetry retries 429 with Retry-After and respects maxRetries', async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const response = await fetchWithRetry(
      async () => {
        calls += 1;
        if (calls === 1) {
          return new Response('slow down', { status: 429, headers: { 'Retry-After': '2' } });
        }
        return new Response('ok', { status: 200 });
      },
      'http://example.test',
      {},
      { sleep: async (ms) => void sleeps.push(ms), maxRetries: 2 },
    );
    expect(response.status).toBe(200);
    expect(calls).toBe(2);
    expect(sleeps).toEqual([2000]);
    expect(parseRetryAfterMs('3', 100)).toBe(3000);
    expect(parseRetryAfterMs(null, 100)).toBe(100);
  });

  test('fetchWithRetry gives up after maxRetries on network errors', async () => {
    let calls = 0;
    await expect(
      fetchWithRetry(
        async () => {
          calls += 1;
          throw new Error('network down');
        },
        'http://example.test',
        {},
        { sleep: async () => {}, maxRetries: 2 },
      ),
    ).rejects.toThrow('network down');
    expect(calls).toBe(3);
  });
});
