import { useQuery } from '@tanstack/react-query';
import { type ApiClient, defaultApiClient } from './client';

export const queryKeys = {
  systemInfo: ['system', 'info'] as const,
  workspaces: ['system', 'workspaces'] as const,
  connectors: ['connectors'] as const,
  queryHealth: ['query', 'health'] as const,
  sources: (workspaceId: string) => ['sources', workspaceId] as const,
  syncRuns: (workspaceId: string, sourceId: string) =>
    ['sync-runs', workspaceId, sourceId] as const,
  pipelines: (workspaceId: string) => ['pipelines', workspaceId] as const,
  pipelineRuns: (workspaceId: string, pipelineId: string) =>
    ['pipeline-runs', workspaceId, pipelineId] as const,
  members: (workspaceId: string) => ['members', workspaceId] as const,
  g1Evaluation: ['evaluations', 'g1'] as const,
};

export function useSystemInfo(client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.systemInfo,
    queryFn: () => client.getSystemInfo(),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useQueryHealth(client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.queryHealth,
    queryFn: () => client.getQueryHealth(),
    staleTime: 15_000,
    retry: 1,
  });
}

export function useWorkspaces(client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.workspaces,
    queryFn: () => client.listWorkspaces(),
    staleTime: 30_000,
    retry: 1,
    // Die Workspace-Liste kann beim ersten Seitenaufruf noch leer sein (z. B. während
    // Migrations-/Seed-Läufe). Dann automatisch nachladen, statt den leeren Dropdown
    // bis zum manuellen Browser-Reload stehen zu lassen.
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: (query) => {
      if (query.state.status === 'error') return 10_000;
      const items = query.state.data?.items;
      return items !== undefined && items.length === 0 ? 10_000 : false;
    },
  });
}

export function useConnectors(client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.connectors,
    queryFn: () => client.listConnectors(),
    staleTime: 30_000,
    retry: 1,
  });
}

export function useSources(workspaceId: string | null, client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.sources(workspaceId ?? 'none'),
    queryFn: () => client.listSources(workspaceId ?? ''),
    enabled: workspaceId !== null,
    retry: 1,
  });
}

export function useSyncRuns(
  workspaceId: string | null,
  sourceId: string | null,
  client: ApiClient = defaultApiClient,
) {
  return useQuery({
    queryKey: queryKeys.syncRuns(workspaceId ?? 'none', sourceId ?? 'none'),
    queryFn: () => client.listSyncRuns(workspaceId ?? '', sourceId ?? ''),
    enabled: workspaceId !== null && sourceId !== null,
    retry: 1,
  });
}

export function usePipelines(workspaceId: string | null, client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.pipelines(workspaceId ?? 'none'),
    queryFn: () => client.listPipelines(workspaceId ?? ''),
    enabled: workspaceId !== null,
    retry: 1,
  });
}

export function usePipelineRuns(
  workspaceId: string | null,
  pipelineId: string | null,
  client: ApiClient = defaultApiClient,
) {
  return useQuery({
    queryKey: queryKeys.pipelineRuns(workspaceId ?? 'none', pipelineId ?? 'none'),
    queryFn: () => client.listPipelineRuns(workspaceId ?? '', pipelineId ?? ''),
    enabled: workspaceId !== null && pipelineId !== null,
    retry: 1,
  });
}

export function useMembers(workspaceId: string | null, client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.members(workspaceId ?? 'none'),
    queryFn: () => client.listMembers(workspaceId ?? ''),
    enabled: workspaceId !== null,
    retry: 1,
  });
}

export function useG1Evaluation(client: ApiClient = defaultApiClient) {
  return useQuery({
    queryKey: queryKeys.g1Evaluation,
    queryFn: () => client.getG1EvaluationReport(),
    staleTime: 60_000,
    retry: 1,
  });
}
