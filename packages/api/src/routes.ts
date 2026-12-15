export const API_PREFIX = '/api/v1';

export const SYSTEM_ROUTES = {
  health: '/healthz',
  ready: '/readyz',
  systemInfo: `${API_PREFIX}/system/info`,
  workspaces: `${API_PREFIX}/workspaces`,
} as const;

export const QUERY_ROUTES = {
  health: '/healthz',
  ready: '/readyz',
  queryHealth: `${API_PREFIX}/query/health`,
  query: `${API_PREFIX}/query`,
  feedback: (queryId: string) => `${API_PREFIX}/query/${encodeURIComponent(queryId)}/feedback`,
} as const;
