import type { AclStatus } from '@map/domain';
import type { ZodType } from 'zod';

export type SourceContainer = {
  readonly externalId: string;
  readonly name: string;
  readonly kind: 'share' | 'site' | 'bucket' | 'cabinet' | 'crawl-scope' | 'drive' | 'mailbox';
};

export type DocumentRef = {
  readonly externalId: string;
  readonly canonicalUri: string;
  readonly title: string;
  readonly mimeType: string;
  readonly sourceModifiedAt: string;
  readonly sizeBytes?: number;
  readonly contentHash?: string;
  readonly etag?: string;
  readonly metadata?: Record<string, unknown>;
};

export type FetchedDocument = DocumentRef & {
  readonly content: Uint8Array;
};

export type AclEntry = {
  readonly principalRef: string;
  readonly effect: 'allow' | 'deny';
  readonly inheritedFrom?: string;
  /** false markiert nicht auflösbare Referenzen (z. B. unbekannte SIDs) → Snapshot `partial`. */
  readonly resolved?: boolean;
};

export type AclSnapshot = {
  readonly status: AclStatus;
  readonly entries: readonly AclEntry[];
  readonly sourceAclVersion: string;
  readonly syncedAt: string;
};

export type ChangeEvent =
  | { readonly type: 'upsert'; readonly ref: DocumentRef }
  | { readonly type: 'acl_changed'; readonly ref: DocumentRef }
  | { readonly type: 'deleted'; readonly externalId: string }
  | { readonly type: 'skipped'; readonly externalId: string; readonly reason: string }
  | { readonly type: 'checkpoint'; readonly cursor: string };

export type PrincipalRecord = {
  readonly externalId: string;
  readonly type: 'user' | 'group' | 'service' | 'everyone';
  readonly displayName: string;
  readonly active: boolean;
};

export type SyncLogger = {
  info(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
};

export type SyncContext = {
  readonly sourceId: string;
  readonly tenantId: string;
  readonly config: Record<string, unknown>;
  readonly resolveSecret: (ref: string) => Promise<string>;
  readonly logger: SyncLogger;
  /** Injizierbar für deterministische Retry-/Zeit-Tests (Standard: setTimeout). */
  readonly sleep?: (ms: number) => Promise<void>;
};

export type ValidationResult = { readonly ok: boolean; readonly issues: readonly string[] };
export type HealthResult = { readonly ok: boolean; readonly detail: string };

export type ConnectorCapabilities = {
  readonly acl: boolean;
  readonly delta: boolean;
  readonly principals: boolean;
};

/**
 * Connector-Vertrag gemäß H4.2. Konkrete Konnektoren (SMB, Web, S3, M365)
 * implementieren dieses Protokoll und werden über die Registry geladen.
 * `sync` MUSS bei erfolgreichem Lauf genau ein `checkpoint`-Event mit dem
 * neuen Cursor als letztes Ereignis liefern.
 */
export interface Connector {
  readonly connectorType: string;
  readonly displayName: string;
  readonly edition?: 'community' | 'enterprise';
  readonly maturity?: 'experimental' | 'beta' | 'stable';
  readonly documentationUrl?: string;
  readonly configSchema: ZodType<unknown>;
  readonly capabilities: ConnectorCapabilities;
  validateConfig(config: unknown): ValidationResult;
  healthcheck(ctx: SyncContext): Promise<HealthResult>;
  discover(ctx: SyncContext): AsyncIterable<SourceContainer>;
  sync(ctx: SyncContext, cursor: string | null): AsyncIterable<ChangeEvent>;
  fetch(ctx: SyncContext, ref: DocumentRef): Promise<FetchedDocument>;
  fetchAcl(ctx: SyncContext, ref: DocumentRef): Promise<AclSnapshot>;
  syncPrincipals?(ctx: SyncContext): AsyncIterable<PrincipalRecord>;
}

export class ConnectorRegistry {
  readonly #connectors = new Map<string, Connector>();

  register(connector: Connector): void {
    if (this.#connectors.has(connector.connectorType)) {
      throw new Error(`Connector type already registered: ${connector.connectorType}`);
    }
    this.#connectors.set(connector.connectorType, connector);
  }

  get(connectorType: string): Connector {
    const connector = this.#connectors.get(connectorType);
    if (connector === undefined) {
      throw new Error(`Unknown connector type: ${connectorType}`);
    }
    return connector;
  }

  has(connectorType: string): boolean {
    return this.#connectors.has(connectorType);
  }

  list(): Connector[] {
    return [...this.#connectors.values()];
  }
}

export function validateConnectorConfig(connector: Connector, config: unknown): ValidationResult {
  return connector.validateConfig(config);
}

export function configValidationResult(
  schema: ZodType<unknown>,
  config: unknown,
): ValidationResult {
  const parsed = schema.safeParse(config);
  if (parsed.success) {
    return { ok: true, issues: [] };
  }
  return {
    ok: false,
    issues: parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`,
    ),
  };
}

export function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const CONTRACT_VERSION = 'connector-contract/1';

export * from './contract';
export * from './http';
export * from './path-filters';
