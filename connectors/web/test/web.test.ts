import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { collectSync, runConnectorContract, type SyncContext } from '@map/connector-sdk';
import {
  assertUrlAllowed,
  classifyAddress,
  createWebConnector,
  parseRobotsTxt,
  WebSecurityError,
} from '../src';

type Page = { body: string; contentType?: string; etag?: string };

let server: ReturnType<typeof Bun.serve>;
let baseUrl = '';
let port = 0;
const state = { pages: new Map<string, Page>(), robots: '' };

function etagFor(body: string): string {
  return `"${createHash('sha256').update(body).digest('hex').slice(0, 16)}"`;
}

function setPage(path: string, body: string, contentType = 'text/html; charset=utf-8'): void {
  state.pages.set(path, { body, contentType, etag: etagFor(body) });
}

function siteReset(): void {
  state.robots = 'User-agent: *\nDisallow: /secret.html\n';
  state.pages.clear();
  setPage(
    '/index.html',
    '<html><head><title>E2E Site</title></head><body><a href="/page-a.html">A</a><a href="/page-b.html">B</a><a href="/secret.html">Secret</a></body></html>',
  );
  setPage('/page-a.html', '<html><head><title>Page A</title></head><body>Alpha eins</body></html>');
  setPage('/page-b.html', '<html><head><title>Page B</title></head><body>Beta zwei</body></html>');
  setPage(
    '/secret.html',
    '<html><head><title>Secret</title></head><body>Vertraulich</body></html>',
  );
}

const silentLogger = { info() {}, warn() {}, error() {} };

function ctx(config: Record<string, unknown>): SyncContext {
  return {
    sourceId: 'src_web_test',
    tenantId: 'tenant_demo',
    config,
    resolveSecret: async () => '',
    logger: silentLogger,
    sleep: async () => {},
  };
}

function config(port: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    seeds: [`http://127.0.0.1:${port}/index.html`],
    allowedHosts: [`127.0.0.1:${port}`],
    allowPrivateNetwork: true,
    respectRobotsTxt: true,
    maxPages: 20,
    maxDepth: 2,
    include: [],
    exclude: [],
    ...overrides,
  };
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === '/robots.txt') {
        return new Response(state.robots, {
          status: 200,
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
      }
      if (url.pathname === '/redirect-metadata') {
        return new Response(null, {
          status: 302,
          headers: { location: 'http://169.254.169.254/latest/meta-data/' },
        });
      }
      const page = state.pages.get(url.pathname);
      if (page === undefined) return new Response('not found', { status: 404 });
      const headers: Record<string, string> = {
        'content-type': page.contentType ?? 'text/html; charset=utf-8',
        ...(page.etag === undefined ? {} : { etag: page.etag }),
        'last-modified': new Date('2026-12-01T10:00:00.000Z').toUTCString(),
      };
      if (page.etag !== undefined && request.headers.get('if-none-match') === page.etag) {
        return new Response(null, { status: 304, headers });
      }
      return new Response(page.body, { status: 200, headers });
    },
  });
  port = server.port ?? 0;
  baseUrl = `http://127.0.0.1:${port}`;
  siteReset();
});

afterAll(() => {
  server.stop(true);
});

