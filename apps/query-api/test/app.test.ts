import { describe, expect, test } from 'bun:test';
import { createQueryApp } from '../src/app';

const postJson = (body: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

describe('query-api baseline', () => {
  test('health and query health are available', async () => {
    const app = createQueryApp({ version: '0.1.0', databaseCheck: async () => true });
    const health = await app.request('/healthz');
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok', service: 'query-api', version: '0.1.0' });

    const queryHealth = await app.request('/api/v1/query/health');
    expect(queryHealth.status).toBe(200);
    expect(await queryHealth.json()).toMatchObject({
      status: 'ok',
      service: 'query-api',
      pipelineReady: false,
    });
  });

  test('readiness endpoint reflects database check', async () => {
    const app = createQueryApp({ databaseCheck: async () => false });
    const response = await app.request('/readyz');
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: 'not_ready' });
  });

  test('valid query requests return 501 problem details instead of fake answers', async () => {
    const app = createQueryApp();
    const response = await app.request(
      '/api/v1/query',
      postJson({ query: 'Welche Haftungsgrenzen gelten?', answer_mode: 'cited' }),
    );
    expect(response.status).toBe(501);
    expect(response.headers.get('content-type')).toContain('application/problem+json');
    const body = (await response.json()) as {
      type: string;
      status: number;
      detail: string;
      trace_id: string;
    };
    expect(body.type).toBe('https://errors.modular-ai-platform.eu/not_implemented');
    expect(body.status).toBe(501);
    expect(body.detail).toContain('H5.4');
    expect(body.trace_id).toMatch(/^[0-9a-f]{32}$/);
  });

  test('invalid query requests are rejected with validation problem details', async () => {
    const app = createQueryApp();
    const empty = await app.request('/api/v1/query', postJson({ query: '' }));
    expect(empty.status).toBe(400);
    const body = (await empty.json()) as {
      type: string;
      errors: Array<{ field: string }>;
    };
    expect(body.type).toBe('https://errors.modular-ai-platform.eu/validation_error');
    expect(body.errors[0]?.field).toBe('query');

    const invalidJson = await app.request('/api/v1/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-json',
    });
    expect(invalidJson.status).toBe(400);
  });

  test('feedback endpoint validates input before returning 501', async () => {
    const app = createQueryApp();
    const invalid = await app.request('/api/v1/query/qry_1/feedback', postJson({ rating: 'meh' }));
    expect(invalid.status).toBe(400);
    const valid = await app.request('/api/v1/query/qry_1/feedback', postJson({ rating: 'up' }));
    expect(valid.status).toBe(501);
  });

  test('unknown routes return 404 problem details', async () => {
    const app = createQueryApp();
    const response = await app.request('/nope');
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ status: 404 });
  });
});
