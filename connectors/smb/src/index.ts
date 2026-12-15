import {
  type AclEntry,
  type ChangeEvent,
  type Connector,
  configValidationResult,
  createPathFilter,
  type FetchedDocument,
  normalizeRelativePath,
  type SyncContext,
} from '@map/connector-sdk';
import SMB2 from '@marsaud/smb2';
import { z } from 'zod';

export const SmbConnectorConfigSchema = z
  .object({
    host: z.string().min(1).max(253),
    share: z.string().min(1).max(80),
    basePath: z.string().default(''),
    port: z.number().int().min(1).max(65535).default(445),
    domain: z.string().default(''),
    username: z.string().min(1).max(256),
    passwordSecretRef: z.string().min(1),
    include: z.array(z.string()).default([]),
    exclude: z.array(z.string()).default(['**/~$*', '**/.DS_Store']),
    maxFileSizeBytes: z
      .number()
      .int()
      .min(1)
      .max(2 * 1024 * 1024 * 1024)
      .default(100 * 1024 * 1024),
    maxDepth: z.number().int().min(0).max(32).default(10),
    maxFiles: z.number().int().min(1).max(1_000_000).default(10_000),
  })
  .strict();

export type SmbConnectorConfig = z.infer<typeof SmbConnectorConfigSchema>;
export type SmbConnectorConfigInput = z.input<typeof SmbConnectorConfigSchema>;

export type SmbEntry = {
  readonly name: string;
  readonly isDirectory: boolean;
  readonly sizeBytes: number;
  readonly modifiedAt: string;
};

export type SmbSecurityDescriptor = {
  readonly allowedSids: readonly string[];
  readonly deniedSids?: readonly string[];
  readonly unresolvedSids?: readonly string[];
  readonly aclVersion?: string;
};

export type SmbTransport = {
  healthcheck(): Promise<void>;
  /** Listet einen Ordner relativ zum Share-Root (POSIX-artige Pfade, '' = Root). */
  listDirectory(relativePath: string): Promise<SmbEntry[]>;
  readFile(relativePath: string): Promise<Uint8Array>;
  /**
   * Liest den Security-Descriptor. `null` bedeutet: ACL-Provider nicht verfügbar
   * (der Connector liefert dann fail-closed `acl_status=partial`).
   */
  readSecurityDescriptor(relativePath: string): Promise<SmbSecurityDescriptor | null>;
};

type SmbCursor = {
  v: 1;
  files: Record<string, { sizeBytes: number; modifiedAt: string }>;
};

function parseCursor(raw: string | null): SmbCursor {
  if (raw === null) return { v: 1, files: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<SmbCursor>;
    if (parsed.v !== 1 || typeof parsed.files !== 'object' || parsed.files === null) {
      return { v: 1, files: {} };
    }
    return { v: 1, files: parsed.files };
  } catch {
    return { v: 1, files: {} };
  }
}

function mimeFromName(name: string): string {
  const extension = name.toLowerCase().split('.').pop() ?? '';
  switch (extension) {
    case 'pdf':
      return 'application/pdf';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'txt':
    case 'md':
      return 'text/plain';
    case 'html':
    case 'htm':
      return 'text/html';
    case 'eml':
      return 'message/rfc822';
    default:
      return 'application/octet-stream';
  }
}

/**
 * Normalisiert einen SMB-Pfad relativ zum Share-Root: POSIX-Schrägstriche,
 * keine `..`-Segmente, keine führenden/doppelten Slashes.
 */
export function normalizeSmbPath(input: string): string {
  const raw = input.replaceAll('\\', '/').trim();
  if (raw === '' || raw === '/') return '';
  const segments = raw.split('/').filter((segment) => segment !== '' && segment !== '.');
  for (const segment of segments) {
    if (segment === '..') {
      throw new Error(`SMB path must not contain "..": ${input}`);
    }
  }
  return normalizeRelativePath(segments.join('/'));
}

function joinPath(base: string, name: string): string {
  if (base === '') return name;
  if (name === '') return base;
  return `${base}/${name}`;
}

function toExternalId(host: string, share: string, relativePath: string): string {
  return `smb://${host}/${share}/${relativePath}`;
}

function toWindowsPath(path: string): string {
  return path === '' ? '' : `\\${path.replaceAll('/', '\\')}`;
}

export type Smb2TransportOptions = {
  host: string;
  share: string;
  domain: string;
  username: string;
  password: string;
  port: number;
};

