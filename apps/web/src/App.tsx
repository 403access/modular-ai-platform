import type { Capability } from '@map/api';
import {
  createApiClient,
  useConnectors,
  useQueryHealth,
  useSystemInfo,
  useWorkspaces,
} from '@map/api-client';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  cn,
  Separator,
  Skeleton,
} from '@map/ui';
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Cloud,
  Database,
  FolderOpen,
  GitBranch,
  Globe,
  Layers3,
  Moon,
  Plug,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sun,
  Terminal,
  Users,
} from 'lucide-react';
import { type ComponentType, type ReactNode, useEffect, useMemo, useState } from 'react';
import { decodeTokenClaims, INPUT_CLASS } from './admin/common';
import { EvaluationSection } from './admin/EvaluationSection';
import { LoginScreen } from './admin/LoginScreen';
import { MembersSection } from './admin/MembersSection';
import { PipelinesSection } from './admin/PipelinesSection';
import { PlaygroundSection } from './admin/PlaygroundSection';
import { SourcesSection } from './admin/SourcesSection';
import { completeOidcLogin, oidcConfigFromEnv } from './auth/oidc';
import { type StudioSection, useStudioStore } from './store/studio';

const DOCS_FALLBACK_URL = 'https://403access.github.io/modular-ai-platform/';
const GITHUB_URL = 'https://github.com/403access/modular-ai-platform';

type Layer = {
  number: string;
  title: string;
  description: string;
  examples: string;
  milestone: string;
  status: 'available' | 'in_progress' | 'planned';
  icon: ComponentType<{ className?: string }>;
};

const LAYERS: Layer[] = [
  {
    number: '01',
    title: 'Konnektoren & Ingestion',
    description:
      'SMB, Web, S3 und Microsoft 365 (read-only) sind über das Connector-SDK angebunden – mit Delta-Sync, ACL-Snapshots und Quellen-/Sync-API. DocuWare folgt in H6.',
    examples: 'M365 · SMB/CIFS · Web · S3 · später DocuWare',
    milestone: 'H5.2',
    status: 'available',
    icon: Plug,
  },
  {
    number: '02',
    title: 'Modulare Index-Pipeline',
    description:
      'Durable Postgres-Job-Queue, Parser/Enricher/Chunker/Embedder/Index-Writer, versionierte map/v1-Specs, Dry-Run und idempotente Chunks/Vektoren; Hybrid-Query folgt in H5.4.',
    examples: 'map/v1 Specs · Drizzle · pgvector/tsvector · Worker',
    milestone: 'H5.3',
    status: 'available',
    icon: Database,
  },
  {
    number: '03',
    title: 'KI-Gateway & Governance',
    description:
      'Alle Modellaufrufe (Chat, Embeddings, Rerank) laufen über LiteLLM; Query-Prompts mit Zitierpflicht und Fail-Closed-Zitationsprüfung sind aktiv. Presidio-PII-Schutz folgt in H6.',
    examples: 'LiteLLM · Query-Prompts · Zitate · PII später',
    milestone: 'H5.4',
    status: 'in_progress',
    icon: ShieldCheck,
  },
  {
    number: '04',
    title: 'Self-Hosting & Betrieb',
    description:
      'Compose-Referenzstack mit PostgreSQL/pgvector, Redis, S3-kompatiblem SeaweedFS, LiteLLM, Mock-Modell und automatischem Migrate-Job; Helm und Air-Gapped folgen in der Enterprise-Phase.',
    examples: 'Docker Compose · Healthchecks · CI-Gates',
    milestone: 'H5.1 / H5.5',
    status: 'available',
    icon: Server,
  },
];

const APPS = [
  { name: 'web', role: 'Studio-SPA: React 19, shadcn/ui, TanStack Query, Zustand, Vite' },
  {
    name: 'control-api',
    role: 'Hono-Control-Plane: System-Info, Workspaces, Quellen, Connector-Katalog, Sync-Läufe',
  },
  {
    name: 'query-api',
    role: 'Hono-Query-Plane: Auth/Tenant-Bindung, Hybrid-Retrieval, Zitate, Verweigerung, SSE, Feedback',
  },
  {
    name: 'worker',
    role: 'Bun-Worker: Postgres-Queue-Consumer, Heartbeats, Retry/Dead-Letter, Ingestion-Pipeline',
  },
  { name: 'mock-llm', role: 'Deterministischer OpenAI-kompatibler Mock für Dev & Tests' },
];

