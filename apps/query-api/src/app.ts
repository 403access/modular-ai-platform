import {
  FeedbackRequestSchema,
  HealthResponseSchema,
  QUERY_ROUTES,
  type QueryHealth,
  QueryHealthSchema,
  QueryRequestSchema,
  ReadinessResponseSchema,
} from '@map/api';
import {
  AppError,
  appVersion,
  createLogger,
  newTraceId,
  notFound,
  notImplemented,
  type ProblemDetails,
  validationError,
} from '@map/core';
import { checkDatabase } from '@map/db';
import { Hono } from 'hono';

export type QueryApiOptions = {
  version?: string;
  databaseUrl?: string;
  databaseCheck?: () => Promise<boolean>;
};

type AppEnv = {
  Variables: {
    traceId: string;
  };
};

const logger = createLogger('query-api');

function problemResponse(problem: ProblemDetails, status: number): Response {
  return new Response(JSON.stringify(problem), {
    status,
    headers: { 'Content-Type': 'application/problem+json; charset=utf-8' },
  });
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw validationError('Request body must be valid JSON');
  }
}

/**
 * Query-API-Baseline (H5.1): Health-/Vertragsprüfung und validierte Endpunkte.
 * Hybrid-Retrieval, ACL-Durchsetzung, Reranking und Zitationsvalidierung
 * werden in H5.4 implementiert; bis dahin antworten Query-Endpunkte bewusst
 * mit 501 Problem Details, statt Antworten zu simulieren.
 */
export function createQueryApp(options: QueryApiOptions = {}) {
  const version = options.version ?? appVersion();
  const databaseCheck =
    options.databaseCheck ??
    (() => checkDatabase(options.databaseUrl, { timeoutSeconds: 2 }).catch(() => false));

  const app = new Hono<AppEnv>();

  app.use('*', async (c, next) => {
    const incoming = c.req.header('x-request-id');
    const traceId =
      incoming !== undefined && /^[A-Za-z0-9._-]{1,64}$/.test(incoming) ? incoming : newTraceId();
    c.set('traceId', traceId);
    await next();
    c.header('X-Request-ID', traceId);
  });

  app.get(QUERY_ROUTES.health, (c) =>
    c.json(HealthResponseSchema.parse({ status: 'ok', service: 'query-api', version })),
  );

  app.get(QUERY_ROUTES.ready, async (c) => {
    const databaseOk = await databaseCheck().catch(() => false);
    return c.json(
      ReadinessResponseSchema.parse({
        status: databaseOk ? 'ready' : 'not_ready',
        service: 'query-api',
        checks: { database: databaseOk ? 'ok' : 'error' },
      }),
      databaseOk ? 200 : 503,
    );
  });

  app.get(QUERY_ROUTES.queryHealth, (c) => {
    const body: QueryHealth = {
      status: 'ok',
      service: 'query-api',
      version,
      pipelineReady: false,
      detail:
        'Query-Pipeline (Hybrid-Retrieval, ACL-Durchsetzung, Reranking, Zitate) folgt in H5.4.',
    };
    return c.json(QueryHealthSchema.parse(body));
  });

  app.post(QUERY_ROUTES.query, async (c) => {
    const body = await readJsonBody(c.req.raw);
    const parsed = QueryRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Query request validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    throw notImplemented(
      'Query pipeline is not implemented in the H5.1 baseline; hybrid retrieval and cited answers follow in H5.4.',
    );
  });

  app.post('/api/v1/query/:queryId/feedback', async (c) => {
    const body = await readJsonBody(c.req.raw);
    const parsed = FeedbackRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Feedback request validation failed',
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || '(root)',
          message: issue.message,
        })),
      );
    }
    const queryId = c.req.param('queryId');
    logger.info('Feedback accepted for baseline contract check', {
      queryId,
      traceId: c.get('traceId'),
    });
    // 501 bis die Query-Persistenz in H5.4 implementiert ist; das Antwortschema
    // ist bereits Teil des API-Vertrags.
    throw notImplemented('Feedback persistence follows with the query pipeline in H5.4.');
  });

  app.notFound((c) => {
    const error = notFound(`Route ${c.req.method} ${c.req.path} does not exist`);
    return problemResponse(error.toProblem(c.get('traceId')), error.status);
  });

  app.onError((error, c) => {
    const traceId = c.get('traceId');
    if (error instanceof AppError) {
      return problemResponse(error.toProblem(traceId, c.req.path), error.status);
    }
    logger.error('Unhandled query-api error', {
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
