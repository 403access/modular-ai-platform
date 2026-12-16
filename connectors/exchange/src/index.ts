import { createHash } from 'node:crypto';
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

export const ExchangeConnectorConfigSchema = z
  .object({
    tenantId: z.string().min(1),
    clientId: z.string().min(1),
    clientSecretRef: z.string().min(1),
    mailboxes: z
      .array(
        z
          .object({
            id: z.string().min(1),
            name: z.string().min(1).optional(),
            folder: z.string().min(1).default('inbox'),
            principalRefs: z.array(z.string().min(1)).default([]),
            public: z.boolean().default(false),
          })
          .strict(),
      )
      .min(1)
      .max(50),
    loginBaseUrl: z.string().url().default('https://login.microsoftonline.com'),
    graphBaseUrl: z.string().url().default('https://graph.microsoft.com/v1.0'),
    sensitivityBlocklist: z
      .array(z.string().min(1))
      .default(['Private', 'Confidential', 'Highly Confidential']),
    maxRetries: z.number().int().min(0).max(8).default(3),
    retryBaseDelayMs: z.number().int().min(0).max(60_000).default(250),
  })
  .strict();

export type ExchangeConnectorConfig = z.infer<typeof ExchangeConnectorConfigSchema>;
export type ExchangeConnectorConfigInput = z.input<typeof ExchangeConnectorConfigSchema>;

type GraphEmailAddress = { name?: string; address?: string };
type GraphMessage = {
  id?: string;
  subject?: string;
  from?: { emailAddress?: GraphEmailAddress };
  receivedDateTime?: string;
  hasAttachments?: boolean;
  changeKey?: string;
  internetMessageId?: string;
  webLink?: string;
  sensitivity?: string;
  body?: { contentType?: string; content?: string };
  bodyPreview?: string;
  '@removed'?: { reason?: string };
};
type GraphDeltaResponse = {
  value?: GraphMessage[];
  '@odata.nextLink'?: string;
  '@odata.deltaLink'?: string;
};
type TokenResponse = { access_token?: string; expires_in?: number };
type ExchangeCursor = { v: 1; mailboxes: Record<string, string> };

const TOKEN_REFRESH_SKEW_MS = 60_000;

function parseCursor(raw: string | null): ExchangeCursor {
  if (raw === null) return { v: 1, mailboxes: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<ExchangeCursor>;
    if (parsed.v !== 1 || typeof parsed.mailboxes !== 'object' || parsed.mailboxes === null) {
      return { v: 1, mailboxes: {} };
    }
    return { v: 1, mailboxes: parsed.mailboxes };
  } catch {
    return { v: 1, mailboxes: {} };
  }
}

function sleepDefault(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ExchangeApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ExchangeApiError';
    this.status = status;
  }
}

export type ExchangeConnectorOptions = {
  fetchImpl?: HttpFetch;
  sleep?: (ms: number) => Promise<void>;
};

function messageIds(ref: DocumentRef): { mailboxId: string; messageId: string } {
  const metaMailbox = ref.metadata?.mailboxId;
  const metaMessage = ref.metadata?.messageId;
  if (typeof metaMailbox === 'string' && typeof metaMessage === 'string') {
    return { mailboxId: metaMailbox, messageId: metaMessage };
  }
  const match = /^exchange:\/\/([^/]+)\/(.+)$/.exec(ref.externalId);
  if (match !== null && match[1] !== undefined && match[2] !== undefined) {
    return { mailboxId: match[1], messageId: match[2] };
  }
  throw new Error(`Cannot determine Exchange mailbox/message from ${ref.externalId}`);
}

function toRef(mailboxId: string, message: GraphMessage): DocumentRef | null {
  if (message.id === undefined || message.id === '') return null;
  const externalId = `exchange://${mailboxId}/${message.id}`;
  const contentType =
    message.body?.contentType?.toLowerCase() === 'html' ? 'text/html' : 'text/plain';
  const received =
    message.receivedDateTime !== undefined && !Number.isNaN(Date.parse(message.receivedDateTime))
      ? new Date(message.receivedDateTime).toISOString()
      : new Date(0).toISOString();
  const fromAddress = message.from?.emailAddress?.address ?? null;
  const fromName = message.from?.emailAddress?.name ?? null;
  return {
    externalId,
    canonicalUri: message.webLink ?? externalId,
    title: (message.subject?.trim() || '(kein Betreff)').slice(0, 300),
    mimeType: contentType,
    sourceModifiedAt: received,
    ...(message.changeKey === undefined
      ? {}
      : { contentHash: message.changeKey, etag: message.changeKey }),
    metadata: {
      mailboxId,
      messageId: message.id,
      folder: 'inbox',
      from: fromAddress,
      fromName,
      subject: message.subject ?? null,
      receivedAt: received,
      sensitivity: message.sensitivity ?? null,
      hasAttachments: message.hasAttachments ?? false,
      internetMessageId: message.internetMessageId ?? null,
    },
  };
}

