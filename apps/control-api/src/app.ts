import {
  AddPipelineVersionRequestSchema,
  type Capability,
  CONNECTOR_ROUTES,
  type ConnectorInfo,
  ConnectorListSchema,
  CreatePipelineRequestSchema,
  type CreateSourceRequest,
  CreateSourceRequestSchema,
  CreateWorkspaceMemberRequestSchema,
  DryRunRequestSchema,
  DryRunResponseSchema,
  EVALUATION_ROUTES,
  EvaluationReportSchema,
  type HealthResponse,
  HealthResponseSchema,
  PIPELINE_ROUTES,
  PipelineListSchema,
  PipelineRunListSchema,
  PipelineSchema,
  PipelineValidationResponseSchema,
  type ReadinessResponse,
  ReadinessResponseSchema,
  type SourceContract,
  SourceListSchema,
  SourceSchema,
  type SourceTestResponse,
  SourceTestResponseSchema,
  type StartSyncRequest,
  StartSyncRequestSchema,
  SYSTEM_ROUTES,
  type SyncRunContract,
  SyncRunListSchema,
  SyncRunSchema,
  type SystemInfo,
  SystemInfoSchema,
  type WorkspaceContract,
  WorkspaceListSchema,
  WorkspaceMemberListSchema,
  WorkspaceMemberSchema,
} from '@map/api';
import { createDocuWareConnector } from '@map/connector-docuware';
import { createExchangeConnector } from '@map/connector-exchange';
import { createM365Connector } from '@map/connector-m365';
import { createNfsConnector } from '@map/connector-nfs';
import { createS3Connector } from '@map/connector-s3';
import {
  type Connector,
  ConnectorRegistry,
  type SyncContext,
  type SyncLogger,
} from '@map/connector-sdk';
import { createSmbConnector } from '@map/connector-smb';
import { createWebConnector } from '@map/connector-web';
import { createWebDavConnector } from '@map/connector-webdav';
import {
  API_VERSION,
  AppError,
  appVersion,
  createLogger,
  DEFAULT_EDITION,
  dependencyUnavailable,
  envString,
  newTraceId,
  PLATFORM_NAME,
  type ProblemDetails,
  validationError,
} from '@map/core';
import {
  checkDatabase,
  createDrizzleJobQueue,
  createDrizzleMemberRepository,
  createDrizzlePipelineRepository,
  createDrizzleSourceRepository,
  type JobQueue,
  listWorkspaces as listWorkspaceRecords,
  type MemberRepository,
  type PipelineRepository,
  type PipelineWithVersions,
  type SourceRecord,
  type SourceRepository,
  type SyncRunRecord,
  type SyncRunStatus,
} from '@map/db';
import type { PipelineSpec } from '@map/domain';
import { citedFixtureTarget, loadDataset, runEvaluation, SUITES } from '@map/eval-harness';
import {
  classifyPipelineError,
  compilePipelinePlan,
  dryRunPipeline,
  PipelineNodeRegistry,
} from '@map/pipeline';
import { Hono } from 'hono';

export type ControlApiOptions = {
  version?: string;
  environment?: string;
  docsUrl?: string;
  databaseUrl?: string;
  databaseCheck?: () => Promise<boolean>;
  listWorkspaces?: () => Promise<WorkspaceContract[]>;
  connectorRegistry?: ConnectorRegistry;
  sourceRepository?: SourceRepository;
  jobQueue?: JobQueue;
  pipelineRepository?: PipelineRepository;
  memberRepository?: MemberRepository;
  resolveSecret?: (ref: string) => Promise<string>;
  sleep?: (ms: number) => Promise<void>;
  edition?: 'community' | 'enterprise';
};

type AppEnv = {
  Variables: {
    traceId: string;
  };
};

const logger = createLogger('control-api');
const connectorLogger = createLogger('connector');

/** Fähigkeitslandkarte für die Studio-Übersicht (H5.4-Baseline). */
export function baselineCapabilities(): Capability[] {
  return [
    {
      id: 'system-api',
      label: 'System- & Status-API',
      status: 'available',
      milestone: 'H5.1',
    },
    {
      id: 'connector-sdk',
      label: 'Connector-SDK & Baseline-Konnektoren',
      status: 'available',
      milestone: 'H5.2',
    },
    {
      id: 'pipeline-runner',
      label: 'Ingestion- & Pipeline-Runner',
      status: 'available',
      milestone: 'H5.3',
    },
    {
      id: 'hybrid-query',
      label: 'Hybrid-Index & Query-API mit Zitaten',
      status: 'available',
      milestone: 'H5.4',
    },
    {
      id: 'admin-studio',
      label: 'Admin-Studio & MVP-Abnahme',
      status: 'available',
      milestone: 'H5.5',
    },
    {
      id: 'enterprise-connectors',
      label: 'Enterprise-Konnektoren (DocuWare, WebDAV, NFS, Exchange)',
      status: 'available',
      milestone: 'H6.1',
    },
  ];
}