describe('SSRF and robots.txt protection', () => {
  test('classifies private, loopback, link-local, metadata and IPv6 addresses', () => {
    expect(classifyAddress('8.8.8.8')).toBe('public');
    expect(classifyAddress('127.0.0.1')).toBe('loopback');
    expect(classifyAddress('10.1.2.3')).toBe('private');
    expect(classifyAddress('172.16.0.1')).toBe('private');
    expect(classifyAddress('172.32.0.1')).toBe('public');
    expect(classifyAddress('192.168.1.1')).toBe('private');
    expect(classifyAddress('169.254.169.254')).toBe('metadata');
    expect(classifyAddress('::1')).toBe('loopback');
    expect(classifyAddress('fe80::1')).toBe('link_local');
    expect(classifyAddress('fd00::1234')).toBe('private');
    expect(classifyAddress('::ffff:127.0.0.1')).toBe('loopback');
    expect(classifyAddress('not-an-ip')).toBe('invalid');
  });

  test('blocks private targets unless allowPrivateNetwork is set, and metadata always', async () => {
    const localUrl = `http://127.0.0.1:${port}/index.html`;
    await expect(
      assertUrlAllowed(localUrl, { allowedHosts: ['127.0.0.1'], allowPrivateNetwork: false }),
    ).rejects.toMatchObject({ code: 'blocked_address' });
    await expect(
      assertUrlAllowed(localUrl, { allowedHosts: ['127.0.0.1'], allowPrivateNetwork: true }),
    ).resolves.toBeInstanceOf(URL);
    await expect(
      assertUrlAllowed('http://169.254.169.254/latest/meta-data/', {
        allowedHosts: ['169.254.169.254'],
        allowPrivateNetwork: true,
      }),
    ).rejects.toMatchObject({ code: 'blocked_address' });
    await expect(
      assertUrlAllowed('http://internal.example.test/', {
        allowedHosts: ['internal.example.test'],
        allowPrivateNetwork: false,
        lookup: async () => [{ address: '10.0.0.5', family: 4 }],
      }),
    ).rejects.toMatchObject({ code: 'blocked_address' });
    await expect(
      assertUrlAllowed('http://example.com/', {
        allowedHosts: ['other.example.com'],
        allowPrivateNetwork: false,
      }),
    ).rejects.toMatchObject({ code: 'host_not_allowed' });
  });

  test('parses robots.txt with specific user-agent groups and longest-match precedence', () => {
    const robots = [
      'User-agent: *',
      'Disallow: /private/',
      '',
      'User-agent: ModularAIPlatformBot',
      'Disallow: /secret.html',
      'Allow: /secret.html/public',
      'Disallow: /',
      'Allow: /$',
    ].join('\n');
    const policy = parseRobotsTxt(robots, 'ModularAIPlatformBot/0.1');
    expect(policy.isAllowed('/')).toBe(true);
    expect(policy.isAllowed('/index.html')).toBe(false);
    expect(policy.isAllowed('/secret.html')).toBe(false);
    expect(
      parseRobotsTxt('User-agent: *\nDisallow: /secret.html\n', 'OtherBot/1.0').isAllowed(
        '/secret.html',
      ),
    ).toBe(false);
    expect(
      parseRobotsTxt('User-agent: *\nDisallow: /secret.html\n', 'OtherBot/1.0').isAllowed(
        '/open.html',
      ),
    ).toBe(true);
  });

  test('rejects redirects to metadata addresses during fetch', async () => {
    const connector = createWebConnector();
    const cfg = config(port, {
      seeds: [`${baseUrl}/redirect-metadata`],
      respectRobotsTxt: false,
    });
    await expect(
      connector.fetch(ctx(cfg), {
        externalId: `${baseUrl}/redirect-metadata`,
        canonicalUri: `${baseUrl}/redirect-metadata`,
        title: 'redirect',
        mimeType: 'text/html',
        sourceModifiedAt: new Date().toISOString(),
      }),
    ).rejects.toBeInstanceOf(WebSecurityError);
  });

  test('rejects allowPrivateNetwork in production config validation', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const connector = createWebConnector();
      const result = connector.validateConfig(config(port));
      expect(result.ok).toBe(false);
      expect(result.issues.join(' ')).toContain('allowPrivateNetwork');
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});

describe('Web connector contract', () => {
  test('passes full/delta/delete/ACL contract and respects robots.txt', async () => {
    const connector = createWebConnector();
    const report = await runConnectorContract({
      connector,
      ctx: ctx(config(port)),
      invalidConfig: { seeds: [], allowedHosts: [] },
      validConfig: config(port),
      minDiscovered: 1,
      reset: async () => siteReset(),
      mutateChanged: async () => {
        setPage(
          '/page-a.html',
          '<html><head><title>Page A</title></head><body>Alpha geändert</body></html>',
        );
        return { externalId: `${baseUrl}/page-a.html` };
      },
      mutateDeleted: async () => {
        state.pages.delete('/page-b.html');
        setPage(
          '/index.html',
          '<html><head><title>E2E Site</title></head><body><a href="/page-a.html">A</a><a href="/secret.html">Secret</a></body></html>',
        );
        return { externalId: `${baseUrl}/page-b.html` };
      },
      checkAcl: (snapshot) => {
        expect(snapshot.status).toBe('valid');
        expect(snapshot.entries).toEqual([
          { principalRef: 'everyone', effect: 'allow', resolved: true },
        ]);
      },
    });
    expect(report.checks).toEqual([
      'config-validation',
      'healthcheck',
      'discover',
      'full-sync',
      'fetch',
      'acl-snapshot',
      'delta-unchanged',
      'delta-changed',
      'delete-propagation',
    ]);
    expect(report.fullUpserts).toBe(3);
  });

  test('skips robots-disallowed pages and does not index them', async () => {
    siteReset();
    const connector = createWebConnector();
    const sync = await collectSync(connector, ctx(config(port)), null);
    expect(sync.upserts.map((ref) => ref.externalId).sort()).toEqual([
      `${baseUrl}/index.html`,
      `${baseUrl}/page-a.html`,
      `${baseUrl}/page-b.html`,
    ]);
    expect(sync.upserts.some((ref) => ref.externalId.includes('secret'))).toBe(false);
    expect(sync.skipped).toContain(`${baseUrl}/secret.html`);
  });

  test('does not delete unseen pages when the crawl is truncated at maxPages', async () => {
    siteReset();
    const connector = createWebConnector();
    const first = await collectSync(connector, ctx(config(port)), null);
    expect(first.upserts).toHaveLength(3);
    const truncated = await collectSync(
      connector,
      ctx(config(port, { maxPages: 1 })),
      first.cursor,
    );
    expect(truncated.deleted).toEqual([]);
  });

  test('skips pages over maxBytesPerPage', async () => {
    siteReset();
    setPage('/page-a.html', `<html><body>${'x'.repeat(5000)}</body></html>`);
    const connector = createWebConnector();
    const sync = await collectSync(connector, ctx(config(port, { maxBytesPerPage: 1000 })), null);
    expect(sync.skipped).toContain(`${baseUrl}/page-a.html`);
    expect(sync.upserts.some((ref) => ref.externalId === `${baseUrl}/page-a.html`)).toBe(false);
  });
});
