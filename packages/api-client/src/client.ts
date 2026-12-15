import {
  AddPipelineVersionRequestSchema,
  CONNECTOR_ROUTES,
  type ConnectorList,
  ConnectorListSchema,
  CreatePipelineRequestSchema,
  CreateSourceRequestSchema,
  CreateWorkspaceMemberRequestSchema,
  DryRunRequestSchema,
  DryRunResponseSchema,
  EVALUATION_ROUTES,
  EvaluationReportSchema,
  type FeedbackAccepted,
  FeedbackAcceptedSchema,
  type FeedbackRequest,
  FeedbackRequestSchema,
  PIPELINE_ROUTES,
  PipelineListSchema,
  PipelineRunListSchema,
  PipelineSchema,
  PipelineValidationResponseSchema,
  ProblemDetailsSchema,
  QUERY_ROUTES,
  type QueryHealth,
  QueryHealthSchema,
  type QueryRequestInput,
  QueryRequestSchema,
  type QueryResponse,
  QueryResponseSchema,
  type SourceContract,
  SourceListSchema,
  SourceSchema,
  SourceTestResponseSchema,
  StartSyncRequestSchema,
  SYSTEM_ROUTES,
  SyncRunListSchema,
  SyncRunSchema,
  type SystemInfo,
  SystemInfoSchema,
  type WorkspaceList,
  WorkspaceListSchema,
  WorkspaceMemberListSchema,
  WorkspaceMemberSchema,
} from '@map/api';
import type { ZodType } from 'zod';

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type ApiClientOptions = {
  baseUrl?: string;
  fetchImpl?: FetchLike;
  headers?: Record<string, string>;
};

export class ApiClientError extends Error {
  readonly status: number;
  readonly problem?: unknown;
  readonly traceId?: string;

  constructor(message: string, options: { status: number; problem?: unknown; traceId?: string }) {
    super(message);
    this.name = 'ApiClientError';
    this.status = options.status;
    this.problem = options.problem;
    this.traceId = options.traceId;
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim() === '') {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

async function request<T>(
  fetchImpl: FetchLike,
  url: string,
  schema: ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(url, init);
  } catch (cause) {
    throw new ApiClientError(`Network request to ${url} failed`, {
      status: 0,
      problem: cause instanceof Error ? cause.message : String(cause),
    });
  }

  const body = await readJson(response);
  if (!response.ok) {
    const parsedProblem = ProblemDetailsSchema.safeParse(body);
    const problem = parsedProblem.success ? parsedProblem.data : body;
    const detail =
      parsedProblem.success && typeof parsedProblem.data.detail === 'string'
        ? parsedProblem.data.detail
        : `Request failed with status ${response.status}`;
    throw new ApiClientError(detail, {
      status: response.status,
      problem,
      ...(parsedProblem.success ? { traceId: parsedProblem.data.trace_id } : {}),
    });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiClientError(`Unexpected response shape from ${url}`, {
      status: response.status,
      problem: parsed.error.issues,
    });
  }
  return parsed.data;
}

export type ApiClient = ReturnType<typeof createApiClient>;

export function createApiClient(options: ApiClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? '').replace(/\/$/, '');
  const fetchImpl = options.fetchImpl ?? fetch;
  const defaultHeaders = { Accept: 'application/json', ...options.headers };

  const url = (path: string): string => `${baseUrl}${path}`;

