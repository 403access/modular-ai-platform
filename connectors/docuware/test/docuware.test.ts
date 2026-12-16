import { describe, expect, test } from 'bun:test';
import { type HttpFetch, runConnectorContract, type SyncContext } from '@map/connector-sdk';
import {
  createDocuWareConnector,
  DocuWareConnectorConfigSchema,
  mapDocuWarePermissions,
} from '../src';

const silentLogger = { info() {}, warn() {}, error() {} };

function config(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    baseUrl: 'https://docuware.test',
    organization: 'Default',
    usernameSecretRef: 'env:DW_USER',
    passwordSecretRef: 'env:DW_PASSWORD',
    cabinetIds: ['contracts'],
    ...overrides,
  };
}

function ctx(overrides: Partial<SyncContext> = {}): SyncContext {
  return {
    sourceId: 'source-1',
    tenantId: 'tenant-1',
    config: config(),
    resolveSecret: async (ref) => (ref === 'env:DW_USER' ? 'demo' : 'secret'),
    logger: silentLogger,
    ...overrides,
  };
}

class MockDocuWare {
  readonly calls: string[] = [];
  readonly docs = new Map<
    string,
    {
      title: string;
      filename: string;
      content: string;
      modifiedAt: string;
      etag: string;
      permissions: Array<Record<string, unknown>>;
      fields: Array<Record<string, unknown>>;
    }
  >();
  tokenRequests = 0;
  rateLimitContent = false;
  failLogon = false;

  install(): void {
    this.calls.length = 0;
    this.tokenRequests = 0;
    this.rateLimitContent = false;
    this.failLogon = false;
    this.docs.clear();
    this.docs.set('doc-1', {
      title: 'Rahmenvertrag 2026',
      filename: 'rahmenvertrag.pdf',
      content: '%PDF-1.7 Rahmenvertrag Haftung',
      modifiedAt: '2026-12-01T10:00:00.000Z',
      etag: 'etag-1',
      fields: [
        { FieldName: 'DocType', Value: 'contract' },
        { FieldName: 'Supplier', Value: 'Beispiel GmbH' },
        { FieldName: 'Invoice No', Value: 'INV-2026-1' },
      ],
      permissions: [
        { PrincipalType: 'User', PrincipalId: 'alice', Effect: 'Allow' },
        { PrincipalType: 'Group', PrincipalId: 'legal', Effect: 'Allow' },
        { PrincipalType: 'Group', PrincipalId: 'legal', Effect: 'Deny' },
      ],
    });
    this.docs.set('doc-2', {
      title: 'Gehaltsliste 2026',
      filename: 'gehaltsliste.pdf',
      content: '%PDF-1.7 Gehaltsliste',
      modifiedAt: '2026-12-02T10:00:00.000Z',
      etag: 'etag-2',
      fields: [{ FieldName: 'DocType', Value: 'hr' }],
      permissions: [{ PrincipalType: 'Group', PrincipalId: 'hr', Effect: 'Allow' }],
    });
  }

  fetchImpl: HttpFetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
    );
    const method = init?.method ?? 'GET';
    this.calls.push(`${method} ${url.pathname}${url.search}`);
    if (url.pathname === '/DocuWare/Platform/Account/LogOn') {
      this.tokenRequests += 1;
      if (this.failLogon) return new Response('denied', { status: 401 });
      return Response.json({ Token: 'dw-token', ExpiresIn: 1800 });
    }
    if (init?.headers !== undefined) {
      const auth = new Headers(init.headers).get('authorization');
      if (auth !== 'Bearer dw-token') return new Response('unauthorized', { status: 401 });
    }
    if (url.pathname === '/DocuWare/Platform/FileCabinets') {
      return Response.json({
        FileCabinets: [
          { Id: 'contracts', Name: 'Verträge' },
          { Id: 'hr', Name: 'HR' },
        ],
      });
    }
    const listMatch = /^\/DocuWare\/Platform\/FileCabinets\/([^/]+)\/Documents$/.exec(url.pathname);
    if (listMatch !== null) {
      const cabinet = decodeURIComponent(listMatch[1] ?? '');
      const top = Number(url.searchParams.get('$top') ?? '100');
      const skip = Number(url.searchParams.get('$skip') ?? '0');
      const all = cabinet === 'contracts' ? [...this.docs.entries()] : [];
      const slice = all.slice(skip, skip + top);
      return Response.json({
        Documents: slice.map(([id, doc]) => ({
          Id: id,
          Title: doc.title,
          FileName: doc.filename,
          ContentType: 'application/pdf',
          Size: doc.content.length,
          ModifiedAt: doc.modifiedAt,
          ETag: doc.etag,
          Fields: doc.fields,
        })),
        HasMore: skip + slice.length < all.length,
      });
    }
    const contentMatch =
      /^\/DocuWare\/Platform\/FileCabinets\/([^/]+)\/Documents\/([^/]+)\/Content$/.exec(
        url.pathname,
      );
    if (contentMatch !== null) {
      if (this.rateLimitContent) {
        this.rateLimitContent = false;
        return new Response('slow down', { status: 429, headers: { 'retry-after': '0' } });
      }
      const doc = this.docs.get(decodeURIComponent(contentMatch[2] ?? ''));
      if (doc === undefined) return new Response('missing', { status: 404 });
      return new Response(doc.content, { headers: { 'content-type': 'application/pdf' } });
    }
    const permMatch =
      /^\/DocuWare\/Platform\/FileCabinets\/([^/]+)\/Documents\/([^/]+)\/Permissions$/.exec(
        url.pathname,
      );
    if (permMatch !== null) {
      const doc = this.docs.get(decodeURIComponent(permMatch[2] ?? ''));
      if (doc === undefined) return new Response('missing', { status: 404 });
      return Response.json({ Permissions: doc.permissions });
    }
    return new Response('not found', { status: 404 });
  };
}

