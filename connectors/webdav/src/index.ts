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

export const WebDavConnectorConfigSchema = z
  .object({
    baseUrl: z
      .string()
      .url()
      .refine((value) => /^https?:\/\//i.test(value), 'baseUrl must use http or https'),
    usernameSecretRef: z.string().min(1).optional(),
    passwordSecretRef: z.string().min(1).optional(),
    allowedHosts: z.array(z.string().min(1)).default([]),
    include: z.array(z.string()).default([]),
    exclude: z.array(z.string()).default([]),
    maxDepth: z.number().int().min(0).max(10).default(5),
    maxEntries: z.number().int().min(1).max(50_000).default(2_000),
    publicPrefixes: z.array(z.string().min(1)).default([]),
    defaultPrincipalRefs: z.array(z.string().min(1)).default([]),
    requestTimeoutMs: z.number().int().min(100).max(60_000).default(15_000),
    maxRetries: z.number().int().min(0).max(8).default(3),
    retryBaseDelayMs: z.number().int().min(0).max(60_000).default(250),
  })
  .strict();

export type WebDavConnectorConfig = z.infer<typeof WebDavConnectorConfigSchema>;
export type WebDavConnectorConfigInput = z.input<typeof WebDavConnectorConfigSchema>;

type DavEntry = {
  url: string;
  isCollection: boolean;
  length?: number;
  contentType?: string;
  etag?: string;
  lastModified?: string;
};

type StoredEntry = { fingerprint: string; externalId: string };
type WebDavCursor = { v: 1; entries: Record<string, StoredEntry> };

const PROPFIND_BODY = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getcontentlength/><d:getcontenttype/><d:getetag/><d:getlastmodified/></d:prop></d:propfind>`;

function parseCursor(raw: string | null): WebDavCursor {
  if (raw === null) return { v: 1, entries: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<WebDavCursor>;
    if (parsed.v !== 1 || typeof parsed.entries !== 'object' || parsed.entries === null) {
      return { v: 1, entries: {} };
    }
    return { v: 1, entries: parsed.entries };
  } catch {
    return { v: 1, entries: {} };
  }
}

function decodeXml(value: string): string {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");
}

function xmlTag(xml: string, tag: string): string | undefined {
  const match = new RegExp(
    `<(?:[\\w.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${tag}>`,
    'i',
  ).exec(xml);
  return match?.[1] === undefined ? undefined : decodeXml(match[1].trim());
}

function parseMultistatus(xml: string, base: URL): DavEntry[] {
  const entries: DavEntry[] = [];
  const responses = xml.matchAll(
    /<(?:[\w.-]+:)?response\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?response>/gi,
  );
  for (const match of responses) {
    const block = match[1] ?? '';
    const href = xmlTag(block, 'href');
    if (href === undefined || href === '') continue;
    let url: URL;
    try {
      url = new URL(href, base);
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    const resourceType = xmlTag(block, 'resourcetype') ?? '';
    const isCollection = /<(?:[\w.-]+:)?collection\b/i.test(resourceType);
    const lengthText = xmlTag(block, 'getcontentlength');
    const length = lengthText === undefined ? undefined : Number(lengthText);
    const lastModifiedRaw = xmlTag(block, 'getlastmodified');
    const lastModified =
      lastModifiedRaw !== undefined && !Number.isNaN(Date.parse(lastModifiedRaw))
        ? new Date(lastModifiedRaw).toISOString()
        : undefined;
    entries.push({
      url: url.toString(),
      isCollection,
      ...(length !== undefined && Number.isFinite(length) ? { length } : {}),
      ...(xmlTag(block, 'getcontenttype') === undefined
        ? {}
        : { contentType: xmlTag(block, 'getcontenttype') }),
      ...(xmlTag(block, 'getetag') === undefined
        ? {}
        : { etag: xmlTag(block, 'getetag')?.replace(/^"|"$/g, '') }),
      ...(lastModified === undefined ? {} : { lastModified }),
    });
  }
  return entries;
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

function isHostAllowed(url: URL, config: WebDavConnectorConfig): boolean {
  if (config.allowedHosts.length === 0) {
    return url.origin === new URL(config.baseUrl).origin;
  }
  return config.allowedHosts.includes(url.hostname) || config.allowedHosts.includes(url.host);
}

function urlFromRef(ref: DocumentRef): URL {
  const metaUrl = ref.metadata?.url;
  if (typeof metaUrl === 'string' && metaUrl !== '') return new URL(metaUrl);
  return new URL(
    ref.canonicalUri.startsWith('webdav:')
      ? ref.externalId.slice('webdav:'.length)
      : ref.canonicalUri,
  );
}

function toRef(entry: DavEntry): DocumentRef {
  const url = new URL(entry.url);
  const title = decodeURIComponent(
    url.pathname
      .split('/')
      .filter((part) => part !== '')
      .pop() ?? url.hostname,
  );
  const mimeType = entry.contentType ?? mimeFromPath(url.pathname);
  return {
    externalId: `webdav:${url.toString()}`,
    canonicalUri: url.toString(),
    title,
    mimeType,
    sourceModifiedAt: entry.lastModified ?? new Date(0).toISOString(),
    ...(entry.length === undefined ? {} : { sizeBytes: entry.length }),
    ...(entry.etag === undefined ? {} : { contentHash: entry.etag, etag: entry.etag }),
    metadata: { url: url.toString(), path: url.pathname, etag: entry.etag ?? null },
  };
}

export type WebDavConnectorOptions = {
  fetchImpl?: HttpFetch;
  sleep?: (ms: number) => Promise<void>;
};

export function createWebDavConnector(options: WebDavConnectorOptions = {}): Connector {
  const fetchImpl: HttpFetch = options.fetchImpl ?? fetch;

  const retry = (ctx: SyncContext, config: WebDavConnectorConfig) => ({
    maxRetries: config.maxRetries,
    baseDelayMs: config.retryBaseDelayMs,
    sleep:
      options.sleep ??
      ctx.sleep ??
      ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms))),
  });

  async function authHeaders(
    ctx: SyncContext,
    config: WebDavConnectorConfig,
  ): Promise<Record<string, string>> {
    if (config.usernameSecretRef === undefined || config.passwordSecretRef === undefined) {
      return {};
    }
    const username = await ctx.resolveSecret(config.usernameSecretRef);
    const password = await ctx.resolveSecret(config.passwordSecretRef);
    return { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` };
  }

  async function request(
    ctx: SyncContext,
    config: WebDavConnectorConfig,
    url: URL,
    method: string,
    headers: Record<string, string> = {},
    body?: string,
  ): Promise<Response> {
    return fetchWithRetry(
      fetchImpl,
      url.toString(),
      {
        method,
        headers: { ...headers, ...(await authHeaders(ctx, config)) },
        ...(body === undefined ? {} : { body }),
        signal: AbortSignal.timeout(config.requestTimeoutMs),
      },
      retry(ctx, config),
    );
  }

  async function propfind(
    ctx: SyncContext,
    config: WebDavConnectorConfig,
    url: URL,
    depth: number,
  ): Promise<DavEntry[]> {
    const response = await request(
      ctx,
      config,
      url,
      'PROPFIND',
      { Depth: String(depth), 'Content-Type': 'application/xml; charset=utf-8' },
      PROPFIND_BODY,
    );
    if (!response.ok)
      throw new Error(`WebDAV PROPFIND failed (HTTP ${response.status}) for ${url}`);
    return parseMultistatus(await response.text(), url);
  }

  const connector: Connector = {
    connectorType: 'webdav',
    displayName: 'WebDAV (HTTP/HTTPS, read-only)',
    edition: 'community',
    maturity: 'beta',
    configSchema: WebDavConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(WebDavConnectorConfigSchema, config);
      if (!result.ok) return result;
      const parsed = WebDavConnectorConfigSchema.parse(config);
      const issues: string[] = [];
      if ((parsed.usernameSecretRef === undefined) !== (parsed.passwordSecretRef === undefined)) {
        issues.push('usernameSecretRef and passwordSecretRef must be configured together');
      }
      const baseHost = new URL(parsed.baseUrl).hostname;
      if (
        parsed.allowedHosts.length > 0 &&
        !parsed.allowedHosts.includes(baseHost) &&
        !parsed.allowedHosts.includes(new URL(parsed.baseUrl).host)
      ) {
        issues.push(`baseUrl host ${baseHost} is not in allowedHosts`);
      }
      return issues.length === 0 ? { ok: true, issues: [] } : { ok: false, issues };
    },

    async healthcheck(ctx) {
      const parsed = WebDavConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success)
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      try {
        const base = new URL(parsed.data.baseUrl);
        await propfind(ctx, parsed.data, base, 0);
        return { ok: true, detail: `WebDAV ${base.host} reachable` };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = WebDavConnectorConfigSchema.parse(ctx.config);
      const base = new URL(config.baseUrl);
      yield {
        externalId: `webdav:${base.toString()}`,
        name: base.pathname || base.hostname,
        kind: 'share' as const,
      };
    },

    async *sync(ctx, rawCursor): AsyncIterable<ChangeEvent> {
      const config = WebDavConnectorConfigSchema.parse(ctx.config);
      const base = new URL(config.baseUrl);
      const previous = parseCursor(rawCursor);
      const filter = createPathFilter({ include: config.include, exclude: config.exclude });
      const queue: Array<{ url: URL; depth: number }> = [{ url: base, depth: 0 }];
      const visited = new Set<string>();
      const seen = new Set<string>();
      const next: Record<string, StoredEntry> = {};
      let hadErrors = false;
      let truncated = false;
      let processed = 0;

      while (queue.length > 0) {
        const item = queue.shift();
        if (item === undefined) break;
        const key = item.url.toString();
        if (visited.has(key)) continue;
        visited.add(key);
        if (!isHostAllowed(item.url, config)) {
          yield { type: 'skipped', externalId: `webdav:${key}`, reason: 'host_not_allowed' };
          hadErrors = true;
          continue;
        }
        let entries: DavEntry[];
        try {
          entries = await propfind(ctx, config, item.url, 1);
        } catch (error) {
          hadErrors = true;
          yield { type: 'skipped', externalId: `webdav:${key}`, reason: 'propfind_error' };
          ctx.logger.warn('WebDAV PROPFIND failed', {
            url: key,
            error: error instanceof Error ? error.message : String(error),
          });
          continue;
        }
        for (const entry of entries) {
          const entryUrl = new URL(entry.url);
          if (!isHostAllowed(entryUrl, config)) continue;
          if (entry.isCollection) {
            if (entryUrl.toString() !== item.url.toString() && item.depth < config.maxDepth) {
              queue.push({ url: entryUrl, depth: item.depth + 1 });
            }
            continue;
          }
          const displayPath = decodeURIComponent(entryUrl.pathname);
          if (!filter(displayPath)) continue;
          processed += 1;
          if (processed > config.maxEntries) {
            truncated = true;
            break;
          }
          const ref = toRef(entry);
          const fingerprint = entry.etag ?? `${entry.lastModified ?? ''}:${entry.length ?? ''}`;
          seen.add(ref.externalId);
          next[ref.externalId] = { fingerprint, externalId: ref.externalId };
          const prior = previous.entries[ref.externalId];
          if (prior === undefined || prior.fingerprint !== fingerprint) {
            yield { type: 'upsert', ref };
          }
        }
        if (truncated) break;
      }

      if (!hadErrors && !truncated) {
        for (const [externalId, prior] of Object.entries(previous.entries)) {
          if (!seen.has(externalId)) yield { type: 'deleted', externalId: prior.externalId };
        }
      }
      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, entries: next } satisfies WebDavCursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = WebDavConnectorConfigSchema.parse(ctx.config);
      const url = urlFromRef(ref);
      const response = await request(ctx, config, url, 'GET', { Accept: '*/*' });
      if (!response.ok) throw new Error(`WebDAV GET failed (HTTP ${response.status}) for ${url}`);
      const content = new Uint8Array(await response.arrayBuffer());
      if (content.byteLength === 0)
        throw new Error(`WebDAV resource ${url} returned empty content`);
      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim();
      return {
        ...ref,
        ...(contentType === undefined || contentType === '' ? {} : { mimeType: contentType }),
        content,
      };
    },

    async fetchAcl(ctx, ref) {
      const config = WebDavConnectorConfigSchema.parse(ctx.config);
      const url = urlFromRef(ref);
      let headers = new Headers();
      try {
        const response = await request(ctx, config, url, 'HEAD');
        headers = response.headers;
      } catch {
        headers = new Headers();
      }
      const allowedHeader = headers.get('x-webdav-allowed-principals');
      const deniedHeader = headers.get('x-webdav-denied-principals');
      const parse = (value: string | null): string[] =>
        (value ?? '')
          .split(',')
          .map((entry) => entry.trim())
          .filter((entry) => entry !== '');
      const entries: AclEntry[] = [];
      if (allowedHeader !== null || deniedHeader !== null) {
        for (const principal of parse(allowedHeader)) {
          entries.push({ principalRef: principal, effect: 'allow', resolved: true });
        }
        for (const principal of parse(deniedHeader)) {
          entries.push({ principalRef: principal, effect: 'deny', resolved: true });
        }
      }
      if (entries.length === 0) {
        if (config.publicPrefixes.some((prefix) => url.pathname.startsWith(prefix))) {
          entries.push({ principalRef: 'everyone', effect: 'allow', resolved: true });
        } else if (config.defaultPrincipalRefs.length > 0) {
          for (const principal of config.defaultPrincipalRefs) {
            entries.push({ principalRef: principal, effect: 'allow', resolved: true });
          }
        } else {
          entries.push({ principalRef: 'webdav:unresolved:acl', effect: 'allow', resolved: false });
        }
      }
      const unresolved = entries.some((entry) => entry.resolved === false);
      const allowedCount = entries.filter((entry) => entry.effect === 'allow').length;
      const status = unresolved ? 'partial' : allowedCount === 0 ? 'missing' : 'valid';
      const version =
        headers.get('x-webdav-acl-version') ??
        createHash('sha256').update(JSON.stringify(entries)).digest('hex').slice(0, 16);
      return {
        status,
        entries,
        sourceAclVersion: `webdav:${version}`,
        syncedAt: new Date().toISOString(),
      };
    },
  };
  return connector;
}
