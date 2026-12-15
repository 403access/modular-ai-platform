import { expect, test } from '@playwright/test';
import {
  CONTROL_API_URL,
  cleanupWorkspace,
  GATEWAY_API_KEY,
  GATEWAY_URL,
  MOCK_ENTERPRISE_URL,
  MOCK_LLM_URL,
  QUERY_API_URL,
  queryToken,
  S3_URL,
  seedWorkspace,
  WEB_URL,
  WORKER_URL,
} from './helpers';

test.describe('Full-stack API, gateway, storage and database flow', () => {
  test('all Compose services are reachable through their public endpoints', async ({ request }) => {
    const checks = await Promise.all([
      request.get(`${WEB_URL}/healthz`),
      request.get(`${CONTROL_API_URL}/healthz`),
      request.get(`${CONTROL_API_URL}/readyz`),
      request.get(`${QUERY_API_URL}/healthz`),
      request.get(`${QUERY_API_URL}/readyz`),
      request.get(`${WORKER_URL}/healthz`),
      request.get(`${MOCK_LLM_URL}/healthz`),
      request.get(`${GATEWAY_URL}/health/liveliness`, {
        headers: { Authorization: `Bearer ${GATEWAY_API_KEY}` },
      }),
      request.get(S3_URL),
      request.get(`${MOCK_ENTERPRISE_URL}/healthz`),
    ]);

    for (const response of checks) {
      expect(response.ok(), `${response.url()} -> ${response.status()}`).toBe(true);
    }

    expect(await checks[1]?.json()).toMatchObject({ status: 'ok', service: 'control-api' });
    expect(await checks[2]?.json()).toMatchObject({
      status: 'ready',
      checks: { database: 'ok' },
    });
    expect(await checks[4]?.json()).toMatchObject({
      status: 'ready',
      checks: { database: 'ok' },
    });
    expect(await checks[5]?.json()).toMatchObject({ status: 'ok', service: 'worker' });
    expect(await checks[6]?.json()).toMatchObject({
      status: 'ok',
      service: 'mock-llm',
      embeddingDimension: 1024,
    });
    expect(await checks[9]?.json()).toMatchObject({
      status: 'ok',
      service: 'mock-enterprise',
    });
  });

  test('Drizzle persists a workspace in PostgreSQL and Control API serves it via Nginx and directly', async ({
    request,
  }) => {
    const slug = `e2e-api-${Date.now().toString(36)}`;
    const name = 'E2E API Workspace';
    await seedWorkspace({ slug, name });

    try {
      const direct = await request.get(`${CONTROL_API_URL}/api/v1/workspaces`);
      expect(direct.ok()).toBe(true);
      const directBody = (await direct.json()) as {
        items: Array<{ slug: string; name: string; edition: string; createdAt: string }>;
      };
      const created = directBody.items.find((item) => item.slug === slug);
      expect(created).toMatchObject({ name, edition: 'community' });
      expect(new Date(created?.createdAt ?? '').toString()).not.toBe('Invalid Date');

      // Auch über den Nginx-Reverse-Proxy der Web-App erreichbar.
      const proxied = await request.get(`${WEB_URL}/api/v1/workspaces`);
      expect(proxied.ok()).toBe(true);
      const proxiedBody = (await proxied.json()) as { items: Array<{ slug: string }> };
      expect(proxiedBody.items.some((item) => item.slug === slug)).toBe(true);
    } finally {
      await cleanupWorkspace(slug);
    }

    const after = await request.get(`${CONTROL_API_URL}/api/v1/workspaces`);
    const afterBody = (await after.json()) as { items: Array<{ slug: string }> };
    expect(afterBody.items.some((item) => item.slug === slug)).toBe(false);
  });

  test('Query API requires auth, validates the contract and propagates trace ids', async ({
    request,
  }) => {
    const health = await request.get(`${WEB_URL}/api/v1/query/health`);
    expect(health.ok()).toBe(true);
    expect(await health.json()).toMatchObject({
      status: 'ok',
      service: 'query-api',
      pipelineReady: true,
    });

    const unauthenticated = await request.post(`${WEB_URL}/api/v1/query`, {
      data: { query: 'Welche Haftungsgrenzen gelten im Rahmenvertrag?', answer_mode: 'cited' },
      headers: { 'x-request-id': 'e2e-query-trace-1' },
    });
    expect(unauthenticated.status()).toBe(401);
    expect(unauthenticated.headers()['content-type']).toContain('application/problem+json');
    expect(unauthenticated.headers()['x-request-id']).toBe('e2e-query-trace-1');
    const problem = (await unauthenticated.json()) as {
      type: string;
      status: number;
      trace_id: string;
    };
    expect(problem).toMatchObject({
      type: 'https://errors.modular-ai-platform.eu/unauthenticated',
      status: 401,
    });
    expect(problem.trace_id).toBe('e2e-query-trace-1');

    const token = queryToken({
      tenantId: '00000000-0000-4000-8000-000000000001',
      userId: 'user:contract-test',
      groups: [],
    });
    const authHeaders = { Authorization: `Bearer ${token}` };
    const invalid = await request.post(`${WEB_URL}/api/v1/query`, {
      data: { query: '' },
      headers: authHeaders,
    });
    expect(invalid.status()).toBe(400);
    const invalidBody = (await invalid.json()) as {
      type: string;
      errors: Array<{ field: string }>;
    };
    expect(invalidBody.type).toBe('https://errors.modular-ai-platform.eu/validation_error');
    expect(invalidBody.errors[0]?.field).toBe('query');

    const feedback = await request.post(`${WEB_URL}/api/v1/query/qry_unknown/feedback`, {
      data: { rating: 'up' },
      headers: authHeaders,
    });
    expect(feedback.status()).toBe(404);
  });

  test('LiteLLM gateway routes chat and embedding calls to the deterministic Mock-LLM', async ({
    request,
  }) => {
    const auth = { Authorization: `Bearer ${GATEWAY_API_KEY}` };

    const chat = await request.post(`${GATEWAY_URL}/v1/chat/completions`, {
      headers: auth,
      data: {
        model: 'mock-chat',
        messages: [{ role: 'user', content: 'Hallo E2E Gateway' }],
      },
    });
    expect(chat.ok()).toBe(true);
    const chatBody = (await chat.json()) as {
      model: string;
      choices: Array<{ message: { content: string } }>;
      usage: { total_tokens: number };
    };
    expect(chatBody.model).toBe('mock-chat');
    expect(chatBody.choices[0]?.message.content).toContain('Hallo E2E Gateway');
    expect(chatBody.usage.total_tokens).toBeGreaterThan(0);

    const embeddings = await request.post(`${GATEWAY_URL}/v1/embeddings`, {
      headers: auth,
      data: { model: 'mock-embed', input: ['Haftung im Rahmenvertrag'] },
    });
    expect(embeddings.ok()).toBe(true);
    const embeddingBody = (await embeddings.json()) as {
      data: Array<{ embedding: number[] }>;
    };
    expect(embeddingBody.data[0]?.embedding).toHaveLength(1024);
    const norm = Math.sqrt(
      (embeddingBody.data[0]?.embedding ?? []).reduce((sum, value) => sum + value * value, 0),
    );
    expect(norm).toBeGreaterThan(0.99);

    const unauthorized = await request.post(`${GATEWAY_URL}/v1/chat/completions`, {
      data: { model: 'mock-chat', messages: [{ role: 'user', content: 'no auth' }] },
    });
    expect(unauthorized.status()).toBe(401);
  });
});
