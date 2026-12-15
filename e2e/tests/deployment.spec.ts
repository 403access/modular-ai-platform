import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { databaseUrl } from '@map/db';
import { expect, test } from '@playwright/test';

const root = fileURLToPath(new URL('../..', import.meta.url));

test.describe('H5.5 Referenz-Deployment, Doctor, Backup', () => {
  test('doctor prüft laufenden Compose-Stack, Migrationen und Services', () => {
    const proc = spawnSync('bun', ['run', 'scripts/doctor.ts', '--json'], {
      cwd: root,
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl(),
        DOCTOR_CONTROL_URL: process.env.E2E_CONTROL_API_URL ?? 'http://127.0.0.1:8001',
        DOCTOR_QUERY_URL: process.env.E2E_QUERY_API_URL ?? 'http://127.0.0.1:8002',
        DOCTOR_WEB_URL: process.env.E2E_WEB_URL ?? 'http://127.0.0.1:8088',
        DOCTOR_WORKER_URL: process.env.E2E_WORKER_URL ?? 'http://127.0.0.1:8003',
        DOCTOR_MOCK_LLM_URL: process.env.E2E_MOCK_LLM_URL ?? 'http://127.0.0.1:8090',
        DOCTOR_GATEWAY_URL: process.env.E2E_GATEWAY_URL ?? 'http://127.0.0.1:4000',
      },
      encoding: 'utf8',
    });
    expect(proc.status, proc.stderr).toBe(0);
    const report = JSON.parse(proc.stdout) as {
      status: string;
      checks: Array<{ id: string; status: string; detail: string }>;
    };
    expect(['ok', 'warn']).toContain(report.status);
    expect(report.checks.some((check) => check.status === 'error')).toBe(false);
    for (const id of [
      'runtime',
      'docker',
      'compose-config',
      'svc-control-api',
      'svc-query-api',
      'svc-worker',
      'svc-web',
      'migrations',
    ]) {
      const check = report.checks.find((entry) => entry.id === id);
      expect(check, `missing doctor check ${id}`).toBeDefined();
      expect(check?.status, `${id}: ${check?.detail}`).toBe('ok');
    }
  });

  test('backup script creates a pg_dump custom archive with manifest; restore requires confirmation', () => {
    const outDir = mkdtempSync(join(tmpdir(), 'map-backup-e2e-'));
    try {
      const backup = spawnSync('bun', ['run', 'scripts/backup.ts', '--out', outDir], {
        cwd: root,
        env: { ...process.env, POSTGRES_USER: 'map', POSTGRES_DB: 'map' },
        encoding: 'utf8',
      });
      expect(backup.status, backup.stderr).toBe(0);
      const manifest = JSON.parse(backup.stdout) as {
        dumpPath: string;
        bytes: number;
        sha256: string;
      };
      expect(manifest.bytes).toBeGreaterThan(1024);
      expect(manifest.sha256).toMatch(/^[0-9a-f]{64}$/);
      const dump = readFileSync(manifest.dumpPath);
      expect(dump.subarray(0, 5).toString()).toBe('PGDMP');
      const manifestFile = JSON.parse(
        readFileSync(`${manifest.dumpPath}.manifest.json`, 'utf8'),
      ) as {
        restoreCommand: string;
      };
      expect(manifestFile.restoreCommand).toContain('ops:restore');

      const restoreNoConfirm = spawnSync(
        'bun',
        ['run', 'scripts/restore.ts', '--file', manifest.dumpPath],
        { cwd: root, encoding: 'utf8' },
      );
      expect(restoreNoConfirm.status).toBe(2);
      expect(restoreNoConfirm.stderr).toContain('--yes');

      // Restore-Test in eine temporäre Datenbank (nicht-destruktiv für den E2E-Stack).
      const compose = ['compose', '--profile', 'core', '-f', 'deploy/compose/docker-compose.yml'];
      const tempDb = `map_restore_${Date.now().toString(36)}`;
      const psql = (database: string, sql: string) =>
        spawnSync(
          'docker',
          [...compose, 'exec', '-T', 'postgres', 'psql', '-U', 'map', '-d', database, '-tAc', sql],
          { cwd: root, encoding: 'utf8' },
        );
      const created = psql('map', `CREATE DATABASE ${tempDb};`);
      expect(created.status, created.stderr).toBe(0);
      try {
        const restore = spawnSync(
          'bun',
          ['run', 'scripts/restore.ts', '--file', manifest.dumpPath, '--yes'],
          { cwd: root, env: { ...process.env, POSTGRES_DB: tempDb }, encoding: 'utf8' },
        );
        expect(restore.status, restore.stderr || restore.stdout).toBe(0);
        const check = psql(
          tempDb,
          "select to_regclass('public.chunks')::text || ',' || to_regclass('public.workspace_members')::text || ',' || to_regclass('public.query_log')::text;",
        );
        expect(check.status, check.stderr).toBe(0);
        expect(check.stdout.trim()).toBe('chunks,workspace_members,query_log');
      } finally {
        psql('map', `DROP DATABASE IF EXISTS ${tempDb} WITH (FORCE);`);
      }
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
