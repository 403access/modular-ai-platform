import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { type Connector, ConnectorRegistry, validateConnectorConfig } from '../src';

const configSchema = z.object({ path: z.string().min(1) });

const demoConnector: Connector = {
  connectorType: 'demo',
  configSchema,
  capabilities: { acl: true, delta: false, principals: false },
  validateConfig(config) {
    const parsed = configSchema.safeParse(config);
    return parsed.success
      ? { ok: true, issues: [] }
      : { ok: false, issues: parsed.error.issues.map((issue) => issue.message) };
  },
  async healthcheck() {
    return { ok: true, detail: 'ok' };
  },
  async *discover() {},
  async *sync() {},
  async fetch() {
    throw new Error('not implemented in demo connector');
  },
  async fetchAcl() {
    throw new Error('not implemented in demo connector');
  },
};

describe('connector registry', () => {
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
});
