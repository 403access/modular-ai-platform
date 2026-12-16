import { describe, expect, test } from 'bun:test';
import { type HttpFetch, runConnectorContract, type SyncContext } from '@map/connector-sdk';
import { createExchangeConnector, mapExchangeAcl } from '../src';

const silentLogger = { info() {}, warn() {}, error() {} };

function config(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    tenantId: 'tenant-1',
    clientId: 'client-1',
    clientSecretRef: 'env:EX_SECRET',
    mailboxes: [
      {
        id: 'shared@example.test',
        name: 'Shared Mailbox',
        folder: 'inbox',
        principalRefs: ['group:shared'],
      },
    ],
    loginBaseUrl: 'https://login.test',
    graphBaseUrl: 'https://graph.test/v1.0',
    maxRetries: 2,
    retryBaseDelayMs: 1,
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

class MockGraph {
  mode: 'initial' | 'unchanged' | 'changed' | 'deleted' = 'initial';
  tokenRequests = 0;
  rateLimitNextMessage = false;
  includePrivate = false;

  install(): void {
    this.mode = 'initial';
    this.tokenRequests = 0;
    this.rateLimitNextMessage = false;
    this.includePrivate = false;
  }

  private message(
    id: string,
    subject: string,
    body: string,
    sensitivity = 'Normal',
    changeKey = `ck-${id}`,
  ): Record<string, unknown> {
    return {
      id,
      subject,
      from: { emailAddress: { name: 'Alice', address: 'alice@example.test' } },
      receivedDateTime: '2026-12-01T10:00:00.000Z',
      hasAttachments: false,
      changeKey,
      internetMessageId: `<${id}@example.test>`,
      webLink: `https://outlook.office.com/mail/${id}`,
      body: { contentType: 'text', content: body },
      sensitivity,
    };
  }

  fetchImpl: HttpFetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
    );
    const pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith('/oauth2/v2.0/token')) {
      this.tokenRequests += 1;
      return Response.json({ access_token: 'ex-token', expires_in: 3600 });
    }
    const auth = new Headers(init?.headers).get('authorization');
    if (auth !== 'Bearer ex-token') return new Response('unauthorized', { status: 401 });
    if (pathname === '/v1.0/users/shared@example.test/mailFolders/inbox/messages') {
      return Response.json({ value: [] });
    }
    if (pathname === '/v1.0/users/shared@example.test/mailFolders/inbox/messages/delta') {
      const token = url.searchParams.get('$deltatoken');
      const base =
        'https://graph.test/v1.0/users/shared@example.test/mailFolders/inbox/messages/delta';
      if (token === null) {
        const values = [
          this.message('m1', 'Rahmenvertrag', 'Die Haftung im Exchange Postfach ist begrenzt.'),
          this.message('m2', 'Rechnung', 'Rechnung 2026-114'),
          ...(this.includePrivate
            ? [this.message('m3', 'Privat', 'Persönliche Nachricht', 'Private')]
            : []),
        ];
        return Response.json({ value: values, '@odata.deltaLink': `${base}?$deltatoken=1` });
      }
      if (this.mode === 'unchanged' || this.mode === 'initial') {
        return Response.json({ value: [], '@odata.deltaLink': `${base}?$deltatoken=2` });
      }
      if (this.mode === 'changed') {
        return Response.json({
          value: [
            this.message(
              'm1',
              'Rahmenvertrag aktualisiert',
              'Neue Haftungsgrenze.',
              'Normal',
              'ck-m1b',
            ),
          ],
          '@odata.deltaLink': `${base}?$deltatoken=3`,
        });
      }
      return Response.json({
        value: [{ id: 'm2', '@removed': { reason: 'deleted' } }],
        '@odata.deltaLink': `${base}?$deltatoken=4`,
      });
    }
    const messageMatch = /^\/v1\.0\/users\/shared@example\.test\/messages\/(.+)$/.exec(pathname);
    if (messageMatch !== null) {
      if (this.rateLimitNextMessage) {
        this.rateLimitNextMessage = false;
        return new Response('slow down', { status: 429, headers: { 'retry-after': '0' } });
      }
      const id = decodeURIComponent(messageMatch[1] ?? '');
      return Response.json(
        this.message(id, 'Rahmenvertrag', 'Die Haftung im Exchange Postfach ist begrenzt.'),
      );
    }
    return new Response('not found', { status: 404 });
  };
}