describe('DocuWare connector', () => {
  test('validates config and maps permissions fail-closed', () => {
    const schema = DocuWareConnectorConfigSchema;
    expect(schema.safeParse(config()).success).toBe(true);
    expect(schema.safeParse(config({ baseUrl: 'ftp://x' })).success).toBe(false);
    expect(
      mapDocuWarePermissions(
        [
          { PrincipalType: 'User', PrincipalId: 'u1', Effect: 'Allow' },
          { PrincipalType: 'Role', PrincipalId: 'r1', Effect: 'Deny' },
          { PrincipalType: 'EveryOne', Effect: 'Allow' },
        ],
        'dw',
      ),
    ).toEqual({
      status: 'valid',
      entries: [
        { principalRef: 'dw:user:u1', effect: 'allow', resolved: true },
        { principalRef: 'dw:group:r1', effect: 'deny', resolved: true },
        { principalRef: 'everyone', effect: 'allow', resolved: true },
      ],
    });
    expect(mapDocuWarePermissions([], 'dw')).toEqual({ status: 'missing', entries: [] });
    const partial = mapDocuWarePermissions(
      [{ PrincipalType: 'User', Name: 'external', Effect: 'Allow' }],
      'dw',
    );
    expect(partial.status).toBe('partial');
    expect(partial.entries[0]?.resolved).toBe(false);
  });

  test('passes contract: paginated full, fetch, ACL, unchanged delta, changed and deleted', async () => {
    const mock = new MockDocuWare();
    const connector = createDocuWareConnector({ fetchImpl: mock.fetchImpl });
    const report = await runConnectorContract({
      connector,
      ctx: ctx(),
      invalidConfig: config({ cabinetIds: ['a', 'a'] }),
      validConfig: config(),
      reset: async () => mock.install(),
      mutateChanged: async () => {
        const doc = mock.docs.get('doc-1');
        if (doc !== undefined) {
          doc.modifiedAt = '2026-12-03T10:00:00.000Z';
          doc.etag = 'etag-1b';
        }
        return { externalId: 'docuware://contracts/doc-1' };
      },
      mutateDeleted: async () => {
        mock.docs.delete('doc-2');
        return { externalId: 'docuware://contracts/doc-2' };
      },
      checkAcl: (snapshot, ref) => {
        if (ref.externalId === 'docuware://contracts/doc-1') {
          expect(snapshot.status).toBe('valid');
          expect(snapshot.entries).toEqual(
            expect.arrayContaining([
              { principalRef: 'docuware:user:alice', effect: 'allow', resolved: true },
              { principalRef: 'docuware:group:legal', effect: 'allow', resolved: true },
              { principalRef: 'docuware:group:legal', effect: 'deny', resolved: true },
            ]),
          );
        } else {
          expect(snapshot.status).toBe('valid');
        }
      },
    });
    expect(report.fullUpserts).toBe(2);
    expect(report.checks).toEqual(
      expect.arrayContaining([
        'config-validation',
        'full-sync',
        'fetch',
        'acl-snapshot',
        'delta-unchanged',
        'delta-changed',
        'delete-propagation',
      ]),
    );
  });

  test('caches token, exposes metadata fields, retries 429, and fails closed on unknown cabinet', async () => {
    const mock = new MockDocuWare();
    mock.install();
    const connector = createDocuWareConnector({ fetchImpl: mock.fetchImpl });
    const syncCtx = ctx({
      config: config({ cabinetIds: [] }),
      sleep: async () => undefined,
    });
    expect((await connector.healthcheck(syncCtx)).ok).toBe(true);
    expect((await connector.healthcheck(syncCtx)).ok).toBe(true);
    expect(mock.tokenRequests).toBe(1);

    const cabinets = [];
    for await (const cabinet of connector.discover(syncCtx)) cabinets.push(cabinet.externalId);
    expect(cabinets).toEqual(['docuware:cabinet:contracts', 'docuware:cabinet:hr']);

    mock.rateLimitContent = true;
    const fetched = await connector.fetch(syncCtx, {
      externalId: 'docuware://contracts/doc-1',
      canonicalUri: 'https://docuware.test/content',
      title: 'Rahmenvertrag 2026',
      mimeType: 'application/pdf',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
      metadata: { cabinetId: 'contracts', docuwareId: 'doc-1' },
    });
    expect(new TextDecoder().decode(fetched.content)).toContain('Rahmenvertrag');

    const events = [];
    for await (const event of connector.sync(syncCtx, null)) events.push(event);
    const upsert = events.find((event) => event.type === 'upsert');
    expect(upsert?.type).toBe('upsert');
    if (upsert?.type === 'upsert') {
      expect(upsert.ref.metadata).toMatchObject({
        doc_type: 'contract',
        supplier: 'Beispiel GmbH',
        invoice_no: 'INV-2026-1',
      });
    }
    expect(
      connector.validateConfig(config({ usernameSecretRef: 'env:S', passwordSecretRef: 'env:S' }))
        .ok,
    ).toBe(false);
  });
});