  return {
    getSystemInfo(): Promise<SystemInfo> {
      return request(fetchImpl, url(SYSTEM_ROUTES.systemInfo), SystemInfoSchema, {
        method: 'GET',
        headers: defaultHeaders,
      });
    },

    getQueryHealth(): Promise<QueryHealth> {
      return request(fetchImpl, url(QUERY_ROUTES.queryHealth), QueryHealthSchema, {
        method: 'GET',
        headers: defaultHeaders,
      });
    },

    listWorkspaces(): Promise<WorkspaceList> {
      return request(fetchImpl, url(SYSTEM_ROUTES.workspaces), WorkspaceListSchema, {
        method: 'GET',
        headers: defaultHeaders,
      });
    },

    listConnectors(): Promise<ConnectorList> {
      return request(fetchImpl, url(CONNECTOR_ROUTES.connectors), ConnectorListSchema, {
        method: 'GET',
        headers: defaultHeaders,
      });
    },

    listSources(workspaceId: string) {
      return request(fetchImpl, url(CONNECTOR_ROUTES.sources(workspaceId)), SourceListSchema, {
        method: 'GET',
        headers: defaultHeaders,
      });
    },

    createSource(workspaceId: string, input: unknown): Promise<SourceContract> {
      const payload = CreateSourceRequestSchema.parse(input);
      return request(fetchImpl, url(CONNECTOR_ROUTES.sources(workspaceId)), SourceSchema, {
        method: 'POST',
        headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    testSource(workspaceId: string, sourceId: string) {
      return request(
        fetchImpl,
        url(CONNECTOR_ROUTES.sourceTest(workspaceId, sourceId)),
        SourceTestResponseSchema,
        { method: 'POST', headers: defaultHeaders },
      );
    },

    startSync(workspaceId: string, sourceId: string, input: unknown = {}) {
      const payload = StartSyncRequestSchema.parse(input);
      return request(
        fetchImpl,
        url(CONNECTOR_ROUTES.sourceSync(workspaceId, sourceId)),
        SyncRunSchema,
        {
          method: 'POST',
          headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
    },

    listSyncRuns(workspaceId: string, sourceId: string) {
      return request(
        fetchImpl,
        url(CONNECTOR_ROUTES.sourceSyncRuns(workspaceId, sourceId)),
        SyncRunListSchema,
        { method: 'GET', headers: defaultHeaders },
      );
    },

    async deleteSource(workspaceId: string, sourceId: string): Promise<void> {
      const response = await fetchImpl(url(CONNECTOR_ROUTES.source(workspaceId, sourceId)), {
        method: 'DELETE',
        headers: defaultHeaders,
      });
      if (!response.ok) {
        throw new ApiClientError(`Request failed with status ${response.status}`, {
          status: response.status,
          problem: await readJson(response),
        });
      }
    },

    listPipelines(workspaceId: string) {
      return request(fetchImpl, url(PIPELINE_ROUTES.pipelines(workspaceId)), PipelineListSchema, {
        method: 'GET',
        headers: defaultHeaders,
      });
    },

    createPipeline(workspaceId: string, name: string) {
      const payload = CreatePipelineRequestSchema.parse({ name });
      return request(fetchImpl, url(PIPELINE_ROUTES.pipelines(workspaceId)), PipelineSchema, {
        method: 'POST',
        headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    addPipelineVersion(workspaceId: string, pipelineId: string, spec: Record<string, unknown>) {
      const payload = AddPipelineVersionRequestSchema.parse({ spec });
      return request(
        fetchImpl,
        url(PIPELINE_ROUTES.versions(workspaceId, pipelineId)),
        PipelineSchema,
        {
          method: 'POST',
          headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
    },

    validatePipelineVersion(workspaceId: string, pipelineId: string, version: number) {
      return request(
        fetchImpl,
        url(PIPELINE_ROUTES.validate(workspaceId, pipelineId, version)),
        PipelineValidationResponseSchema,
        { method: 'POST', headers: defaultHeaders },
      );
    },

    publishPipelineVersion(workspaceId: string, pipelineId: string, version: number) {
      return request(
        fetchImpl,
        url(PIPELINE_ROUTES.publish(workspaceId, pipelineId, version)),
        PipelineSchema,
        { method: 'POST', headers: defaultHeaders },
      );
    },

    listPipelineRuns(workspaceId: string, pipelineId: string) {
      return request(
        fetchImpl,
        url(PIPELINE_ROUTES.runs(workspaceId, pipelineId)),
        PipelineRunListSchema,
        { method: 'GET', headers: defaultHeaders },
      );
    },

    dryRun(workspaceId: string, input: unknown) {
      const payload = DryRunRequestSchema.parse(input);
      return request(fetchImpl, url(PIPELINE_ROUTES.dryRun(workspaceId)), DryRunResponseSchema, {
        method: 'POST',
        headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    listMembers(workspaceId: string) {
      return request(
        fetchImpl,
        url(CONNECTOR_ROUTES.members(workspaceId)),
        WorkspaceMemberListSchema,
        { method: 'GET', headers: defaultHeaders },
      );
    },

    createMember(workspaceId: string, input: unknown) {
      const payload = CreateWorkspaceMemberRequestSchema.parse(input);
      return request(fetchImpl, url(CONNECTOR_ROUTES.members(workspaceId)), WorkspaceMemberSchema, {
        method: 'POST',
        headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    async deleteMember(workspaceId: string, memberId: string): Promise<void> {
      const response = await fetchImpl(url(CONNECTOR_ROUTES.member(workspaceId, memberId)), {
        method: 'DELETE',
        headers: defaultHeaders,
      });
      if (!response.ok) {
        throw new ApiClientError(`Request failed with status ${response.status}`, {
          status: response.status,
          problem: await readJson(response),
        });
      }
    },

    getG1EvaluationReport() {
      return request(fetchImpl, url(EVALUATION_ROUTES.g1), EvaluationReportSchema, {
        method: 'GET',
        headers: defaultHeaders,
      });
    },

    submitQuery(input: QueryRequestInput): Promise<QueryResponse> {
      const payload = QueryRequestSchema.parse(input);
      return request(fetchImpl, url(QUERY_ROUTES.query), QueryResponseSchema, {
        method: 'POST',
        headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },

    async submitFeedback(queryId: string, input: FeedbackRequest): Promise<FeedbackAccepted> {
      const payload = FeedbackRequestSchema.parse(input);
      return request(fetchImpl, url(QUERY_ROUTES.feedback(queryId)), FeedbackAcceptedSchema, {
        method: 'POST',
        headers: { ...defaultHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
  };
}

export const defaultApiClient = createApiClient();
