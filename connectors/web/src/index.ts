import { createHash } from 'node:crypto';
import {
  type ChangeEvent,
  type Connector,
  configValidationResult,
  createPathFilter,
  type DocumentRef,
  type FetchedDocument,
  fetchWithRetry,
  type HttpFetch,
  type SyncContext,
  type SyncLogger,
} from '@map/connector-sdk';
import { parseHTML } from 'linkedom';
import { z } from 'zod';
import { parseRobotsTxt, type RobotsPolicy } from './robots';
import { assertUrlAllowed, isHostAllowed, type LookupFn } from './security';

export * from './robots';
export * from './security';

const DEFAULT_USER_AGENT =
  'ModularAIPlatformBot/0.1 (+https://403access.github.io/modular-ai-platform/)';

export const WebConnectorConfigSchema = z
  .object({
    seeds: z.array(z.string().url()).min(1).max(50),
    allowedHosts: z.array(z.string().min(1)).min(1).max(50),
    maxPages: z.number().int().min(1).max(10_000).default(100),
    maxDepth: z.number().int().min(0).max(10).default(2),
    maxBytesPerPage: z
      .number()
      .int()
      .min(1)
      .max(50 * 1024 * 1024)
      .default(2 * 1024 * 1024),
    maxRedirects: z.number().int().min(0).max(10).default(5),
    include: z.array(z.string()).default([]),
    exclude: z.array(z.string()).default([]),
    respectRobotsTxt: z.boolean().default(true),
    allowPrivateNetwork: z.boolean().default(false),
    userAgent: z.string().min(1).max(200).default(DEFAULT_USER_AGENT),
    requestTimeoutMs: z.number().int().min(100).max(60_000).default(10_000),
  })
  .strict();

export type WebConnectorConfig = z.infer<typeof WebConnectorConfigSchema>;
export type WebConnectorConfigInput = z.input<typeof WebConnectorConfigSchema>;

type WebCursorEntry = {
  etag?: string;
  lastModified?: string;
  contentHash: string;
  title: string;
  mimeType: string;
  sourceModifiedAt: string;
  sizeBytes: number;
};

type WebCursor = {
  v: 1;
  pages: Record<string, WebCursorEntry>;
};

const SUPPORTED_CONTENT_TYPES = new Set([
  'text/html',
  'application/xhtml+xml',
  'text/plain',
  'text/markdown',
  'application/pdf',
]);

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function parseCursor(raw: string | null): WebCursor {
  if (raw === null) return { v: 1, pages: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<WebCursor>;
    if (parsed.v !== 1 || typeof parsed.pages !== 'object' || parsed.pages === null) {
      return { v: 1, pages: {} };
    }
    return { v: 1, pages: parsed.pages };
  } catch {
    return { v: 1, pages: {} };
  }
}

function normalizeUrl(raw: string, base?: string): URL | null {
  try {
    const url = new URL(raw, base);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.hash = '';
    return url;
  } catch {
    return null;
  }
}

