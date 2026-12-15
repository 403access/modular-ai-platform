import { createHash } from 'node:crypto';
import {
  type AclEntry,
  type ChangeEvent,
  type Connector,
  configValidationResult,
  createPathFilter,
  type DocumentRef,
  type FetchedDocument,
  fetchWithRetry,
  type HttpFetch,
  type SyncContext,
} from '@map/connector-sdk';
import { z } from 'zod';

export const DocuWareConnectorConfigSchema = z
  .object({
    baseUrl: z
      .string()
      .url()
      .refine((value) => /^https?:\/\//i.test(value), 'baseUrl must use http or https'),
    organization: z.string().min(1).default('Default'),
    usernameSecretRef: z.string().min(1),
    passwordSecretRef: z.string().min(1),
    cabinetIds: z.array(z.string().min(1)).max(100).default([]),
    include: z.array(z.string()).default([]),
    exclude: z.array(z.string()).default([]),
    pageSize: z.number().int().min(1).max(500).default(100),
    maxDocumentsPerSync: z.number().int().min(1).max(100_000).default(20_000),
    fieldMappings: z.record(z.string(), z.string().min(1)).default({}),
    principalPrefix: z.string().min(1).max(40).default('docuware'),
    requestTimeoutMs: z.number().int().min(100).max(60_000).default(15_000),
    maxRetries: z.number().int().min(0).max(8).default(3),
    retryBaseDelayMs: z.number().int().min(0).max(60_000).default(250),
  })
  .strict();

export type DocuWareConnectorConfig = z.infer<typeof DocuWareConnectorConfigSchema>;
export type DocuWareConnectorConfigInput = z.input<typeof DocuWareConnectorConfigSchema>;

type DocuWareField = { FieldName?: string; Value?: unknown };
type DocuWareDocument = {
  Id?: string;
  Title?: string;
  FileName?: string;
  ContentType?: string;
  Size?: number;
  ModifiedAt?: string;
  ETag?: string;
  Fields?: DocuWareField[];
};
type DocuWareDocumentList = {
  Documents?: DocuWareDocument[];
  HasMore?: boolean;
};
type DocuWareCabinet = { Id?: string; Name?: string };
type DocuWareCabinetsResponse = {
  FileCabinets?: DocuWareCabinet[];
  FileCabinet?: DocuWareCabinet[];
};
type DocuWarePermission = {
  PrincipalType?: string;
  PrincipalId?: string;
  Name?: string;
  Effect?: string;
};
type DocuWarePermissionsResponse = { Permissions?: DocuWarePermission[] };
type DocuWareTokenResponse = { Token?: string; ExpiresIn?: number };
type StoredDoc = { fingerprint: string; externalId: string; title: string; mimeType: string };
type DocuWareCursor = { v: 1; cabinets: Record<string, Record<string, StoredDoc>> };

function parseCursor(raw: string | null): DocuWareCursor {
  if (raw === null) return { v: 1, cabinets: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<DocuWareCursor>;
    if (parsed.v !== 1 || typeof parsed.cabinets !== 'object' || parsed.cabinets === null) {
      return { v: 1, cabinets: {} };
    }
    return { v: 1, cabinets: parsed.cabinets };
  } catch {
    return { v: 1, cabinets: {} };
  }
}

function sleepDefault(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeFieldName(name: string): string {
  return name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .toLowerCase()
    .replace(/^_+|_+$/g, '');
}

function extractFields(
  doc: DocuWareDocument,
  mappings: Record<string, string>,
): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const field of doc.Fields ?? []) {
    const rawName = field.FieldName;
    if (rawName === undefined || rawName.trim() === '') continue;
    const mapped = mappings[rawName] ?? mappings[normalizeFieldName(rawName)];
    const key = mapped ?? normalizeFieldName(rawName);
    if (key !== '') fields[key] = field.Value;
  }
  return fields;
}