/** Default-Transport über den SMB2-Client (`@marsaud/smb2`); ACL-Provider folgt mit H6.2. */
export function createSmb2Transport(options: Smb2TransportOptions): SmbTransport {
  const client = new SMB2({
    share: `\\\\${options.host}\\${options.share}`,
    domain: options.domain,
    username: options.username,
    password: options.password,
    port: options.port,
  });

  return {
    async healthcheck() {
      await client.readdir(toWindowsPath(''));
    },
    async listDirectory(relativePath) {
      const names = await client.readdir(toWindowsPath(relativePath));
      const entries: SmbEntry[] = [];
      for (const name of names) {
        const childPath = joinPath(relativePath, name);
        const stats = (await client.stat(toWindowsPath(childPath))) as unknown as {
          isDirectory(): boolean;
          size?: number;
          mtime: Date;
        };
        entries.push({
          name,
          isDirectory: stats.isDirectory(),
          sizeBytes: stats.size ?? 0,
          modifiedAt: stats.mtime.toISOString(),
        });
      }
      return entries;
    },
    async readFile(relativePath) {
      const buffer = await client.readFile(toWindowsPath(relativePath));
      return new Uint8Array(buffer);
    },
    async readSecurityDescriptor() {
      // SMB2-JS-Client liefert keine NTFS-Security-Descriptors; ohne ACL-Provider
      // bleibt die ACL fail-closed (`partial`). Ein `smbcacls`/AD-Provider folgt in H6.2.
      return null;
    },
  };
}

export type SmbConnectorOptions = {
  transport?: SmbTransport;
  createTransport?: (config: SmbConnectorConfig, ctx: SyncContext) => Promise<SmbTransport>;
};

async function resolveTransport(
  options: SmbConnectorOptions,
  config: SmbConnectorConfig,
  ctx: SyncContext,
): Promise<SmbTransport> {
  if (options.transport !== undefined) return options.transport;
  if (options.createTransport !== undefined) return options.createTransport(config, ctx);
  const password = await ctx.resolveSecret(config.passwordSecretRef);
  return createSmb2Transport({
    host: config.host,
    share: config.share,
    domain: config.domain,
    username: config.username,
    password,
    port: config.port,
  });
}

