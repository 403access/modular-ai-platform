import { useQuery } from '@tanstack/react-query';
import { type ApiClient, defaultApiClient } from './client';

export const queryKeys = {
  systemInfo: ['system', 'info'] as const,
  workspaces: ['system', 'workspaces'] as const,
  connectors: ['connectors'] as const,
  queryHealth: ['query', 'health'] as const,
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