function toRef(
  config: DocuWareConnectorConfig,
  cabinetId: string,
  doc: DocuWareDocument,
): DocumentRef | null {
  if (doc.Id === undefined || doc.Id === '') return null;
  const externalId = `docuware://${cabinetId}/${doc.Id}`;
  const fileName = doc.FileName ?? doc.Title ?? doc.Id;
  const mimeType = doc.ContentType ?? 'application/octet-stream';
  const modifiedAt =
    doc.ModifiedAt !== undefined && !Number.isNaN(Date.parse(doc.ModifiedAt))
      ? new Date(doc.ModifiedAt).toISOString()
      : new Date(0).toISOString();
  const metadata: Record<string, unknown> = {
    cabinetId,
    docuwareId: doc.Id,
    fileName,
    ...extractFields(doc, config.fieldMappings),
  };
  return {
    externalId,
    canonicalUri: `${config.baseUrl.replace(/\/$/, '')}/DocuWare/Platform/FileCabinets/${encodeURIComponent(cabinetId)}/Documents/${encodeURIComponent(doc.Id)}/Content`,
    title: doc.Title ?? fileName,
    mimeType,
    sourceModifiedAt: modifiedAt,
    ...(doc.Size === undefined ? {} : { sizeBytes: doc.Size }),
    ...(doc.ETag === undefined ? {} : { contentHash: doc.ETag, etag: doc.ETag }),
    metadata,
  };
}

function refIds(ref: DocumentRef): { cabinetId: string; docId: string } {
  const metaCabinet = ref.metadata?.cabinetId;
  const metaDoc = ref.metadata?.docuwareId;
  if (typeof metaCabinet === 'string' && typeof metaDoc === 'string') {
    return { cabinetId: metaCabinet, docId: metaDoc };
  }
  const match = /^docuware:\/\/([^/]+)\/(.+)$/.exec(ref.externalId);
  if (match !== null && match[1] !== undefined && match[2] !== undefined) {
    return { cabinetId: match[1], docId: match[2] };
  }
  throw new Error(`Cannot determine DocuWare cabinet/document from ${ref.externalId}`);
}

export class DocuWareApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'DocuWareApiError';
    this.status = status;
  }
}

export type DocuWareConnectorOptions = {
  fetchImpl?: HttpFetch;
  sleep?: (ms: number) => Promise<void>;
};

export function mapDocuWarePermissions(
  permissions: readonly DocuWarePermission[],
  prefix: string,
): { entries: AclEntry[]; status: 'valid' | 'partial' | 'missing' } {
  if (permissions.length === 0) return { entries: [], status: 'missing' };
  const entries: AclEntry[] = [];
  const seen = new Set<string>();
  let unresolved = false;
  for (const permission of permissions) {
    const type = (permission.PrincipalType ?? '').trim().toLowerCase();
    const effect: 'allow' | 'deny' =
      (permission.Effect ?? '').toLowerCase() === 'deny' ? 'deny' : 'allow';
    let entry: AclEntry;
    if (type === 'everyone' || type === 'public') {
      entry = { principalRef: 'everyone', effect, resolved: true };
    } else if (type === 'user' || type === 'group' || type === 'role') {
      const id = permission.PrincipalId?.trim() ?? '';
      if (id !== '') {
        const normalizedType = type === 'role' ? 'group' : type;
        entry = { principalRef: `${prefix}:${normalizedType}:${id}`, effect, resolved: true };
      } else {
        const label = permission.Name?.trim() || 'unknown';
        entry = {
          principalRef: `${prefix}:unresolved:${type}:${label}`,
          effect,
          resolved: false,
        };
        unresolved = true;
      }
    } else {
      entry = {
        principalRef: `${prefix}:unresolved:${type || 'principal'}`,
        effect,
        resolved: false,
      };
      unresolved = true;
    }
    const key = `${entry.effect}:${entry.principalRef}:${entry.resolved === false ? 'u' : 'r'}`;
    if (!seen.has(key)) {
      seen.add(key);
      entries.push(entry);
    }
  }
  return { entries, status: unresolved ? 'partial' : 'valid' };
}

