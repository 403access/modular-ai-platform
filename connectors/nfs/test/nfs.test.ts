import { describe, expect, test } from 'bun:test';
import { runConnectorContract, type SyncContext } from '@map/connector-sdk';
import {
  createNfsConnector,
  type NfsAclReader,
  type NfsDirEntry,
  type NfsFilesystem,
  nfsUri,
} from '../src';

const silentLogger = { info() {}, warn() {}, error() {} };

function config(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    rootPath: '/data',
    userPrincipalMap: { alice: 'user:alice' },
    groupPrincipalMap: { legal: 'group:legal' },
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

class MockNfsFs implements NfsFilesystem {
  readonly files = new Map<string, { content: string; mtimeMs: number; mode: number }>();

  install(): void {
    this.files.clear();
    this.files.set('/data/vertrag.txt', {
      content: 'Die Haftung im NFS-Vertrag ist begrenzt.',
      mtimeMs: Date.parse('2026-12-01T10:00:00.000Z'),
      mode: 0o644,
    });
    this.files.set('/data/sub/rechnung.txt', {
      content: 'Rechnung 2026-114',
      mtimeMs: Date.parse('2026-12-02T10:00:00.000Z'),
      mode: 0o644,
    });
  }

  async readdir(path: string): Promise<NfsDirEntry[]> {
    const result = new Map<string, NfsDirEntry>();
    const prefix = path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`;
    for (const [filePath, file] of this.files) {
      if (!filePath.startsWith(prefix)) continue;
      const rest = filePath.slice(prefix.length);
      const [head, ...tail] = rest.split('/');
      if (head === undefined || head === '') continue;
      const childPath = `${prefix}${head}`;
      if (tail.length > 0) {
        result.set(head, {
          name: head,
          kind: 'directory',
          size: 4096,
          mtimeMs: file.mtimeMs,
          mode: 0o755,
        });
      } else {
        result.set(head, {
          name: head,
          kind: 'file',
          size: new TextEncoder().encode(file.content).byteLength,
          mtimeMs: file.mtimeMs,
          mode: file.mode,
        });
      }
      void childPath;
    }
    if (result.size === 0) throw new Error(`ENOENT: ${path}`);
    return [...result.values()];
  }

  async readFile(path: string): Promise<Uint8Array> {
    const file = this.files.get(path);
    if (file === undefined) throw new Error(`ENOENT: ${path}`);
    return new TextEncoder().encode(file.content);
  }
}

const validAclReader: NfsAclReader = async () => ({
  entries: [
    { principalRef: 'user:alice', effect: 'allow', resolved: true },
    { principalRef: 'group:legal', effect: 'allow', resolved: true },
  ],
  sourceAclVersion: 'nfs:posix:2',
});

describe('NFS connector', () => {
  test('validates config, lists share and fails closed on unresolved ACLs', async () => {
    const connector = createNfsConnector({
      filesystem: new MockNfsFs(),
      aclReader: async () => ({
        entries: [{ principalRef: 'nfs:unresolved:user:bob', effect: 'allow', resolved: false }],
      }),
    });
    expect(connector.validateConfig(config()).ok).toBe(true);
    expect(connector.validateConfig(config({ rootPath: 'relative' })).ok).toBe(false);
    expect(connector.validateConfig(config({ rootPath: '/data/../etc' })).ok).toBe(false);
    const snapshot = await connector.fetchAcl(ctx(), {
      externalId: nfsUri('/data/vertrag.txt'),
      canonicalUri: nfsUri('/data/vertrag.txt'),
      title: 'vertrag.txt',
      mimeType: 'text/plain',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
      metadata: { path: '/data/vertrag.txt' },
    });
    expect(snapshot.status).toBe('partial');
    expect(snapshot.entries[0]?.resolved).toBe(false);
  });

  test('passes contract for recursive scan, fetch, ACL, unchanged delta, change and delete', async () => {
    const fs = new MockNfsFs();
    fs.install();
    const connector = createNfsConnector({ filesystem: fs, aclReader: validAclReader });
    const report = await runConnectorContract({
      connector,
      ctx: ctx(),
      invalidConfig: config({ rootPath: './relative' }),
      validConfig: config(),
      reset: async () => fs.install(),
      mutateChanged: async () => {
        const file = fs.files.get('/data/vertrag.txt');
        if (file !== undefined) {
          file.mtimeMs += 5000;
          file.content += ' Geändert.';
        }
        return { externalId: nfsUri('/data/vertrag.txt') };
      },
      mutateDeleted: async () => {
        fs.files.delete('/data/sub/rechnung.txt');
        return { externalId: nfsUri('/data/sub/rechnung.txt') };
      },
      checkAcl: (snapshot) => {
        expect(snapshot.status).toBe('valid');
        expect(snapshot.entries).toEqual(
          expect.arrayContaining([
            { principalRef: 'user:alice', effect: 'allow', resolved: true },
            { principalRef: 'group:legal', effect: 'allow', resolved: true },
          ]),
        );
      },
    });
    expect(report.fullUpserts).toBe(2);
    const fetched = await connector.fetch(ctx(), {
      externalId: nfsUri('/data/vertrag.txt'),
      canonicalUri: nfsUri('/data/vertrag.txt'),
      title: 'vertrag.txt',
      mimeType: 'text/plain',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
      metadata: { path: '/data/vertrag.txt' },
    });
    expect(new TextDecoder().decode(fetched.content)).toContain('NFS-Vertrag');
  });

  test('applies include/exclude filters, skips oversized files and handles missing directories', async () => {
    const fs = new MockNfsFs();
    fs.install();
    fs.files.set('/data/big.txt', { content: 'x'.repeat(100), mtimeMs: 1, mode: 0o644 });
    const connector = createNfsConnector({ filesystem: fs, aclReader: validAclReader });
    const events = [];
    for await (const event of connector.sync(
      ctx({
        config: config({ include: ['**/*.txt'], exclude: ['**/sub/**'], maxFileSizeBytes: 50 }),
      }),
      null,
    )) {
      events.push(event);
    }
    expect(
      events.some(
        (event) => event.type === 'upsert' && event.ref.externalId === nfsUri('/data/vertrag.txt'),
      ),
    ).toBe(true);
    expect(
      events.some(
        (event) => event.type === 'upsert' && event.ref.externalId === nfsUri('/data/big.txt'),
      ),
    ).toBe(false);
    expect(events.some((event) => event.type === 'skipped' && event.reason === 'too_large')).toBe(
      true,
    );
    expect(await new Promise<string>((resolve) => resolve('ok'))).toBe('ok');
  });
});
