import { describe, expect, test } from 'bun:test';
import { getTableColumns, getTableName } from 'drizzle-orm';
import { DEFAULT_DATABASE_URL, databaseUrl, tenants } from '../src';

describe('database schema baseline', () => {
  test('tenants table exposes tenant/workspace fields', () => {
    expect(getTableName(tenants)).toBe('tenants');
    const columns = getTableColumns(tenants);
    expect(Object.keys(columns).sort()).toEqual([
      'createdAt',
      'edition',
      'id',
      'name',
      'settings',
      'slug',
      'updatedAt',
    ]);
  });

  test('databaseUrl falls back to local development default', () => {
    expect(databaseUrl({})).toBe(DEFAULT_DATABASE_URL);
    expect(databaseUrl({ DATABASE_URL: 'postgres://u:p@db:5432/x' })).toBe(
      'postgres://u:p@db:5432/x',
    );
  });
});
