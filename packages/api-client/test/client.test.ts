import { describe, expect, test } from 'bun:test';
import { ApiClientError, createApiClient } from '../src';

const systemInfo = {
  name: 'Modular AI Platform',
  version: '0.1.0',
  edition: 'community',
  apiVersion: 'v1',
  environment: 'test',
  docsUrl: 'https://403access.github.io/modular-ai-platform/',
  capabilities: [],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api client', () => {
  test('fetches and validates system info', async () => {
    const calls: string[] = [];
    const client = createApiClient({
      baseUrl: 'http://api.test/',
      fetchImpl: async (input) => {
        calls.push(String(input));
        return jsonResponse(systemInfo);
      },
    });
    const info = await client.getSystemInfo();
    expect(info.version).toBe('0.1.0');
    expect(calls).toEqual(['http://api.test/api/v1/system/info']);
  });

  test('lists Drizzle-backed workspaces', async () => {
    const client = createApiClient({
      fetchImpl: async () =>
        jsonResponse({
          items: [
            {
              id: '00000000-0000-4000-8000-000000000001',
              slug: 'demo',
              name: 'Demo Workspace',
              edition: 'community',
              createdAt: '2026-12-15T10:00:00.000Z',
              updatedAt: '2026-12-15T10:00:00.000Z',
            },
          ],
        }),
    });
    const result = await client.listWorkspaces();
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.name).toBe('Demo Workspace');
  });

  test('lists registered connectors with capabilities', async () => {
    const client = createApiClient({
      fetchImpl: async () =>
        jsonResponse({
          items: [
            {
              connectorType: 's3',
              displayName: 'S3-kompatibler Objektspeicher',
              capabilities: { acl: true, delta: true, principals: false },
            },
          ],
        }),
    });
    const result = await client.listConnectors();
    expect(result.items[0]?.connectorType).toBe('s3');
    expect(result.items[0]?.capabilities.delta).toBe(true);
  });

  test('converts Problem Details responses into ApiClientError', async () => {
    const client = createApiClient({
      fetchImpl: async () =>
        jsonResponse(
          {
            type: 'https://errors.modular-ai-platform.eu/not_implemented',
            title: 'Not Implemented',
            status: 501,
            detail: 'Query pipeline follows in H5.4',
            trace_id: 'trace-1',
          },
          501,
        ),
    });
    await expect(client.submitQuery({ query: 'test' })).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 501,
      traceId: 'trace-1',
      message: 'Query pipeline follows in H5.4',
    } satisfies Partial<ApiClientError>);
  });

  test('rejects unexpected response shapes', async () => {
    const client = createApiClient({ fetchImpl: async () => jsonResponse({ nope: true }) });
    await expect(client.getQueryHealth()).rejects.toBeInstanceOf(ApiClientError);
  });
});