export function mapExchangeAcl(mailbox: ExchangeConnectorConfig['mailboxes'][number]): {
  status: 'valid' | 'partial' | 'missing';
  entries: AclEntry[];
} {
  const entries: AclEntry[] = [];
  for (const principalRef of mailbox.principalRefs) {
    entries.push({ principalRef, effect: 'allow', resolved: true });
  }
  if (mailbox.public) {
    entries.push({ principalRef: 'everyone', effect: 'allow', resolved: true });
  }
  if (entries.length > 0) return { status: 'valid', entries };
  return {
    status: 'partial',
    entries: [
      { principalRef: 'exchange:unresolved:mailbox-acl', effect: 'allow', resolved: false },
    ],
  };
}

export function createExchangeConnector(options: ExchangeConnectorOptions = {}): Connector {
  const fetchImpl = options.fetchImpl ?? fetch;
  let cachedToken: { key: string; token: string; expiresAt: number } | null = null;

  const retry = (ctx: SyncContext, config: ExchangeConnectorConfig) => ({
    maxRetries: config.maxRetries,
    baseDelayMs: config.retryBaseDelayMs,
    sleep: options.sleep ?? ctx.sleep ?? sleepDefault,
  });

  async function getToken(ctx: SyncContext, config: ExchangeConnectorConfig): Promise<string> {
    const key = `${config.loginBaseUrl}|${config.tenantId}|${config.clientId}`;
    if (cachedToken !== null && cachedToken.key === key && cachedToken.expiresAt > Date.now()) {
      return cachedToken.token;
    }
    const clientSecret = await ctx.resolveSecret(config.clientSecretRef);
    const response = await fetchWithRetry(
      fetchImpl,
      `${config.loginBaseUrl.replace(/\/$/, '')}/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: clientSecret,
          grant_type: 'client_credentials',
          scope: 'https://graph.microsoft.com/.default',
        }),
        signal: AbortSignal.timeout(30_000),
      },
      retry(ctx, config),
    );
    const raw = (await response.json().catch(() => ({}))) as TokenResponse;
    if (!response.ok || typeof raw.access_token !== 'string' || raw.access_token === '') {
      throw new ExchangeApiError(
        response.status,
        `Exchange token request failed (HTTP ${response.status})`,
      );
    }
    const expires = typeof raw.expires_in === 'number' ? raw.expires_in : 3600;
    cachedToken = {
      key,
      token: raw.access_token,
      expiresAt: Date.now() + Math.max(0, expires * 1000 - TOKEN_REFRESH_SKEW_MS),
    };
    return raw.access_token;
  }

  async function graphFetch(
    ctx: SyncContext,
    config: ExchangeConnectorConfig,
    urlOrPath: string,
  ): Promise<Response> {
    const token = await getToken(ctx, config);
    const url = /^https?:\/\//i.test(urlOrPath)
      ? urlOrPath
      : `${config.graphBaseUrl.replace(/\/$/, '')}${urlOrPath}`;
    const response = await fetchWithRetry(
      fetchImpl,
      url,
      {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(30_000),
      },
      retry(ctx, config),
    );
    if (!response.ok) {
      throw new ExchangeApiError(
        response.status,
        `Microsoft Graph mail request failed (HTTP ${response.status}) for ${urlOrPath}`,
      );
    }
    return response;
  }

  const connector: Connector = {
    connectorType: 'exchange',
    displayName: 'Exchange Online (Graph Mail, read-only)',
    edition: 'enterprise',
    maturity: 'beta',
    configSchema: ExchangeConnectorConfigSchema,
    capabilities: { acl: true, delta: true, principals: false },

    validateConfig(config: unknown) {
      const result = configValidationResult(ExchangeConnectorConfigSchema, config);
      if (!result.ok) return result;
      const parsed = ExchangeConnectorConfigSchema.parse(config);
      const ids = parsed.mailboxes.map((mailbox) => mailbox.id);
      if (new Set(ids).size !== ids.length) {
        return { ok: false, issues: ['mailboxes must not contain duplicate id values'] };
      }
      return { ok: true, issues: [] };
    },

    async healthcheck(ctx) {
      const parsed = ExchangeConnectorConfigSchema.safeParse(ctx.config);
      if (!parsed.success)
        return { ok: false, detail: parsed.error.issues[0]?.message ?? 'invalid config' };
      const mailbox = parsed.data.mailboxes[0];
      if (mailbox === undefined) return { ok: false, detail: 'no mailboxes configured' };
      try {
        await graphFetch(
          ctx,
          parsed.data,
          `/users/${encodeURIComponent(mailbox.id)}/mailFolders/${encodeURIComponent(mailbox.folder)}/messages?$top=1&$select=id`,
        );
        return { ok: true, detail: `Exchange mailbox ${mailbox.name ?? mailbox.id} reachable` };
      } catch (error) {
        return { ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    },

    async *discover(ctx) {
      const config = ExchangeConnectorConfigSchema.parse(ctx.config);
      for (const mailbox of config.mailboxes) {
        yield {
          externalId: `exchange:mailbox:${mailbox.id}`,
          name: mailbox.name ?? mailbox.id,
          kind: 'mailbox' as const,
        };
      }
    },

    async *sync(ctx, rawCursor): AsyncIterable<ChangeEvent> {
      const config = ExchangeConnectorConfigSchema.parse(ctx.config);
      const previous = parseCursor(rawCursor);
      const nextMailboxes: Record<string, string> = {};
      const blocked = new Set(config.sensitivityBlocklist.map((value) => value.toLowerCase()));
      for (const mailbox of config.mailboxes) {
        const start = `${config.graphBaseUrl.replace(/\/$/, '')}/users/${encodeURIComponent(mailbox.id)}/mailFolders/${encodeURIComponent(mailbox.folder)}/messages/delta`;
        let nextUrl: string | undefined = previous.mailboxes[mailbox.id] ?? start;
        let deltaLink: string | undefined;
        let guard = 0;
        while (nextUrl !== undefined) {
          guard += 1;
          if (guard > 10_000)
            throw new Error(`Exchange delta pagination limit exceeded for ${mailbox.id}`);
          const page = (await (
            await graphFetch(ctx, config, nextUrl)
          ).json()) as GraphDeltaResponse;
          for (const message of page.value ?? []) {
            if (message.id === undefined || message.id === '') continue;
            const externalId = `exchange://${mailbox.id}/${message.id}`;
            if (message['@removed'] !== undefined) {
              yield { type: 'deleted', externalId };
              continue;
            }
            if (
              message.sensitivity !== undefined &&
              blocked.has(message.sensitivity.toLowerCase())
            ) {
              yield {
                type: 'skipped',
                externalId,
                reason: `sensitivity_blocked:${message.sensitivity}`,
              };
              continue;
            }
            const ref = toRef(mailbox.id, message);
            if (ref !== null) yield { type: 'upsert', ref };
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
            `Exchange delta for mailbox ${mailbox.id} returned no deltaLink or nextLink`,
          );
        }
        nextMailboxes[mailbox.id] = deltaLink;
      }
      yield {
        type: 'checkpoint',
        cursor: JSON.stringify({ v: 1, mailboxes: nextMailboxes } satisfies ExchangeCursor),
      };
    },

    async fetch(ctx, ref): Promise<FetchedDocument> {
      const config = ExchangeConnectorConfigSchema.parse(ctx.config);
      const { mailboxId, messageId } = messageIds(ref);
      const response = await graphFetch(
        ctx,
        config,
        `/users/${encodeURIComponent(mailboxId)}/messages/${encodeURIComponent(messageId)}`,
      );
      const message = (await response.json()) as GraphMessage;
      const contentText = message.body?.content ?? message.bodyPreview ?? '';
      const contentType =
        message.body?.contentType?.toLowerCase() === 'html' ? 'text/html' : 'text/plain';
      const content = new TextEncoder().encode(
        contentType === 'text/html' ? contentText : contentText.replace(/<[^>]+>/g, ' '),
      );
      if (content.byteLength === 0)
        throw new Error(`Exchange message ${messageId} returned empty content`);
      return { ...ref, mimeType: contentType, content };
    },

    async fetchAcl(ctx, ref) {
      const config = ExchangeConnectorConfigSchema.parse(ctx.config);
      const { mailboxId, messageId } = messageIds(ref);
      const mailbox = config.mailboxes.find((entry) => entry.id === mailboxId);
      if (mailbox === undefined) {
        return {
          status: 'partial' as const,
          entries: [
            {
              principalRef: 'exchange:unresolved:mailbox',
              effect: 'allow' as const,
              resolved: false,
            },
          ],
          sourceAclVersion: `exchange:unknown:${mailboxId}`,
          syncedAt: new Date().toISOString(),
        };
      }
      const mapped = mapExchangeAcl(mailbox);
      const hash = createHash('sha256')
        .update(JSON.stringify(mailbox.principalRefs) + String(mailbox.public))
        .digest('hex')
        .slice(0, 16);
      return {
        status: mapped.status,
        entries: mapped.entries,
        sourceAclVersion: `exchange:${mailboxId}:${messageId}:${hash}`,
        syncedAt: new Date().toISOString(),
      };
    },
  };
  return connector;
}
