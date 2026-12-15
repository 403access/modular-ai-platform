import {
  FeedbackAcceptedSchema,
  FeedbackRequestSchema,
  HealthResponseSchema,
  QUERY_ROUTES,
  type QueryHealth,
  QueryHealthSchema,
  QueryRequestSchema,
  QueryResponseSchema,
  ReadinessResponseSchema,
} from '@map/api';
import {
  AppError,
  appVersion,
  createLogger,
  envString,
  newTraceId,
  notFound,
  type ProblemDetails,
  validationError,
} from '@map/core';
import {
  checkDatabase,
  createDrizzleQueryRepository,
  DEFAULT_INDEX_GENERATION,
  databaseUrl,
  type QueryRepository,
} from '@map/db';
import { createGatewayClient } from '@map/gateway-client';
import { type IndexAdapter, PgVectorIndexAdapter } from '@map/index-adapters';
import { Hono } from 'hono';
import { type AuthContext, authenticateQueryRequest } from './auth';
import {
  type CacheStore,
  createMemoryCache,
  createSseResponse,
  executeQuery,
  type QueryGateway,
  type QueryServiceDeps,
} from './service';

export const DEV_TOKEN_SECRET = 'map-dev-query-token-secret-change-me';

export type QueryApiOptions = {
  version?: string;
  databaseUrl?: string;
  databaseCheck?: () => Promise<boolean>;
  tokenSecret?: string;
  indexAdapter?: IndexAdapter;
  gateway?: QueryGateway;
  queryRepository?: QueryRepository;
  embeddingModel?: string;
  chatModel?: string;
  rerankModel?: string;
  defaultIndexGeneration?: string;
  embeddingCache?: CacheStore;
  rerankCache?: CacheStore;
  now?: () => Date;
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
 * Query-API (H5.4): authentifizierte, mandantengebundene hybride Suche
 * (pgvector + tsvector über `@map/index-adapters`), ACL-Fail-Closed-Filter,
 * Reranking mit RRF-Fallback, zitierte Antworten, Verweigerung, SSE-Streaming,
 * Query-Log und Feedback.
 */
export function createQueryApp(options: QueryApiOptions = {}) {
  const version = options.version ?? appVersion();
  const url = options.databaseUrl ?? databaseUrl();
  const tokenSecret = options.tokenSecret ?? envString('QUERY_API_TOKEN_SECRET', DEV_TOKEN_SECRET);
  const databaseCheck =
    options.databaseCheck ?? (() => checkDatabase(url, { timeoutSeconds: 2 }).catch(() => false));
  const embeddingModel = options.embeddingModel ?? envString('EMBEDDING_MODEL_ID', 'mock-embed');
  const chatModel = options.chatModel ?? envString('QUERY_CHAT_MODEL', 'mock-chat');
  const rerankModel = options.rerankModel ?? envString('QUERY_RERANK_MODEL', 'mock-rerank');
  const adapter = options.indexAdapter ?? new PgVectorIndexAdapter({ databaseUrl: url });
  const gateway: QueryGateway =
    options.gateway ??
    createGatewayClient({
      baseUrl: envString('AI_GATEWAY_URL', 'http://localhost:4000'),
      apiKey: envString('AI_GATEWAY_API_KEY', 'sk-map-dev'),
      defaultChatModel: chatModel,
      defaultEmbeddingModel: embeddingModel,
      defaultRerankModel: rerankModel,
    });
  const repository = options.queryRepository ?? createDrizzleQueryRepository(url);
  const serviceDeps: QueryServiceDeps = {
    adapter,
    gateway,
    repository,
    embeddingModel,
    chatModel,
    rerankModel,
    defaultIndexGeneration:
      options.defaultIndexGeneration ?? envString('INDEX_GENERATION', DEFAULT_INDEX_GENERATION),
    embeddingCache: options.embeddingCache ?? createMemoryCache(),
    rerankCache: options.rerankCache ?? createMemoryCache(),
    now: options.now ?? (() => new Date()),
    logger,
  };
  const now = options.now ?? (() => new Date());

  const app = new Hono<AppEnv>();

  app.use('*', async (c, next) => {
    const incoming = c.req.header('x-request-id');
    const traceId =
      incoming !== undefined && /^[A-Za-z0-9._-]{1,64}$/.test(incoming) ? incoming : newTraceId();
    c.set('traceId', traceId);
    await next();
    c.header('X-Request-ID', traceId);
  });

  const authenticate = (request: Request): AuthContext =>
    authenticateQueryRequest({
      authorization: request.headers.get('authorization') ?? undefined,
      workspaceHeader: request.headers.get('x-workspace-id') ?? undefined,
      tokenSecret,
      now: now(),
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
      pipelineReady: true,
      detail:
        'Hybrid-Retrieval (pgvector + tsvector), ACL-Fail-Closed, Reranking mit RRF-Fallback, Zitationsvalidierung, SSE und Feedback sind aktiv (H5.4).',
    };
    return c.json(QueryHealthSchema.parse(body));
  });

  app.post(QUERY_ROUTES.query, async (c) => {
    const auth = authenticate(c.req.raw);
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
    const traceId = c.get('traceId');
    const result = await executeQuery(serviceDeps, auth, parsed.data, traceId);
    if (parsed.data.stream) {
      return createSseResponse(result.response);
    }
    return c.json(QueryResponseSchema.parse(result.response));
  });

  app.post('/api/v1/query/:queryId/feedback', async (c) => {
    const auth = authenticate(c.req.raw);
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
    const queryLog = await repository.getQueryLog(auth.tenantId, queryId).catch(() => null);
    if (queryLog === null || queryLog.userId !== auth.userId) {
      throw notFound('Query not found');
    }
    await repository.createFeedback({
      tenantId: auth.tenantId,
      queryLogId: queryId,
      userId: auth.userId,
      rating: parsed.data.rating,
      ...(parsed.data.comment === undefined ? {} : { comment: parsed.data.comment }),
    });
    logger.info('Query feedback accepted', {
      queryId,
      rating: parsed.data.rating,
      tenantId: auth.tenantId,
      traceId: c.get('traceId'),
    });
    return c.json(FeedbackAcceptedSchema.parse({ accepted: true }));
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
