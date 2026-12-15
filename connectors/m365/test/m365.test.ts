import { describe, expect, test } from 'bun:test';
import { runConnectorContract, type SyncContext } from '@map/connector-sdk';
import { createM365Connector, mapGraphPermissions } from '../src';

type DeltaPage = { value: Array<Record<string, unknown>>; nextLink?: string; deltaLink?: string };

const silentLogger = { info() {}, warn() {}, error() {} };

function makeConfig(): Record<string, unknown> {
  return {
    tenantId: 'tenant-1',
    clientId: 'client-1',
    clientSecretRef: 'env:M365_CLIENT_SECRET',
    drives: [{ driveId: 'drive-1', name: 'Dokumente' }],
    loginBaseUrl: 'https://login.test',
    graphBaseUrl: 'https://graph.test/v1.0',
    maxRetries: 2,
    retryBaseDelayMs: 1,
  };
}

function fileItem(id: string, name: string, text: string): Record<string, unknown> {
  return {
    id,
    name,
    size: text.length,
    webUrl: `https://contoso.sharepoint.com/drive/${name}`,
    eTag: `etag-${id}`,
    lastModifiedDateTime: '2026-12-01T10:00:00.000Z',
    file: { mimeType: 'application/pdf', hashes: { quickXorHash: `hash-${id}-${text.length}` } },
  };
}

class MockGraph {
  readonly calls: string[] = [];
  tokenRequests = 0;
  rateLimitNextPermissions = false;
  readonly deltaPages = new Map<string, DeltaPage>();
  readonly permissions = new Map<string, Array<Record<string, unknown>>>();
  readonly contents = new Map<string, { body: Uint8Array; contentType: string }>();

  install(): void {
    this.deltaPages.clear();
    this.permissions.clear();
    this.contents.clear();
    this.calls.length = 0;
    this.tokenRequests = 0;
    this.rateLimitNextPermissions = false;

    this.permissions.set('item-1', [
      { id: 'p1', grantedToV2: { user: { id: 'user-1', displayName: 'Alice' } } },
      {
        id: 'p2',
        grantedToV2: { group: { id: 'group-1', displayName: 'Legal' } },
        inheritedFrom: { driveId: 'drive-1', id: 'root' },
      },
    ]);
    this.permissions.set('item-2', [
      {
        id: 'p3',
        link: { scope: 'users', type: 'edit', webUrl: 'https://contoso.sharepoint.com/link' },
      },
    ]);
    this.contents.set('item-1', {
      body: new TextEncoder().encode('%PDF-1.7 Rahmenvertrag'),
      contentType: 'application/pdf',
    });
    this.contents.set('item-2', {
      body: new TextEncoder().encode('Anlage mit nicht auflösbarer Freigabe'),
      contentType: 'application/pdf',
    });

    const delta = 'https://graph.test/v1.0/drives/drive-1/root/delta';
    this.deltaPages.set('', {
      value: [
        fileItem('item-1', 'vertrag.pdf', 'a'),
        { id: 'folder-1', name: 'Ordner', folder: { childCount: 1 } },
      ],
      nextLink: `${delta}?page=2`,
    });
    this.deltaPages.set('page=2', {
      value: [fileItem('item-2', 'anlage.pdf', 'b')],
      deltaLink: `${delta}?token=1`,
    });
    this.deltaPages.set('token=1', { value: [], deltaLink: `${delta}?token=2` });
    this.deltaPages.set('token=2', {
      value: [fileItem('item-1', 'vertrag.pdf', 'geändert')],
      deltaLink: `${delta}?token=3`,
    });
    this.deltaPages.set('token=3', {
      value: [{ id: 'item-2', deleted: { state: 'deleted' } }],
      deltaLink: `${delta}?token=4`,
    });
  }

  readonly fetchImpl = async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
    );
    this.calls.push(url.toString());
    if (url.hostname === 'login.test') {
      this.tokenRequests += 1;
      return Response.json({ access_token: 'mock-token', expires_in: 3600 });
    }
    if (
      init?.headers !== undefined &&
      !(new Headers(init.headers).get('authorization') ?? '').startsWith('Bearer ')
    ) {
      return new Response('missing bearer', { status: 401 });
    }
    if (url.pathname === '/v1.0/drives/drive-1' && url.searchParams.get('$select') !== null) {
      return Response.json({ id: 'drive-1', name: 'Dokumente', driveType: 'business' });
    }
    if (url.pathname === '/v1.0/drives/drive-1/root/delta') {
      const pageParam = url.searchParams.get('page');
      const tokenParam = url.searchParams.get('token');
      const key =
        pageParam !== null ? `page=${pageParam}` : tokenParam !== null ? `token=${tokenParam}` : '';
      const page = this.deltaPages.get(key);
      if (page === undefined) return new Response('not found', { status: 404 });
      return Response.json({
        value: page.value,
        ...(page.nextLink === undefined ? {} : { '@odata.nextLink': page.nextLink }),
        ...(page.deltaLink === undefined ? {} : { '@odata.deltaLink': page.deltaLink }),
      });
    }
    const contentMatch = /^\/v1\.0\/drives\/drive-1\/items\/([^/]+)\/content$/.exec(url.pathname);
    if (contentMatch?.[1] !== undefined) {
      const content = this.contents.get(contentMatch[1]);
      if (content === undefined) return new Response('not found', { status: 404 });
      return new Response(content.body, { headers: { 'content-type': content.contentType } });
    }
    const permissionsMatch = /^\/v1\.0\/drives\/drive-1\/items\/([^/]+)\/permissions$/.exec(
      url.pathname,
    );
    if (permissionsMatch?.[1] !== undefined) {
      if (this.rateLimitNextPermissions) {
        this.rateLimitNextPermissions = false;
        return new Response('throttled', { status: 429, headers: { 'Retry-After': '0' } });
      }
      return Response.json({ value: this.permissions.get(permissionsMatch[1]) ?? [] });
    }
    return new Response('not found', { status: 404 });
  };
}

