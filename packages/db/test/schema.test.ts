import { describe, expect, test } from 'bun:test';
import { getTableColumns, getTableName } from 'drizzle-orm';
import { DEFAULT_DATABASE_URL, databaseUrl, tenants, toWorkspaceRecord } from '../src';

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

  test('maps Drizzle tenant rows to API workspace records', () => {
    const createdAt = new Date('2026-12-15T10:00:00.000Z');
    const record = toWorkspaceRecord({
      id: '00000000-0000-4000-8000-000000000001',
      slug: 'demo',
      name: 'Demo Workspace',
      edition: 'community',
      settings: {},
      createdAt,
      updatedAt: createdAt,
    });
    expect(record).toEqual({
      id: '00000000-0000-4000-8000-000000000001',
      slug: 'demo',
      name: 'Demo Workspace',
      edition: 'community',
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    });
  });
});
