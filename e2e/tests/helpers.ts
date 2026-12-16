import { signServiceToken } from '@map/core';
import { createDb, createWorkspaceRecord, databaseUrl, deleteWorkspaceBySlug } from '@map/db';

export const WEB_URL = process.env.E2E_WEB_URL ?? 'http://127.0.0.1:8088';
export const CONTROL_API_URL = process.env.E2E_CONTROL_API_URL ?? 'http://127.0.0.1:8001';
export const QUERY_API_URL = process.env.E2E_QUERY_API_URL ?? 'http://127.0.0.1:8002';
export const WORKER_URL = process.env.E2E_WORKER_URL ?? 'http://127.0.0.1:8003';
export const MOCK_LLM_URL = process.env.E2E_MOCK_LLM_URL ?? 'http://127.0.0.1:8090';
export const GATEWAY_URL = process.env.E2E_GATEWAY_URL ?? 'http://127.0.0.1:4000';
export const S3_URL = process.env.E2E_S3_URL ?? 'http://127.0.0.1:9000';
export const MOCK_ENTERPRISE_URL = process.env.E2E_MOCK_ENTERPRISE_URL ?? 'http://127.0.0.1:8091';
export const GATEWAY_API_KEY = process.env.E2E_GATEWAY_API_KEY ?? 'sk-map-dev';
export const QUERY_TOKEN_SECRET =
  process.env.E2E_QUERY_TOKEN_SECRET ?? 'map-dev-query-token-secret-change-me';

/** Erstellt ein Query-API-Service-Token (HS256) für E2E-Nutzer/Workspaces. */
export function queryToken(input: {
  tenantId: string;
  userId: string;
  groups?: string[];
  roles?: string[];
}): string {
  return signServiceToken(
    {
      sub: input.userId,
      tenantId: input.tenantId,
      groups: input.groups ?? [],
      roles: input.roles ?? ['query:read'],
      expiresInSeconds: 3600,
    },
    QUERY_TOKEN_SECRET,
  );
}

export const E2E_WORKSPACE_SLUG = 'e2e-studio-demo';
export const E2E_WORKSPACE_NAME = 'E2E Demo Workspace';

/** Seedet einen Workspace über Drizzle ORM direkt in PostgreSQL und liefert den Datensatz zurück. */
export async function seedWorkspace(input: { slug: string; name: string; edition?: string }) {
  const { db, close } = createDb(databaseUrl());
  try {
    await deleteWorkspaceBySlug(db, input.slug);
    return await createWorkspaceRecord(db, {
      slug: input.slug,
      name: input.name,
      edition: input.edition ?? 'community',
    });
  } finally {
    await close();
  }
}

/** Pollt eine Bedingung bis sie einen truthy Wert liefert oder der Timeout abläuft. */
export async function waitFor<T>(
  probe: () => Promise<T | null | undefined | false>,
  options: { timeoutMs?: number; intervalMs?: number; label?: string } = {},
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const intervalMs = options.intervalMs ?? 250;
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const value = await probe();
      if (value !== null && value !== undefined && value !== false) return value;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(
    `waitFor timed out after ${timeoutMs}ms${options.label ? ` (${options.label})` : ''}${lastError instanceof Error ? `: ${lastError.message}` : ''}`,
  );
}

/** Entfernt einen über Drizzle angelegten Workspace wieder. */
export async function cleanupWorkspace(slug: string): Promise<void> {
  const { db, close } = createDb(databaseUrl());
  try {
    await deleteWorkspaceBySlug(db, slug);
  } finally {
    await close();
  }
}

/** Meldet sich im Studio per Service-Token an (Dev-/Referenz-Login). */
export async function loginStudio(
  page: import('@playwright/test').Page,
  token: string,
): Promise<void> {
  await page.goto('/');
  const tokenField = page.getByLabel('Service-Token');
  if ((await tokenField.count()) > 0) {
    await tokenField.fill(token);
    await page.getByRole('button', { name: 'Anmelden' }).click();
  }
  await page.getByText('Modular AI Platform', { exact: true }).first().waitFor();
}
