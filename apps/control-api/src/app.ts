import {
  type Capability,
  type HealthResponse,
  HealthResponseSchema,
  type ReadinessResponse,
  ReadinessResponseSchema,
  SYSTEM_ROUTES,
  type SystemInfo,
  SystemInfoSchema,
  type WorkspaceContract,
  WorkspaceListSchema,
} from '@map/api';
import {
  API_VERSION,
  AppError,
  appVersion,
  createLogger,
  DEFAULT_EDITION,
  dependencyUnavailable,
  newTraceId,
  PLATFORM_NAME,
  type ProblemDetails,
} from '@map/core';
import { checkDatabase, listWorkspaces as listWorkspaceRecords } from '@map/db';
import { Hono } from 'hono';

export type ControlApiOptions = {
  version?: string;
  environment?: string;
  docsUrl?: string;
  databaseUrl?: string;
  databaseCheck?: () => Promise<boolean>;
  listWorkspaces?: () => Promise<WorkspaceContract[]>;
};

type AppEnv = {
  Variables: {
    traceId: string;
  };
};

const logger = createLogger('control-api');

/** Fähigkeitslandkarte für die Studio-Übersicht (H5.1-Baseline). */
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
      status: 'in_progress',
      milestone: 'H5.2',
    },
    {
      id: 'pipeline-runner',
      label: 'Ingestion- & Pipeline-Runner',
      status: 'planned',
      milestone: 'H5.3',
    },
    {
      id: 'hybrid-query',
      label: 'Hybrid-Index & Query-API mit Zitaten',
      status: 'planned',
      milestone: 'H5.4',
    },
    {
      id: 'admin-studio',
      label: 'Admin-Studio & MVP-Abnahme',
      status: 'in_progress',
      milestone: 'H5.5',
    },
  ];
}

function problemResponse(problem: ProblemDetails, status: number): Response {
  return new Response(JSON.stringify(problem), {
    status,
    headers: { 'Content-Type': 'application/problem+json; charset=utf-8' },
  });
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
      edition: DEFAULT_EDITION,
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