const PACKAGES = [
  { name: '@map/core', role: 'Kernel: Result, AppError/Problem Details, IDs, Config, Logger' },
  { name: '@map/domain', role: 'ACL-Fail-Closed, Zitationsvalidierung, Pipeline-Spec-Validierung' },
  {
    name: '@map/api',
    role: 'Zod-Verträge für Query, System, Connectors, Quellen/Sync, Pipelines, Problem Details, SSE',
  },
  { name: '@map/api-client', role: 'Typisierter Fetch-Client + TanStack-Query-Hooks' },
  { name: '@map/ui', role: 'shadcn/ui-Komponenten (Button, Badge, Card, Alert, …) + cn()' },
  {
    name: '@map/db',
    role: 'Drizzle-Schema, Migrationen, Workspace-/Quellen-/SyncRun-/Job-/Chunk-/Pipeline-/Query-Log-Repositories',
  },
  {
    name: '@map/pipeline',
    role: 'Parser/Enricher/Chunker/Embedder, Cache, Dry-Run-CLI, Plan-Kompilierung',
  },
  {
    name: '@map/connector-sdk',
    role: 'Connector-Protokoll, Change-Events, Checkpoints, Contract-Test-Kit, Registry',
  },
  {
    name: '@map/connector-smb',
    role: 'SMB/CIFS: Pfadnormalisierung, Delta, NTFS-SID-ACLs (partial)',
  },
  { name: '@map/connector-web', role: 'Web-Crawler: SSRF-Schutz, robots.txt, ETag/Hash-Delta' },
  { name: '@map/connector-s3', role: 'S3: paginiertes Listing, Prefix-ACL, Delta/Löschung' },
  { name: '@map/connector-m365', role: 'Microsoft Graph read-only: Delta, Permissions, 429-Retry' },
  {
    name: '@map/index-adapters',
    role: 'pgvector-HNSW + tsvector-GIN-Adapter, RRF-Fusion, Reranking-Fallback, In-Memory-Referenz',
  },
  { name: '@map/gateway-client', role: 'Typisierter Chat-/Embedding-/Rerank-Client für LiteLLM' },
  {
    name: '@map/eval-harness',
    role: 'Eval-Harness: G0/G1/G4-Datasets, Recall/Faithfulness/Citation-Precision/p95, ACL-Gate, Reports',
  },
];

const ROLLOUT = [
  {
    id: 'H5.1',
    title: 'Engineering-Baseline, Monorepo & CI-Gates',
    status: 'done' as const,
    description:
      'Bun-Workspaces, Hono-APIs, Drizzle/pgvector, Compose-Stack inkl. Migration, E0-Eval-Runner, Full-Stack-E2E und Security-Gates sind umgesetzt.',
  },
  {
    id: 'H5.2',
    title: 'Connector-SDK & Baseline-Konnektoren',
    status: 'done' as const,
    description:
      'SMB, Web, S3 und M365 (read-only) mit Contract-Tests, Delta-Sync, Löschung, ACL-Snapshots sowie Quellen-/Sync-API und Sync-Reports.',
  },
  {
    id: 'H5.3',
    title: 'Ingestion- & Pipeline-Runner',
    status: 'done' as const,
    description:
      'Durable Postgres-Job-Queue mit SKIP LOCKED/Heartbeats/Retry/Dead-Letter, Parser-/Enricher-/Chunker-/Embedder-/Index-Writer-Pipeline, Redis-Embedding-Cache, Dry-Run-API/CLI sowie idempotente Chunks/Vektoren/Tombstones.',
  },
  {
    id: 'H5.4',
    title: 'Hybrid-Index & Query-API mit Quellenangaben',
    status: 'done' as const,
    description:
      'pgvector-HNSW + tsvector/GIN, RRF-Fusion, Reranking mit Fallback, ACL-Fail-Closed im Query-Pfad, zitierte Antworten, SSE, Feedback, G1-Baseline und 33 ACL-Szenarien sind umgesetzt.',
  },
  {
    id: 'H5.5',
    title: 'Admin-Studio (Minimum) & MVP-Abnahme',
    status: 'done' as const,
    description:
      'Admin-Studio mit Login, Quellen-Assistent, Pipeline-Ansicht/Dry-Run, Query-Playground, G1-Report und Mitgliedern; Compose-Profile minimal/core/local-ai/tls, Doctor, Backup/Restore, Demo-Seed und Quickstart. Frische-VM-, Usability- und formale G1-Abnahme bleiben als Betriebsaufgaben dokumentiert.',
  },
];