/**
 * Registriert Community-Konnektoren (SMB, Web, S3, M365, WebDAV, NFS) und im
 * Enterprise-Modus zusätzlich die separierten Enterprise-Module DocuWare/Exchange.
 */
export function createDefaultConnectorRegistry(
  edition: 'community' | 'enterprise' = 'community',
): ConnectorRegistry {
  const registry = new ConnectorRegistry();
  registry.register(createSmbConnector());
  registry.register(createWebConnector());
  registry.register(createS3Connector());
  registry.register(createM365Connector());
  registry.register(createWebDavConnector());
  registry.register(createNfsConnector());
  if (edition === 'enterprise') {
    registry.register(createDocuWareConnector());
    registry.register(createExchangeConnector());
  }
  return registry;
}

/** Löst Secret-Referenzen der Form `env:NAME` aus der Prozessumgebung auf (nie aus Config-Klartext). */
export async function resolveEnvSecret(ref: string): Promise<string> {
  if (!ref.startsWith('env:')) {
    throw new Error(`Unsupported secret reference; expected env:NAME`);
  }
  const name = ref.slice(4);
  if (!/^[A-Z][A-Z0-9_]*$/.test(name)) {
    throw new Error('Invalid secret reference name');
  }
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`Secret ${name} is not configured`);
  }
  return value;
}

function problemResponse(problem: ProblemDetails, status: number): Response {
  return new Response(JSON.stringify(problem), {
    status,
    headers: { 'Content-Type': 'application/problem+json; charset=utf-8' },
  });
}

function toConnectorInfo(connector: Connector): ConnectorInfo {
  return {
    connectorType: connector.connectorType,
    displayName: connector.displayName,
    edition: connector.edition ?? 'community',
    maturity: connector.maturity ?? 'stable',
    documentationUrl: connector.documentationUrl ?? null,
    capabilities: connector.capabilities,
  };
}

function toSourceContract(source: SourceRecord): SourceContract {
  return {
    id: source.id,
    name: source.name,
    connectorType: source.connectorType,
    config: source.config,
    enabled: source.enabled,
    hasCursor: source.cursor !== null,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}

function toSyncRunContract(run: SyncRunRecord): SyncRunContract {
  return {
    id: run.id,
    sourceId: run.sourceId,
    connectorType: run.connectorType,
    mode: run.mode,
    status: run.status,
    counters: run.counters,
    aclCoverage: run.aclCoverage,
    error: run.error,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    durationMs: run.durationMs,
  };
}

async function parseJsonBody(c: { req: { text: () => Promise<string> } }): Promise<unknown> {
  const text = await c.req.text();
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw validationError('Request body must be valid JSON');
  }
}

function configIssuesToFieldErrors(
  issues: readonly string[],
): Array<{ field: string; message: string }> {
  return issues.map((issue) => ({ field: 'config', message: issue }));
}

function defaultPipelineNodeRegistry(): PipelineNodeRegistry {
  const registry = new PipelineNodeRegistry();
  for (const [type, description] of [
    ['parser', 'Parse raw document to normalized pages/blocks'],
    ['metadata_enricher', 'Detect language, doc type and dates'],
    ['chunker', 'Structure-aware recursive chunking'],
    ['embedder', 'Batch embeddings via AI gateway'],
    ['index_writer', 'Persist chunks and ACLs via Drizzle'],
  ] as const) {
    registry.register({
      type,
      description,
      async execute() {
        return {};
      },
    });
  }
  return registry;
}

function toPipelineContract(pipeline: PipelineWithVersions) {
  return {
    id: pipeline.id,
    name: pipeline.name,
    activeVersionId: pipeline.activeVersionId,
    activeVersion: pipeline.activeVersion,
    createdAt: pipeline.createdAt,
    updatedAt: pipeline.updatedAt,
    versions: pipeline.versions.map((version) => ({
      id: version.id,
      pipelineId: version.pipelineId,
      version: version.version,
      apiVersion: version.apiVersion,
      spec: version.spec,
      specHash: version.specHash,
      status: version.status,
      validationReport: version.validationReport,
      publishedAt: version.publishedAt,
      createdAt: version.createdAt,
      updatedAt: version.updatedAt,
    })),
  };
}

