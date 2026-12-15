import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { createDb, DEFAULT_DATABASE_URL, databaseUrl } from './client';
import { tenants } from './schema';

const url = databaseUrl();

async function main(): Promise<void> {
  const probe = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} });
  let extensionCount = 0;
  let tenantsTable: string | null = null;
  const expectedTables = [
    'tenants',
    'sources',
    'sync_runs',
    'jobs',
    'outbox_events',
    'documents',
    'document_versions',
    'chunks',
    'pipelines',
    'pipeline_versions',
    'pipeline_runs',
    'index_generations',
    'query_log',
    'feedback',
    'workspace_members',
  ];
  const missingTables: string[] = [];
  try {
    const extensionRows = await probe<Array<{ count: number }>>`
      select count(*)::int as count from pg_extension where extname = 'vector'
    `;
    extensionCount = extensionRows[0]?.count ?? 0;
    const tableRows = await probe<Array<{ table: string | null }>>`
      select to_regclass('public.tenants')::text as table
    `;
    tenantsTable = tableRows[0]?.table ?? null;
    for (const table of expectedTables) {
      const rows = await probe<Array<{ table: string | null }>>`
        select to_regclass(${`public.${table}`})::text as table
      `;
      if (rows[0]?.table === null || rows[0]?.table === undefined) missingTables.push(table);
    }
  } finally {
    await probe.end({ timeout: 2 });
  }

  if (extensionCount !== 1 || tenantsTable !== 'tenants' || missingTables.length > 0) {
    throw new Error(
      `Schema verification failed (vector extension count=${extensionCount}, tenants table=${tenantsTable ?? 'missing'}, missing tables=${missingTables.join(',') || 'none'})`,
    );
  }

  const { db, close } = createDb(url);
  const slug = `verify-${Date.now()}`;
  try {
    const [inserted] = await db
      .insert(tenants)
      .values({ slug, name: 'Schema verification tenant', edition: 'community' })
      .returning();
    if (inserted === undefined) {
      throw new Error('Insert into tenants returned no row');
    }
    const [selected] = await db.select().from(tenants).where(eq(tenants.id, inserted.id));
    if (selected?.slug !== slug) {
      throw new Error('Select from tenants did not return the inserted row');
    }
    await db.delete(tenants).where(eq(tenants.id, inserted.id));
  } finally {
    await close();
  }

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        database: url === DEFAULT_DATABASE_URL ? 'default-local' : 'configured',
        pgvector: true,
        tenantsTable: true,
        tables: expectedTables,
        crud: 'ok',
      },
      null,
      2,
    ),
  );
}

try {
  await main();
} catch (error) {
  console.error('Database verification failed:', error instanceof Error ? error.message : error);
  process.exit(1);
}
