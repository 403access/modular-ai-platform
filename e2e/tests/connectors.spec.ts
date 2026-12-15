import {
  CreateBucketCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { expect, test } from '@playwright/test';
import { CONTROL_API_URL, cleanupWorkspace, seedWorkspace, WEB_URL } from './helpers';

const workspaceSlug = `e2e-connectors-${Date.now().toString(36)}`;
const workspaceName = 'E2E Connectors Workspace';
let workspaceId = '';

function sourcesUrl(path = ''): string {
  return `${CONTROL_API_URL}/api/v1/workspaces/${workspaceId}/sources${path}`;
}

test.describe('H5.2 connectors – API + real Web/S3 sources against the Compose stack', () => {
  test.beforeAll(async () => {
    const workspace = await seedWorkspace({ slug: workspaceSlug, name: workspaceName });
    workspaceId = workspace.id;
  });

  test.afterAll(async () => {
    await cleanupWorkspace(workspaceSlug);
  });

  test('S3 connector syncs a real SeaweedFS bucket via Control API: full, delta, delete, unchanged', async ({
    request,
  }) => {
    const bucket = `e2e-connectors-${Date.now().toString(36)}`;
    const hostS3 = new S3Client({
      endpoint: 'http://127.0.0.1:9000',
      region: 'eu-central-1',
      forcePathStyle: true,
      credentials: { accessKeyId: 'anonymous', secretAccessKey: 'anonymous' },
    });

    await hostS3.send(new CreateBucketCommand({ Bucket: bucket }));
    await hostS3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: 'docs/contracts/rahmenvertrag.txt',
        Body: 'Rahmenvertrag Version 1: Haftung begrenzt auf zwölf Monatsentgelte.',
        ContentType: 'text/plain',
      }),
    );
    await hostS3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: 'docs/public/notice.txt',
        Body: 'Öffentliche Bekanntmachung: Frist endet am 15. März 2027.',
        ContentType: 'text/plain',
      }),
    );

    try {
      const createSource = await request.post(sourcesUrl(), {
        data: {
          name: 'E2E S3 SeaweedFS',
          connectorType: 's3',
          config: {
            endpoint: 'http://object-store:8333',
            region: 'eu-central-1',
            bucket,
            prefix: 'docs/',
            forcePathStyle: true,
            publicPrefixes: ['docs/public/'],
            defaultPrincipalRefs: ['group:internal'],
          },
        },
      });
      expect(createSource.status()).toBe(201);
      const source = (await createSource.json()) as { id: string; hasCursor: boolean };
      expect(source.hasCursor).toBe(false);

      const health = await request.post(sourcesUrl(`/${source.id}/test`));
      expect(health.ok()).toBe(true);
      expect(await health.json()).toMatchObject({ ok: true, issues: [] });

      // 1) Voll-Sync: 2 Objekte, 2 gültige ACL-Snapshots.
      const firstSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
        data: { mode: 'delta' },
      });
      expect(firstSync.ok()).toBe(true);
      const run1 = (await firstSync.json()) as {
        id: string;
        status: string;
        counters: { upsert: number; deleted: number; skipped: number };
        aclCoverage: { valid: number; partial: number; missing: number; stale: number };
        finishedAt: string | null;
      };
      expect(run1).toMatchObject({
        status: 'completed',
        counters: { upsert: 2, deleted: 0, skipped: 0 },
        aclCoverage: { valid: 2, partial: 0, missing: 0, stale: 0 },
      });
      expect(run1.finishedAt).not.toBeNull();

      const fetchedRun = await request.get(
        `${CONTROL_API_URL}/api/v1/workspaces/${workspaceId}/sync-runs/${run1.id}`,
      );
      expect(fetchedRun.ok()).toBe(true);
      expect(await fetchedRun.json()).toMatchObject({ id: run1.id, status: 'completed' });

      // 2) Delta: eines geändert, eines neu, eines gelöscht.
      await hostS3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: 'docs/contracts/rahmenvertrag.txt',
          Body: 'Rahmenvertrag Version 2: Haftung begrenzt auf 24 Monatsentgelte.',
          ContentType: 'text/plain',
        }),
      );
      await hostS3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: 'docs/contracts/nachtrag.txt',
          Body: 'Nachtrag zum Rahmenvertrag: Laufzeit bis 31. Dezember 2028.',
          ContentType: 'text/plain',
        }),
      );
      await hostS3.send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/public/notice.txt' }));

      const secondSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
        data: { mode: 'delta' },
      });
      const run2 = (await secondSync.json()) as {
        counters: { upsert: number; deleted: number; skipped: number };
        aclCoverage: { valid: number; partial: number; missing: number; stale: number };
      };
      expect(run2).toMatchObject({
        counters: { upsert: 2, deleted: 1, skipped: 0 },
        aclCoverage: { valid: 2, partial: 0, missing: 0, stale: 0 },
      });

      // 3) Unveränderter Delta-Lauf: keine Upserts/Deletes.
      const thirdSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
        data: { mode: 'delta' },
      });
      const run3 = (await thirdSync.json()) as {
        counters: { upsert: number; deleted: number; skipped: number };
      };
      expect(run3.counters).toEqual({ upsert: 0, acl_changed: 0, deleted: 0, skipped: 0 });

      // Quellenliste zeigt persistierten Cursor; Sync-Historie enthält 3 Läufe.
      const sources = await request.get(sourcesUrl());
      const listed = (await sources.json()) as { items: Array<{ id: string; hasCursor: boolean }> };
      expect(listed.items.find((item) => item.id === source.id)?.hasCursor).toBe(true);
      const runs = await request.get(sourcesUrl(`/${source.id}/sync-runs`));
      expect(((await runs.json()) as { items: unknown[] }).items).toHaveLength(3);

      // Quelle löschen.
      const deletedSource = await request.delete(sourcesUrl(`/${source.id}`));
      expect(deletedSource.status()).toBe(204);
    } finally {
      await hostS3
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/contracts/rahmenvertrag.txt' }))
        .catch(() => undefined);
      await hostS3
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/contracts/nachtrag.txt' }))
        .catch(() => undefined);
      await hostS3
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: 'docs/public/notice.txt' }))
        .catch(() => undefined);
    }
  });

  test('Web connector crawls the static fixture site through Nginx, respects robots.txt and ACL coverage', async ({
    request,
  }) => {
    // Fixture-Seite ist über Nginx erreichbar und enthält index → page-a, page-b, secret (robots-disallowed).
    const fixture = await request.get(`${WEB_URL}/e2e-site/index.html`);
    expect(fixture.ok()).toBe(true);
    expect(await fixture.text()).toContain('Seite A');

    const createSource = await request.post(sourcesUrl(), {
      data: {
        name: 'E2E Web Fixture',
        connectorType: 'web',
        config: {
          seeds: ['http://web/e2e-site/index.html'],
          allowedHosts: ['web'],
          allowPrivateNetwork: true,
          respectRobotsTxt: true,
          maxPages: 20,
          maxDepth: 2,
        },
      },
    });
    expect(createSource.status()).toBe(201);
    const source = (await createSource.json()) as { id: string };

    const health = await request.post(sourcesUrl(`/${source.id}/test`));
    expect(health.ok()).toBe(true);
    expect(await health.json()).toMatchObject({ ok: true });

    const firstSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
      data: { mode: 'delta' },
    });
    expect(firstSync.ok()).toBe(true);
    const run1 = (await firstSync.json()) as {
      status: string;
      counters: { upsert: number; deleted: number; skipped: number };
      aclCoverage: { valid: number; partial: number };
    };
    expect(run1).toMatchObject({
      status: 'completed',
      counters: { upsert: 3, deleted: 0, skipped: 1 },
      aclCoverage: { valid: 3, partial: 0 },
    });

    const secondSync = await request.post(sourcesUrl(`/${source.id}/sync`), {
      data: { mode: 'delta' },
    });
    const run2 = (await secondSync.json()) as {
      counters: { upsert: number; deleted: number; skipped: number };
    };
    expect(run2.counters).toEqual({ upsert: 0, acl_changed: 0, deleted: 0, skipped: 1 });

    const deleteSource = await request.delete(sourcesUrl(`/${source.id}`));
    expect(deleteSource.status()).toBe(204);
  });
});