export function createControlApp(options: ControlApiOptions = {}) {
  const version = options.version ?? appVersion();
  const environment = options.environment ?? process.env.NODE_ENV ?? 'development';
  const docsUrl = options.docsUrl ?? 'https://403access.github.io/modular-ai-platform/';
  const databaseCheck =
    options.databaseCheck ??
    (() => checkDatabase(options.databaseUrl, { timeoutSeconds: 2 }).catch(() => false));
  const listWorkspaces =
    options.listWorkspaces ?? (() => listWorkspaceRecords(options.databaseUrl));
  const edition =
    options.edition ??
    (envString('MAP_EDITION', 'community') === 'enterprise' ? 'enterprise' : 'community');
  const connectorRegistry = options.connectorRegistry ?? createDefaultConnectorRegistry(edition);
  const sourceRepository =
    options.sourceRepository ?? createDrizzleSourceRepository(options.databaseUrl);
  const jobQueue = options.jobQueue ?? createDrizzleJobQueue(options.databaseUrl);
  const pipelineRepository =
    options.pipelineRepository ?? createDrizzlePipelineRepository(options.databaseUrl);
  const memberRepository =
    options.memberRepository ?? createDrizzleMemberRepository(options.databaseUrl);
  const pipelineNodes = defaultPipelineNodeRegistry();
  const resolveSecret = options.resolveSecret ?? resolveEnvSecret;

  const app = new Hono<AppEnv>();

  app.use('*', async (c, next) => {
    const incoming = c.req.header('x-request-id');
    const traceId =
      incoming !== undefined && /^[A-Za-z0-9._-]{1,64}$/.test(incoming) ? incoming : newTraceId();
    c.set('traceId', traceId);
    await next();
    c.header('X-Request-ID', traceId);
  });

  app.get(SYSTEM_ROUTES.health, (c) => {
    const body: HealthResponse = { status: 'ok', service: 'control-api', version };
    return c.json(HealthResponseSchema.parse(body));
  });

  app.get(SYSTEM_ROUTES.ready, async (c) => {
    const databaseOk = await databaseCheck().catch(() => false);
    const body: ReadinessResponse = {
      status: databaseOk ? 'ready' : 'not_ready',
      service: 'control-api',
      checks: { database: databaseOk ? 'ok' : 'error' },
    };
    return c.json(ReadinessResponseSchema.parse(body), databaseOk ? 200 : 503);
  });

  app.get(SYSTEM_ROUTES.systemInfo, (c) => {
    const body: SystemInfo = {
      name: PLATFORM_NAME,
      version,
      edition: options.edition ?? DEFAULT_EDITION,
      apiVersion: API_VERSION,
      environment,
      docsUrl,
      capabilities: baselineCapabilities(),
    };
    return c.json(SystemInfoSchema.parse(body));
  });

  app.get(SYSTEM_ROUTES.workspaces, async (c) => {
    try {
      const items = await listWorkspaces();
      return c.json(WorkspaceListSchema.parse({ items }));
    } catch (error) {
      logger.error('Failed to list workspaces from PostgreSQL via Drizzle', {
        traceId: c.get('traceId'),
        error:
          error instanceof Error ? { name: error.name, message: error.message } : String(error),
      });
      throw dependencyUnavailable('Workspace data is temporarily unavailable.');
    }
  });

  // ---- H5.2: Connector-Katalog & Quellen/Sync-Endpunkte --------------------------------

  app.get(CONNECTOR_ROUTES.connectors, (c) => {
    const items = connectorRegistry.list().map(toConnectorInfo);
    return c.json(ConnectorListSchema.parse({ items }));
  });

  app.get(CONNECTOR_ROUTES.sources(':ws'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    try {
      if (!(await sourceRepository.workspaceExists(workspaceId))) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Workspace not found',
        });
      }
      const items = (await sourceRepository.listSources(workspaceId)).map(toSourceContract);
      return c.json(SourceListSchema.parse({ items }));
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to list sources', {
        traceId: c.get('traceId'),
        error:
          error instanceof Error ? { name: error.name, message: error.message } : String(error),
      });
      throw dependencyUnavailable('Source data is temporarily unavailable.');
    }
  });

  app.post(CONNECTOR_ROUTES.sources(':ws'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const raw = await parseJsonBody(c);
    const parsed = CreateSourceRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw validationError(
        'Source request validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    const input: CreateSourceRequest = parsed.data;
    let connector: Connector;
    try {
      connector = connectorRegistry.get(input.connectorType);
    } catch {
      throw validationError(`Unknown connector type "${input.connectorType}"`, [
        { field: 'connectorType', message: 'unknown connector type' },
      ]);
    }
    const validation = connector.validateConfig(input.config);
    if (!validation.ok) {
      throw validationError(
        'Connector configuration is invalid',
        configIssuesToFieldErrors(validation.issues),
      );
    }
    try {
      if (!(await sourceRepository.workspaceExists(workspaceId))) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Workspace not found',
        });
      }
      const source = await sourceRepository.createSource({
        tenantId: workspaceId,
        name: input.name,
        connectorType: input.connectorType,
        config: input.config,
        enabled: input.enabled,
      });
      return c.json(SourceSchema.parse(toSourceContract(source)), 201);
    } catch (error) {
      if (error instanceof AppError) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('duplicate key') || message.includes('23505')) {
        throw new AppError({
          status: 409,
          code: 'source_name_conflict',
          title: 'Conflict',
          detail: 'A source with this name already exists in the workspace.',
        });
      }
      logger.error('Failed to create source', {
        traceId: c.get('traceId'),
        error: message,
      });
      throw dependencyUnavailable('Source could not be persisted.');
    }
  });

  app.delete(CONNECTOR_ROUTES.source(':ws', ':id'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const sourceId = c.req.param('id') ?? '';
    try {
      const deleted = await sourceRepository.deleteSource(workspaceId, sourceId);
      if (!deleted) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Source not found',
        });
      }
      return c.body(null, 204);
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to delete source', {
        traceId: c.get('traceId'),
        error:
          error instanceof Error ? { name: error.name, message: error.message } : String(error),
      });
      throw dependencyUnavailable('Source could not be deleted.');
    }
  });

  app.post(CONNECTOR_ROUTES.sourceTest(':ws', ':id'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const sourceId = c.req.param('id') ?? '';
    const source = await sourceRepository
      .getSource(workspaceId, sourceId)
      .catch((error: unknown) => {
        logger.error('Failed to load source for test', {
          traceId: c.get('traceId'),
          error:
            error instanceof Error ? { name: error.name, message: error.message } : String(error),
        });
        throw dependencyUnavailable('Source data is temporarily unavailable.');
      });
    if (source === null) {
      throw new AppError({
        status: 404,
        code: 'not_found',
        title: 'Not Found',
        detail: 'Source not found',
      });
    }
    let connector: Connector;
    try {
      connector = connectorRegistry.get(source.connectorType);
    } catch {
      const body: SourceTestResponse = {
        ok: false,
        detail: `Connector type "${source.connectorType}" is not registered`,
        issues: [],
      };
      return c.json(SourceTestResponseSchema.parse(body));
    }
    const validation = connector.validateConfig(source.config);
    if (!validation.ok) {
      const body: SourceTestResponse = {
        ok: false,
        detail: 'Connector configuration is invalid',
        issues: [...validation.issues],
      };
      return c.json(SourceTestResponseSchema.parse(body));
    }
    const ctx: SyncContext = {
      sourceId: source.id,
      tenantId: source.tenantId,
      config: source.config,
      resolveSecret,
      logger: connectorLogger.child({ sourceId: source.id }) as SyncLogger,
      ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    };
    const health = await connector.healthcheck(ctx).catch((error: unknown) => ({
      ok: false,
      detail: error instanceof Error ? error.message : String(error),
    }));
    const body: SourceTestResponse = { ok: health.ok, detail: health.detail, issues: [] };
    return c.json(SourceTestResponseSchema.parse(body));
  });

  app.post(CONNECTOR_ROUTES.sourceSync(':ws', ':id'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const sourceId = c.req.param('id') ?? '';
    const raw = await parseJsonBody(c);
    const parsed = StartSyncRequestSchema.safeParse(raw);
    if (!parsed.success) {
      throw validationError(
        'Sync request validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    const request: StartSyncRequest = parsed.data;
    const source = await sourceRepository
      .getSource(workspaceId, sourceId)
      .catch((error: unknown) => {
        logger.error('Failed to load source for sync', {
          traceId: c.get('traceId'),
          error:
            error instanceof Error ? { name: error.name, message: error.message } : String(error),
        });
        throw dependencyUnavailable('Source data is temporarily unavailable.');
      });
    if (source === null) {
      throw new AppError({
        status: 404,
        code: 'not_found',
        title: 'Not Found',
        detail: 'Source not found',
      });
    }
    let connector: Connector;
    try {
      connector = connectorRegistry.get(source.connectorType);
    } catch {
      throw validationError(`Connector type "${source.connectorType}" is not registered`, [
        { field: 'connectorType', message: 'unknown connector type' },
      ]);
    }

    const run = await sourceRepository
      .createSyncRun({
        tenantId: source.tenantId,
        sourceId: source.id,
        connectorType: source.connectorType,
        mode: request.mode,
      })
      .catch((error: unknown) => {
        logger.error('Failed to create sync run', {
          traceId: c.get('traceId'),
          error:
            error instanceof Error ? { name: error.name, message: error.message } : String(error),
        });
        throw dependencyUnavailable('Sync run could not be created.');
      });

    const counters = { upsert: 0, acl_changed: 0, deleted: 0, skipped: 0 };
    const aclCoverage = { valid: 0, partial: 0, missing: 0, stale: 0 };
    const started = performance.now();
    const ctx: SyncContext = {
      sourceId: source.id,
      tenantId: source.tenantId,
      config: source.config,
      resolveSecret,
      logger: connectorLogger.child({
        sourceId: source.id,
        connectorType: source.connectorType,
      }) as SyncLogger,
      ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    };
    let checkpoint: string | null = null;
    let finalStatus: SyncRunStatus = 'completed';
    let errorMessage: string | null = null;

    try {
      const cursor = request.mode === 'full' ? null : source.cursor;
      for await (const event of connector.sync(ctx, cursor)) {
        switch (event.type) {
          case 'upsert': {
            counters.upsert += 1;
            await jobQueue.enqueue({
              tenantId: source.tenantId,
              queue: 'ingest',
              jobType: 'ingest.document',
              dedupeKey: `ingest:${source.id}:${run.id}:${event.ref.externalId}`,
              payload: {
                tenantId: source.tenantId,
                sourceId: source.id,
                connectorType: source.connectorType,
                config: source.config,
                ref: event.ref,
              },
            });
            const snapshot = await connector.fetchAcl(ctx, event.ref);
            aclCoverage[snapshot.status] += 1;
            break;
          }
          case 'acl_changed': {
            counters.acl_changed += 1;
            await jobQueue.enqueue({
              tenantId: source.tenantId,
              queue: 'ingest',
              jobType: 'ingest.acl',
              dedupeKey: `acl:${source.id}:${run.id}:${event.ref.externalId}`,
              payload: {
                tenantId: source.tenantId,
                sourceId: source.id,
                connectorType: source.connectorType,
                config: source.config,
                ref: event.ref,
              },
            });
            const snapshot = await connector.fetchAcl(ctx, event.ref);
            aclCoverage[snapshot.status] += 1;
            break;
          }
          case 'deleted':
            counters.deleted += 1;
            await jobQueue.enqueue({
              tenantId: source.tenantId,
              queue: 'ingest',
              jobType: 'ingest.delete',
              dedupeKey: `delete:${source.id}:${run.id}:${event.externalId}`,
              payload: {
                tenantId: source.tenantId,
                sourceId: source.id,
                externalId: event.externalId,
              },
            });
            break;
          case 'skipped':
            counters.skipped += 1;
            break;
          case 'checkpoint':
            checkpoint = event.cursor;
            break;
        }
      }
      if (checkpoint !== null) {
        await sourceRepository.updateSourceCursor(source.tenantId, source.id, checkpoint);
      } else {
        finalStatus = 'completed_with_errors';
        errorMessage = 'Connector sync finished without a checkpoint cursor.';
      }
    } catch (error) {
      finalStatus = 'failed';
      errorMessage = (error instanceof Error ? error.message : String(error)).slice(0, 500);
      logger.error('Connector sync failed', {
        traceId: c.get('traceId'),
        sourceId: source.id,
        connectorType: source.connectorType,
        error: errorMessage,
      });
    }

    const finished = await sourceRepository
      .finishSyncRun(source.tenantId, run.id, {
        status: finalStatus === 'failed' ? 'failed' : finalStatus,
        counters,
        aclCoverage,
        error: errorMessage,
        durationMs: Math.max(0, Math.round(performance.now() - started)),
      })
      .catch((error: unknown) => {
        logger.error('Failed to finish sync run', {
          traceId: c.get('traceId'),
          error:
            error instanceof Error ? { name: error.name, message: error.message } : String(error),
        });
        throw dependencyUnavailable('Sync run could not be finalized.');
      });
    const result = finished ?? run;
    return c.json(SyncRunSchema.parse(toSyncRunContract(result)));
  });

  app.get(CONNECTOR_ROUTES.syncRun(':ws', ':runId'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const syncRunId = c.req.param('runId') ?? '';
    const run = await sourceRepository
      .getSyncRun(workspaceId, syncRunId)
      .catch((error: unknown) => {
        logger.error('Failed to read sync run', {
          traceId: c.get('traceId'),
          error:
            error instanceof Error ? { name: error.name, message: error.message } : String(error),
        });
        throw dependencyUnavailable('Sync run data is temporarily unavailable.');
      });
    if (run === null) {
      throw new AppError({
        status: 404,
        code: 'not_found',
        title: 'Not Found',
        detail: 'Sync run not found',
      });
    }
    return c.json(SyncRunSchema.parse(toSyncRunContract(run)));
  });

  app.get(CONNECTOR_ROUTES.sourceSyncRuns(':ws', ':id'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const sourceId = c.req.param('id') ?? '';
    try {
      const source = await sourceRepository.getSource(workspaceId, sourceId);
      if (source === null) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Source not found',
        });
      }
      const items = (await sourceRepository.listSyncRuns(workspaceId, sourceId, 20)).map(
        toSyncRunContract,
      );
      return c.json(SyncRunListSchema.parse({ items }));
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to list sync runs', {
        traceId: c.get('traceId'),
        error:
          error instanceof Error ? { name: error.name, message: error.message } : String(error),
      });
      throw dependencyUnavailable('Sync run data is temporarily unavailable.');
    }
  });

  // ---- H5.3: Pipeline-API (Versionierung, Validierung, Publish, Dry-Run) ----------------

  app.get(PIPELINE_ROUTES.pipelines(':ws'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    try {
      if (!(await sourceRepository.workspaceExists(workspaceId))) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Workspace not found',
        });
      }
      const items = (await pipelineRepository.list(workspaceId)).map(toPipelineContract);
      return c.json(PipelineListSchema.parse({ items }));
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to list pipelines', {
        traceId: c.get('traceId'),
        error: error instanceof Error ? error.message : String(error),
      });
      throw dependencyUnavailable('Pipeline data is temporarily unavailable.');
    }
  });

  app.post(PIPELINE_ROUTES.pipelines(':ws'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const parsed = CreatePipelineRequestSchema.safeParse(await parseJsonBody(c));
    if (!parsed.success) {
      throw validationError(
        'Pipeline request validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    try {
      if (!(await sourceRepository.workspaceExists(workspaceId))) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Workspace not found',
        });
      }
      const pipeline = await pipelineRepository.create(workspaceId, parsed.data.name);
      return c.json(PipelineSchema.parse(toPipelineContract(pipeline)), 201);
    } catch (error) {
      if (error instanceof AppError) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('duplicate key') || message.includes('23505')) {
        throw new AppError({
          status: 409,
          code: 'pipeline_name_conflict',
          title: 'Conflict',
          detail: 'A pipeline with this name already exists in the workspace.',
        });
      }
      throw dependencyUnavailable('Pipeline could not be persisted.');
    }
  });

  app.get(PIPELINE_ROUTES.pipeline(':ws', ':id'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const pipelineId = c.req.param('id') ?? '';
    const pipeline = await pipelineRepository.get(workspaceId, pipelineId).catch(() => null);
    if (pipeline === null)
      throw new AppError({
        status: 404,
        code: 'not_found',
        title: 'Not Found',
        detail: 'Pipeline not found',
      });
    return c.json(PipelineSchema.parse(toPipelineContract(pipeline)));
  });

  app.post(PIPELINE_ROUTES.versions(':ws', ':id'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const pipelineId = c.req.param('id') ?? '';
    const parsed = AddPipelineVersionRequestSchema.safeParse(await parseJsonBody(c));
    if (!parsed.success) {
      throw validationError(
        'Pipeline version validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    const compiled = compilePipelinePlan(parsed.data.spec, pipelineNodes);
    if (!compiled.ok) {
      throw validationError(
        'Pipeline spec is invalid',
        compiled.error.map((issue) => ({ field: issue.path || 'spec', message: issue.message })),
      );
    }
    try {
      const pipeline = await pipelineRepository.get(workspaceId, pipelineId);
      if (pipeline === null)
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Pipeline not found',
        });
      const version = await pipelineRepository.addVersion({
        tenantId: workspaceId,
        pipelineId,
        spec: parsed.data.spec,
        status: 'validated',
        validationReport: {
          ok: true,
          orderedNodeIds: compiled.value.orderedNodes.map((node) => node.id),
        },
      });
      return c.json(
        PipelineSchema.parse(
          toPipelineContract({ ...pipeline, versions: [version, ...pipeline.versions] }),
        ),
        201,
      );
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw dependencyUnavailable('Pipeline version could not be persisted.');
    }
  });

  app.post(PIPELINE_ROUTES.validate(':ws', ':id', ':version'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const pipelineId = c.req.param('id') ?? '';
    const versionNumber = Number(c.req.param('version'));
    const version = Number.isInteger(versionNumber)
      ? await pipelineRepository
          .getVersion(workspaceId, pipelineId, versionNumber)
          .catch(() => null)
      : null;
    if (version === null)
      throw new AppError({
        status: 404,
        code: 'not_found',
        title: 'Not Found',
        detail: 'Pipeline version not found',
      });
    const compiled = compilePipelinePlan(version.spec, pipelineNodes);
    const body = compiled.ok
      ? { ok: true, issues: [], orderedNodeIds: compiled.value.orderedNodes.map((node) => node.id) }
      : { ok: false, issues: compiled.error, orderedNodeIds: [] };
    return c.json(PipelineValidationResponseSchema.parse(body));
  });

  app.post(PIPELINE_ROUTES.publish(':ws', ':id', ':version'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const pipelineId = c.req.param('id') ?? '';
    const versionNumber = Number(c.req.param('version'));
    if (!Number.isInteger(versionNumber))
      throw new AppError({
        status: 404,
        code: 'not_found',
        title: 'Not Found',
        detail: 'Pipeline version not found',
      });
    try {
      const updated = await pipelineRepository.publishVersion(
        workspaceId,
        pipelineId,
        versionNumber,
      );
      if (updated === null)
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Pipeline or version not found',
        });
      return c.json(PipelineSchema.parse(toPipelineContract(updated)));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw dependencyUnavailable('Pipeline version could not be published.');
    }
  });

  app.get(PIPELINE_ROUTES.runs(':ws', ':id'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const pipelineId = c.req.param('id') ?? '';
    try {
      const pipeline = await pipelineRepository.get(workspaceId, pipelineId);
      if (pipeline === null) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Pipeline not found',
        });
      }
      const limitParam = Number(c.req.query('limit') ?? '50');
      const limit = Number.isInteger(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 50;
      const items = (await pipelineRepository.listRuns(workspaceId, pipelineId, limit)).map(
        (run) => ({
          id: run.id,
          pipelineId: run.pipelineId,
          pipelineVersionId: run.pipelineVersionId,
          sourceId: run.sourceId,
          externalId: run.externalId,
          documentId: run.documentId,
          status: run.status,
          errorClass: run.errorClass,
          errorMessage: run.errorMessage,
          parser: run.parser,
          chunkCount: run.chunkCount,
          tokenCount: run.tokenCount,
          durationMs: run.durationMs,
          startedAt: run.startedAt,
          completedAt: run.completedAt,
        }),
      );
      return c.json(PipelineRunListSchema.parse({ items }));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw dependencyUnavailable('Pipeline runs are temporarily unavailable.');
    }
  });

  app.post(PIPELINE_ROUTES.dryRun(':ws'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const parsed = DryRunRequestSchema.safeParse(await parseJsonBody(c));
    if (!parsed.success) {
      throw validationError(
        'Dry-run request validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    let spec: PipelineSpec | undefined;
    if (parsed.data.spec !== undefined) {
      const compiled = compilePipelinePlan(parsed.data.spec, pipelineNodes);
      if (!compiled.ok) {
        throw validationError(
          'Pipeline spec is invalid',
          compiled.error.map((issue) => ({ field: issue.path || 'spec', message: issue.message })),
        );
      }
      spec = compiled.value.spec;
    }
    if (!(await sourceRepository.workspaceExists(workspaceId).catch(() => false))) {
      throw new AppError({
        status: 404,
        code: 'not_found',
        title: 'Not Found',
        detail: 'Workspace not found',
      });
    }
    const documents: Array<{
      title: string;
      parser: string;
      language: string;
      docType: string;
      contentHash: string;
      warnings: string[];
      chunks: Array<{
        chunkId: string;
        ordinal: number;
        text: string;
        tokenCount: number;
        pageFrom: number;
        pageTo: number;
        sectionPath: string | null;
      }>;
      error: string | null;
      errorClass: string | null;
    }> = [];
    for (const document of parsed.data.documents) {
      const content = new Uint8Array(Buffer.from(document.contentBase64, 'base64'));
      try {
        const result = await dryRunPipeline(
          {
            tenantId: workspaceId,
            sourceId: 'dry-run',
            externalId: document.externalId ?? document.title,
            canonicalUri: `dry-run://${encodeURIComponent(document.title)}`,
            title: document.title,
            mimeType: document.mimeType,
            sourceModifiedAt: new Date().toISOString(),
            content,
          },
          spec === undefined ? {} : { spec },
        );
        documents.push({
          title: document.title,
          parser: result.parser.name,
          language: String(result.document.metadata.language ?? 'unknown'),
          docType: String(result.document.metadata.docType ?? 'document'),
          contentHash: result.contentHash,
          warnings: result.document.warnings,
          chunks: result.chunks.map((chunk) => ({
            chunkId: chunk.chunkId,
            ordinal: chunk.ordinal,
            text: chunk.text,
            tokenCount: chunk.tokenCount,
            pageFrom: chunk.pageFrom,
            pageTo: chunk.pageTo,
            sectionPath: chunk.sectionPath,
          })),
          error: null,
          errorClass: null,
        });
      } catch (error) {
        documents.push({
          title: document.title,
          parser: 'unknown',
          language: 'unknown',
          docType: 'document',
          contentHash: '',
          warnings: [],
          chunks: [],
          error: error instanceof Error ? error.message : String(error),
          errorClass: classifyPipelineError(error),
        });
      }
    }
    const response = {
      documents,
      tokenCount: documents.reduce(
        (sum, document) =>
          sum + document.chunks.reduce((inner, chunk) => inner + chunk.tokenCount, 0),
        0,
      ),
    };
    return c.json(DryRunResponseSchema.parse(response));
  });

  // ---- H5.5: Benutzer-/Rollen-Basisverwaltung & Evaluationsreport -------------------------

  app.get(CONNECTOR_ROUTES.members(':ws'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    try {
      if (!(await sourceRepository.workspaceExists(workspaceId))) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Workspace not found',
        });
      }
      const items = (await memberRepository.list(workspaceId)).map((member) => ({
        id: member.id,
        principal: member.principal,
        role: member.role,
        createdAt: member.createdAt,
      }));
      return c.json(WorkspaceMemberListSchema.parse({ items }));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw dependencyUnavailable('Workspace members are temporarily unavailable.');
    }
  });

  app.post(CONNECTOR_ROUTES.members(':ws'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const parsed = CreateWorkspaceMemberRequestSchema.safeParse(await parseJsonBody(c));
    if (!parsed.success) {
      throw validationError(
        'Workspace member request validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    try {
      if (!(await sourceRepository.workspaceExists(workspaceId))) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Workspace not found',
        });
      }
      const member = await memberRepository.create({
        tenantId: workspaceId,
        principal: parsed.data.principal,
        role: parsed.data.role,
      });
      return c.json(
        WorkspaceMemberSchema.parse({
          id: member.id,
          principal: member.principal,
          role: member.role,
          createdAt: member.createdAt,
        }),
        201,
      );
    } catch (error) {
      if (error instanceof AppError) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('duplicate key') || message.includes('23505')) {
        throw new AppError({
          status: 409,
          code: 'member_conflict',
          title: 'Conflict',
          detail: 'A member with this principal already exists in the workspace.',
        });
      }
      throw dependencyUnavailable('Workspace member could not be persisted.');
    }
  });

  app.delete(CONNECTOR_ROUTES.member(':ws', ':memberId'), async (c) => {
    const workspaceId = c.req.param('ws') ?? '';
    const memberId = c.req.param('memberId') ?? '';
    try {
      const deleted = await memberRepository.delete(workspaceId, memberId);
      if (!deleted) {
        throw new AppError({
          status: 404,
          code: 'not_found',
          title: 'Not Found',
          detail: 'Workspace member not found',
        });
      }
      return c.body(null, 204);
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw dependencyUnavailable('Workspace member could not be deleted.');
    }
  });

  app.get(EVALUATION_ROUTES.g1, async (c) => {
    try {
      const suite = SUITES['g1-baseline'];
      if (suite === undefined) throw new Error('G1 suite is not configured');
      const dataset = await loadDataset(suite.datasetPath);
      const run = await runEvaluation({
        suite: suite.id,
        dataset,
        target: citedFixtureTarget,
        gateConfig: suite.gate,
      });
      return c.json(
        EvaluationReportSchema.parse({
          suite: run.suite,
          target: run.target,
          datasetVersion: run.datasetVersion,
          generatedAt: run.finishedAt,
          judge: {
            name: 'deterministic-token-overlap-v1',
            description:
              'Deterministischer Token-Overlap-Judge (kein LLM); menschliche/LLM-Kalibrierung in H5.5-Abnahme offen.',
          },
          gate: run.gate,
          metrics: run.metrics,
          modelCandidates: [
            {
              role: 'embedding',
              active: 'mock-embed',
              candidates: ['bge-m3', 'multilingual-e5-large'],
              status: 'Mock aktiv; reale Modelle im local-ai-Profil (H5.5-Abnahme offen)',
            },
            {
              role: 'rerank',
              active: 'mock-rerank',
              candidates: ['bge-reranker-v2-m3'],
              status: 'Mock via LiteLLM aktiv; realer Cross-Encoder im local-ai-Profil',
            },
            {
              role: 'chat',
              active: 'mock-chat',
              candidates: ['Qwen2.5-7B-Instruct (vLLM)', 'EU-gehostete Route'],
              status: 'Mock aktiv; lokale/EU-Route per Policy konfigurierbar',
            },
          ],
        }),
      );
    } catch (error) {
      logger.error('Failed to compute G1 evaluation report', {
        traceId: c.get('traceId'),
        error: error instanceof Error ? error.message : String(error),
      });
      throw dependencyUnavailable('Evaluation report is temporarily unavailable.');
    }
  });

  app.notFound((c) => {
    const problem: ProblemDetails = {
      type: 'https://errors.modular-ai-platform.eu/not_found',
      title: 'Not Found',
      status: 404,
      detail: `Route ${c.req.method} ${c.req.path} does not exist`,
      trace_id: c.get('traceId'),
    };
    return problemResponse(problem, 404);
  });

  app.onError((error, c) => {
    const traceId = c.get('traceId');
    if (error instanceof AppError) {
      return problemResponse(error.toProblem(traceId, c.req.path), error.status);
    }
    logger.error('Unhandled control-api error', {
      traceId,
      error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
    });
    const problem: ProblemDetails = {
      type: 'https://errors.modular-ai-platform.eu/internal_error',
      title: 'Internal Server Error',
      status: 500,
      detail: 'An unexpected error occurred. Use the trace id when contacting support.',
      trace_id: traceId,
    };
    return problemResponse(problem, 500);
  });

  return app;
}
