import { describe, expect, test } from 'bun:test';
import { GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { collectSync, runConnectorContract, type SyncContext } from '@map/connector-sdk';
import { createS3Connector, type S3ClientLike, type S3Command } from '../src';

type FakeObject = { body: Uint8Array; etag: string; lastModified: Date; contentType: string };

class FakeS3Client implements S3ClientLike {
  readonly objects = new Map<string, FakeObject>();
  pageSize = 2;
  failNextList = false;

  put(key: string, text: string, contentType = 'text/plain'): void {
    const body = new TextEncoder().encode(text);
    this.objects.set(key, {
      body,
      etag: `"etag-${Bun.hash(text).toString(16)}"`,
      lastModified: new Date('2026-12-01T10:00:00.000Z'),
      contentType,
    });
  }

  delete(key: string): void {
    this.objects.delete(key);
  }

  async send(command: S3Command): Promise<unknown> {
    const input = command.input;
    if (command instanceof ListObjectsV2Command) {
      if (this.failNextList) {
        this.failNextList = false;
        throw new Error('S3 list failed');
      }
      const bucket = String(input.Bucket ?? '');
      if (bucket !== 'test-bucket') throw new Error('NoSuchBucket');
      const prefix = String(input.Prefix ?? '');
      const token =
        typeof input.ContinuationToken === 'string' ? input.ContinuationToken : undefined;
      const offset = token === undefined ? 0 : Number(token);
      const keys = [...this.objects.keys()].filter((key) => key.startsWith(prefix)).sort();
      const page = keys.slice(offset, offset + this.pageSize);
      const nextOffset = offset + this.pageSize;
      const isTruncated = nextOffset < keys.length;
      return {
        Contents: page.map((key) => {
          const object = this.objects.get(key);
          if (object === undefined) throw new Error(`Missing fake object ${key}`);
          return {
            Key: key,
            ETag: object.etag,
            LastModified: object.lastModified,
            Size: object.body.byteLength,
          };
        }),
        IsTruncated: isTruncated,
        ...(isTruncated ? { NextContinuationToken: String(nextOffset) } : {}),
      };
    }
    if (command instanceof GetObjectCommand) {
      const key = String(input.Key ?? '');
      const object = this.objects.get(key);
      if (object === undefined) throw new Error('NoSuchKey');
      return {
        Body: object.body,
        ContentType: object.contentType,
        ContentLength: object.body.byteLength,
        ETag: object.etag,
      };
    }
    throw new Error('Unsupported command in fake S3 client');
  }
}

const silentLogger = { info() {}, warn() {}, error() {} };

function ctx(_client: FakeS3Client, configOverrides: Record<string, unknown> = {}): SyncContext {
  return {
    sourceId: 'src_s3_test',
    tenantId: 'tenant_demo',
    config: {
      region: 'eu-central-1',
      bucket: 'test-bucket',
      prefix: 'docs/',
      forcePathStyle: true,
      include: [],
      exclude: [],
      publicPrefixes: ['docs/public/'],
      defaultPrincipalRefs: ['group:internal'],
      ...configOverrides,
    },
    resolveSecret: async () => 'unused',
    logger: silentLogger,
  };
}

function seed(client: FakeS3Client): void {
  client.objects.clear();
  client.put('docs/contract.txt', 'Rahmenvertrag Haftung');
  client.put('docs/note.md', '# Notiz\nZahlungsziel 30 Tage', 'text/markdown');
  client.put('docs/public/notice.txt', 'Öffentliche Bekanntmachung');
  client.put('ignored/other.txt', 'nicht im Prefix');
}

describe('S3 connector contract', () => {
  test('passes full/delta/delete/ACL contract with paginated listing', async () => {
    const client = new FakeS3Client();
    const connector = createS3Connector({ client });
    const report = await runConnectorContract({
      connector,
      ctx: ctx(client),
      invalidConfig: { bucket: 'x' },
      validConfig: ctx(client).config,
      reset: async () => seed(client),
      mutateChanged: async () => {
        client.put('docs/contract.txt', 'Rahmenvertrag Haftung geändert');
        return { externalId: 's3://test-bucket/docs/contract.txt' };
      },
      mutateDeleted: async () => {
        client.delete('docs/note.md');
        return { externalId: 's3://test-bucket/docs/note.md' };
      },
      checkAcl: (snapshot, ref) => {
        expect(snapshot.status).toBe('valid');
        if (ref.externalId === 's3://test-bucket/docs/public/notice.txt') {
          expect(snapshot.entries).toEqual([
            { principalRef: 'everyone', effect: 'allow', resolved: true },
          ]);
        } else {
          expect(snapshot.entries).toEqual([
            { principalRef: 'group:internal', effect: 'allow', resolved: true },
          ]);
        }
      },
    });
    expect(report.fullUpserts).toBe(3);
    expect(report.checks).toContain('delete-propagation');
  });

  test('second sync without changes produces no upserts and no deletes', async () => {
    const client = new FakeS3Client();
    seed(client);
    const connector = createS3Connector({ client });
    const first = await collectSync(connector, ctx(client), null);
    expect(first.upserts).toHaveLength(3);
    const second = await collectSync(connector, ctx(client), first.cursor);
    expect(second.upserts).toHaveLength(0);
    expect(second.deleted).toHaveLength(0);
  });

  test('returns partial ACL when neither public prefix nor default principals match', async () => {
    const client = new FakeS3Client();
    seed(client);
    const connector = createS3Connector({ client });
    const sync = await collectSync(
      connector,
      ctx(client, { defaultPrincipalRefs: [], publicPrefixes: [] }),
      null,
    );
    const contract = sync.upserts.find((ref) => ref.externalId.endsWith('contract.txt'));
    if (contract === undefined) throw new Error('contract document missing');
    const snapshot = await connector.fetchAcl(
      ctx(client, { defaultPrincipalRefs: [], publicPrefixes: [] }),
      contract,
    );
    expect(snapshot.status).toBe('partial');
    expect(snapshot.entries).toEqual([]);
  });

  test('skips oversized objects and reports fetch errors for missing objects', async () => {
    const client = new FakeS3Client();
    seed(client);
    client.objects.set('docs/huge.txt', {
      body: new Uint8Array(5000),
      etag: '"huge"',
      lastModified: new Date('2026-12-01T10:00:00.000Z'),
      contentType: 'text/plain',
    });
    const connector = createS3Connector({ client });
    const sync = await collectSync(connector, ctx(client, { maxObjectSizeBytes: 1000 }), null);
    expect(sync.skipped).toContain('s3://test-bucket/docs/huge.txt');
    expect(sync.upserts.some((ref) => ref.externalId.endsWith('huge.txt'))).toBe(false);

    const first = sync.upserts[0];
    if (first === undefined) throw new Error('expected at least one upsert');
    const missing = {
      ...first,
      externalId: 's3://test-bucket/docs/missing.txt',
      metadata: { bucket: 'test-bucket', key: 'docs/missing.txt' },
    };
    await expect(connector.fetch(ctx(client), missing)).rejects.toThrow('NoSuchKey');
  });

  test('validates credential secret refs must be configured together', () => {
    const connector = createS3Connector({ client: new FakeS3Client() });
    const config = ctx(new FakeS3Client()).config;
    expect(connector.validateConfig({ ...config, accessKeyIdSecretRef: 'env:KEY' }).ok).toBe(false);
    expect(
      connector.validateConfig({
        ...config,
        accessKeyIdSecretRef: 'env:KEY',
        secretAccessKeySecretRef: 'env:SECRET',
      }).ok,
    ).toBe(true);
  });

  test('healthcheck reports listing failures', async () => {
    const client = new FakeS3Client();
    client.failNextList = true;
    const connector = createS3Connector({ client });
    const result = await connector.healthcheck(ctx(client));
    expect(result.ok).toBe(false);
    expect(result.detail).toContain('S3 list failed');
  });
});
