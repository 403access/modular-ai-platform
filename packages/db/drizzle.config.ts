import { defineConfig } from 'drizzle-kit';
import { databaseUrl } from './src/client';

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseUrl(),
  },
  strict: true,
  verbose: false,
});
