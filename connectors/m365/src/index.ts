import {
  type AclEntry,
  type ChangeEvent,
  type Connector,
  configValidationResult,
  type DocumentRef,
  type FetchedDocument,
  fetchWithRetry,
  type HttpFetch,
  type SyncContext,
} from '@map/connector-sdk';
import { z } from 'zod';

export const M365ConnectorConfigSchema = z
  .object({
    tenantId: z.string().min(1),
    clientId: z.string().min(1),
    clientSecretRef: z.string().min(1),
    drives: z
      .array(
        z.object({
          driveId: z.string().min(1),
          name: z.string().min(1).optional(),
        }),
      )
      .min(1)
      .max(50),
    loginBaseUrl: z.string().url().default('https://login.microsoftonline.com'),
    graphBaseUrl: z.string().url().default('https://graph.microsoft.com/v1.0'),
    maxRetries: z.number().int().min(0).max(8).default(3),
    retryBaseDelayMs: z.number().int().min(0).max(60_000).default(250),
  })
  .strict();

export type M365ConnectorConfig = z.infer<typeof M365ConnectorConfigSchema>;
export type M365ConnectorConfigInput = z.input<typeof M365ConnectorConfigSchema>;

type GraphHash = { quickXorHash?: string; sha256Hash?: string; sha1Hash?: string };
type GraphFileFacet = { mimeType?: string; hashes?: GraphHash };
type GraphFolderFacet = Record<string, unknown>;
type GraphDeletedFacet = { state?: string };
type GraphDriveItem = {
  id?: string;
  name?: string;
  size?: number;
  webUrl?: string;
  eTag?: string;
  cTag?: string;
  lastModifiedDateTime?: string;
  file?: GraphFileFacet;
  folder?: GraphFolderFacet;
  deleted?: GraphDeletedFacet;
  root?: Record<string, unknown>;
};
type GraphDeltaResponse = {
  value?: GraphDriveItem[];
  '@odata.nextLink'?: string;
  '@odata.deltaLink'?: string;
};
type GraphPermission = {
  id?: string;
  roles?: string[];
  inheritedFrom?: { driveId?: string; id?: string };
  grantedToV2?: { user?: GraphIdentity; group?: GraphIdentity; siteGroup?: GraphIdentity };
  grantedToIdentitiesV2?: Array<{
    user?: GraphIdentity;
    group?: GraphIdentity;
    siteGroup?: GraphIdentity;
  }>;
  link?: { scope?: string; type?: string; webUrl?: string };
};
type GraphIdentity = { id?: string; displayName?: string; email?: string };
type GraphPermissionsResponse = { value?: GraphPermission[] };
type GraphDrive = { id?: string; name?: string; driveType?: string; webUrl?: string };

type TokenResponse = { access_token?: string; expires_in?: number };

type M365Cursor = { v: 1; drives: Record<string, string> };

const TOKEN_REFRESH_SKEW_MS = 60_000;

function parseCursor(raw: string | null): M365Cursor {
  if (raw === null) return { v: 1, drives: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<M365Cursor>;
    if (parsed.v !== 1 || typeof parsed.drives !== 'object' || parsed.drives === null) {
      return { v: 1, drives: {} };
    }
    return { v: 1, drives: parsed.drives };
  } catch {
    return { v: 1, drives: {} };
  }
}