describe('Exchange connector', () => {
  test('validates config and maps mailbox ACL fail-closed', () => {
    const connector = createExchangeConnector();
    expect(connector.validateConfig(config()).ok).toBe(true);
    expect(connector.validateConfig(config({ mailboxes: [] })).ok).toBe(false);
    expect(connector.validateConfig(config({ mailboxes: [{ id: 'a' }, { id: 'a' }] })).ok).toBe(
      false,
    );
    expect(
      mapExchangeAcl({ id: 'm', folder: 'inbox', principalRefs: ['group:shared'], public: false }),
    ).toEqual({
      status: 'valid',
      entries: [{ principalRef: 'group:shared', effect: 'allow', resolved: true }],
    });
    const partial = mapExchangeAcl({ id: 'm', folder: 'inbox', principalRefs: [], public: false });
    expect(partial.status).toBe('partial');
    expect(partial.entries[0]?.resolved).toBe(false);
  });

  test('passes contract for Mail delta, fetch, ACL, unchanged delta, change and delete', async () => {
    const graph = new MockGraph();
    graph.install();
    const connector = createExchangeConnector({ fetchImpl: graph.fetchImpl });
    const report = await runConnectorContract({
      connector,
      ctx: ctx(),
      invalidConfig: config({ mailboxes: [] }),
      validConfig: config(),
      reset: async () => graph.install(),
      mutateChanged: async () => {
        graph.mode = 'changed';
        return { externalId: 'exchange://shared@example.test/m1' };
      },
      mutateDeleted: async () => {
        graph.mode = 'deleted';
        return { externalId: 'exchange://shared@example.test/m2' };
      },
      checkAcl: (snapshot) => {
        expect(snapshot.status).toBe('valid');
        expect(snapshot.entries).toContainEqual({
          principalRef: 'group:shared',
          effect: 'allow',
          resolved: true,
        });
      },
    });
    expect(report.fullUpserts).toBe(2);
    const fetched = await connector.fetch(ctx(), {
      externalId: 'exchange://shared@example.test/m1',
      canonicalUri: 'https://outlook.office.com/mail/m1',
      title: 'Rahmenvertrag',
      mimeType: 'text/plain',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(new TextDecoder().decode(fetched.content)).toContain('Exchange Postfach');
  });

  test('caches token, skips sensitive messages, retries 429 and reports missing mailbox ACL', async () => {
    const graph = new MockGraph();
    graph.install();
    graph.includePrivate = true;
    const connector = createExchangeConnector({ fetchImpl: graph.fetchImpl });
    const syncCtx = ctx({ sleep: async () => undefined });
    expect((await connector.healthcheck(syncCtx)).ok).toBe(true);
    expect((await connector.healthcheck(syncCtx)).ok).toBe(true);
    expect(graph.tokenRequests).toBe(1);

    const events = [];
    for await (const event of connector.sync(syncCtx, null)) events.push(event);
    expect(events.filter((event) => event.type === 'upsert')).toHaveLength(2);
    expect(
      events.some(
        (event) =>
          event.type === 'skipped' &&
          event.externalId === 'exchange://shared@example.test/m3' &&
          event.reason.includes('sensitivity_blocked'),
      ),
    ).toBe(true);

    graph.rateLimitNextMessage = true;
    const fetched = await connector.fetch(syncCtx, {
      externalId: 'exchange://shared@example.test/m1',
      canonicalUri: 'https://outlook.office.com/mail/m1',
      title: 'Rahmenvertrag',
      mimeType: 'text/plain',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(fetched.content.length).toBeGreaterThan(0);

    const partial = await connector.fetchAcl(
      ctx({
        config: config({
          mailboxes: [
            { id: 'shared@example.test', folder: 'inbox', principalRefs: [], public: false },
          ],
        }),
      }),
      {
        externalId: 'exchange://shared@example.test/m1',
        canonicalUri: 'https://outlook.office.com/mail/m1',
        title: 'Rahmenvertrag',
        mimeType: 'text/plain',
        sourceModifiedAt: '2026-12-01T10:00:00.000Z',
      },
    );
    expect(partial.status).toBe('partial');
    expect(partial.entries[0]?.resolved).toBe(false);
  });
});
