import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb, databaseUrl } from './client';

const MIGRATIONS_FOLDER = resolve(import.meta.dir, '..', 'drizzle');

export async function runMigrations(url: string = databaseUrl()): Promise<void> {
  const { db, close } = createDb(url);
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await close();
  }
}

if (import.meta.main) {
  try {
    await runMigrations();
    console.log(`Migrations applied from ${MIGRATIONS_FOLDER}`);
  } catch (error) {
    console.error('Migration failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