function sleepDefault(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function driveItemIds(ref: DocumentRef): { driveId: string; itemId: string } {
  const metaDrive = ref.metadata?.driveId;
  const metaItem = ref.metadata?.itemId;
  if (
    typeof metaDrive === 'string' &&
    typeof metaItem === 'string' &&
    metaDrive !== '' &&
    metaItem !== ''
  ) {
    return { driveId: metaDrive, itemId: metaItem };
  }
  const match = /^m365:\/\/([^/]+)\/(.+)$/.exec(ref.externalId);
  if (match !== null && match[1] !== undefined && match[2] !== undefined) {
    return { driveId: match[1], itemId: match[2] };
  }
  throw new Error(`Cannot determine drive/item id from ref ${ref.externalId}`);
}

function toRef(driveId: string, item: GraphDriveItem): DocumentRef | null {
  if (item.id === undefined || item.id === '') return null;
  const externalId = `m365://${driveId}/${item.id}`;
  const mimeType = item.file?.mimeType ?? 'application/octet-stream';
  const hashes = item.file?.hashes;
  const hash = hashes?.quickXorHash ?? hashes?.sha256Hash ?? hashes?.sha1Hash;
  return {
    externalId,
    canonicalUri: item.webUrl ?? externalId,
    title: item.name ?? item.id,
    mimeType,
    sourceModifiedAt: item.lastModifiedDateTime ?? new Date().toISOString(),
    ...(item.size === undefined ? {} : { sizeBytes: item.size }),
    ...(hash === undefined ? {} : { contentHash: hash }),
    ...(item.eTag === undefined ? {} : { etag: item.eTag }),
    metadata: {
      driveId,
      itemId: item.id,
      ...(item.webUrl === undefined ? {} : { webUrl: item.webUrl }),
    },
  };
}

function identityRef(
  identity: GraphIdentity | undefined,
  kind: 'user' | 'group' | 'siteGroup',
): AclEntry | null {
  if (identity === undefined) return null;
  if (typeof identity.id === 'string' && identity.id !== '') {
    const prefix =
      kind === 'user' ? 'entra:user:' : kind === 'group' ? 'entra:group:' : 'entra:sitegroup:';
    return { principalRef: `${prefix}${identity.id}`, effect: 'allow', resolved: true };
  }
  const label = identity.email ?? identity.displayName;
  if (typeof label === 'string' && label !== '') {
    return { principalRef: `entra:unresolved:${label}`, effect: 'allow', resolved: false };
  }
  return { principalRef: 'entra:unresolved:unknown', effect: 'allow', resolved: false };
}

export function mapGraphPermissions(
  permissions: readonly GraphPermission[],
  tenantId: string,
): { entries: AclEntry[]; unresolved: boolean } {
  const entries: AclEntry[] = [];
  const seen = new Set<string>();
  let unresolved = false;
  const push = (entry: AclEntry | null): void => {
    if (entry === null) return;
    const key = `${entry.effect}:${entry.principalRef}:${entry.resolved === false ? 'u' : 'r'}`;
    if (seen.has(key)) return;
    seen.add(key);
    entries.push(entry);
    if (entry.resolved === false) unresolved = true;
  };

  for (const permission of permissions) {
    const inheritedFrom =
      permission.inheritedFrom?.driveId !== undefined && permission.inheritedFrom?.id !== undefined
        ? `${permission.inheritedFrom.driveId}:${permission.inheritedFrom.id}`
        : undefined;
    const add = (entry: AclEntry | null): void => {
      if (entry === null) return;
      push({ ...entry, ...(inheritedFrom === undefined ? {} : { inheritedFrom }) });
    };

    let foundIdentity = false;
    const direct = permission.grantedToV2;
    if (direct !== undefined) {
      for (const kind of ['user', 'group', 'siteGroup'] as const) {
        const identity = direct[kind];
        if (identity !== undefined) {
          foundIdentity = true;
          add(identityRef(identity, kind));
        }
      }
    }
    for (const identitySet of permission.grantedToIdentitiesV2 ?? []) {
      for (const kind of ['user', 'group', 'siteGroup'] as const) {
        const identity = identitySet[kind];
        if (identity !== undefined) {
          foundIdentity = true;
          add(identityRef(identity, kind));
        }
      }
    }
    if (!foundIdentity) {
      const scope = permission.link?.scope;
      if (scope === 'anonymous') {
        add({ principalRef: 'everyone', effect: 'allow', resolved: true });
      } else if (scope === 'organization') {
        add({ principalRef: `tenant:${tenantId}`, effect: 'allow', resolved: true });
      } else {
        // u. a. `users`-Links ohne explizite Identitäten oder unbekannte Freigabeformen
        add({
          principalRef: `entra:unresolved:link:${permission.id ?? 'unknown'}`,
          effect: 'allow',
          resolved: false,
        });
      }
    }
  }
  return { entries, unresolved };
}

export class GraphApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GraphApiError';
    this.status = status;
  }
}

