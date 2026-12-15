import { describe, expect, test } from 'bun:test';
import { runConnectorContract, type SyncContext } from '@map/connector-sdk';
import {
  createSmbConnector,
  normalizeSmbPath,
  type SmbEntry,
  type SmbSecurityDescriptor,
  type SmbTransport,
} from '../src';

type FakeFile = {
  content: Uint8Array;
  modifiedAt: string;
  acl: SmbSecurityDescriptor | null;
};

class FakeSmbTransport implements SmbTransport {
  readonly files = new Map<string, FakeFile>();

  put(
    path: string,
    text: string,
    acl: SmbSecurityDescriptor | null,
    modifiedAt = '2026-12-01T10:00:00.000Z',
  ): void {
    this.files.set(path, { content: new TextEncoder().encode(text), modifiedAt, acl });
  }

  delete(path: string): void {
    this.files.delete(path);
  }

  async healthcheck(): Promise<void> {
    /* always reachable */
  }

  async listDirectory(relativePath: string): Promise<SmbEntry[]> {
    const prefix = relativePath === '' ? '' : `${relativePath}/`;
    const entries = new Map<string, SmbEntry>();
    for (const [path, file] of this.files) {
      if (!path.startsWith(prefix)) continue;
      const rest = path.slice(prefix.length);
      if (rest === '') continue;
      const slash = rest.indexOf('/');
      if (slash === -1) {
        entries.set(rest, {
          name: rest,
          isDirectory: false,
          sizeBytes: file.content.byteLength,
          modifiedAt: file.modifiedAt,
        });
      } else {
        const dirName = rest.slice(0, slash);
        entries.set(dirName, {
          name: dirName,
          isDirectory: true,
          sizeBytes: 0,
          modifiedAt: '2026-12-01T10:00:00.000Z',
        });
      }
    }
    return [...entries.values()];
  }

  async readFile(relativePath: string): Promise<Uint8Array> {
    const file = this.files.get(relativePath);
    if (file === undefined) throw new Error(`ENOENT: ${relativePath}`);
    return file.content;
  }

  async readSecurityDescriptor(relativePath: string): Promise<SmbSecurityDescriptor | null> {
    const file = this.files.get(relativePath);
    if (file === undefined) throw new Error(`ENOENT: ${relativePath}`);
    return file.acl;
  }
}

const silentLogger = { info() {}, warn() {}, error() {} };

function ctx(_transport: FakeSmbTransport, overrides: Record<string, unknown> = {}): SyncContext {
  return {
    sourceId: 'src_smb_test',
    tenantId: 'tenant_demo',
    config: {
      host: 'fileserver.example.test',
      share: 'daten',
      basePath: 'kontakte',
      domain: 'EXAMPLE',
      username: 'svc-map',
      passwordSecretRef: 'env:SMB_PASSWORD',
      include: [],
      exclude: ['**/~$*', '**/*.tmp'],
      ...overrides,
    },
    resolveSecret: async () => 'secret',
    logger: silentLogger,
  };
}

function seed(transport: FakeSmbTransport): void {
  transport.files.clear();
  transport.put('kontakte/rahmenvertrag.pdf', '%PDF-1.7 Rahmenvertrag', {
    allowedSids: ['S-1-5-21-1000'],
    aclVersion: '7',
  });
  transport.put('kontakte/vertragsanlage.docx', 'DOCX-Anlage mit unauflösbarer SID', {
    allowedSids: ['S-1-5-21-1000'],
    unresolvedSids: ['S-1-5-21-9999'],
    aclVersion: '3',
  });
  transport.put('kontakte/public/notice.txt', 'Öffentliche Notiz', {
    allowedSids: ['S-1-1-0'],
    aclVersion: '1',
  });
  transport.put('kontakte/~$temp.docx', 'temporär', { allowedSids: ['S-1-5-21-1000'] });
  transport.put('kontakte/cache.tmp', 'temporär', { allowedSids: ['S-1-5-21-1000'] });
}

