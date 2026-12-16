import { describe, expect, test } from 'bun:test';
import { type HttpFetch, runConnectorContract, type SyncContext } from '@map/connector-sdk';
import { createWebDavConnector } from '../src';

const silentLogger = { info() {}, warn() {}, error() {} };

function config(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    baseUrl: 'http://webdav.test:8080/dav/',
    defaultPrincipalRefs: ['group:legal'],
    ...overrides,
  };
}

function ctx(overrides: Partial<SyncContext> = {}): SyncContext {
  return {
    sourceId: 'source-1',
    tenantId: 'tenant-1',
    config: config(),
    resolveSecret: async () => 'secret',
    logger: silentLogger,
    ...overrides,
  };
}

class MockWebDav {
  readonly files = new Map<string, { content: string; etag: string; modified: string }>();
  calls: string[] = [];

  install(): void {
    this.calls = [];
    this.files.clear();
    this.files.set('/dav/vertrag.txt', {
      content: 'Die Haftung im WebDAV-Vertrag ist begrenzt.',
      etag: 'etag-1',
      modified: 'Mon, 01 Dec 2026 10:00:00 GMT',
    });
    this.files.set('/dav/sub/rechnung.txt', {
      content: 'Rechnung 2026-114',
      etag: 'etag-2',
      modified: 'Tue, 02 Dec 2026 10:00:00 GMT',
    });
  }

  fetchImpl: HttpFetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
    );
    const method = init?.method ?? 'GET';
    this.calls.push(`${method} ${url.pathname}`);
    if (method === 'PROPFIND') {
      const depth = new Headers(init?.headers).get('depth');
      const self = `<d:response><d:href>${url.pathname}</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>`;
      if (depth === '0')
        return new Response(`<d:multistatus>${self}</d:multistatus>`, { status: 207 });
      const children: string[] = [self];
      if (url.pathname === '/dav/') {
        children.push(
          `<d:response><d:href>/dav/vertrag.txt</d:href><d:propstat><d:prop><d:resourcetype/><d:getcontentlength>42</d:getcontentlength><d:getcontenttype>text/plain</d:getcontenttype><d:getetag>"${this.files.get('/dav/vertrag.txt')?.etag}"</d:getetag><d:getlastmodified>${this.files.get('/dav/vertrag.txt')?.modified}</d:getlastmodified></d:prop></d:propstat></d:response>`,
        );
        children.push(
          '<d:response><d:href>/dav/sub/</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>',
        );
      } else if (url.pathname === '/dav/sub/') {
        const file = this.files.get('/dav/sub/rechnung.txt');
        if (file !== undefined) {
          children.push(
            `<d:response><d:href>/dav/sub/rechnung.txt</d:href><d:propstat><d:prop><d:resourcetype/><d:getcontentlength>17</d:getcontentlength><d:getcontenttype>text/plain</d:getcontenttype><d:getetag>"${file.etag}"</d:etag><d:getlastmodified>${file.modified}</d:getlastmodified></d:prop></d:propstat></d:response>`,
          );
        }
      }
      return new Response(`<d:multistatus>${children.join('')}</d:multistatus>`, { status: 207 });
    }
    if (method === 'HEAD') {
      const file = this.files.get(url.pathname);
      if (file === undefined) return new Response(null, { status: 404 });
      return new Response(null, {
        status: 200,
        headers: { etag: file.etag, 'x-webdav-acl-version': 'v1' },
      });
    }
    if (method === 'GET') {
      const file = this.files.get(url.pathname);
      if (file === undefined) return new Response('missing', { status: 404 });
      return new Response(file.content, { headers: { 'content-type': 'text/plain' } });
    }
    return new Response('not allowed', { status: 405 });
  };
}

