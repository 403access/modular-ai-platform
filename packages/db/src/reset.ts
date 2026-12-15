import postgres from 'postgres';
import { databaseUrl } from './client';
import { runMigrations } from './migrate';

function isLocalDatabase(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === 'postgres';
  } catch {
    return false;
  }
}

const url = databaseUrl();
if (!isLocalDatabase(url) && process.env.ALLOW_DB_RESET !== 'true') {
  console.error('Refusing to reset a non-local database without ALLOW_DB_RESET=true');
  process.exit(1);
}

const client = postgres(url, { max: 1, onnotice: () => {} });
try {
  await client`drop schema if exists public cascade`;
  await client`create schema public`;
  await client`drop schema if exists drizzle cascade`;
  console.log('Schema public and Drizzle migration journal dropped.');
} finally {
  await client.end({ timeout: 5 });
}

await runMigrations(url);
console.log('Database reset and migrations re-applied.');
