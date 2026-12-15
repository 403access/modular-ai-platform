import type {
  DryRunResponse,
  PipelineContract,
  PipelineRunContract,
  PipelineValidationResponse,
} from '@map/api';
import { type ApiClient, queryKeys, usePipelineRuns, usePipelines } from '@map/api-client';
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
import { CheckCircle2, FileText, FlaskConical, Plus, Rocket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDateTime, INPUT_CLASS, SPEC_TEMPLATE, utf8ToBase64 } from './common';

const DEFAULT_DRY_RUN_HTML =
  '<html><head><title>Rahmenvertrag 2026</title></head><body><h1>Haftung</h1><p>Die Haftung im Rahmenvertrag ist auf zwölf Monatsentgelte begrenzt.</p></body></html>';

export function PipelinesSection({
  client,
  workspaceId,
}: {
  client: ApiClient;
  workspaceId: string | null;
}) {
  const queryClient = useQueryClient();
  const pipelines = usePipelines(workspaceId, client);
  const [name, setName] = useState('Studio Pipeline');
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  const [specJson, setSpecJson] = useState(JSON.stringify(SPEC_TEMPLATE, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [validation, setValidation] = useState<PipelineValidationResponse | null>(null);
  const [dryTitle, setDryTitle] = useState('vertrag.html');
  const [dryMime, setDryMime] = useState('text/html');
  const [dryContent, setDryContent] = useState(DEFAULT_DRY_RUN_HTML);
  const [dryResult, setDryResult] = useState<DryRunResponse | null>(null);
  const runs = usePipelineRuns(workspaceId, selectedPipelineId, client);
  const pipelineList: PipelineContract[] = useMemo(
    () => pipelines.data?.items ?? [],
    [pipelines.data],
  );
  const selectedPipeline =
    pipelineList.find((pipeline) => pipeline.id === selectedPipelineId) ?? null;

  const refreshPipelines = async () => {
    await queryClient.invalidateQueries({
      queryKey: queryKeys.pipelines(workspaceId ?? 'none'),
    });
    if (selectedPipelineId !== null) {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.pipelineRuns(workspaceId ?? 'none', selectedPipelineId),
      });
    }
  };

  const parseSpec = (): Record<string, unknown> => {
    try {
      const parsed = JSON.parse(specJson) as unknown;
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Spec muss ein JSON-Objekt sein.');
      }
      return parsed as Record<string, unknown>;
    } catch (parseError) {
      throw new Error(
        parseError instanceof Error
          ? `Spec ist kein gültiges JSON: ${parseError.message}`
          : 'Spec ist kein gültiges JSON.',
      );
    }
  };

  const createPipeline = useMutation({
    mutationFn: async () => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      return client.createPipeline(workspaceId, name);
    },
    onSuccess: async (pipeline) => {
      setError(null);
      setSelectedPipelineId(pipeline.id);
      await refreshPipelines();
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError)),
  });

  const addVersion = useMutation({
    mutationFn: async () => {
      if (workspaceId === null || selectedPipelineId === null) {
        throw new Error('Bitte zuerst eine Pipeline auswählen.');
      }
      return client.addPipelineVersion(workspaceId, selectedPipelineId, parseSpec());
    },
    onSuccess: async () => {
      setError(null);
      setValidation(null);
      await refreshPipelines();
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError)),
  });

  const validateVersion = useMutation({
    mutationFn: async (input: { pipelineId: string; version: number }) => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      return client.validatePipelineVersion(workspaceId, input.pipelineId, input.version);
    },
    onSuccess: (result) => {
      setError(null);
      setValidation(result);
      if (!result.ok)
        setError(result.issues.map((issue) => `${issue.path}: ${issue.message}`).join('; '));
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError)),
  });

  const publishVersion = useMutation({
    mutationFn: async (input: { pipelineId: string; version: number }) => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      return client.publishPipelineVersion(workspaceId, input.pipelineId, input.version);
    },
    onSuccess: async (pipeline) => {
      setError(null);
      setSelectedPipelineId(pipeline.id);
      await refreshPipelines();
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError)),
  });

  const dryRun = useMutation({
    mutationFn: async () => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      return client.dryRun(workspaceId, {
        spec: parseSpec(),
        documents: [
          {
            title: dryTitle,
            mimeType: dryMime,
            contentBase64: utf8ToBase64(dryContent),
          },
        ],
      });
    },
    onSuccess: (result) => {
      setError(null);
      setDryResult(result);
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError)),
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
      {error !== null && (
        <Alert variant="destructive">
          <AlertTitle>Pipeline-Aktion fehlgeschlagen</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Pipeline-Ansicht</CardTitle>
            <CardDescription>
              Versionen anlegen, validieren, veröffentlichen und Lauf-Historie einsehen.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="pipeline-name" className="text-sm font-medium">
                Pipeline-Name
              </label>
              <input
                id="pipeline-name"
                aria-label="Pipeline-Name"
                className={INPUT_CLASS}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <Button
                size="sm"
                onClick={() => createPipeline.mutate()}
                disabled={createPipeline.isPending}
              >
                <Plus className="size-4" />
                Pipeline anlegen
              </Button>
            </div>
            <Separator />
            <div className="space-y-1">
              <label htmlFor="pipeline-spec" className="text-sm font-medium">
                Pipeline-Spec (JSON, map/v1)
              </label>
              <textarea
                id="pipeline-spec"
                aria-label="Pipeline-Spec (JSON)"
                className={`${INPUT_CLASS} min-h-64 font-mono text-xs`}
                value={specJson}
                onChange={(event) => setSpecJson(event.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => addVersion.mutate()}
                disabled={selectedPipelineId === null || addVersion.isPending}
              >
                <FileText className="size-4" />
                Version anlegen
              </Button>
            </div>

            <div className="space-y-3">
              {pipelineList.map((pipeline) => (
                <div
                  key={pipeline.id}
                  className={`space-y-2 rounded-lg border p-3 ${
                    pipeline.id === selectedPipelineId ? 'border-primary' : 'border-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      className="text-left font-medium hover:underline"
                      onClick={() => setSelectedPipelineId(pipeline.id)}
                    >
                      {pipeline.name}
                    </button>
                    <Badge variant={pipeline.activeVersion !== null ? 'success' : 'secondary'}>
                      {pipeline.activeVersion !== null
                        ? `Aktive Version v${pipeline.activeVersion}`
                        : 'nicht veröffentlicht'}
                    </Badge>
                  </div>
                  {pipeline.versions.length === 0 && (
                    <p className="text-xs text-muted-foreground">Noch keine Version.</p>
                  )}
                  {pipeline.versions.map((version) => (
                    <div
                      key={version.id}
                      className="flex flex-wrap items-center gap-2 rounded-md bg-muted px-2 py-1.5 text-xs"
                    >
                      <span className="font-mono">v{version.version}</span>
                      <Badge
                        variant={
                          version.status === 'published'
                            ? 'success'
                            : version.status === 'validated'
                              ? 'default'
                              : 'secondary'
                        }
                      >
                        {version.status}
                      </Badge>
                      <span className="text-muted-foreground">
                        {formatDateTime(version.createdAt)}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          validateVersion.mutate({
                            pipelineId: pipeline.id,
                            version: version.version,
                          })
                        }
                      >
                        <CheckCircle2 className="size-3.5" />
                        Validieren
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          publishVersion.mutate({
                            pipelineId: pipeline.id,
                            version: version.version,
                          })
                        }
                      >
                        <Rocket className="size-3.5" />
                        Veröffentlichen
                      </Button>
                    </div>
                  ))}
                </div>
              ))}
              {validation !== null && (
                <p className="text-xs text-muted-foreground">
                  Validierung: {validation.ok ? 'Validierung erfolgreich' : 'fehlgeschlagen'} ·{' '}
                  {validation.orderedNodeIds.join(' → ') ||
                    validation.issues.map((issue) => issue.message).join('; ')}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FlaskConical className="size-5 text-primary" />
                Dry-Run-Vorschau
              </CardTitle>
              <CardDescription>
                Führt 1 Dokument durch Parse/Enrich/Chunk ohne Schreibwirkung auf den Index.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="dry-title" className="text-xs font-medium">
                    Titel
                  </label>
                  <input
                    id="dry-title"
                    className={INPUT_CLASS}
                    value={dryTitle}
                    onChange={(event) => setDryTitle(event.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="dry-mime" className="text-xs font-medium">
                    MIME-Typ
                  </label>
                  <input
                    id="dry-mime"
                    className={INPUT_CLASS}
                    value={dryMime}
                    onChange={(event) => setDryMime(event.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="dry-content" className="text-xs font-medium">
                  Dokumentinhalt
                </label>
                <textarea
                  id="dry-content"
                  aria-label="Dry-Run Inhalt"
                  className={`${INPUT_CLASS} min-h-28 font-mono text-xs`}
                  value={dryContent}
                  onChange={(event) => setDryContent(event.target.value)}
                />
              </div>
              <Button size="sm" onClick={() => dryRun.mutate()} disabled={dryRun.isPending}>
                <FlaskConical className="size-4" />
                Dry-Run ausführen
              </Button>
              {dryResult !== null && (
                <div className="space-y-2 rounded-lg border border-border p-3 text-xs">
                  <p className="font-medium">
                    Dry-Run: {dryResult.documents.length} Dokument(e), {dryResult.tokenCount} Tokens
                  </p>
                  {dryResult.documents.map((document) => (
                    <div
                      key={`${document.title}-${document.contentHash}-${document.parser}`}
                      className="space-y-1"
                    >
                      <p>
                        {document.title} · Parser: {document.parser} · Sprache: {document.language}{' '}
                        · Typ: {document.docType}
                      </p>
                      {document.error !== null ? (
                        <p className="text-destructive">
                          {document.errorClass}: {document.error}
                        </p>
                      ) : (
                        document.chunks.map((chunk) => (
                          <div key={chunk.chunkId} className="rounded bg-muted p-2">
                            <div className="flex flex-wrap gap-2 text-muted-foreground">
                              <span>Chunk {chunk.ordinal + 1}</span>
                              <span>Seite {chunk.pageFrom}</span>
                              <span>Abschnitt: {chunk.sectionPath ?? '–'}</span>
                              <span>{chunk.tokenCount} Tokens</span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap">{chunk.text}</p>
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Lauf-Historie</CardTitle>
              <CardDescription>
                {selectedPipeline?.name ?? 'Keine Pipeline ausgewählt'} – Reports aus
                `pipeline_runs`.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(runs.data?.items ?? []).map((run: PipelineRunContract) => (
                <div key={run.id} className="rounded-md border border-border p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={run.status === 'succeeded' ? 'success' : 'destructive'}>
                      {run.status}
                    </Badge>
                    <span className="font-mono">{run.externalId}</span>
                    <span className="text-muted-foreground">{formatDateTime(run.completedAt)}</span>
                  </div>
                  <p>
                    Parser: {run.parser ?? '–'} · Chunks: {run.chunkCount} · Tokens:{' '}
                    {run.tokenCount} · Dauer: {run.durationMs} ms
                  </p>
                  {run.errorClass !== null && (
                    <p className="text-destructive">
                      {run.errorClass}: {run.errorMessage}
                    </p>
                  )}
                </div>
              ))}
              {(runs.data?.items.length ?? 0) === 0 && (
                <p className="text-muted-foreground">Noch keine Läufe für diese Pipeline.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