const SECTIONS: Array<{
  id: StudioSection;
  label: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Übersicht', icon: Layers3 },
  { id: 'sources', label: 'Quellen', icon: FolderOpen },
  { id: 'pipelines', label: 'Pipelines', icon: GitBranch },
  { id: 'playground', label: 'Query-Playground', icon: Search },
  { id: 'evaluation', label: 'Evaluation', icon: Activity },
  { id: 'members', label: 'Mitglieder', icon: Users },
  { id: 'connectors', label: 'Konnektoren', icon: Plug },
  { id: 'architecture', label: 'Architektur', icon: GitBranch },
  { id: 'rollout', label: 'Nächste Schritte', icon: Terminal },
];

function capabilityBadge(status: Capability['status']): ReactNode {
  if (status === 'available') {
    return <Badge variant="success">Verfügbar</Badge>;
  }
  if (status === 'in_progress') {
    return <Badge variant="warning">In Arbeit</Badge>;
  }
  return <Badge variant="secondary">Geplant</Badge>;
}

function layerBadge(status: Layer['status'], milestone: string): ReactNode {
  if (status === 'available') {
    return <Badge variant="success">{milestone} · bereit</Badge>;
  }
  if (status === 'in_progress') {
    return <Badge variant="warning">{milestone} · in Arbeit</Badge>;
  }
  return <Badge variant="secondary">{milestone} · geplant</Badge>;
}

function SectionError({
  title,
  message,
  onRetry,
  retrying,
}: {
  title: string;
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <Alert variant="destructive">
      <ShieldCheck />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
          <RefreshCw className={cn(retrying && 'animate-spin')} />
          Erneut versuchen
        </Button>
      </AlertDescription>
    </Alert>
  );
}

