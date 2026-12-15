import { describe, expect, test } from 'bun:test';
import { createControlApp } from '../src/app';

describe('control-api', () => {
  test('health endpoint reports service and version', async () => {
    const app = createControlApp({ version: '9.9.9' });
    const response = await app.request('/healthz');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: 'ok',
      service: 'control-api',
      version: '9.9.9',
    });
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f]{32}$/);
  });

  test('readiness endpoint reflects database check', async () => {
    const readyApp = createControlApp({ databaseCheck: async () => true });
    const ready = await readyApp.request('/readyz');
    expect(ready.status).toBe(200);
    expect(await ready.json()).toMatchObject({ status: 'ready', checks: { database: 'ok' } });

    const notReadyApp = createControlApp({ databaseCheck: async () => false });
    const notReady = await notReadyApp.request('/readyz');
    expect(notReady.status).toBe(503);
    expect(await notReady.json()).toMatchObject({
      status: 'not_ready',
      checks: { database: 'error' },
    });
  });

  test('system info exposes capabilities and accepts a trace id', async () => {
    const app = createControlApp({ version: '0.1.0', environment: 'test' });
    const response = await app.request('/api/v1/system/info', {
      headers: { 'x-request-id': 'trace-123' },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toBe('trace-123');
    const body = (await response.json()) as {
      version: string;
      environment: string;
      capabilities: Array<{ milestone: string }>;
    };
    expect(body.version).toBe('0.1.0');
    expect(body.environment).toBe('test');
    expect(body.capabilities.map((capability) => capability.milestone)).toContain('H5.1');
  });

  test('unknown routes return RFC 9457 problem details with trace id', async () => {
    const app = createControlApp();
    const response = await app.request('/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    const body = (await response.json()) as { type: string; status: number; trace_id: string };
    expect(body).toMatchObject({
      type: 'https://errors.modular-ai-platform.eu/not_found',
      status: 404,
    });
    expect(body.trace_id).toMatch(/^[0-9a-f]{32}$/);
  });
});