export function createDocuWareConnector(options: DocuWareConnectorOptions = {}): Connector {
  const fetchImpl: HttpFetch = options.fetchImpl ?? fetch;
  let cachedToken: { key: string; token: string; expiresAt: number } | null = null;

  const retry = (ctx: SyncContext, config: DocuWareConnectorConfig) => ({
    maxRetries: config.maxRetries,
    baseDelayMs: config.retryBaseDelayMs,
    sleep: options.sleep ?? ctx.sleep ?? sleepDefault,
  });

  async function getToken(ctx: SyncContext, config: DocuWareConnectorConfig): Promise<string> {
    const key = `${config.baseUrl}|${config.organization}|${config.usernameSecretRef}`;
    if (cachedToken !== null && cachedToken.key === key && cachedToken.expiresAt > Date.now()) {
      return cachedToken.token;
    }
    const username = await ctx.resolveSecret(config.usernameSecretRef);
    const password = await ctx.resolveSecret(config.passwordSecretRef);
    const response = await fetchWithRetry(
      fetchImpl,
      `${config.baseUrl.replace(/\/$/, '')}/DocuWare/Platform/Account/LogOn`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          UserName: username,
          Password: password,
          Organization: config.organization,
        }),
        signal: AbortSignal.timeout(config.requestTimeoutMs),
      },
      retry(ctx, config),
    );
    const raw = (await response.json().catch(() => ({}))) as DocuWareTokenResponse;
    if (!response.ok || typeof raw.Token !== 'string' || raw.Token === '') {
      throw new DocuWareApiError(
        response.status,
        `DocuWare logon failed (HTTP ${response.status})`,
      );
    }
    const expires = typeof raw.ExpiresIn === 'number' ? raw.ExpiresIn : 1800;
    cachedToken = {
      key,
      token: raw.Token,
      expiresAt: Date.now() + Math.max(0, expires * 1000 - 60_000),
    };
    return raw.Token;
  }

  async function apiFetch(
    ctx: SyncContext,
    config: DocuWareConnectorConfig,
    path: string,
    init: RequestInit = {},
  ): Promise<Response> {
    const token = await getToken(ctx, config);
    const response = await fetchWithRetry(
      fetchImpl,
      `${config.baseUrl.replace(/\/$/, '')}${path}`,
      {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init.headers as Record<string, string> | undefined),
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(config.requestTimeoutMs),
      },
      retry(ctx, config),
    );
    if (!response.ok) {
      throw new DocuWareApiError(
        response.status,
        `DocuWare request failed (HTTP ${response.status}) for ${path}`,
      );
    }
    return response;
  }

  async function listCabinets(
    ctx: SyncContext,
    config: DocuWareConnectorConfig,
  ): Promise<Array<DocuWareCabinet & { Id: string }>> {
    const response = await apiFetch(ctx, config, '/DocuWare/Platform/FileCabinets');
    const raw = (await response.json()) as DocuWareCabinetsResponse;
    const all = raw.FileCabinets ?? raw.FileCabinet ?? [];
    const selected =
      config.cabinetIds.length === 0
        ? all
        : all.filter((c) => c.Id !== undefined && config.cabinetIds.includes(c.Id));
    return selected.filter(
      (c): c is DocuWareCabinet & { Id: string } => typeof c.Id === 'string' && c.Id !== '',
    );
  }

  async function listDocuments(
    ctx: SyncContext,
    config: DocuWareConnectorConfig,
    cabinetId: string,
  ): Promise<DocuWareDocument[]> {
    const documents: DocuWareDocument[] = [];
    let skip = 0;
    while (documents.length < config.maxDocumentsPerSync) {
      const page = (await (
        await apiFetch(
          ctx,
          config,
          `/DocuWare/Platform/FileCabinets/${encodeURIComponent(cabinetId)}/Documents?$top=${config.pageSize}&$skip=${skip}`,
        )
      ).json()) as DocuWareDocumentList;
      const batch = page.Documents ?? [];
      documents.push(...batch);
      if (batch.length === 0 || page.HasMore === false || batch.length < config.pageSize) break;
      skip += batch.length;
    }
    return documents.slice(0, config.maxDocumentsPerSync);
  }

  const connector: Connector = {
    connectorType: 'docuware',
    displayName: 'DocuWare (Enterprise, read-only)',
    edition: 'enterprise',
    maturity: 'beta',
    configSchema: DocuWareConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(DocuWareConnectorConfigSchema, config);
      if (!result.ok) return result;
      const parsed = DocuWareConnectorConfigSchema.parse(config);
      const issues: string[] = [];
      const url = new URL(parsed.baseUrl);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        issues.push('baseUrl must use http or https');
      }
      if (new Set(parsed.cabinetIds).size !== parsed.cabinetIds.length) {
        issues.push('cabinetIds must not contain duplicates');
      }
      if (parsed.usernameSecretRef === parsed.passwordSecretRef) {
        issues.push('usernameSecretRef and passwordSecretRef must differ');
      }
      return issues.length === 0 ? { ok: true, issues: [] } : { ok: false, issues };
    },

    async healthcheck(ctx) {
      const parsed = DocuWareConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success) {
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      }
      try {
        const cabinets = await listCabinets(ctx, parsed.data);
        return {
          ok: true,
          detail: `DocuWare reachable (${cabinets.length} cabinet(s))`,
        };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = DocuWareConnectorConfigSchema.parse(ctx.config);
      for (const cabinet of await listCabinets(ctx, config)) {
        yield {
          externalId: `docuware:cabinet:${cabinet.Id}`,
          name: cabinet.Name ?? cabinet.Id,
          kind: 'cabinet' as const,
        };
      }
    },

    async *sync(ctx, rawCursor): AsyncIterable<ChangeEvent> {
      const config = DocuWareConnectorConfigSchema.parse(ctx.config);
      const previous = parseCursor(rawCursor);
      const nextCabinets: Record<string, Record<string, StoredDoc>> = {};
      const filter = createPathFilter({ include: config.include, exclude: config.exclude });
      const cabinets = await listCabinets(ctx, config);
      for (const cabinet of cabinets) {
        const cabinetId = cabinet.Id as string;
        const docs = await listDocuments(ctx, config, cabinetId);
        const next: Record<string, StoredDoc> = {};
        for (const doc of docs) {
          const ref = toRef(config, cabinetId, doc);
          if (ref === null) continue;
          const displayName = String(ref.metadata?.fileName ?? ref.title);
          if (!filter(displayName)) continue;
          const fingerprint = `${doc.ETag ?? ''}|${doc.ModifiedAt ?? ''}|${doc.Size ?? ''}`;
          next[doc.Id as string] = {
            fingerprint,
            externalId: ref.externalId,
            title: ref.title,
            mimeType: ref.mimeType,
          };
          const prior = previous.cabinets[cabinetId]?.[doc.Id as string];
          if (prior === undefined || prior.fingerprint !== fingerprint) {
            yield { type: 'upsert', ref };
          }
        }
        for (const [priorId, prior] of Object.entries(previous.cabinets[cabinetId] ?? {})) {
          if (next[priorId] === undefined) {
            yield { type: 'deleted', externalId: prior.externalId };
          }
        }
        nextCabinets[cabinetId] = next;
      }
      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, cabinets: nextCabinets } satisfies DocuWareCursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = DocuWareConnectorConfigSchema.parse(ctx.config);
      const { cabinetId, docId } = refIds(ref);
      const response = await apiFetch(
        ctx,
        config,
        `/DocuWare/Platform/FileCabinets/${encodeURIComponent(cabinetId)}/Documents/${encodeURIComponent(docId)}/Content`,
        { headers: { Accept: '*/*' } },
      );
      const content = new Uint8Array(await response.arrayBuffer());
      if (content.byteLength === 0)
        throw new Error(`DocuWare document ${docId} returned empty content`);
      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim();
      return {
        ...ref,
        ...(contentType === undefined || contentType === '' ? {} : { mimeType: contentType }),
        content,
      };
    },

    async fetchAcl(ctx, ref) {
      const config = DocuWareConnectorConfigSchema.parse(ctx.config);
      const { cabinetId, docId } = refIds(ref);
      const response = await apiFetch(
        ctx,
        config,
        `/DocuWare/Platform/FileCabinets/${encodeURIComponent(cabinetId)}/Documents/${encodeURIComponent(docId)}/Permissions`,
      );
      const raw = (await response.json()) as DocuWarePermissionsResponse;
      const mapped = mapDocuWarePermissions(raw.Permissions ?? [], config.principalPrefix);
      const version = createHash('sha256')
        .update(JSON.stringify(raw.Permissions ?? []))
        .digest('hex')
        .slice(0, 16);
      return {
        status: mapped.status,
        entries: mapped.entries,
        sourceAclVersion: `${config.principalPrefix}:${docId}:${version}`,
        syncedAt: new Date().toISOString(),
      };
    },
  };
  return connector;
}
