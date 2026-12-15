import { asc, eq } from 'drizzle-orm';
import { createDb, type Database, databaseUrl } from './client';
import { type Tenant, tenants } from './schema';

export type WorkspaceRecord = {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly edition: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type CreateWorkspaceInput = {
  readonly slug: string;
  readonly name: string;
  readonly edition?: string;
  readonly settings?: Record<string, unknown>;
};

export function toWorkspaceRecord(tenant: Tenant): WorkspaceRecord {
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    edition: tenant.edition,
    createdAt: tenant.createdAt.toISOString(),
    updatedAt: tenant.updatedAt.toISOString(),
  };
}

/** Listet Workspaces über Drizzle ORM (System of Record: PostgreSQL). */
export async function listWorkspaceRecords(db: Database): Promise<WorkspaceRecord[]> {
  const rows = await db.select().from(tenants).orderBy(asc(tenants.createdAt), asc(tenants.slug));
  return rows.map(toWorkspaceRecord);
}

export async function createWorkspaceRecord(
  db: Database,
  input: CreateWorkspaceInput,
): Promise<WorkspaceRecord> {
  const [row] = await db
    .insert(tenants)
    .values({
      slug: input.slug,
      name: input.name,
      edition: input.edition ?? 'community',
      settings: input.settings ?? {},
    })
    .returning();
  if (row === undefined) {
    throw new Error('Drizzle insert into tenants returned no row');
  }
  return toWorkspaceRecord(row);
}

export async function deleteWorkspaceBySlug(db: Database, slug: string): Promise<void> {
  await db.delete(tenants).where(eq(tenants.slug, slug));
}

/**
 * Öffnet eine kurzlebige Drizzle-Verbindung, liest Workspaces und schließt sie wieder.
 * Für den H5.1-Baseline-Read-Pfad gedacht; ein Connection-Pool folgt mit H5.3/H5.5.
 */
export async function listWorkspaces(url: string = databaseUrl()): Promise<WorkspaceRecord[]> {
  const { db, close } = createDb(url);
  try {
    return await listWorkspaceRecords(db);
  } finally {
    await close();
  }
}
