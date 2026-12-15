import type { AclStatus } from '@map/domain';
import type { ZodType } from 'zod';

export type SourceContainer = {
  readonly externalId: string;
  readonly name: string;
  readonly kind: 'share' | 'site' | 'bucket' | 'cabinet' | 'crawl-scope';
};

export type DocumentRef = {
  readonly externalId: string;
  readonly canonicalUri: string;
  readonly title: string;
  readonly mimeType: string;
  readonly sourceModifiedAt: string;
  readonly sizeBytes?: number;
};

export type FetchedDocument = DocumentRef & {
  readonly content: Uint8Array;
  readonly metadata?: Record<string, unknown>;
};

export type AclEntry = {
  readonly principalRef: string;
  readonly effect: 'allow' | 'deny';
  readonly inheritedFrom?: string;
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
  | { readonly type: 'deleted'; readonly externalId: string };

export type PrincipalRecord = {
  readonly externalId: string;
  readonly type: 'user' | 'group' | 'service' | 'everyone';
  readonly displayName: string;
  readonly active: boolean;
};

export type SyncContext = {
  readonly sourceId: string;
  readonly config: Record<string, unknown>;
  readonly resolveSecret: (ref: string) => Promise<string>;
  readonly logger: {
    info(message: string, fields?: Record<string, unknown>): void;
    warn(message: string, fields?: Record<string, unknown>): void;
    error(message: string, fields?: Record<string, unknown>): void;
  };
};

export type ValidationResult = { readonly ok: boolean; readonly issues: readonly string[] };
export type HealthResult = { readonly ok: boolean; readonly detail: string };

/**
 * Connector-Vertrag gemäß H4.2. Konkrete Konnektoren (SMB, Web, S3, M365)
 * implementieren dieses Protokoll und werden über die Registry geladen.
 */
export interface Connector {
  readonly connectorType: string;
  readonly configSchema: ZodType<unknown>;
  readonly capabilities: {
    readonly acl: boolean;
    readonly delta: boolean;
    readonly principals: boolean;
  };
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