function ControlApiCard({
  info,
  isLoading,
  error,
  onRetry,
  retrying,
}: {
  info: ReturnType<typeof useSystemInfo>;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Server className="size-4" />
          Control API
        </div>
        <CardTitle className="text-xl">Control Plane</CardTitle>
        <CardDescription>System-Info, Readiness und Fähigkeitslandkarte</CardDescription>
        {info.data !== undefined && (
          <CardAction>
            <Badge variant="success">erreichbar</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {isLoading && (
          <>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </>
        )}
        {!isLoading && error !== null && (
          <SectionError
            title="Control API nicht erreichbar"
            message={error}
            onRetry={onRetry}
            retrying={retrying}
          />
        )}
        {!isLoading && error === null && info.data !== undefined && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            <dt className="text-muted-foreground">Version</dt>
            <dd className="font-mono">{info.data.version}</dd>
            <dt className="text-muted-foreground">Edition</dt>
            <dd>{info.data.edition}</dd>
            <dt className="text-muted-foreground">API</dt>
            <dd className="font-mono">{info.data.apiVersion}</dd>
            <dt className="text-muted-foreground">Umgebung</dt>
            <dd>{info.data.environment}</dd>
          </dl>
        )}
      </CardContent>
    </Card>
  );
}

function QueryApiCard({
  query,
  onRetry,
}: {
  query: ReturnType<typeof useQueryHealth>;
  onRetry: () => void;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Database className="size-4" />
          Query API
        </div>
        <CardTitle className="text-xl">Query Plane</CardTitle>
        <CardDescription>Health-Check, Vertragsprüfung, später Retrieval & Zitate</CardDescription>
        {query.data !== undefined && (
          <CardAction>
            <Badge variant="success">erreichbar</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {query.isLoading && (
          <>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </>
        )}
        {!query.isLoading && query.error !== null && (
          <SectionError
            title="Query API nicht erreichbar"
            message={query.error instanceof Error ? query.error.message : 'Unbekannter Fehler'}
            onRetry={onRetry}
            retrying={query.isFetching}
          />
        )}
        {!query.isLoading && query.error === null && query.data !== undefined && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={query.data.pipelineReady ? 'success' : 'warning'}>
                {query.data.pipelineReady ? 'Pipeline bereit' : 'Pipeline folgt in H5.4'}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">v{query.data.version}</span>
            </div>
            <p className="leading-relaxed text-muted-foreground">{query.data.detail}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function EvalHarnessCard() {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <CheckCircle2 className="size-4" />
          Eval Harness
        </div>
        <CardTitle className="text-xl">E0 Smoke & ACL-Gate</CardTitle>
        <CardDescription>
          Reproduzierbare Metriken statt unbelegter Genauigkeitsclaims
        </CardDescription>
        <CardAction>
          <Badge variant="success">aktiv in CI</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="leading-relaxed text-muted-foreground">
          Der E0-Runner prüft G0-Smoke- und G4-ACL-Datasets, berechnet Recall, Citation Presence und
          Abstention und blockiert bei jedem ACL-Leak.
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">G0 Smoke</Badge>
          <Badge variant="outline">G4 ACL</Badge>
          <Badge variant="outline">Fail-Closed</Badge>
        </div>
      </CardContent>
    </Card>
  );
}

function WorkspacesCard({
  workspaces,
  onRetry,
}: {
  workspaces: ReturnType<typeof useWorkspaces>;
  onRetry: () => void;
}) {
  const items = workspaces.data?.items ?? [];
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Building2 className="size-4" />
          Workspaces
        </div>
        <CardTitle className="text-xl">Mandanten</CardTitle>
        <CardDescription>Gelesen aus PostgreSQL über Drizzle ORM</CardDescription>
        {workspaces.data !== undefined && (
          <CardAction>
            <Badge variant={items.length > 0 ? 'success' : 'secondary'}>
              {items.length} {items.length === 1 ? 'Workspace' : 'Workspaces'}
            </Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {workspaces.isLoading && (
          <>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </>
        )}
        {!workspaces.isLoading && workspaces.error !== null && (
          <SectionError
            title="Workspaces nicht verfügbar"
            message={
              workspaces.error instanceof Error ? workspaces.error.message : 'Unbekannter Fehler'
            }
            onRetry={onRetry}
            retrying={workspaces.isFetching}
          />
        )}
        {!workspaces.isLoading && workspaces.error === null && items.length === 0 && (
          <p className="leading-relaxed text-muted-foreground">
            Noch keine Workspaces angelegt. Der E2E-Test seedet einen Demo-Workspace über Drizzle
            und prüft ihn in dieser Karte.
          </p>
        )}
        {!workspaces.isLoading && workspaces.error === null && items.length > 0 && (
          <ul className="space-y-2">
            {items.slice(0, 4).map((workspace) => (
              <li
                key={workspace.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-background/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{workspace.name}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {workspace.slug}
                  </p>
                </div>
                <Badge variant="outline">{workspace.edition}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function OverviewSection({
  capabilities,
  loading,
  error,
  onRetry,
  retrying,
}: {
  capabilities: Capability[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>MVP-Fähigkeiten</CardTitle>
          <CardDescription>
            Status aus der Control-API – die Wahrheit liegt im Code und in den CI-Gates, nicht in
            dieser Demo-Oberfläche.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4].map((item) => (
                <Skeleton key={item} className="h-16 w-full" />
              ))}
            </div>
          )}
          {!loading && error !== null && (
            <SectionError
              title="Fähigkeiten nicht verfügbar"
              message={error}
              onRetry={onRetry}
              retrying={retrying}
            />
          )}
          {!loading && error === null && (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.map((capability) => (
                <li
                  key={capability.id}
                  className="flex items-start justify-between gap-3 rounded-lg border bg-background/60 p-3"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-medium leading-snug">{capability.label}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {capability.milestone}
                    </p>
                  </div>
                  {capabilityBadge(capability.status)}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Vier Schichten, ein Builder</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Das Zielbild aus der Dokumentation – jetzt mit sichtbarem Umsetzungsstand.
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {LAYERS.map((layer) => {
            const Icon = layer.icon;
            return (
              <Card key={layer.number} className="h-full">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold tracking-widest text-muted-foreground">
                      {layer.number}
                    </span>
                    {layerBadge(layer.status, layer.milestone)}
                  </div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Icon className="size-5 text-primary" />
                    {layer.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {layer.description}
                  </p>
                </CardContent>
                <CardFooter className="mt-auto">
                  <p className="border-t pt-4 font-mono text-xs text-muted-foreground">
                    {layer.examples}
                  </p>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const CONNECTOR_DETAILS: Record<
  string,
  { description: string; protocol: string; icon: ComponentType<{ className?: string }> }
> = {
  smb: {
    description:
      'Lesezugriff auf SMB-Freigaben mit Pfadnormalisierung, Include-/Exclude-Globs, Delta über Größe/Änderungszeit und NTFS-SID-ACLs. Unauflösbare SIDs bleiben fail-closed „partial“.',
    protocol: 'SMB 2/3 · @marsaud/smb2',
    icon: Server,
  },
  web: {
    description:
      'HTTP/HTTPS-Crawler mit Host-Allowlist, SSRF-Schutz (private/link-local/Metadaten-IPs), robots.txt, Tiefen-/Seitenlimits, ETag-/Hash-Delta und Größenlimits.',
    protocol: 'HTTP/HTTPS · robots.txt · SSRF-Guard',
    icon: Globe,
  },
  s3: {
    description:
      'S3-kompatibler Objektspeicher mit paginiertem Listing, Prefix-Filter, Delta/Löschung und optionalem Prefix-ACL-Mapping (public/internal, sonst partial).',
    protocol: 'S3 API · AWS SDK v3 · SeaweedFS/Ceph/EU-S3',
    icon: Database,
  },
  m365: {
    description:
      'Read-only Microsoft Graph: Drive-Delta mit nextLink/deltaLink, Item-Berechtigungen (Users/Gruppen/Links), 429-Retry-After und partial bei nicht auflösbaren Freigaben.',
    protocol: 'Microsoft Graph · Sites.Read.All · Files.Read.All',
    icon: Cloud,
  },
  webdav: {
    description:
      'Read-only WebDAV mit rekursivem PROPFIND, ETag-/mtime-Delta, Include-/Exclude-Globs, ACL-Headern sofern verfügbar und fail-closed partial ohne ACL-Information.',
    protocol: 'WebDAV · PROPFIND/GET/HEAD · Basic Auth',
    icon: Globe,
  },
  nfs: {
    description:
      'Mount-basierter NFS-Lesezugriff mit mtime-/Größen-Delta, Pfadfiltern, Größenlimits und POSIX-/NFSv4-ACL-Mapping über konfigurierte Principal-Zuordnung (sonst partial).',
    protocol: 'NFS-Mount · POSIX ACLs · getfacl',
    icon: Server,
  },
  docuware: {
    description:
      'Enterprise-Konnektor für DocuWare: Kabinetts-Discovery, paginierter Dokumentabruf, Indexfelder als Metadaten, Delta/Löschung und ACL-Mapping (unauflösbare Rechte partial).',
    protocol: 'DocuWare REST · OAuth-/Token-Login · Indexfelder',
    icon: Database,
  },
  exchange: {
    description:
      'Enterprise-Konnektor für Exchange Online: Graph-Mail-Delta pro Postfach, Sensitivitäts-Blocklist, Postfach-ACL-Mapping und Attachment-Hinweis (Anhänge V1 nicht extrahiert).',
    protocol: 'Microsoft Graph Mail · Delta · Shared Mailboxes',
    icon: Cloud,
  },
};

function ConnectorsSection() {
  const connectors = useConnectors();
  const items = connectors.data?.items ?? [];
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="size-5 text-primary" />
            Baseline-Konnektoren
          </CardTitle>
          <CardDescription>
            Registrierte Connector-Typen aus der Control API inklusive Edition, Reifegrad und
            Fähigkeiten; Quellen werden im Quellen-Assistenten verwaltet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {connectors.isLoading && (
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-44 w-full" />
              ))}
            </div>
          )}
          {!connectors.isLoading && connectors.error !== null && (
            <SectionError
              title="Konnektoren nicht verfügbar"
              message={
                connectors.error instanceof Error ? connectors.error.message : 'Unbekannter Fehler'
              }
              onRetry={() => void connectors.refetch()}
              retrying={connectors.isFetching}
            />
          )}
          {!connectors.isLoading && connectors.error === null && (
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((connector) => {
                const details = CONNECTOR_DETAILS[connector.connectorType];
                const Icon = details?.icon ?? Plug;
                return (
                  <article
                    key={connector.connectorType}
                    className="flex h-full flex-col rounded-xl border bg-background/60 p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Icon className="size-5" />
                        </div>
                        <div>
                          <h3 className="font-semibold leading-tight">{connector.displayName}</h3>
                          <p className="font-mono text-xs text-muted-foreground">
                            {connector.connectorType} · {details?.protocol ?? 'Connector'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1">
                        <Badge
                          variant={connector.edition === 'enterprise' ? 'default' : 'secondary'}
                        >
                          {connector.edition}
                        </Badge>
                        <Badge variant="secondary">{connector.maturity}</Badge>
                        <Badge variant="success">verfügbar</Badge>
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {details?.description ?? 'Registrierter Baseline-Konnektor.'}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Badge variant={connector.capabilities.acl ? 'default' : 'secondary'}>
                        {connector.capabilities.acl ? 'ACL-Snapshots' : 'keine ACLs'}
                      </Badge>
                      <Badge variant={connector.capabilities.delta ? 'default' : 'secondary'}>
                        {connector.capabilities.delta ? 'Delta-Sync' : 'Voll-Sync'}
                      </Badge>
                      <Badge variant={connector.capabilities.principals ? 'default' : 'outline'}>
                        {connector.capabilities.principals
                          ? 'Principal-Sync'
                          : 'kein Principal-Sync'}
                      </Badge>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quellen & Sync-API (H5.2)</CardTitle>
          <CardDescription>
            Jeder Konnektor besteht die gemeinsame Contract-Suite (voll, Delta, Löschung, ACL); jede
            Quelle wird über Drizzle in PostgreSQL persistiert.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 text-xs sm:grid-cols-2">
            {[
              'GET /api/v1/connectors',
              'GET|POST /api/v1/workspaces/{ws}/sources',
              'POST /api/v1/workspaces/{ws}/sources/{id}/test',
              'POST /api/v1/workspaces/{ws}/sources/{id}/sync',
              'GET /api/v1/workspaces/{ws}/sync-runs/{runId}',
              'DELETE /api/v1/workspaces/{ws}/sources/{id}',
            ].map((endpoint) => (
              <pre key={endpoint} className="overflow-x-auto rounded-lg bg-muted px-3 py-2">
                <code>{endpoint}</code>
              </pre>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ArchitectureSection() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="size-5 text-primary" />
              Apps
            </CardTitle>
            <CardDescription>Eigenständige Prozesse/Container unter Bun</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {APPS.map((app) => (
                <li key={app.name} className="space-y-1">
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold">
                    apps/{app.name}
                  </code>
                  <p className="text-sm text-muted-foreground">{app.role}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers3 className="size-5 text-primary" />
              Packages
            </CardTitle>
            <CardDescription>
              Interne Workspaces mit klaren Grenzen: Core, Domain, API, UI, Daten, KI
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {PACKAGES.map((pkg) => (
                <li key={pkg.name} className="space-y-0.5">
                  <code className="font-mono text-xs font-semibold">{pkg.name}</code>
                  <p className="text-sm text-muted-foreground">{pkg.role}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datenfluss & Verantwortlichkeiten</CardTitle>
          <CardDescription>
            Die vertikale Scheibe entsteht in H5.2–H5.4; bereits jetzt gilt: keine Modellaufrufe an
            Query-API/Worker vorbei und keine ACL-Entscheidung im Client.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="grid gap-3 text-sm md:grid-cols-3">
            {[
              ['1', 'Quellen', 'SMB, Web, S3, M365 → Connector-SDK (H5.2)'],
              [
                '2',
                'Pipeline & Query',
                'Parse → Chunk → Enrich → Embed → Index (H5.3) → Hybrid-Retrieval & Zitate (H5.4)',
              ],
              ['3', 'Query', 'Hybrid-Retrieval, ACL-Filter, Rerank, Zitate (H5.4)'],
              ['4', 'Gateway', 'LiteLLM + Mock/EU-Modellroute; Presidio bei externen Routen'],
              ['5', 'Daten', 'PostgreSQL/pgvector, Redis, MinIO – Drizzle-Migrationen'],
              ['6', 'Betrieb', 'Compose-Referenzstack, Healthchecks, CI-Gates'],
            ].map(([number, title, text]) => (
              <li key={number} className="rounded-lg border bg-background/60 p-3">
                <p className="font-mono text-xs text-muted-foreground">{number}</p>
                <p className="font-medium">{title}</p>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
          <Separator />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['ACL Fail-Closed', 'Fehlende, veraltete oder unauflösbare ACLs geben nichts frei.'],
              ['Citation-first', 'Generierte Antworten ohne gültige Zitate sind ungültig.'],
              ['EU-first', 'Standardrouten lokal/EU; externe Modelle nur per Policy-Opt-in.'],
              ['Open-Core', 'Apache-2.0-Kern, kommerzielle Enterprise-Module, keine AGPL im Kern.'],
            ].map(([title, text]) => (
              <div key={title} className="rounded-lg border bg-muted/40 p-3">
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RolloutSection({ docsUrl }: { docsUrl: string }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader>
          <CardTitle>H5 – Vom Fundament zum MVP</CardTitle>
          <CardDescription>Die nächsten Arbeitspakete gemäß Sub-Level-Roadmap</CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-4">
            {ROLLOUT.map((step) => (
              <li key={step.id} className="flex gap-3">
                <div className="mt-0.5">
                  {step.status === 'done' && <CheckCircle2 className="size-5 text-emerald-600" />}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {step.id}
                    </span>
                    <p className="font-medium leading-tight">{step.title}</p>
                    {step.status === 'done' && <Badge variant="success">umgesetzt</Badge>}
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Terminal className="size-5 text-primary" />
              Schnellstart
            </CardTitle>
            <CardDescription>Lokal mit Bun und Docker Compose</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 font-mono text-xs">
            {['bun install', 'make dev', 'bun run eval:smoke', 'bun run db:migrate'].map(
              (command) => (
                <pre key={command} className="overflow-x-auto rounded-lg bg-muted px-3 py-2">
                  <code>{command}</code>
                </pre>
              ),
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vertiefen</CardTitle>
            <CardDescription>Architektur, Roadmap und Entscheidungen</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button asChild>
              <a href={docsUrl} target="_blank" rel="noreferrer">
                <BookOpen />
                Dokumentation öffnen
                <ArrowUpRight />
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                <GitBranch />
                Repository auf GitHub
                <ArrowUpRight />
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function App() {
  const { activeSection, darkMode, token, setActiveSection, setToken, toggleDarkMode, logout } =
    useStudioStore();
  const systemInfo = useSystemInfo();
  const queryHealth = useQueryHealth();
  const workspaces = useWorkspaces();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const authClient = useMemo(
    () =>
      createApiClient({
        ...(token === null ? {} : { headers: { Authorization: `Bearer ${token}` } }),
      }),
    [token],
  );
  const claims = decodeTokenClaims(token);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const config = oidcConfigFromEnv();
    if (config === null || token !== null) return;
    if (!new URLSearchParams(window.location.search).has('code')) return;
    void completeOidcLogin(config)
      .then((accessToken) => {
        if (accessToken !== null) setToken(accessToken);
      })
      .catch(() => undefined);
  }, [token, setToken]);

  const workspaceItems = workspaces.data?.items ?? [];
  useEffect(() => {
    if (workspaceItems.length === 0) return;
    if (workspaceId === null || !workspaceItems.some((workspace) => workspace.id === workspaceId)) {
      setWorkspaceId(workspaceItems[0]?.id ?? null);
    }
  }, [workspaceId, workspaceItems]);

  if (token === null) {
    return <LoginScreen />;
  }

  const workspacePlaceholder = workspaces.isLoading
    ? 'Workspace wird geladen …'
    : workspaces.error !== null
      ? 'Workspace-Liste nicht verfügbar'
      : workspaceItems.length === 0
        ? 'Kein Workspace vorhanden'
        : null;

  const docsUrl = systemInfo.data?.docsUrl ?? DOCS_FALLBACK_URL;
  const infoError =
    systemInfo.error === null
      ? null
      : systemInfo.error instanceof Error
        ? systemInfo.error.message
        : 'Control API nicht erreichbar';

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Layers3 className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">Modular AI Platform</p>
              <p className="text-xs text-muted-foreground">Studio · H5.5 MVP-Baseline</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Workspace auswählen"
              className={`${INPUT_CLASS} w-auto max-w-52 py-1.5 text-xs`}
              value={workspaceId ?? ''}
              onFocus={() => {
                if (workspaces.error !== null || workspaceItems.length === 0) {
                  void workspaces.refetch();
                }
              }}
              onChange={(event) => setWorkspaceId(event.target.value || null)}
            >
              {workspacePlaceholder !== null && <option value="">{workspacePlaceholder}</option>}
              {workspaceItems.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
            {!workspaces.isLoading &&
              (workspaces.error !== null || workspaceItems.length === 0) && (
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Workspaces neu laden"
                  onClick={() => void workspaces.refetch()}
                  disabled={workspaces.isFetching}
                >
                  <RefreshCw className={cn(workspaces.isFetching && 'animate-spin')} />
                  Neu laden
                </Button>
              )}
            <Badge variant="secondary" className="hidden text-xs md:inline-flex">
              {claims?.sub ?? 'Token'} · {claims?.roles?.join(', ') ?? 'keine Rolle'}
            </Badge>
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <a href={docsUrl} target="_blank" rel="noreferrer">
                <BookOpen />
                Dokumentation
                <ArrowUpRight />
              </a>
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={
                darkMode ? 'Zu hellem Farbschema wechseln' : 'Zu dunklem Farbschema wechseln'
              }
              onClick={toggleDarkMode}
            >
              {darkMode ? <Sun /> : <Moon />}
            </Button>
            <Button variant="outline" size="sm" onClick={logout}>
              Abmelden
            </Button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 text-slate-50">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(45,212,191,0.22),transparent_45%)]" />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <Badge variant="secondary" className="mb-5 bg-white/10 text-teal-200">
            H5.5 · Admin-Studio & MVP-Baseline
          </Badge>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            Souveräne KI-Infrastruktur, jetzt als lauffähiges Fundament.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Ein Bun-/TypeScript-Monorepo mit React, shadcn/ui, TanStack Query und Zustand – plus
            Hono-APIs, PostgreSQL/pgvector, LiteLLM-Gateway, Hybrid-Query mit Zitaten, Eval-Harness
            und CI-Gates.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href={docsUrl} target="_blank" rel="noreferrer">
                <BookOpen />
                Dokumentation lesen
              </a>
            </Button>
            <Button
              variant="outline"
              size="lg"
              asChild
              className="border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white"
            >
              <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                <GitBranch />
                GitHub-Repository
                <ArrowUpRight />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="relative z-10 -mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <ControlApiCard
            info={systemInfo}
            isLoading={systemInfo.isLoading}
            error={infoError}
            onRetry={() => void systemInfo.refetch()}
            retrying={systemInfo.isFetching}
          />
          <QueryApiCard query={queryHealth} onRetry={() => void queryHealth.refetch()} />
          <WorkspacesCard workspaces={workspaces} onRetry={() => void workspaces.refetch()} />
          <EvalHarnessCard />
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
          <nav className="flex flex-wrap gap-2" aria-label="Studio-Bereiche">
            {SECTIONS.map((section) => {
              const Icon = section.icon;
              const active = activeSection === section.id;
              return (
                <Button
                  key={section.id}
                  variant={active ? 'default' : 'outline'}
                  size="sm"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveSection(section.id)}
                >
                  <Icon />
                  {section.label}
                </Button>
              );
            })}
          </nav>
          <p className="text-xs text-muted-foreground">
            Client-State: Zustand · Server-State: TanStack Query
          </p>
        </div>

        <div className="mt-6">
          {activeSection === 'overview' && (
            <OverviewSection
              capabilities={systemInfo.data?.capabilities ?? []}
              loading={systemInfo.isLoading}
              error={infoError}
              onRetry={() => void systemInfo.refetch()}
              retrying={systemInfo.isFetching}
            />
          )}
          {activeSection === 'sources' && (
            <SourcesSection client={authClient} workspaceId={workspaceId} />
          )}
          {activeSection === 'pipelines' && (
            <PipelinesSection client={authClient} workspaceId={workspaceId} />
          )}
          {activeSection === 'playground' && (
            <PlaygroundSection client={authClient} workspaceId={workspaceId} />
          )}
          {activeSection === 'evaluation' && <EvaluationSection client={authClient} />}
          {activeSection === 'members' && (
            <MembersSection client={authClient} workspaceId={workspaceId} />
          )}
          {activeSection === 'connectors' && <ConnectorsSection />}
          {activeSection === 'architecture' && <ArchitectureSection />}
          {activeSection === 'rollout' && <RolloutSection docsUrl={docsUrl} />}
        </div>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            Modular AI Platform · Version {systemInfo.data?.version ?? '0.1.0'} · Community-Baseline
          </p>
          <p>H5.5 MVP-Baseline – Demo-/Referenzumgebung, formale Abnahme ausstehend.</p>
        </div>
      </footer>
    </div>
  );
}
