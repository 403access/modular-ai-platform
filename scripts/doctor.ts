import { statfsSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

type CheckStatus = 'ok' | 'warn' | 'error';
type Check = { id: string; label: string; status: CheckStatus; detail: string };
export type DoctorReport = {
  status: 'ok' | 'warn' | 'error';
  generatedAt: string;
  checks: Check[];
};

const ROOT = process.cwd();
const COMPOSE = [
  '--profile',
  'core',
  '--profile',
  'local-ai',
  '--profile',
  'tls',
  '-f',
  'deploy/compose/docker-compose.yml',
];

function spawnText(cmd: string[]): { ok: boolean; output: string } {
  const proc = Bun.spawnSync(cmd, { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' });
  const output = `${proc.stdout.toString()}${proc.stderr.toString()}`.trim();
  return { ok: proc.exitCode === 0, output };
}

async function probeHttp(name: string, url: string, expectReady = false): Promise<Check> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
    if (!response.ok) {
      return {
        id: `svc-${name}`,
        label: `${name} erreichbar`,
        status: 'warn',
        detail: `${url} → HTTP ${response.status}`,
      };
    }
    if (expectReady) {
      const body = (await response.json()) as { status?: string };
      if (body.status !== 'ready' && body.status !== 'ok') {
        return {
          id: `svc-${name}`,
          label: `${name} bereit`,
          status: 'warn',
          detail: `${url} → status=${body.status ?? 'unbekannt'}`,
        };
      }
    }
    return { id: `svc-${name}`, label: `${name} erreichbar`, status: 'ok', detail: url };
  } catch {
    return {
      id: `svc-${name}`,
      label: `${name} erreichbar`,
      status: 'warn',
      detail: `${url} nicht erreichbar (Stack gestartet?)`,
    };
  }
}

function envUrl(env: Record<string, string | undefined>, key: string, fallback: string): string {
  return env[key]?.trim() || fallback;
}

export async function runDoctor(
  env: Record<string, string | undefined> = process.env,
): Promise<DoctorReport> {
  const checks: Check[] = [];
  const bunVersion = Bun.version;
  const [major = 0, minor = 0] = bunVersion.split('.').map((part) => Number.parseInt(part, 10));
  checks.push({
    id: 'runtime',
    label: 'Bun-Runtime',
    status: major > 1 || (major === 1 && minor >= 4) ? 'ok' : 'error',
    detail: `Bun ${bunVersion} (erforderlich: >= 1.4)`,
  });

  try {
    const stats = statfsSync(ROOT);
    const freeGb = (stats.bavail * stats.bsize) / 1024 ** 3;
    checks.push({
      id: 'disk',
      label: 'Freier Speicher',
      status: freeGb >= 10 ? 'ok' : freeGb >= 2 ? 'warn' : 'error',
      detail: `${freeGb.toFixed(1)} GB frei (Empfehlung >= 10 GB)`,
    });
  } catch {
    checks.push({
      id: 'disk',
      label: 'Freier Speicher',
      status: 'warn',
      detail: 'Speicherstatus nicht ermittelbar',
    });
  }

  const dockerInfo = spawnText(['docker', 'info']);
  checks.push({
    id: 'docker',
    label: 'Docker-Daemon',
    status: dockerInfo.ok ? 'ok' : 'warn',
    detail: dockerInfo.ok
      ? 'Docker erreichbar'
      : 'Docker nicht erreichbar (nur relevant für Compose-Betrieb)',
  });
  const composeConfig = spawnText(['docker', 'compose', ...COMPOSE, 'config', '-q']);
  checks.push({
    id: 'compose-config',
    label: 'Compose-Referenzkonfiguration',
    status: composeConfig.ok ? 'ok' : 'error',
    detail: composeConfig.ok
      ? 'Profile core/minimal/local-ai/tls valide'
      : composeConfig.output.slice(0, 300),
  });

  const production = (env.NODE_ENV ?? 'development') === 'production';
  const defaultSecrets = [
    env.AI_GATEWAY_API_KEY === undefined || env.AI_GATEWAY_API_KEY === 'sk-map-dev',
    env.QUERY_API_TOKEN_SECRET === undefined ||
      env.QUERY_API_TOKEN_SECRET === 'map-dev-query-token-secret-change-me',
    env.POSTGRES_PASSWORD === undefined || env.POSTGRES_PASSWORD === 'map',
  ].filter(Boolean).length;
  checks.push({
    id: 'secrets',
    label: 'Secret-Hygiene',
    status: production && defaultSecrets > 0 ? 'error' : defaultSecrets > 0 ? 'warn' : 'ok',
    detail: production
      ? defaultSecrets > 0
        ? `${defaultSecrets} Dev-Default-Secret(s) in Produktion gesetzt`
        : 'Keine Dev-Default-Secrets erkannt'
      : `${defaultSecrets} lokale Dev-Defaults aktiv (nur für Entwicklung)`,
  });

  const tlsDomain = env.MAP_DOMAIN?.trim();
  const caddyfile = join(ROOT, 'deploy/compose/Caddyfile');
  checks.push({
    id: 'tls',
    label: 'TLS-Reverse-Proxy',
    status:
      production && (tlsDomain === undefined || tlsDomain === '')
        ? 'error'
        : tlsDomain !== undefined && tlsDomain !== ''
          ? 'ok'
          : 'warn',
    detail:
      tlsDomain !== undefined && tlsDomain !== ''
        ? `Caddy-Profil konfiguriert für ${tlsDomain} (${caddyfile})`
        : 'HTTP-Dev-Modus; TLS über Compose-Profil tls + MAP_DOMAIN aktivieren',
  });

  const controlBase = envUrl(
    env,
    'DOCTOR_CONTROL_URL',
    `http://127.0.0.1:${env.CONTROL_API_PORT ?? '8001'}`,
  );
  const queryBase = envUrl(
    env,
    'DOCTOR_QUERY_URL',
    `http://127.0.0.1:${env.QUERY_API_PORT ?? '8002'}`,
  );
  const webBase = envUrl(env, 'DOCTOR_WEB_URL', `http://127.0.0.1:${env.WEB_PORT ?? '8088'}`);
  const gatewayBase = envUrl(
    env,
    'DOCTOR_GATEWAY_URL',
    `http://127.0.0.1:${env.AI_GATEWAY_PORT ?? '4000'}`,
  );
  const mockBase = envUrl(
    env,
    'DOCTOR_MOCK_LLM_URL',
    `http://127.0.0.1:${env.MOCK_LLM_PORT ?? '8090'}`,
  );
  const workerBase = envUrl(
    env,
    'DOCTOR_WORKER_URL',
    `http://127.0.0.1:${env.WORKER_HEALTH_PORT ?? '8003'}`,
  );
  const probes = await Promise.all([
    probeHttp('control-api', `${controlBase}/readyz`, true),
    probeHttp('query-api', `${queryBase}/readyz`, true),
    probeHttp('worker', `${workerBase}/readyz`, true),
    probeHttp('web', `${webBase}/healthz`),
    probeHttp('litellm', `${gatewayBase}/health/liveliness`),
    probeHttp('mock-llm', `${mockBase}/healthz`),
  ]);
  checks.push(...probes);

  const databaseUrl = env.DATABASE_URL?.trim() || 'postgres://map:map@localhost:5432/map';
  const sql = postgres(databaseUrl, {
    max: 1,
    connect_timeout: 2,
    idle_timeout: 1,
    onnotice: () => {},
  });
  try {
    const expected = [
      'tenants',
      'sources',
      'sync_runs',
      'jobs',
      'outbox_events',
      'documents',
      'chunks',
      'pipelines',
      'pipeline_runs',
      'index_generations',
      'query_log',
      'feedback',
      'workspace_members',
    ];
    const rows = await sql<Array<{ table: string | null }>>`
      select to_regclass('public.' || name)::text as table
      from unnest(${expected}::text[]) as name
    `;
    const missing = expected.filter(
      (_, index) => rows[index]?.table === null || rows[index]?.table === undefined,
    );
    checks.push({
      id: 'migrations',
      label: 'Datenbank-Migrationen',
      status: missing.length === 0 ? 'ok' : 'error',
      detail:
        missing.length === 0
          ? `${expected.length} Kerntabellen vorhanden`
          : `Fehlende Tabellen: ${missing.join(', ')}`,
    });
  } catch {
    checks.push({
      id: 'migrations',
      label: 'Datenbank-Migrationen',
      status: 'warn',
      detail: 'PostgreSQL nicht erreichbar (Stack gestartet?)',
    });
  } finally {
    await sql.end({ timeout: 1 }).catch(() => undefined);
  }

  const status: DoctorReport['status'] = checks.some((check) => check.status === 'error')
    ? 'error'
    : checks.some((check) => check.status === 'warn')
      ? 'warn'
      : 'ok';
  return { status, generatedAt: new Date().toISOString(), checks };
}

if (import.meta.main) {
  const asJson = process.argv.includes('--json');
  const strict = process.argv.includes('--strict');
  const report = await runDoctor();
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`MAP doctor – Status: ${report.status}`);
    for (const check of report.checks) {
      console.log(`[${check.status.toUpperCase()}] ${check.label}: ${check.detail}`);
    }
  }
  const failed = report.status === 'error' || (strict && report.status === 'warn');
  process.exit(failed ? 1 : 0);
}