export function createSmbConnector(options: SmbConnectorOptions = {}): Connector {
  return {
    connectorType: 'smb',
    displayName: 'SMB/CIFS-Dateifreigabe',
    configSchema: SmbConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(SmbConnectorConfigSchema, config);
      if (!result.ok) return result;
      const parsed = SmbConnectorConfigSchema.parse(config);
      try {
        normalizeSmbPath(parsed.basePath);
        for (const pattern of [...parsed.include, ...parsed.exclude]) {
          normalizeSmbPath(pattern.replaceAll('*', 'x').replaceAll('?', 'x'));
        }
      } catch (error) {
        return {
          ok: false,
          issues: [error instanceof Error ? error.message : 'invalid path in config'],
        };
      }
      return { ok: true, issues: [] };
    },

    async healthcheck(ctx) {
      const parsed = SmbConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success) {
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      }
      try {
        const transport = await resolveTransport(options, parsed.data, ctx);
        await transport.healthcheck();
        return {
          ok: true,
          detail: `Share \\\\${parsed.data.host}\\${parsed.data.share} reachable`,
        };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = SmbConnectorConfigSchema.parse(ctx.config);
      const base = normalizeSmbPath(config.basePath);
      yield {
        externalId: `smb://${config.host}/${config.share}/${base}`,
        name: `\\\\${config.host}\\${config.share}${base === '' ? '' : `\\${base.replaceAll('/', '\\')}`}`,
        kind: 'share' as const,
      };
    },

    async *sync(ctx, rawCursor): AsyncIterable<ChangeEvent> {
      const config = SmbConnectorConfigSchema.parse(ctx.config);
      const transport = await resolveTransport(options, config, ctx);
      const previous = parseCursor(rawCursor);
      const nextFiles: SmbCursor['files'] = { ...previous.files };
      const basePath = normalizeSmbPath(config.basePath);
      const pathFilter = createPathFilter({ include: config.include, exclude: config.exclude });
      const seen = new Set<string>();
      const stack: Array<{ relativePath: string; depth: number }> = [
        { relativePath: '', depth: 0 },
      ];
      const visitedDirs = new Set<string>();
      let filesSeen = 0;
      let truncated = false;

      while (stack.length > 0) {
        const current = stack.pop();
        if (current === undefined) break;
        if (visitedDirs.has(current.relativePath)) continue;
        visitedDirs.add(current.relativePath);
        const dirPath = joinPath(basePath, current.relativePath);
        const entries = await transport.listDirectory(dirPath);
        for (const entry of entries) {
          if (
            entry.name === '.' ||
            entry.name === '..' ||
            entry.name.includes('/') ||
            entry.name.includes('\\')
          ) {
            continue;
          }
          const relativePath = joinPath(current.relativePath, entry.name);
          if (entry.isDirectory) {
            if (current.depth < config.maxDepth) {
              stack.push({ relativePath, depth: current.depth + 1 });
            }
            continue;
          }
          if (!pathFilter(relativePath)) continue;
          if (filesSeen >= config.maxFiles) {
            truncated = true;
            break;
          }
          const absolutePath = joinPath(basePath, relativePath);
          const externalId = toExternalId(config.host, config.share, absolutePath);
          if (entry.sizeBytes > config.maxFileSizeBytes) {
            seen.add(externalId);
            delete nextFiles[externalId];
            yield { type: 'skipped', externalId, reason: `file_too_large:${entry.sizeBytes}` };
            continue;
          }
          seen.add(externalId);
          filesSeen += 1;
          const old = previous.files[externalId];
          const unchanged =
            old !== undefined &&
            old.sizeBytes === entry.sizeBytes &&
            old.modifiedAt === entry.modifiedAt;
          nextFiles[externalId] = { sizeBytes: entry.sizeBytes, modifiedAt: entry.modifiedAt };
          if (!unchanged) {
            yield {
              type: 'upsert',
              ref: {
                externalId,
                canonicalUri: externalId,
                title: entry.name,
                mimeType: mimeFromName(entry.name),
                sourceModifiedAt: entry.modifiedAt,
                sizeBytes: entry.sizeBytes,
                contentHash: `${entry.sizeBytes}:${entry.modifiedAt}`,
                metadata: {
                  host: config.host,
                  share: config.share,
                  path: absolutePath,
                  relativePath,
                },
              },
            };
          }
        }
        if (truncated) break;
      }

      if (!truncated) {
        for (const previousId of Object.keys(previous.files)) {
          if (!seen.has(previousId)) {
            delete nextFiles[previousId];
            yield { type: 'deleted', externalId: previousId };
          }
        }
      }

      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, files: nextFiles } satisfies SmbCursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = SmbConnectorConfigSchema.parse(ctx.config);
      const transport = await resolveTransport(options, config, ctx);
      const metaPath = ref.metadata?.path;
      const absolutePath =
        typeof metaPath === 'string' && metaPath !== ''
          ? normalizeSmbPath(metaPath)
          : normalizeSmbPath(ref.externalId.replace(`smb://${config.host}/${config.share}/`, ''));
      const content = await transport.readFile(absolutePath);
      if (content.byteLength === 0) {
        throw new Error(`SMB file is empty: ${absolutePath}`);
      }
      return {
        ...ref,
        content,
        sizeBytes: content.byteLength,
        canonicalUri: toExternalId(config.host, config.share, absolutePath),
        externalId: toExternalId(config.host, config.share, absolutePath),
      };
    },

    async fetchAcl(ctx, ref) {
      const config = SmbConnectorConfigSchema.parse(ctx.config);
      const transport = await resolveTransport(options, config, ctx);
      const metaPath = ref.metadata?.path;
      const absolutePath =
        typeof metaPath === 'string' && metaPath !== ''
          ? normalizeSmbPath(metaPath)
          : normalizeSmbPath(ref.externalId.replace(`smb://${config.host}/${config.share}/`, ''));
      const syncedAt = new Date().toISOString();
      const descriptor = await transport.readSecurityDescriptor(absolutePath);
      if (descriptor === null) {
        return {
          status: 'partial',
          entries: [],
          sourceAclVersion: 'smb-sd:unavailable',
          syncedAt,
        };
      }
      const unresolved = new Set(descriptor.unresolvedSids ?? []);
      const entries: AclEntry[] = [];
      for (const sid of descriptor.allowedSids) {
        entries.push({
          principalRef: `sid:${sid}`,
          effect: 'allow',
          resolved: !unresolved.has(sid),
        });
      }
      for (const sid of descriptor.deniedSids ?? []) {
        entries.push({
          principalRef: `sid:${sid}`,
          effect: 'deny',
          resolved: !unresolved.has(sid),
        });
      }
      for (const sid of unresolved) {
        if (!descriptor.allowedSids.includes(sid) && !(descriptor.deniedSids ?? []).includes(sid)) {
          entries.push({ principalRef: `sid:${sid}`, effect: 'allow', resolved: false });
        }
      }
      // Unauflösbare SIDs ⇒ fail-closed `partial` (Dokument nicht abfragbar, bis H6.2 es auflöst).
      const status =
        unresolved.size > 0 || entries.some((entry) => entry.resolved === false)
          ? 'partial'
          : 'valid';
      return {
        status,
        entries,
        sourceAclVersion: `smb-sd:v1:${descriptor.aclVersion ?? 'unknown'}`,
        syncedAt,
      };
    },
  };
}
