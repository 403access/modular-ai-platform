export const API_PREFIX = '/api/v1';

export const SYSTEM_ROUTES = {
  health: '/healthz',
  ready: '/readyz',
  systemInfo: `${API_PREFIX}/system/info`,
  workspaces: `${API_PREFIX}/workspaces`,
} as const;

// Pfad-Builder für reale IDs (UUIDs/Slugs) und zugleich Hono-Routenmuster (`:ws`, `:id`, `:runId`).
export const CONNECTOR_ROUTES = {
  connectors: `${API_PREFIX}/connectors`,
  sources: (workspaceId: string) => `${API_PREFIX}/workspaces/${workspaceId}/sources`,
  source: (workspaceId: string, sourceId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/sources/${sourceId}`,
  sourceTest: (workspaceId: string, sourceId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/sources/${sourceId}/test`,
  sourceSync: (workspaceId: string, sourceId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/sources/${sourceId}/sync`,
  sourceSyncRuns: (workspaceId: string, sourceId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/sources/${sourceId}/sync-runs`,
  syncRun: (workspaceId: string, syncRunId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/sync-runs/${syncRunId}`,
  members: (workspaceId: string) => `${API_PREFIX}/workspaces/${workspaceId}/members`,
  member: (workspaceId: string, memberId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/members/${memberId}`,
} as const;

export const PIPELINE_ROUTES = {
  pipelines: (workspaceId: string) => `${API_PREFIX}/workspaces/${workspaceId}/pipelines`,
  pipeline: (workspaceId: string, pipelineId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/pipelines/${pipelineId}`,
  versions: (workspaceId: string, pipelineId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/pipelines/${pipelineId}/versions`,
  version: (workspaceId: string, pipelineId: string, version: number | string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/pipelines/${pipelineId}/versions/${version}`,
  validate: (workspaceId: string, pipelineId: string, version: number | string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/pipelines/${pipelineId}/versions/${version}/validate`,
  publish: (workspaceId: string, pipelineId: string, version: number | string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/pipelines/${pipelineId}/versions/${version}/publish`,
  dryRun: (workspaceId: string) => `${API_PREFIX}/workspaces/${workspaceId}/pipelines/dry-run`,
  runs: (workspaceId: string, pipelineId: string) =>
    `${API_PREFIX}/workspaces/${workspaceId}/pipelines/${pipelineId}/runs`,
} as const;

export const QUERY_ROUTES = {
  health: '/healthz',
  ready: '/readyz',
  queryHealth: `${API_PREFIX}/query/health`,
  query: `${API_PREFIX}/query`,
  feedback: (queryId: string) => `${API_PREFIX}/query/${encodeURIComponent(queryId)}/feedback`,
} as const;

export const EVALUATION_ROUTES = {
  g1: `${API_PREFIX}/evaluations/g1`,
} as const;