function normalizeContentType(header: string | null): string {
  return (header ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
}

function extractHtmlMetadata(html: string, baseUrl: URL): { title: string; links: string[] } {
  const { document } = parseHTML(html);
  const title = document.querySelector('title')?.textContent?.trim() ?? '';
  const links: string[] = [];
  for (const anchor of document.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href');
    if (href === null) continue;
    const resolved = normalizeUrl(href, baseUrl.toString());
    if (resolved !== null) links.push(resolved.toString());
  }
  return { title, links };
}

function defaultTitle(url: URL): string {
  const path = url.pathname === '/' ? '' : url.pathname;
  return `${url.hostname}${path}`;
}

class RobotsCache {
  readonly #policies = new Map<string, RobotsPolicy | null>();

  constructor(
    private readonly options: {
      enabled: boolean;
      userAgent: string;
      allowedHosts: readonly string[];
      allowPrivateNetwork: boolean;
      lookup?: LookupFn;
      fetchImpl: HttpFetch;
      sleep?: (ms: number) => Promise<void>;
      timeoutMs: number;
      logger: SyncLogger;
    },
  ) {}

  async isAllowed(target: URL): Promise<boolean> {
    if (!this.options.enabled) return true;
    const origin = target.origin;
    if (!this.#policies.has(origin)) {
      const policy = await this.#load(origin);
      this.#policies.set(origin, policy);
    }
    const policy = this.#policies.get(origin) ?? null;
    return policy === null ? true : policy.isAllowed(`${target.pathname}${target.search}`);
  }

  async #load(origin: string): Promise<RobotsPolicy | null> {
    const robotsUrl = `${origin}/robots.txt`;
    try {
      const url = await assertUrlAllowed(robotsUrl, {
        allowedHosts: this.options.allowedHosts,
        allowPrivateNetwork: this.options.allowPrivateNetwork,
        ...(this.options.lookup === undefined ? {} : { lookup: this.options.lookup }),
      });
      const response = await fetchWithRetry(
        this.options.fetchImpl,
        url,
        {
          headers: { 'User-Agent': this.options.userAgent },
          signal: AbortSignal.timeout(this.options.timeoutMs),
        },
        {
          sleep: this.options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
        },
      );
      if (!response.ok) return null;
      const text = await response.text();
      return parseRobotsTxt(text, this.options.userAgent);
    } catch (error) {
      this.options.logger.warn('robots.txt could not be loaded; allowing by default', {
        origin,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }
}

export type WebConnectorOptions = {
  fetchImpl?: HttpFetch;
  lookup?: LookupFn;
  sleep?: (ms: number) => Promise<void>;
};

export function createWebConnector(options: WebConnectorOptions = {}): Connector {
  const fetchImpl: HttpFetch = options.fetchImpl ?? fetch;

  async function fetchDocument(
    config: WebConnectorConfig,
    initialUrl: URL,
  ): Promise<{ finalUrl: URL; response: Response; bytes: Uint8Array; contentType: string }> {
    let current = initialUrl;
    for (let redirect = 0; redirect <= config.maxRedirects; redirect += 1) {
      const validated = await assertUrlAllowed(current.toString(), {
        allowedHosts: config.allowedHosts,
        allowPrivateNetwork: config.allowPrivateNetwork,
        ...(options.lookup === undefined ? {} : { lookup: options.lookup }),
      });
      const response = await fetchWithRetry(
        fetchImpl,
        validated,
        {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': config.userAgent,
            Accept:
              'text/html,application/xhtml+xml,text/plain,text/markdown,application/pdf;q=0.8',
          },
          signal: AbortSignal.timeout(config.requestTimeoutMs),
        },
        { sleep: options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))) },
      );
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (location === null) {
          throw new Error(`Redirect response ${response.status} without Location header`);
        }
        const next = normalizeUrl(location, validated.toString());
        if (next === null) throw new Error(`Invalid redirect target: ${location}`);
        current = next;
        continue;
      }
      if (!response.ok) {
        return {
          finalUrl: validated,
          response,
          bytes: new Uint8Array(),
          contentType: normalizeContentType(response.headers.get('content-type')),
        };
      }
      const contentType = normalizeContentType(response.headers.get('content-type'));
      const declaredLength = Number(response.headers.get('content-length') ?? Number.NaN);
      if (Number.isFinite(declaredLength) && declaredLength > config.maxBytesPerPage) {
        throw new Error(
          `Response exceeds maxBytesPerPage (${declaredLength} > ${config.maxBytesPerPage})`,
        );
      }
      const buffer = new Uint8Array(await response.arrayBuffer());
      if (buffer.byteLength > config.maxBytesPerPage) {
        throw new Error(
          `Response exceeds maxBytesPerPage (${buffer.byteLength} > ${config.maxBytesPerPage})`,
        );
      }
      return { finalUrl: validated, response, bytes: buffer, contentType };
    }
    throw new Error(`Too many redirects (> ${config.maxRedirects}) for ${initialUrl.toString()}`);
  }

  const connector: Connector = {
    connectorType: 'web',
    displayName: 'Web-Crawler (HTTP/HTTPS)',
    configSchema: WebConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(WebConnectorConfigSchema, config);
      if (!result.ok) return result;
      const parsed = WebConnectorConfigSchema.parse(config);
      const issues: string[] = [];
      for (const seed of parsed.seeds) {
        const url = normalizeUrl(seed);
        if (url === null) {
          issues.push(`seed is not a valid http/https URL: ${seed}`);
          continue;
        }
        if (!isHostAllowed(url, parsed.allowedHosts)) {
          issues.push(`seed host ${url.host} is not in allowedHosts`);
        }
      }
      if (parsed.allowPrivateNetwork && process.env.NODE_ENV === 'production') {
        issues.push('allowPrivateNetwork is not permitted in production');
      }
      return issues.length === 0 ? { ok: true, issues: [] } : { ok: false, issues };
    },

    async healthcheck(ctx) {
      const parsed = WebConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success) {
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      }
      const seed = parsed.data.seeds[0];
      if (seed === undefined) return { ok: false, detail: 'no seeds configured' };
      try {
        const url = normalizeUrl(seed);
        if (url === null) return { ok: false, detail: 'invalid seed URL' };
        const validated = await assertUrlAllowed(url.toString(), {
          allowedHosts: parsed.data.allowedHosts,
          allowPrivateNetwork: parsed.data.allowPrivateNetwork,
          ...(options.lookup === undefined ? {} : { lookup: options.lookup }),
        });
        const response = await fetchWithRetry(
          fetchImpl,
          validated,
          {
            method: 'GET',
            redirect: 'manual',
            headers: { 'User-Agent': parsed.data.userAgent },
            signal: AbortSignal.timeout(parsed.data.requestTimeoutMs),
          },
          { sleep: options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))) },
        );
        if (response.status >= 200 && response.status < 400) {
          return { ok: true, detail: `Seed ${validated.host} reachable (HTTP ${response.status})` };
        }
        return { ok: false, detail: `Seed ${validated.host} returned HTTP ${response.status}` };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = WebConnectorConfigSchema.parse(ctx.config);
      const seen = new Set<string>();
      for (const seed of config.seeds) {
        const url = normalizeUrl(seed);
        if (url === null || seen.has(url.toString())) continue;
        seen.add(url.toString());
        yield {
          externalId: url.toString(),
          name: `${url.hostname}${url.pathname}`,
          kind: 'crawl-scope' as const,
        };
      }
    },

    async *sync(ctx: SyncContext, rawCursor: string | null): AsyncIterable<ChangeEvent> {
      const config = WebConnectorConfigSchema.parse(ctx.config);
      const previous = parseCursor(rawCursor);
      const nextPages: Record<string, WebCursorEntry> = { ...previous.pages };
      const logger: SyncLogger = ctx.logger;
      const robots = new RobotsCache({
        enabled: config.respectRobotsTxt,
        userAgent: config.userAgent,
        allowedHosts: config.allowedHosts,
        allowPrivateNetwork: config.allowPrivateNetwork,
        ...(options.lookup === undefined ? {} : { lookup: options.lookup }),
        fetchImpl,
        ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
        timeoutMs: config.requestTimeoutMs,
        logger,
      });
      const pathFilter = createPathFilter({ include: config.include, exclude: config.exclude });
      const queue: Array<{ url: URL; depth: number }> = [];
      for (const seed of config.seeds) {
        const url = normalizeUrl(seed);
        if (url !== null) queue.push({ url, depth: 0 });
      }
      const queued = new Set(queue.map((item) => item.url.toString()));
      const visited = new Set<string>();
      const seenInCrawl = new Set<string>();
      let processed = 0;
      let truncated = false;
      let hadFetchErrors = false;

      while (queue.length > 0 && processed < config.maxPages) {
        const item = queue.shift();
        if (item === undefined) break;
        const requestedUrl = item.url;
        if (visited.has(requestedUrl.toString())) continue;
        visited.add(requestedUrl.toString());
        if (!isHostAllowed(requestedUrl, config.allowedHosts)) {
          yield {
            type: 'skipped',
            externalId: requestedUrl.toString(),
            reason: 'host_not_allowed',
          };
          continue;
        }
        if (!pathFilter(`${requestedUrl.pathname}${requestedUrl.search}`)) {
          continue;
        }
        if (!(await robots.isAllowed(requestedUrl))) {
          yield { type: 'skipped', externalId: requestedUrl.toString(), reason: 'robots_disallow' };
          continue;
        }

        processed += 1;
        let fetched: Awaited<ReturnType<typeof fetchDocument>>;
        try {
          fetched = await fetchDocument(config, requestedUrl);
        } catch (error) {
          yield { type: 'skipped', externalId: requestedUrl.toString(), reason: 'fetch_error' };
          hadFetchErrors = true;
          logger.warn('Web page fetch failed', {
            url: requestedUrl.toString(),
            error: error instanceof Error ? error.message : String(error),
          });
          continue;
        }

        const canonical = fetched.finalUrl.toString();
        if (fetched.response.status === 304) {
          const previousEntry = previous.pages[canonical] ?? nextPages[canonical];
          if (previousEntry !== undefined) {
            seenInCrawl.add(canonical);
            nextPages[canonical] = previousEntry;
            continue;
          }
          yield { type: 'skipped', externalId: canonical, reason: 'http_304_without_cache_entry' };
          continue;
        }
        if (!fetched.response.ok) {
          yield {
            type: 'skipped',
            externalId: canonical,
            reason: `http_${fetched.response.status}`,
          };
          if (fetched.response.status >= 500) hadFetchErrors = true;
          // Ein früher indexiertes Dokument, das jetzt 404/410 liefert, wird weiter unten gelöscht.
          continue;
        }
        if (!SUPPORTED_CONTENT_TYPES.has(fetched.contentType)) {
          yield {
            type: 'skipped',
            externalId: canonical,
            reason: `unsupported_content_type:${fetched.contentType || 'unknown'}`,
          };
          continue;
        }
        if (fetched.bytes.byteLength === 0) {
          yield { type: 'skipped', externalId: canonical, reason: 'empty_body' };
          continue;
        }
        seenInCrawl.add(canonical);

        const etag = fetched.response.headers.get('etag') ?? undefined;
        const lastModified = fetched.response.headers.get('last-modified') ?? undefined;
        const contentHash = sha256Hex(fetched.bytes);
        const isHtml =
          fetched.contentType === 'text/html' || fetched.contentType === 'application/xhtml+xml';
        let title = defaultTitle(fetched.finalUrl);
        let links: string[] = [];
        if (isHtml) {
          const text = new TextDecoder('utf-8').decode(fetched.bytes);
          const extracted = extractHtmlMetadata(text, fetched.finalUrl);
          if (extracted.title !== '') title = extracted.title;
          links = extracted.links;
        }
        const sourceModifiedAt =
          lastModified !== undefined && !Number.isNaN(Date.parse(lastModified))
            ? new Date(lastModified).toISOString()
            : new Date().toISOString();
        const entry: WebCursorEntry = {
          contentHash,
          title,
          mimeType: fetched.contentType,
          sourceModifiedAt,
          sizeBytes: fetched.bytes.byteLength,
          ...(etag === undefined ? {} : { etag }),
          ...(lastModified === undefined ? {} : { lastModified }),
        };
        const oldEntry = previous.pages[canonical] ?? nextPages[canonical];
        nextPages[canonical] = entry;
        if (oldEntry === undefined || oldEntry.contentHash !== contentHash) {
          const ref: DocumentRef = {
            externalId: canonical,
            canonicalUri: canonical,
            title,
            mimeType: fetched.contentType,
            sourceModifiedAt,
            sizeBytes: fetched.bytes.byteLength,
            contentHash,
            ...(etag === undefined ? {} : { etag }),
            metadata: { depth: item.depth, contentType: fetched.contentType },
          };
          yield { type: 'upsert', ref };
          logger.info('Web page changed', { url: canonical, changed: oldEntry !== undefined });
        }

        if (item.depth < config.maxDepth) {
          for (const link of links) {
            const linkUrl = normalizeUrl(link);
            if (linkUrl === null) continue;
            if (!isHostAllowed(linkUrl, config.allowedHosts)) continue;
            if (queued.has(linkUrl.toString()) || visited.has(linkUrl.toString())) continue;
            queued.add(linkUrl.toString());
            queue.push({ url: linkUrl, depth: item.depth + 1 });
          }
        }
      }
      if (queue.length > 0) {
        truncated = true;
        logger.info('Web crawl truncated at maxPages', {
          maxPages: config.maxPages,
          remaining: queue.length,
        });
      }

      // Löschungen nur bei vollständigem, fehlerfreiem Crawl (kein maxPages-Abbruch, keine 5xx/Netzfehler).
      if (!truncated && !hadFetchErrors) {
        for (const previousUrl of Object.keys(previous.pages)) {
          if (!seenInCrawl.has(previousUrl)) {
            delete nextPages[previousUrl];
            yield { type: 'deleted', externalId: previousUrl };
          }
        }
      }

      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, pages: nextPages } satisfies WebCursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = WebConnectorConfigSchema.parse(ctx.config);
      const url = normalizeUrl(ref.canonicalUri);
      if (url === null) throw new Error(`Invalid canonicalUri: ${ref.canonicalUri}`);
      const fetched = await fetchDocument(config, url);
      if (!fetched.response.ok) {
        throw new Error(`Fetching ${ref.canonicalUri} failed with HTTP ${fetched.response.status}`);
      }
      return {
        ...ref,
        canonicalUri: fetched.finalUrl.toString(),
        mimeType: ref.mimeType || fetched.contentType,
        contentHash: ref.contentHash ?? sha256Hex(fetched.bytes),
        content: fetched.bytes,
      };
    },

    async fetchAcl(_ctx, _ref) {
      return {
        status: 'valid',
        entries: [{ principalRef: 'everyone', effect: 'allow', resolved: true }],
        sourceAclVersion: 'web-public-v1',
        syncedAt: new Date().toISOString(),
      };
    },
  };

  return connector;
}
