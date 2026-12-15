import assert from 'node:assert/strict';
import type { AclSnapshot, ChangeEvent, Connector, DocumentRef, SyncContext } from './index';

export type CollectedSync = {
  readonly events: readonly ChangeEvent[];
  readonly upserts: readonly DocumentRef[];
  readonly deleted: readonly string[];
  readonly skipped: readonly string[];
  readonly cursor: string | null;
};

export async function collectSync(
  connector: Connector,
  ctx: SyncContext,
  cursor: string | null,
): Promise<CollectedSync> {
  const events: ChangeEvent[] = [];
  let nextCursor: string | null = null;
  for await (const event of connector.sync(ctx, cursor)) {
    events.push(event);
    if (event.type === 'checkpoint') {
      nextCursor = event.cursor;
    }
  }
  return {
    events,
    upserts: events.flatMap((event) => (event.type === 'upsert' ? [event.ref] : [])),
    deleted: events.flatMap((event) => (event.type === 'deleted' ? [event.externalId] : [])),
    skipped: events.flatMap((event) => (event.type === 'skipped' ? [event.externalId] : [])),
    cursor: nextCursor,
  };
}

export type ConnectorContractScenario = {
  readonly connector: Connector;
  readonly ctx: SyncContext;
  readonly invalidConfig: unknown;
  readonly validConfig: unknown;
  readonly minDiscovered?: number;
  /** Setzt die Quelle in den Ausgangszustand (Dokumente, ACLs) zurück. */
  reset(): Promise<void>;
  /** Ändert ein existierendes Dokument so, dass der nächste Delta-Lauf ein Upsert liefert. */
  mutateChanged?(): Promise<{ externalId: string }>;
  /** Entfernt ein existierendes Dokument so, dass der nächste Delta-Lauf ein `deleted` liefert. */
  mutateDeleted?(): Promise<{ externalId: string }>;
  /** Optionale zusätzliche ACL-Prüfung (z. B. partielle ACLs). */
  checkAcl?(snapshot: AclSnapshot, document: DocumentRef): void | Promise<void>;
  cleanup?(): Promise<void>;
};

export type ConnectorContractReport = {
  readonly connectorType: string;
  readonly checks: readonly string[];
  readonly fullUpserts: number;
  readonly aclStatuses: readonly string[];
};

/**
 * Contract-Test-Kit für alle Baseline-Konnektoren (H5.2):
 * prüft Config-Validierung, Healthcheck, Discovery, Voll-Sync, Fetch, ACL-Snapshot,
 * unveränderten Delta-Lauf, Änderungs-Upsert und Löschpropagation.
 */
export async function runConnectorContract(
  scenario: ConnectorContractScenario,
): Promise<ConnectorContractReport> {
  const { connector, ctx } = scenario;
  const checks: string[] = [];

  assert.equal(connector.connectorType.length > 0, true, 'connectorType must be set');
  assert.equal(
    connector.validateConfig(scenario.invalidConfig).ok,
    false,
    'invalid config must be rejected',
  );
  assert.equal(
    connector.validateConfig(scenario.validConfig).ok,
    true,
    'valid config must be accepted',
  );
  checks.push('config-validation');

  const health = await connector.healthcheck(ctx);
  assert.equal(health.ok, true, `healthcheck failed: ${health.detail}`);
  checks.push('healthcheck');

  const containers = [];
  for await (const container of connector.discover(ctx)) {
    containers.push(container);
  }
  assert.ok(
    containers.length >= (scenario.minDiscovered ?? 1),
    `discover returned ${containers.length} container(s)`,
  );
  checks.push('discover');

  try {
    await scenario.reset();
    const full = await collectSync(connector, ctx, null);
    assert.ok(full.upserts.length >= 1, 'full sync must yield at least one upsert');
    assert.notEqual(full.cursor, null, 'full sync must yield a checkpoint cursor');
    checks.push('full-sync');

    const first = full.upserts[0];
    assert.ok(first !== undefined);
    assert.ok(
      first.externalId.length > 0 && first.canonicalUri.length > 0,
      'ref identifiers required',
    );
    assert.ok(first.title.length > 0, 'ref title required');
    assert.ok(first.mimeType.length > 0, 'ref mimeType required');
    assert.ok(
      !Number.isNaN(Date.parse(first.sourceModifiedAt)),
      'sourceModifiedAt must be ISO date',
    );

    const fetched = await connector.fetch(ctx, first);
    assert.equal(fetched.externalId, first.externalId);
    assert.ok(fetched.content.length > 0, 'fetch must return content bytes');
    checks.push('fetch');

    const aclStatuses: string[] = [];
    for (const ref of full.upserts) {
      const snapshot = await connector.fetchAcl(ctx, ref);
      assert.ok(
        ['valid', 'partial', 'missing', 'stale'].includes(snapshot.status),
        'acl status must be valid|partial|missing|stale',
      );
      assert.ok(snapshot.sourceAclVersion.length > 0, 'sourceAclVersion required');
      assert.ok(!Number.isNaN(Date.parse(snapshot.syncedAt)), 'acl syncedAt must be ISO date');
      assert.ok(Array.isArray(snapshot.entries), 'acl entries required');
      aclStatuses.push(snapshot.status);
      if (scenario.checkAcl !== undefined) {
        await scenario.checkAcl(snapshot, ref);
      }
    }
    checks.push('acl-snapshot');

    // Zweiter Lauf mit unverändertem Cursor: keine Upserts/Deletes.
    const unchanged = await collectSync(connector, ctx, full.cursor);
    assert.equal(unchanged.upserts.length, 0, 'unchanged delta sync must not emit upserts');
    assert.equal(unchanged.deleted.length, 0, 'unchanged delta sync must not emit deletes');
    assert.notEqual(unchanged.cursor, null, 'unchanged sync must still yield checkpoint');
    checks.push('delta-unchanged');

    let cursor = unchanged.cursor;

    if (scenario.mutateChanged !== undefined) {
      const changed = await scenario.mutateChanged();
      const delta = await collectSync(connector, ctx, cursor);
      assert.ok(
        delta.upserts.some((ref) => ref.externalId === changed.externalId),
        `changed document ${changed.externalId} must yield upsert`,
      );
      assert.notEqual(delta.cursor, null, 'changed delta must yield checkpoint');
      checks.push('delta-changed');
      cursor = delta.cursor;
    }

    if (scenario.mutateDeleted !== undefined) {
      const deleted = await scenario.mutateDeleted();
      const delta = await collectSync(connector, ctx, cursor);
      assert.ok(
        delta.deleted.includes(deleted.externalId),
        `deleted document ${deleted.externalId} must yield deleted event`,
      );
      assert.notEqual(delta.cursor, null, 'deleted delta must yield checkpoint');
      checks.push('delete-propagation');
    }

    return {
      connectorType: connector.connectorType,
      checks,
      fullUpserts: full.upserts.length,
      aclStatuses,
    };
  } finally {
    await scenario.cleanup?.();
  }
}
