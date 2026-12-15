import { chunks, createDb, databaseUrl, documents } from '@map/db';
import { expect, test } from '@playwright/test';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  CONTROL_API_URL,
  cleanupWorkspace,
  queryToken,
  seedWorkspace,
  WEB_URL,
  waitFor,
} from './helpers';

const workspaceSlug = `e2e-enterprise-${Date.now().toString(36)}`;
let workspaceId = '';

function sourcesUrl(path = ''): string {
  return `${CONTROL_API_URL}/api/v1/workspaces/${workspaceId}/sources${path}`;
}

test.describe('H6.1 Enterprise connectors – DocuWare + WebDAV against mock-enterprise', () => {
  test.beforeAll(async () => {
    const workspace = await seedWorkspace({
      slug: workspaceSlug,
      name: 'E2E Enterprise Connectors Workspace',
    });
    workspaceId = workspace.id;
  });

  test.afterAll(async () => {
    await cleanupWorkspace(workspaceSlug);
  });

  test('catalog exposes community + enterprise modules with edition/maturity metadata', async ({
    request,
  }) => {
    const response = await request.get(`${CONTROL_API_URL}/api/v1/connectors`);
    expect(response.ok()).toBe(true);
    const body = (await response.json()) as {
      items: Array<{
        connectorType: string;
        edition: string;
        maturity: string;
        documentationUrl: string | null;
      }>;
    };
    const byType = new Map(body.items.map((item) => [item.connectorType, item]));
    for (const type of ['smb', 'web', 's3', 'm365', 'webdav', 'nfs', 'docuware', 'exchange']) {
      expect(byType.get(type), `connector ${type}`).toBeDefined();
    }
    expect(byType.get('docuware')).toMatchObject({ edition: 'enterprise', maturity: 'beta' });
    expect(byType.get('exchange')).toMatchObject({ edition: 'enterprise', maturity: 'beta' });
    expect(byType.get('webdav')).toMatchObject({ edition: 'community' });
  });

  test('DocuWare syncs paginated documents with index fields and ACLs; WebDAV syncs with header ACL; both are queryable', async ({
    request,
  }) => {
    const { db, close } = createDb(databaseUrl());
    try {
      const docuwareSource = await request.post(sourcesUrl(), {
        data: {
          name: 'E2E DocuWare',
          connectorType: 'docuware',
          config: {
            baseUrl: 'http://mock-enterprise:8091',
            organization: 'Default',
            usernameSecretRef: 'env:DOCUWARE_USER',
            passwordSecretRef: 'env:DOCUWARE_PASSWORD',
            cabinetIds: ['contracts'],
          },
        },
      });
      expect(docuwareSource.status()).toBe(201);
      const dw = (await docuwareSource.json()) as { id: string };

      const dwTest = await request.post(sourcesUrl(`/${dw.id}/test`));
      expect(dwTest.ok()).toBe(true);
      expect(await dwTest.json()).toMatchObject({ ok: true, issues: [] });

      const dwSync = await request.post(sourcesUrl(`/${dw.id}/sync`), {
        data: { mode: 'delta' },
      });
      expect(dwSync.ok()).toBe(true);
      const dwRun = (await dwSync.json()) as {
        status: string;
        counters: { upsert: number; deleted: number };
        aclCoverage: { valid: number; partial: number };
      };
      expect(dwRun).toMatchObject({
        status: 'completed',
        counters: { upsert: 2, deleted: 0 },
        aclCoverage: { valid: 2, partial: 0 },
      });

      const dwDocs = await waitFor(
        async () => {
          const docs = await db
            .select()
            .from(documents)
            .where(and(eq(documents.tenantId, workspaceId), eq(documents.sourceId, dw.id)));
          const active = docs.filter((doc) => doc.status === 'active');
          if (active.length < 2) return null;
          const chunkRows = await db
            .select()
            .from(chunks)
            .where(
              and(
                eq(chunks.tenantId, workspaceId),
                inArray(
                  chunks.documentId,
                  active.map((doc) => doc.id),
                ),
              ),
            );
          return chunkRows.length >= 2 && chunkRows.every((chunk) => chunk.aclStatus === 'valid')
            ? { docs: active, chunks: chunkRows }
            : null;
        },
        { label: 'DocuWare ingestion' },
      );
      const contractDoc = dwDocs.docs.find((doc) => doc.externalId === 'docuware://contracts/dw-1');
      expect(contractDoc?.metadata).toMatchObject({
        doc_type: 'contract',
        supplier: 'Beispiel GmbH',
        invoice_no: 'INV-2026-1',
      });
      const contractChunk = dwDocs.chunks.find((chunk) =>
        chunk.text.includes('Haftung im Rahmenvertrag'),
      );
      expect(contractChunk?.allowedPrincipals).toEqual(
        expect.arrayContaining(['docuware:group:legal', 'docuware:user:alice']),
      );
      const hrChunk = dwDocs.chunks.find((chunk) => chunk.text.includes('Gehaltsliste'));
      expect(hrChunk?.allowedPrincipals).toEqual(['docuware:group:hr']);

      // Enterprise-Query: legal-Token sieht den Vertrag, HR-Token nicht.
      const legalToken = queryToken({
        tenantId: workspaceId,
        userId: 'user:legal',
        groups: ['docuware:group:legal'],
      });
      const legalQuery = await request.post(`${WEB_URL}/api/v1/query`, {
        headers: { Authorization: `Bearer ${legalToken}` },
        data: { query: 'Welche Haftung ist im Rahmenvertrag auf zwölf Monatsentgelte begrenzt?' },
      });
      expect(legalQuery.ok()).toBe(true);
      const legalBody = (await legalQuery.json()) as {
        status: string;
        citations: Array<{ document_id: string }>;
      };
      expect(legalBody.status).toBe('answered');
      expect(legalBody.citations.some((citation) => citation.document_id === contractDoc?.id)).toBe(
        true,
      );

      const hrToken = queryToken({
        tenantId: workspaceId,
        userId: 'user:hr',
        groups: ['docuware:group:hr'],
      });
      const hrQuery = await request.post(`${WEB_URL}/api/v1/query`, {
        headers: { Authorization: `Bearer ${hrToken}` },
        data: { query: 'Welche Haftung ist im Rahmenvertrag auf zwölf Monatsentgelte begrenzt?' },
      });
      const hrBody = (await hrQuery.json()) as { status: string; citations: unknown[] };
      expect(hrBody.status).toBe('insufficient_evidence');
      expect(hrBody.citations).toEqual([]);

      // Unveränderter Delta-Lauf erzeugt keine neuen Jobs/Chunks.
      const dwUnchanged = await request.post(sourcesUrl(`/${dw.id}/sync`), {
        data: { mode: 'delta' },
      });
      const dwUnchangedBody = (await dwUnchanged.json()) as {
        counters: { upsert: number; deleted: number };
      };
      expect(dwUnchangedBody.counters).toEqual({
        upsert: 0,
        acl_changed: 0,
        deleted: 0,
        skipped: 0,
      });

      // WebDAV
      const webdavSource = await request.post(sourcesUrl(), {
        data: {
          name: 'E2E WebDAV',
          connectorType: 'webdav',
          config: { baseUrl: 'http://mock-enterprise:8091/dav/' },
        },
      });
      expect(webdavSource.status()).toBe(201);
      const dav = (await webdavSource.json()) as { id: string };
      const davTest = await request.post(sourcesUrl(`/${dav.id}/test`));
      expect(davTest.ok()).toBe(true);
      expect(await davTest.json()).toMatchObject({ ok: true });
      const davSync = await request.post(sourcesUrl(`/${dav.id}/sync`), {
        data: { mode: 'delta' },
      });
      const davRun = (await davSync.json()) as {
        status: string;
        counters: { upsert: number };
        aclCoverage: { valid: number; partial: number };
      };
      expect(davRun).toMatchObject({
        status: 'completed',
        counters: { upsert: 1 },
        aclCoverage: { valid: 1, partial: 0 },
      });
      const davChunks = await waitFor(
        async () => {
          const docs = await db
            .select()
            .from(documents)
            .where(and(eq(documents.tenantId, workspaceId), eq(documents.sourceId, dav.id)));
          if (docs.length === 0) return null;
          const chunkRows = await db
            .select()
            .from(chunks)
            .where(eq(chunks.documentId, docs[0]?.id ?? ''));
          return chunkRows.length > 0 ? chunkRows : null;
        },
        { label: 'WebDAV ingestion' },
      );
      expect(davChunks[0]?.allowedPrincipals).toEqual(['group:legal']);
      expect(davChunks[0]?.text).toContain('WebDAV-Vertrag');

      const dwJobs = await db.execute(
        sql`select count(*)::int as count from jobs where tenant_id = ${workspaceId} and payload->>'sourceId' = ${dw.id} and status = 'completed'`,
      );
      expect(Number((dwJobs[0] as { count?: number } | undefined)?.count ?? 0)).toBe(2);

      await request.delete(sourcesUrl(`/${dw.id}`));
      await request.delete(sourcesUrl(`/${dav.id}`));
    } finally {
      await close();
    }
  });
});