describe('WebDAV connector', () => {
  test('validates config and fails closed on partial ACL', () => {
    const connector = createWebDavConnector();
    expect(connector.validateConfig(config()).ok).toBe(true);
    expect(connector.validateConfig(config({ baseUrl: 'ftp://x' })).ok).toBe(false);
    expect(connector.validateConfig(config({ usernameSecretRef: 'env:U' })).ok).toBe(false);
    expect(connector.validateConfig(config({ allowedHosts: ['other.test'] })).ok).toBe(false);
    expect(
      connector.validateConfig(config({ usernameSecretRef: 'env:U', passwordSecretRef: 'env:P' }))
        .ok,
    ).toBe(true);
  });

  test('passes contract for recursive PROPFIND, fetch, ACL, delta, change and delete', async () => {
    const mock = new MockWebDav();
    const connector = createWebDavConnector({ fetchImpl: mock.fetchImpl });
    const report = await runConnectorContract({
      connector,
      ctx: ctx(),
      invalidConfig: config({ usernameSecretRef: 'env:U' }),
      validConfig: config(),
      reset: async () => mock.install(),
      mutateChanged: async () => {
        const file = mock.files.get('/dav/vertrag.txt');
        if (file !== undefined) {
          file.etag = 'etag-1b';
          file.content = 'Die Haftung im WebDAV-Vertrag ist neu begrenzt.';
        }
        return { externalId: 'webdav:http://webdav.test:8080/dav/vertrag.txt' };
      },
      mutateDeleted: async () => {
        mock.files.delete('/dav/sub/rechnung.txt');
        return { externalId: 'webdav:http://webdav.test:8080/dav/sub/rechnung.txt' };
      },
      checkAcl: (snapshot) => {
        expect(snapshot.status).toBe('valid');
        expect(snapshot.entries).toContainEqual({
          principalRef: 'group:legal',
          effect: 'allow',
          resolved: true,
        });
      },
    });
    expect(report.fullUpserts).toBe(2);
    const fetched = await connector.fetch(ctx(), {
      externalId: 'webdav:http://webdav.test:8080/dav/vertrag.txt',
      canonicalUri: 'http://webdav.test:8080/dav/vertrag.txt',
      title: 'vertrag.txt',
      mimeType: 'text/plain',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(new TextDecoder().decode(fetched.content)).toContain('Haftung');
  });

  test('reads ACL headers, public prefixes and path filters; fails closed without ACL', async () => {
    const mock = new MockWebDav();
    mock.install();
    const connector = createWebDavConnector({
      fetchImpl: async (input, init) => {
        if ((init?.method ?? 'GET') === 'HEAD') {
          return new Response(null, {
            status: 200,
            headers: {
              'x-webdav-allowed-principals': 'group:legal, user:alice',
              'x-webdav-denied-principals': 'user:bob',
              'x-webdav-acl-version': 'acl-9',
            },
          });
        }
        return mock.fetchImpl(input, init);
      },
    });
    const ref = {
      externalId: 'webdav:http://webdav.test:8080/dav/vertrag.txt',
      canonicalUri: 'http://webdav.test:8080/dav/vertrag.txt',
      title: 'vertrag.txt',
      mimeType: 'text/plain',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
    };
    const snapshot = await connector.fetchAcl(ctx(), ref);
    expect(snapshot.status).toBe('valid');
    expect(snapshot.sourceAclVersion).toBe('webdav:acl-9');
    expect(snapshot.entries).toEqual([
      { principalRef: 'group:legal', effect: 'allow', resolved: true },
      { principalRef: 'user:alice', effect: 'allow', resolved: true },
      { principalRef: 'user:bob', effect: 'deny', resolved: true },
    ]);

    const noAcl = createWebDavConnector({
      fetchImpl: async (input, init) => {
        const method = init?.method ?? 'GET';
        if (method === 'HEAD') return new Response(null, { status: 200 });
        return mock.fetchImpl(input, init);
      },
    });
    const partial = await noAcl.fetchAcl(
      ctx({ config: config({ defaultPrincipalRefs: [] }) }),
      ref,
    );
    expect(partial.status).toBe('partial');
    expect(partial.entries[0]?.resolved).toBe(false);

    const publicSnap = await noAcl.fetchAcl(
      ctx({ config: config({ defaultPrincipalRefs: [], publicPrefixes: ['/dav/'] }) }),
      ref,
    );
    expect(publicSnap.status).toBe('valid');
    expect(publicSnap.entries[0]?.principalRef).toBe('everyone');

    const events = [];
    for await (const event of connector.sync(
      ctx({ config: config({ include: ['**/*.txt'], exclude: ['**/sub/**'] }) }),
      null,
    )) {
      events.push(event);
    }
    const upserts = events.filter((event) => event.type === 'upsert');
    expect(upserts.map((event) => event.ref.externalId)).toEqual([
      'webdav:http://webdav.test:8080/dav/vertrag.txt',
    ]);
  });
});
