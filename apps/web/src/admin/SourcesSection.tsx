import type { ConnectorList, SourceContract, SourceTestResponse, SyncRunContract } from '@map/api';
import { type ApiClient, queryKeys, useConnectors, useSources, useSyncRuns } from '@map/api-client';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Separator,
} from '@map/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CONNECTOR_CONFIG_TEMPLATES, formatDateTime, INPUT_CLASS } from './common';

const CONNECTOR_TYPES = ['web', 's3', 'smb', 'm365'] as const;

export function SourcesSection({
  client,
  workspaceId,
}: {
  client: ApiClient;
  workspaceId: string | null;
}) {
  const queryClient = useQueryClient();
  const connectors = useConnectors(client);
  const sources = useSources(workspaceId, client);
  const [connectorType, setConnectorType] = useState<string>('web');
  const [name, setName] = useState('Studio Web Quelle');
  const [configJson, setConfigJson] = useState(CONNECTOR_CONFIG_TEMPLATES.web ?? '{}');
  const [formError, setFormError] = useState<string | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, SourceTestResponse>>({});
  const [syncResults, setSyncResults] = useState<Record<string, SyncRunContract>>({});
  const syncRuns = useSyncRuns(workspaceId, selectedSourceId, client);
  const connectorList: ConnectorList | undefined = connectors.data;
  const sourceList: SourceContract[] = useMemo(() => sources.data?.items ?? [], [sources.data]);

  const invalidateSources = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.sources(workspaceId ?? 'none') });
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      let config: Record<string, unknown>;
      try {
        config = JSON.parse(configJson) as Record<string, unknown>;
      } catch {
        throw new Error('Konfiguration ist kein gültiges JSON.');
      }
      return client.createSource(workspaceId, { name, connectorType, config, enabled: true });
    },
    onSuccess: async (created) => {
      setFormError(null);
      setSelectedSourceId(created.id);
      await invalidateSources();
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : String(error)),
  });

  const testMutation = useMutation({
    mutationFn: async (source: SourceContract) => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      return client.testSource(workspaceId, source.id);
    },
    onSuccess: (result, source) =>
      setTestResults((current) => ({ ...current, [source.id]: result })),
  });

  const syncMutation = useMutation({
    mutationFn: async (source: SourceContract) => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      return client.startSync(workspaceId, source.id, { mode: 'delta' });
    },
    onSuccess: async (run, source) => {
      setSyncResults((current) => ({ ...current, [source.id]: run }));
      setSelectedSourceId(source.id);
      await queryClient.invalidateQueries({
        queryKey: queryKeys.syncRuns(workspaceId ?? 'none', source.id),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (source: SourceContract) => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      await client.deleteSource(workspaceId, source.id);
      return source.id;
    },
    onSuccess: async (deletedId) => {
      if (selectedSourceId === deletedId) setSelectedSourceId(null);
      await invalidateSources();
    },
  });

  if (workspaceId === null) {
    return (
      <Alert>
        <AlertTitle>Kein Workspace ausgewählt</AlertTitle>
        <AlertDescription>Bitte oben einen Workspace auswählen.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Quellen-Assistent</CardTitle>
          <CardDescription>
            Konnektor wählen, Konfiguration als JSON prüfen, Verbindungstest ausführen und Sync
            starten – ohne CLI. ACL-Abdeckung und Läufe erscheinen direkt aus der Control API.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="source-name" className="text-sm font-medium">
                Quellenname
              </label>
              <input
                id="source-name"
                aria-label="Quellenname"
                className={INPUT_CLASS}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="source-connector" className="text-sm font-medium">
                Konnektor
              </label>
              <select
                id="source-connector"
                aria-label="Konnektor"
                className={INPUT_CLASS}
                value={connectorType}
                onChange={(event) => {
                  const next = event.target.value;
                  setConnectorType(next);
                  setConfigJson(CONNECTOR_CONFIG_TEMPLATES[next] ?? '{}');
                }}
              >
                {(
                  connectorList?.items.map((connector) => connector.connectorType) ?? [
                    ...CONNECTOR_TYPES,
                  ]
                ).map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="source-config" className="text-sm font-medium">
              Konfiguration (JSON)
            </label>
            <textarea
              id="source-config"
              aria-label="Konfiguration (JSON)"
              className={`${INPUT_CLASS} min-h-48 font-mono text-xs`}
              value={configJson}
              onChange={(event) => setConfigJson(event.target.value)}
            />
          </div>
          {formError !== null && (
            <Alert variant="destructive">
              <AlertTitle>Quelle konnte nicht angelegt werden</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
            <Plus className="size-4" />
            {createMutation.isPending ? 'Lege an …' : 'Quelle anlegen'}
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Quellen ({sourceList.length})</CardTitle>
            <CardDescription>Persistiert in PostgreSQL via Drizzle.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {sources.isLoading && <p className="text-sm text-muted-foreground">Lade Quellen …</p>}
            {sourceList.map((source) => {
              const testResult = testResults[source.id];
              const syncResult = syncResults[source.id];
              return (
                <div key={source.id} className="space-y-3 rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{source.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {source.connectorType} · Cursor: {source.hasCursor ? 'vorhanden' : 'keiner'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => testMutation.mutate(source)}
                        disabled={testMutation.isPending}
                      >
                        <ShieldCheck className="size-4" />
                        Verbindungstest
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => syncMutation.mutate(source)}
                        disabled={syncMutation.isPending}
                      >
                        <Play className="size-4" />
                        Sync starten
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedSourceId(source.id)}
                      >
                        <RefreshCw className="size-4" />
                        Läufe
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => deleteMutation.mutate(source)}
                      >
                        <Trash2 className="size-4" />
                        Löschen
                      </Button>
                    </div>
                  </div>
                  {testResult !== undefined && (
                    <p className="text-sm">
                      {testResult.ok ? (
                        <Badge variant="success">Verbindung erfolgreich</Badge>
                      ) : (
                        <Badge variant="destructive">Verbindung fehlgeschlagen</Badge>
                      )}{' '}
                      <span className="text-muted-foreground">{testResult.detail}</span>
                    </p>
                  )}
                  {syncResult !== undefined && (
                    <div className="space-y-1 rounded-md bg-muted p-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={syncResult.status === 'completed' ? 'success' : 'warning'}>
                          Sync: {syncResult.status}
                        </Badge>
                        <span>
                          Upserts: {syncResult.counters.upsert} · Gelöscht:{' '}
                          {syncResult.counters.deleted} · Übersprungen:{' '}
                          {syncResult.counters.skipped}
                        </span>
                      </div>
                      <p className="text-muted-foreground">
                        ACL-Abdeckung: valid {syncResult.aclCoverage.valid} · partial{' '}
                        {syncResult.aclCoverage.partial} · missing {syncResult.aclCoverage.missing}{' '}
                        · stale {syncResult.aclCoverage.stale}
                      </p>
                      {syncResult.error !== null && (
                        <p className="text-destructive">{syncResult.error}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {!sources.isLoading && sourceList.length === 0 && (
              <p className="text-sm text-muted-foreground">Noch keine Quellen angelegt.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sync-Läufe</CardTitle>
            <CardDescription>
              Historie der ausgewählten Quelle inklusive ACL-Abdeckung.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedSourceId === null && (
              <p className="text-sm text-muted-foreground">
                Wähle bei einer Quelle „Läufe“ oder starte einen Sync.
              </p>
            )}
            {syncRuns.isLoading && (
              <p className="text-sm text-muted-foreground">Lade Sync-Läufe …</p>
            )}
            {(syncRuns.data?.items ?? []).map((run) => (
              <div key={run.id} className="space-y-1 rounded-lg border border-border p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={run.status === 'completed' ? 'success' : 'warning'}>
                    {run.status}
                  </Badge>
                  <span>{run.mode}</span>
                  <span className="text-muted-foreground">{formatDateTime(run.startedAt)}</span>
                </div>
                <Separator />
                <p>
                  Upserts {run.counters.upsert} · ACL valid {run.aclCoverage.valid} · partial{' '}
                  {run.aclCoverage.partial} · Dauer {run.durationMs ?? 0} ms
                </p>
                {run.error !== null && <p className="text-destructive">{run.error}</p>}
              </div>
            ))}
            {(syncRuns.data?.items.length ?? 0) === 0 &&
              selectedSourceId !== null &&
              !syncRuns.isLoading && (
                <p className="text-sm text-muted-foreground">Noch keine Sync-Läufe.</p>
              )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