describe('SMB path normalization', () => {
  test('normalizes Windows/POSIX paths and rejects traversal', () => {
    expect(normalizeSmbPath('\\kontakte\\2026\\')).toBe('kontakte/2026');
    expect(normalizeSmbPath('/kontakte//vertrag.pdf')).toBe('kontakte/vertrag.pdf');
    expect(normalizeSmbPath('')).toBe('');
    expect(() => normalizeSmbPath('../etc/passwd')).toThrow('must not contain ".."');
  });
});

describe('SMB connector contract', () => {
  test('passes full/delta/delete/ACL contract with unresolved SIDs marked partial', async () => {
    const transport = new FakeSmbTransport();
    const connector = createSmbConnector({ transport });
    const report = await runConnectorContract({
      connector,
      ctx: ctx(transport),
      invalidConfig: { host: 'fileserver', share: 'daten', basePath: '../x' },
      validConfig: ctx(transport).config,
      reset: async () => seed(transport),
      mutateChanged: async () => {
        transport.put(
          'kontakte/rahmenvertrag.pdf',
          '%PDF-1.7 Rahmenvertrag geändert',
          { allowedSids: ['S-1-5-21-1000'], aclVersion: '8' },
          '2026-12-02T10:00:00.000Z',
        );
        return { externalId: 'smb://fileserver.example.test/daten/kontakte/rahmenvertrag.pdf' };
      },
      mutateDeleted: async () => {
        transport.delete('kontakte/public/notice.txt');
        return { externalId: 'smb://fileserver.example.test/daten/kontakte/public/notice.txt' };
      },
      checkAcl: (snapshot, ref) => {
        if (ref.externalId.endsWith('vertragsanlage.docx')) {
          expect(snapshot.status).toBe('partial');
          expect(
            snapshot.entries.some(
              (entry) => entry.principalRef === 'sid:S-1-5-21-9999' && entry.resolved === false,
            ),
          ).toBe(true);
        } else {
          expect(snapshot.status).toBe('valid');
          expect(snapshot.entries.every((entry) => entry.resolved === true)).toBe(true);
        }
      },
    });
    expect(report.fullUpserts).toBe(3);
    expect(report.checks).toContain('delete-propagation');
  });

  test('returns partial ACL when no security-descriptor provider is available', async () => {
    const transport = new FakeSmbTransport();
    seed(transport);
    const contractFile = transport.files.get('kontakte/rahmenvertrag.pdf');
    if (contractFile === undefined) throw new Error('contract fixture missing');
    contractFile.acl = null;
    const connector = createSmbConnector({ transport });
    const snapshot = await connector.fetchAcl(ctx(transport), {
      externalId: 'smb://fileserver.example.test/daten/kontakte/rahmenvertrag.pdf',
      canonicalUri: 'smb://fileserver.example.test/daten/kontakte/rahmenvertrag.pdf',
      title: 'rahmenvertrag.pdf',
      mimeType: 'application/pdf',
      sourceModifiedAt: '2026-12-01T10:00:00.000Z',
      metadata: { path: 'kontakte/rahmenvertrag.pdf' },
    });
    expect(snapshot.status).toBe('partial');
    expect(snapshot.entries).toEqual([]);
    expect(snapshot.sourceAclVersion).toBe('smb-sd:unavailable');
  });

  test('healthcheck reports transport errors and config validation rejects invalid path', async () => {
    const failing: SmbTransport = {
      async healthcheck() {
        throw new Error('connection refused');
      },
      async listDirectory() {
        return [];
      },
      async readFile() {
        return new Uint8Array();
      },
      async readSecurityDescriptor() {
        return null;
      },
    };
    const connector = createSmbConnector({ transport: failing });
    expect((await connector.healthcheck(ctx(new FakeSmbTransport()))).ok).toBe(false);
    expect(
      connector.validateConfig({ ...ctx(new FakeSmbTransport()).config, basePath: 'a/../b' }).ok,
    ).toBe(false);
  });
});