export type M365ConnectorOptions = {
  fetchImpl?: HttpFetch;
};

export function createM365Connector(options: M365ConnectorOptions = {}): Connector {
  const fetchImpl = options.fetchImpl ?? fetch;
  let cachedToken: { key: string; token: string; expiresAt: number } | null = null;

  function retryOptions(ctx: SyncContext, config: M365ConnectorConfig) {
    return {
      maxRetries: config.maxRetries,
      baseDelayMs: config.retryBaseDelayMs,
      sleep: ctx.sleep ?? sleepDefault,
    };
  }

  async function getToken(ctx: SyncContext, config: M365ConnectorConfig): Promise<string> {
    const cacheKey = `${config.loginBaseUrl}|${config.tenantId}|${config.clientId}`;
    if (
      cachedToken !== null &&
      cachedToken.key === cacheKey &&
      cachedToken.expiresAt > Date.now()
    ) {
      return cachedToken.token;
    }
    const clientSecret = await ctx.resolveSecret(config.clientSecretRef);
    const body = new URLSearchParams({
      client_id: config.clientId,
      client_secret: clientSecret,
      grant_type: 'client_credentials',
      scope: 'https://graph.microsoft.com/.default',
    });
    const response = await fetchWithRetry(
      fetchImpl,
      `${config.loginBaseUrl.replace(/\/$/, '')}/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: AbortSignal.timeout(30_000),
      },
      retryOptions(ctx, config),
    );
    const raw = (await response.json().catch(() => ({}))) as TokenResponse;
    if (!response.ok || typeof raw.access_token !== 'string' || raw.access_token === '') {
      throw new GraphApiError(
        response.status,
        `M365 token request failed (HTTP ${response.status})`,
      );
    }
    const expiresInSeconds = typeof raw.expires_in === 'number' ? raw.expires_in : 3600;
    cachedToken = {
      key: cacheKey,
      token: raw.access_token,
      expiresAt: Date.now() + Math.max(0, expiresInSeconds * 1000 - TOKEN_REFRESH_SKEW_MS),
    };
    return raw.access_token;
  }

  async function graphFetch(
    ctx: SyncContext,
    config: M365ConnectorConfig,
    urlOrPath: string,
    init: RequestInit = {},
  ): Promise<Response> {
    const token = await getToken(ctx, config);
    const url = /^https?:\/\//i.test(urlOrPath)
      ? urlOrPath
      : `${config.graphBaseUrl.replace(/\/$/, '')}${urlOrPath}`;
    const response = await fetchWithRetry(
      fetchImpl,
      url,
      {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init.headers as Record<string, string> | undefined),
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(30_000),
      },
      retryOptions(ctx, config),
    );
    if (!response.ok) {
      throw new GraphApiError(
        response.status,
        `Microsoft Graph request failed (HTTP ${response.status}) for ${urlOrPath}`,
      );
    }
    return response;
  }

  async function graphJson<T>(
    ctx: SyncContext,
    config: M365ConnectorConfig,
    urlOrPath: string,
    init: RequestInit = {},
  ): Promise<T> {
    const response = await graphFetch(ctx, config, urlOrPath, init);
    return (await response.json()) as T;
  }

  const connector: Connector = {
    connectorType: 'm365',
    displayName: 'Microsoft 365 (SharePoint/OneDrive, read-only)',
    configSchema: M365ConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(M365ConnectorConfigSchema, config);
      if (!result.ok) return result;
      const parsed = M365ConnectorConfigSchema.parse(config);
      const ids = parsed.drives.map((drive) => drive.driveId);
      if (new Set(ids).size !== ids.length) {
        return { ok: false, issues: ['drives must not contain duplicate driveId values'] };
      }
      return { ok: true, issues: [] };
    },

    async healthcheck(ctx) {
      const parsed = M365ConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success) {
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      }
      const drive = parsed.data.drives[0];
      if (drive === undefined) return { ok: false, detail: 'no drives configured' };
      try {
        const result = await graphJson<GraphDrive>(
          ctx,
          parsed.data,
          `/drives/${encodeURIComponent(drive.driveId)}?$select=id,name`,
        );
        return {
          ok: true,
          detail: `Graph drive ${result.name ?? drive.driveId} reachable (read-only)`,
        };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = M365ConnectorConfigSchema.parse(ctx.config);
      for (const drive of config.drives) {
        yield {
          externalId: `graph:drive:${drive.driveId}`,
          name: drive.name ?? drive.driveId,
          kind: 'drive' as const,
        };
      }
    },

    async *sync(ctx, rawCursor): AsyncIterable<ChangeEvent> {
      const config = M365ConnectorConfigSchema.parse(ctx.config);
      const previous = parseCursor(rawCursor);
      const nextDrives: Record<string, string> = { ...previous.drives };

      for (const drive of config.drives) {
        let nextUrl: string | undefined =
          previous.drives[drive.driveId] ??
          `${config.graphBaseUrl.replace(/\/$/, '')}/drives/${encodeURIComponent(drive.driveId)}/root/delta`;
        let deltaLink: string | undefined;
        let guard = 0;
        while (nextUrl !== undefined) {
          guard += 1;
          if (guard > 10_000) {
            throw new Error(`Delta pagination limit exceeded for drive ${drive.driveId}`);
          }
          const page: GraphDeltaResponse = await graphJson<GraphDeltaResponse>(
            ctx,
            config,
            nextUrl,
          );
          for (const item of page.value ?? []) {
            if (item.id === undefined) continue;
            if (item.deleted !== undefined) {
              yield { type: 'deleted', externalId: `m365://${drive.driveId}/${item.id}` };
              continue;
            }
            // Ordner, Root und Nicht-Datei-Items werden nicht als Dokumente indexiert.
            if (item.folder !== undefined || item.file === undefined) continue;
            const ref = toRef(drive.driveId, item);
            if (ref !== null) {
              yield { type: 'upsert', ref };
            }
          }
          if (page['@odata.nextLink'] !== undefined) {
            nextUrl = page['@odata.nextLink'];
            continue;
          }
          deltaLink = page['@odata.deltaLink'];
          nextUrl = undefined;
        }
        if (deltaLink === undefined) {
          throw new Error(
            `Graph delta for drive ${drive.driveId} returned no deltaLink or nextLink`,
          );
        }
        nextDrives[drive.driveId] = deltaLink;
      }

      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, drives: nextDrives } satisfies M365Cursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = M365ConnectorConfigSchema.parse(ctx.config);
      const { driveId, itemId } = driveItemIds(ref);
      const response = await graphFetch(
        ctx,
        config,
        `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/content`,
        { headers: { Accept: '*/*' } },
      );
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength === 0) {
        throw new Error(`Graph item ${itemId} returned empty content`);
      }
      const contentType = response.headers.get('content-type')?.split(';')[0]?.trim();
      return {
        ...ref,
        canonicalUri: ref.canonicalUri || `m365://${driveId}/${itemId}`,
        mimeType: contentType !== undefined && contentType !== '' ? contentType : ref.mimeType,
        sizeBytes: bytes.byteLength,
        content: bytes,
      };
    },

    async fetchAcl(ctx, ref) {
      const config = M365ConnectorConfigSchema.parse(ctx.config);
      const { driveId, itemId } = driveItemIds(ref);
      const syncedAt = new Date().toISOString();
      const response = await graphJson<GraphPermissionsResponse>(
        ctx,
        config,
        `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/permissions`,
      );
      const permissions = response.value ?? [];
      if (permissions.length === 0) {
        return {
          status: 'missing',
          entries: [],
          sourceAclVersion: 'graph-permissions:v1:empty',
          syncedAt,
        };
      }
      const { entries, unresolved } = mapGraphPermissions(permissions, config.tenantId);
      return {
        status: unresolved ? 'partial' : 'valid',
        entries,
        sourceAclVersion: `graph-permissions:v1:${ref.etag ?? 'unknown'}`,
        syncedAt,
      };
    },
  };

  return connector;
}
