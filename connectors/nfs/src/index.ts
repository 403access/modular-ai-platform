import { execFile } from 'node:child_process';
import { readdir as fsReaddir, readFile as fsReadFile, stat as fsStat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import {
  type AclEntry,
  type ChangeEvent,
  type Connector,
  configValidationResult,
  createPathFilter,
  type DocumentRef,
  type FetchedDocument,
  type SyncContext,
} from '@map/connector-sdk';
import { z } from 'zod';

const execFileAsync = promisify(execFile);

export const NfsConnectorConfigSchema = z
  .object({
    rootPath: z
      .string()
      .min(1)
      .refine((value) => value.startsWith('/'), 'rootPath must be absolute')
      .refine((value) => !value.split('/').includes('..'), 'rootPath must not contain ".."'),
    include: z.array(z.string()).default([]),
    exclude: z.array(z.string()).default([]),
    maxDepth: z.number().int().min(0).max(20).default(10),
    maxFileSizeBytes: z
      .number()
      .int()
      .min(1)
      .max(2 * 1024 * 1024 * 1024)
      .default(100 * 1024 * 1024),
    userPrincipalMap: z.record(z.string(), z.string().min(1)).default({}),
    groupPrincipalMap: z.record(z.string(), z.string().min(1)).default({}),
    defaultPrincipalRefs: z.array(z.string().min(1)).default([]),
    aclCommandTimeoutMs: z.number().int().min(100).max(30_000).default(5_000),
  })
  .strict();

export type NfsConnectorConfig = z.infer<typeof NfsConnectorConfigSchema>;
export type NfsConnectorConfigInput = z.input<typeof NfsConnectorConfigSchema>;

export type NfsDirEntry = {
  readonly name: string;
  readonly kind: 'file' | 'directory';
  readonly size: number;
  readonly mtimeMs: number;
  readonly mode?: number;
};

export type NfsFilesystem = {
  readdir(path: string): Promise<NfsDirEntry[]>;
  readFile(path: string): Promise<Uint8Array>;
};

export type NfsAclResult = {
  readonly entries: readonly AclEntry[];
  readonly sourceAclVersion?: string;
};

export type NfsAclReader = (input: {
  readonly path: string;
  readonly config: NfsConnectorConfig;
  readonly ctx: SyncContext;
}) => Promise<NfsAclResult>;

export type NfsConnectorOptions = {
  filesystem?: NfsFilesystem;
  aclReader?: NfsAclReader;
};

type StoredFile = { fingerprint: string; externalId: string };
type NfsCursor = { v: 1; files: Record<string, StoredFile> };

function parseCursor(raw: string | null): NfsCursor {
  if (raw === null) return { v: 1, files: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<NfsCursor>;
    if (parsed.v !== 1 || typeof parsed.files !== 'object' || parsed.files === null) {
      return { v: 1, files: {} };
    }
    return { v: 1, files: parsed.files };
  } catch {
    return { v: 1, files: {} };
  }
}

export function nfsUri(absolutePath: string): string {
  const parts = absolutePath
    .replace(/^\/+/, '')
    .split('/')
    .filter((part) => part !== '')
    .map((part) => encodeURIComponent(part));
  return `nfs://${parts.join('/')}`;
}

function pathFromRef(ref: DocumentRef): string {
  const metaPath = ref.metadata?.path;
  if (typeof metaPath === 'string' && metaPath.startsWith('/')) return metaPath;
  const withoutScheme = ref.externalId.replace(/^nfs:\/\//, '');
  const decoded = withoutScheme
    .split('/')
    .map((part) => decodeURIComponent(part))
    .join('/');
  return `/${decoded}`;
}

function mimeFromPath(path: string): string {
  const extension = path.toLowerCase().split('.').pop() ?? '';
  switch (extension) {
    case 'pdf':
      return 'application/pdf';
    case 'html':
    case 'htm':
      return 'text/html';
    case 'txt':
      return 'text/plain';
    case 'md':
      return 'text/markdown';
    case 'csv':
      return 'text/csv';
    case 'json':
      return 'application/json';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    default:
      return 'application/octet-stream';
  }
}

function toRef(absolutePath: string, entry: NfsDirEntry): DocumentRef {
  const uri = nfsUri(absolutePath);
  return {
    externalId: uri,
    canonicalUri: uri,
    title: basename(absolutePath),
    mimeType: mimeFromPath(absolutePath),
    sourceModifiedAt: new Date(entry.mtimeMs).toISOString(),
    sizeBytes: entry.size,
    contentHash: `${entry.mtimeMs}:${entry.size}`,
    metadata: {
      path: absolutePath,
      size: entry.size,
      mtimeMs: entry.mtimeMs,
      ...(entry.mode === undefined ? {} : { mode: entry.mode }),
    },
  };
}

function defaultFilesystem(): NfsFilesystem {
  return {
    async readdir(path) {
      const entries = await fsReaddir(path, { withFileTypes: true });
      const result: NfsDirEntry[] = [];
      for (const entry of entries) {
        const absolute = join(path, entry.name);
        try {
          const stats = await fsStat(absolute);
          result.push({
            name: entry.name,
            kind: stats.isDirectory() ? 'directory' : 'file',
            size: stats.size,
            mtimeMs: stats.mtimeMs,
            mode: stats.mode,
          });
        } catch {
          // Unlesbare Einträge werden übersprungen (fail-closed im Sync gemeldet).
        }
      }
      return result;
    },
    async readFile(path) {
      return new Uint8Array(await fsReadFile(path));
    },
  };
}

function mapPosixAcl(output: string, config: NfsConnectorConfig): AclEntry[] {
  const entries: AclEntry[] = [];
  const seen = new Set<string>();
  let owner = '';
  let group = '';
  const lines = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
  for (const line of lines) {
    if (line.startsWith('# owner:')) owner = line.slice('# owner:'.length).trim();
    else if (line.startsWith('# group:')) group = line.slice('# group:'.length).trim();
  }
  const push = (identity: string, kind: 'user' | 'group', permission: string): void => {
    if (!permission.includes('r') || identity === '') return;
    const map = kind === 'user' ? config.userPrincipalMap : config.groupPrincipalMap;
    const mapped = map[identity];
    const entry: AclEntry =
      mapped === undefined
        ? {
            principalRef: `nfs:unresolved:${kind}:${identity}`,
            effect: 'allow',
            resolved: false,
          }
        : { principalRef: mapped, effect: 'allow', resolved: true };
    const key = `${entry.principalRef}:${entry.resolved === false ? 'u' : 'r'}`;
    if (!seen.has(key)) {
      seen.add(key);
      entries.push(entry);
    }
  };
  for (const line of lines) {
    if (line.startsWith('#') || line.startsWith('mask:') || line.startsWith('other:')) continue;
    const parts = line.split(':');
    if (parts.length < 3) continue;
    const tag = parts[0]?.trim() ?? '';
    const qualifier = parts[1]?.trim() ?? '';
    const permission = parts[2]?.trim() ?? '';
    if (tag === 'user') {
      push(qualifier === '' ? owner || 'owner' : qualifier, 'user', permission);
    } else if (tag === 'group') {
      push(qualifier === '' ? group || 'group' : qualifier, 'group', permission);
    }
  }
  return entries;
}

function defaultAclReader(): NfsAclReader {
  return async ({ path, config, ctx }) => {
    try {
      const { stdout } = await execFileAsync('getfacl', ['--absolute-names'], {
        timeout: config.aclCommandTimeoutMs,
      });
      const output = String(stdout);
      const entries = mapPosixAcl(output, config);
      if (entries.length === 0) {
        if (config.defaultPrincipalRefs.length > 0) {
          return {
            entries: config.defaultPrincipalRefs.map((principalRef) => ({
              principalRef,
              effect: 'allow' as const,
              resolved: true,
            })),
            sourceAclVersion: `nfs:default:${config.defaultPrincipalRefs.join(',')}`,
          };
        }
        return {
          entries: [{ principalRef: 'nfs:unresolved:acl', effect: 'allow', resolved: false }],
          sourceAclVersion: 'nfs:acl-empty',
        };
      }
      return { entries, sourceAclVersion: `nfs:posix:${entries.length}` };
    } catch (error) {
      if (config.defaultPrincipalRefs.length > 0) {
        return {
          entries: config.defaultPrincipalRefs.map((principalRef) => ({
            principalRef,
            effect: 'allow' as const,
            resolved: true,
          })),
          sourceAclVersion: `nfs:default:${config.defaultPrincipalRefs.join(',')}`,
        };
      }
      ctx.logger.warn('NFS POSIX ACL could not be read; failing closed', {
        path,
        error: error instanceof Error ? error.message : String(error),
      });
      return {
        entries: [{ principalRef: 'nfs:unresolved:acl', effect: 'allow', resolved: false }],
        sourceAclVersion: 'nfs:acl-unavailable',
      };
    }
  };
}

export function createNfsConnector(options: NfsConnectorOptions = {}): Connector {
  const filesystem = options.filesystem ?? defaultFilesystem();
  const aclReader = options.aclReader ?? defaultAclReader();

  const connector: Connector = {
    connectorType: 'nfs',
    displayName: 'NFS (Mount-basiert, read-only)',
    edition: 'community',
    maturity: 'beta',
    configSchema: NfsConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(NfsConnectorConfigSchema, config);
      if (!result.ok) return result;
      return { ok: true, issues: [] };
    },

    async healthcheck(ctx) {
      const parsed = NfsConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success) {
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      }
      try {
        const root = parsed.data.rootPath.replace(/\/+$/, '') || '/';
        const entries = await filesystem.readdir(root);
        return { ok: true, detail: `NFS root ${root} readable (${entries.length} entries)` };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = NfsConnectorConfigSchema.parse(ctx.config);
      const root = config.rootPath.replace(/\/+$/, '') || '/';
      yield { externalId: nfsUri(root), name: root, kind: 'share' as const };
    },

    async *sync(ctx, rawCursor): AsyncIterable<ChangeEvent> {
      const config = NfsConnectorConfigSchema.parse(ctx.config);
      const root = config.rootPath.replace(/\/+$/, '') || '/';
      const previous = parseCursor(rawCursor);
      const filter = createPathFilter({ include: config.include, exclude: config.exclude });
      const next: Record<string, StoredFile> = {};
      const seen = new Set<string>();
      let hadErrors = false;
      let truncated = false;
      const queue: Array<{ path: string; relative: string; depth: number }> = [
        { path: root, relative: '', depth: 0 },
      ];
      while (queue.length > 0) {
        const item = queue.shift();
        if (item === undefined) break;
        let entries: NfsDirEntry[];
        try {
          entries = await filesystem.readdir(item.path);
        } catch (error) {
          hadErrors = true;
          yield {
            type: 'skipped',
            externalId: nfsUri(item.path),
            reason: 'readdir_error',
          };
          ctx.logger.warn('NFS readdir failed', {
            path: item.path,
            error: error instanceof Error ? error.message : String(error),
          });
          continue;
        }
        for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
          const absolute = join(item.path, entry.name);
          const relative = item.relative === '' ? entry.name : `${item.relative}/${entry.name}`;
          if (entry.kind === 'directory') {
            if (item.depth < config.maxDepth) {
              queue.push({ path: absolute, relative, depth: item.depth + 1 });
            }
            continue;
          }
          if (!filter(relative)) continue;
          if (entry.size > config.maxFileSizeBytes) {
            yield {
              type: 'skipped',
              externalId: nfsUri(absolute),
              reason: 'too_large',
            };
            continue;
          }
          if (Object.keys(next).length >= 100_000) {
            truncated = true;
            break;
          }
          const ref = toRef(absolute, entry);
          const fingerprint = `${entry.mtimeMs}:${entry.size}`;
          seen.add(ref.externalId);
          next[ref.externalId] = { fingerprint, externalId: ref.externalId };
          const prior = previous.files[ref.externalId];
          if (prior === undefined || prior.fingerprint !== fingerprint) {
            yield { type: 'upsert', ref };
          }
        }
        if (truncated) break;
      }
      if (!hadErrors && !truncated) {
        for (const [externalId, prior] of Object.entries(previous.files)) {
          if (!seen.has(externalId)) yield { type: 'deleted', externalId: prior.externalId };
        }
      }
      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, files: next } satisfies NfsCursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = NfsConnectorConfigSchema.parse(ctx.config);
      const path = pathFromRef(ref);
      const content = new Uint8Array(await filesystem.readFile(path));
      if (content.byteLength === 0) throw new Error(`NFS file ${path} is empty or unreadable`);
      void config;
      return { ...ref, content };
    },

    async fetchAcl(ctx, ref) {
      const config = NfsConnectorConfigSchema.parse(ctx.config);
      const path = pathFromRef(ref);
      const result = await aclReader({ path, config, ctx });
      const unresolved = result.entries.some((entry) => entry.resolved === false);
      const allowed = result.entries.some((entry) => entry.effect === 'allow');
      const status = unresolved ? 'partial' : allowed ? 'valid' : 'missing';
      return {
        status,
        entries: result.entries,
        sourceAclVersion: result.sourceAclVersion ?? `nfs:${config.rootPath}`,
        syncedAt: new Date().toISOString(),
      };
    },
  };
  return connector;
}
