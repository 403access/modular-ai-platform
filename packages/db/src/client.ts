import { envString } from '@map/core';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export const DEFAULT_DATABASE_URL = 'postgres://map:map@localhost:5432/map';

export function databaseUrl(env: Record<string, string | undefined> = process.env): string {
  return envString('DATABASE_URL', DEFAULT_DATABASE_URL, env);
}

export function createDb(url: string = databaseUrl()) {
  const client = postgres(url, {
    max: 10,
    connect_timeout: 10,
    idle_timeout: 20,
    onnotice: () => {},
  });
  const db = drizzle(client, { schema });

  return {
    db,
    client,
    async close(): Promise<void> {
      await client.end({ timeout: 5 });
    },
  };
}

export type Database = ReturnType<typeof createDb>['db'];

/** Prüft die Datenbankverbindung für Readiness-Checks (kurzer Timeout). */
export async function checkDatabase(
  url: string = databaseUrl(),
  options: { timeoutSeconds?: number } = {},
): Promise<boolean> {
  const client = postgres(url, {
    max: 1,
    connect_timeout: options.timeoutSeconds ?? 3,
    idle_timeout: 1,
    onnotice: () => {},
  });
  try {
    await client`select 1 as ok`;
    return true;
  } catch {
    return false;
  } finally {
    await client.end({ timeout: 1 });
  }
}