function ctx(_graph: MockGraph, overrides: Record<string, unknown> = {}): SyncContext {
  return {
    sourceId: 'src_m365_test',
    tenantId: 'tenant_demo',
    config: { ...makeConfig(), ...overrides },
    resolveSecret: async () => 'mock-client-secret',
    logger: silentLogger,
    sleep: async () => {},
  };
}

describe('M365 permission mapping', () => {
  test('maps users, groups, anonymous and organization links; marks unresolved links partial', () => {
    const mapped = mapGraphPermissions(
      [
        { grantedToV2: { user: { id: 'u1' } }, inheritedFrom: { driveId: 'd1', id: 'root' } },
        { grantedToV2: { group: { id: 'g1' } } },
        { link: { scope: 'anonymous' } },
        { link: { scope: 'organization' } },
        { id: 'p5', link: { scope: 'users' } },
        { id: 'p6', grantedToV2: { user: { email: 'external@example.com' } } },
      ],
      'tenant-1',
    );
    expect(mapped.unresolved).toBe(true);
    expect(mapped.entries).toEqual(
      expect.arrayContaining([
        {
          principalRef: 'entra:user:u1',
          effect: 'allow',
          resolved: true,
          inheritedFrom: 'd1:root',
        },
        { principalRef: 'entra:group:g1', effect: 'allow', resolved: true },
        { principalRef: 'everyone', effect: 'allow', resolved: true },
        { principalRef: 'tenant:tenant-1', effect: 'allow', resolved: true },
        { principalRef: 'entra:unresolved:link:p5', effect: 'allow', resolved: false },
        { principalRef: 'entra:unresolved:external@example.com', effect: 'allow', resolved: false },
      ]),
    );
  });
});

describe('M365 connector contract', () => {
  test('passes full (paginated)/delta/delete/ACL contract against mock Graph', async () => {
    const graph = new MockGraph();
    const connector = createM365Connector({ fetchImpl: graph.fetchImpl });
    const report = await runConnectorContract({
      connector,
      ctx: ctx(graph),
      invalidConfig: { tenantId: 't', clientId: 'c', clientSecretRef: 'env:S', drives: [] },
      validConfig: makeConfig(),
      reset: async () => graph.install(),
      mutateChanged: async () => {
        return { externalId: 'm365://drive-1/item-1' };
      },
      mutateDeleted: async () => {
        return { externalId: 'm365://drive-1/item-2' };
      },
      checkAcl: (snapshot, ref) => {
        if (ref.externalId === 'm365://drive-1/item-1') {
          expect(snapshot.status).toBe('valid');
          expect(snapshot.entries).toEqual(
            expect.arrayContaining([
              { principalRef: 'entra:user:user-1', effect: 'allow', resolved: true },
              {
                principalRef: 'entra:group:group-1',
                effect: 'allow',
                resolved: true,
                inheritedFrom: 'drive-1:root',
              },
            ]),
          );
        } else {
          expect(snapshot.status).toBe('partial');
          expect(snapshot.entries.some((entry) => entry.resolved === false)).toBe(true);
        }
      },
    });
    expect(report.fullUpserts).toBe(2);
    expect(report.checks).toContain('delete-propagation');
  });

  test('caches the OAuth token across healthcheck calls', async () => {
    const graph = new MockGraph();
    graph.install();
    const connector = createM365Connector({ fetchImpl: graph.fetchImpl });
    expect((await connector.healthcheck(ctx(graph))).ok).toBe(true);
    expect((await connector.healthcheck(ctx(graph))).ok).toBe(true);
    expect(graph.tokenRequests).toBe(1);
  });

  test('retries Graph 429 with Retry-After and returns valid ACL', async () => {
    const graph = new MockGraph();
    graph.install();
    graph.rateLimitNextPermissions = true;
    const connector = createM365Connector({ fetchImpl: graph.fetchImpl });
    const sleeps: number[] = [];
    const syncCtx: SyncContext = { ...ctx(graph), sleep: async (ms) => void sleeps.push(ms) };
    const snapshot = await connector.fetchAcl(syncCtx, {
      externalId: 'm365://drive-1/item-1',
      canonicalUri: 'https://contoso.sharepoint.com/drive/vertrag.pdf',
      title: 'vertrag.pdf',
      mimeType: 'application/pdf',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(snapshot.status).toBe('valid');
    expect(sleeps).toEqual([0]);
  });

  test('healthcheck works, duplicate drives are rejected and empty permissions are missing', async () => {
    const graph = new MockGraph();
    graph.install();
    const connector = createM365Connector({ fetchImpl: graph.fetchImpl });
    const health = await connector.healthcheck(ctx(graph));
    expect(health.ok).toBe(true);
    expect(
      connector.validateConfig({ ...makeConfig(), drives: [{ driveId: 'd' }, { driveId: 'd' }] })
        .ok,
    ).toBe(false);

    graph.permissions.set('item-1', []);
    const snapshot = await connector.fetchAcl(ctx(graph), {
      externalId: 'm365://drive-1/item-1',
      canonicalUri: 'https://contoso.sharepoint.com/drive/vertrag.pdf',
      title: 'vertrag.pdf',
      mimeType: 'application/pdf',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(snapshot.status).toBe('missing');
    expect(snapshot.entries).toEqual([]);
  });
});
