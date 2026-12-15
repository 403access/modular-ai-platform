export const INPUT_CLASS =
  'w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20';

export const SPEC_TEMPLATE = {
  apiVersion: 'map/v1',
  kind: 'Pipeline',
  metadata: { name: 'studio-pipeline' },
  spec: {
    source_ref: 'any',
    index_profile_ref: 'baseline-pg',
    acl_policy: { mode: 'inherit', fail_closed: true },
    nodes: [
      { id: 'parse', type: 'parser', needs: [], config: { engine: 'auto', preserve_tables: true } },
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

export const CONNECTOR_CONFIG_TEMPLATES: Record<string, string> = {
  web: JSON.stringify(
    {
      seeds: ['http://web/e2e-site/index.html'],
      allowedHosts: ['web'],
      allowPrivateNetwork: true,
      respectRobotsTxt: true,
      maxPages: 20,
      maxDepth: 2,
    },
    null,
    2,
  ),
  s3: JSON.stringify(
    {
      endpoint: 'http://object-store:8333',
      region: 'eu-central-1',
      bucket: 'demo',
      prefix: '',
      forcePathStyle: true,
      publicPrefixes: ['docs/public/'],
      defaultPrincipalRefs: ['group:internal'],
    },
    null,
    2,
  ),
  smb: JSON.stringify(
    {
      host: 'fileserver.local',
      share: 'documents',
      include: ['**/*.pdf', '**/*.txt'],
      exclude: [],
      aclProvider: 'env:MAP_SMB_ACL_PROVIDER',
    },
    null,
    2,
  ),
  m365: JSON.stringify(
    {
      tenantId: '00000000-0000-0000-0000-000000000000',
      clientId: '00000000-0000-0000-0000-000000000000',
      clientSecretRef: 'env:M365_CLIENT_SECRET',
      drives: [],
    },
    null,
    2,
  ),
};

export type TokenClaims = {
  sub?: string;
  tid?: string;
  groups?: string[];
  roles?: string[];
  exp?: number;
};

export function decodeTokenClaims(token: string | null): TokenClaims | null {
  if (token === null) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = (parts[1] ?? '').replaceAll('-', '+').replaceAll('_', '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = decodeURIComponent(
      [...atob(padded)]
        .map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    );
    return JSON.parse(json) as TokenClaims;
  } catch {
    return null;
  }
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function formatDateTime(value: string | null | undefined): string {
  if (value === null || value === undefined) return '–';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('de-DE');
}
