import { createHmac } from 'node:crypto';
import postgres from 'postgres';

const ROOT = process.cwd();
const databaseUrl = process.env.DATABASE_URL?.trim() || 'postgres://map:map@localhost:5432/map';
const controlUrl = (process.env.CONTROL_API_URL?.trim() || 'http://127.0.0.1:8001').replace(
  /\/$/,
  '',
);
const seedUrl = process.env.DEMO_SEED_URL?.trim() || 'http://web/e2e-site/index.html';
const tokenSecret =
  process.env.QUERY_API_TOKEN_SECRET?.trim() || 'map-dev-query-token-secret-change-me';

function base64Url(value: string): string {
  return Buffer.from(value).toString('base64url');
}

function signDemoToken(tenantId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      sub: 'user:demo',
      tid: tenantId,
      groups: ['group:internal'],
      roles: ['query:read'],
      iat: now,
      exp: now + 86400,
    }),
  );
  const signature = createHmac('sha256', tokenSecret)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${controlUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    throw new Error(
      `${init?.method ?? 'GET'} ${path} → HTTP ${response.status}: ${await response.text()}`,
    );
  }
  return (await response.json()) as T;
}

const sql = postgres(databaseUrl, { max: 1, connect_timeout: 5, onnotice: () => {} });
let tenantId = '';
try {
  const [tenant] = await sql<Array<{ id: string }>>`
    insert into tenants (slug, name, edition)
    values ('demo', 'Demo Workspace', 'community')
    on conflict (slug) do update set name = excluded.name
    returning id
  `;
  if (tenant === undefined) throw new Error('Demo tenant could not be created');
  tenantId = tenant.id;
} finally {
  await sql.end({ timeout: 2 });
}

const sourceName = 'Demo Web Quelle';
const sources = await api<{ items: Array<{ id: string; name: string }> }>(
  `/api/v1/workspaces/${tenantId}/sources`,
);
let source = sources.items.find((item) => item.name === sourceName);
if (source === undefined) {
  const url = new URL(seedUrl);
  source = await api<{ id: string; name: string }>(`/api/v1/workspaces/${tenantId}/sources`, {
    method: 'POST',
    body: JSON.stringify({
      name: sourceName,
      connectorType: 'web',
      config: {
        seeds: [seedUrl],
        allowedHosts: [url.hostname],
        allowPrivateNetwork: true,
        respectRobotsTxt: true,
        maxPages: 20,
        maxDepth: 2,
      },
    }),
  });
  console.log(`Demo-Quelle angelegt: ${source.id}`);
} else {
  console.log(`Demo-Quelle vorhanden: ${source.id}`);
}

const sync = await api<{ status: string; counters: { upsert: number } }>(
  `/api/v1/workspaces/${tenantId}/sources/${source.id}/sync`,
  { method: 'POST', body: JSON.stringify({ mode: 'delta' }) },
);
console.log(`Demo-Sync: ${sync.status} (Upserts: ${sync.counters.upsert})`);

const pipelines = await api<{
  items: Array<{ id: string; name: string; activeVersion: number | null }>;
}>(`/api/v1/workspaces/${tenantId}/pipelines`);
let pipeline = pipelines.items.find((item) => item.name === 'demo-ingestion');
if (pipeline === undefined) {
  pipeline = await api<{ id: string; name: string; activeVersion: number | null }>(
    `/api/v1/workspaces/${tenantId}/pipelines`,
    { method: 'POST', body: JSON.stringify({ name: 'demo-ingestion' }) },
  );
}
if (pipeline.activeVersion === null) {
  const spec = {
    apiVersion: 'map/v1',
    kind: 'Pipeline',
    metadata: { name: 'demo-ingestion' },
    spec: {
      source_ref: 'any',
      index_profile_ref: 'baseline-pg',
      acl_policy: { mode: 'inherit', fail_closed: true },
      nodes: [
        {
          id: 'parse',
          type: 'parser',
          needs: [],
          config: { engine: 'auto', preserve_tables: true },
        },
        {
          id: 'enrich',
          type: 'metadata_enricher',
          needs: ['parse'],
          config: { language_detection: true },
        },
        {
          id: 'chunk',
          type: 'chunker',
          needs: ['enrich'],
          config: {
            strategy: 'structure_recursive',
            max_tokens: 600,
            overlap_tokens: 80,
            keep_tables_whole: true,
          },
        },
        {
          id: 'embed',
          type: 'embedder',
          needs: ['chunk'],
          config: { model_ref: 'mock-embed', batch_size: 32, cache: true },
        },
        { id: 'index', type: 'index_writer', needs: ['embed'], config: {} },
      ],
      retry_policy: { max_attempts: 3, backoff: 'exponential' },
    },
  };
  await api(`/api/v1/workspaces/${tenantId}/pipelines/${pipeline.id}/versions`, {
    method: 'POST',
    body: JSON.stringify({ spec }),
  });
  const versions = await api<{ versions: Array<{ version: number }> }>(
    `/api/v1/workspaces/${tenantId}/pipelines/${pipeline.id}`,
  );
  const version = versions.versions[0]?.version ?? 1;
  await api(
    `/api/v1/workspaces/${tenantId}/pipelines/${pipeline.id}/versions/${version}/validate`,
    {
      method: 'POST',
    },
  );
  await api(`/api/v1/workspaces/${tenantId}/pipelines/${pipeline.id}/versions/${version}/publish`, {
    method: 'POST',
  });
  console.log(`Demo-Pipeline veröffentlicht: v${version}`);
} else {
  console.log(`Demo-Pipeline aktiv: v${pipeline.activeVersion}`);
}

const token = signDemoToken(tenantId);
console.log('\nDemo-Token (24 h, user:demo, Workspace demo):');
console.log(token);
console.log(`\nStudio: ${process.env.DEMO_STUDIO_URL ?? 'http://localhost:8088'}`);
console.log(`Workspace-ID: ${tenantId}`);
console.log('Query-Beispiel:');
console.log(
  `curl -s -X POST ${controlUrl.replace(/:\d+$/, ':8088')}/api/v1/query -H "Authorization: Bearer ${token}" -H "Content-Type: application/json" -d '{"query":"Welche Haftung ist im Rahmenvertrag begrenzt?"}'`,
);
void ROOT;
