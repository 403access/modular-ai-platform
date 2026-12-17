# Modular AI Platform

Souveräne Datenaggregation, semantische Indexierung und LLM-gestützte Abfrage für Europa –
als **Bun-/TypeScript-Monorepo** mit Docusaurus-Dokumentation, lauffähigem H5.5-MVP-Baseline
und CI-Gates.

- **Dokumentation:** <https://403access.github.io/modular-ai-platform/>
- **Status:** H5.1 Engineering Baseline, H5.2 Connector-SDK/Baseline-Konnektoren (SMB, Web, S3, M365
  read-only), H5.3 Ingestion & Pipeline-Runner, H5.4 Hybrid-Index & Query-API, H5.5 Admin-Studio
  & Referenz-Deployment sowie H6.1 Enterprise-Konnektoren (DocuWare, WebDAV, NFS, Exchange,
  DATEV/SAP-Spikes) sind als Code-Baseline umgesetzt. Frische-VM-Installationsprotokoll,
  Usability-Test, reale Modell-/Tenant-Abnahmen und formale G1-Abnahme stehen als Betriebsaufgaben aus.

## Tech-Stack

| Bereich | Technologie |
| --- | --- |
| Runtime / Package Manager | **Bun 1.4** mit Bun Workspaces, **Turborepo**, **Biome** |
| Sprache | **TypeScript** (strict) über alle Apps/Packages; **Zod** für Verträge & Validierung |
| Frontend (`apps/web`) | **React 19**, **Vite**, **Tailwind CSS v4**, **shadcn/ui** (`packages/ui`), **TanStack Query** (Server-State), **Zustand** (Client-State) |
| Backend-APIs | **Hono** auf Bun (`control-api`, `query-api`, `worker`, `mock-llm`) |
| Konnektoren | `@map/connector-sdk` (Protokoll, Registry, Contract-Test-Kit) + `@map/connector-smb`, `-web`, `-s3`, `-m365` (read-only) |
| Datenbank | **PostgreSQL 16 + pgvector**, **Drizzle ORM** + `drizzle-kit` (Schema, Migrationen, Workspace-/Quellen-/SyncRun-/Job-/Chunk-/Pipeline-Repositories) |
| Ingestion-Pipeline | `@map/pipeline`: HTML/PDF/DOCX/XLSX/CSV/TXT-Parser, Metadaten-Enrichment, strukturiertes Chunking, Embedding-Cache (Redis), Dry-Run-API/CLI |
| Hybrid-Index & Query | `@map/index-adapters`: pgvector-HNSW + tsvector/GIN, RRF-Fusion, Reranking-Fallback; `apps/query-api`: Service-Token-Auth, ACL-Fail-Closed, Zitate, Verweigerung, SSE, Query-Log, Feedback |
| Objektspeicher (Dev) | S3-kompatibles **SeaweedFS** (produktiv: Ceph/EU-Cloud-S3) |
| KI-Sidecars (Python) | **LiteLLM** (Gateway), später **Presidio** (PII) und **Docling/Tika/Tesseract** (Parsing) – nur dort, wo das Python-Ökosystem dominiert (ADR-016) |
| Tests / Eval | `bun test`, E0-Eval-Harness (`@map/eval-harness`) mit G0/G4-Datasets und ACL-Gate |
| E2E | **Playwright** gegen den vollständigen Docker-Compose-Stack (Browser + APIs + PostgreSQL/Drizzle + LiteLLM/Mock-LLM + S3) |

## Schnellstart

Voraussetzungen: Bun ≥ 1.4, Docker mit Compose (für Infrastruktur/Full-Stack).

```bash
bun install

# Variante A: kompletten Referenzstack in Docker starten
# (Migration via einmaligem `migrate`-Service, Web, APIs, Worker, Postgres, Redis, S3, LiteLLM, Mock-LLM)
make up
# Web-Studio:      http://localhost:8088
# Control API:     http://localhost:8001/healthz
# Query API:       http://localhost:8002/healthz
# Worker:          http://localhost:8003/healthz
# Mock-LLM:        http://localhost:8090/healthz
# LiteLLM-Gateway: http://localhost:4000/health/liveliness
# LiteLLM Admin UI: http://localhost:4000/ui (Login: admin / AI_GATEWAY_API_KEY)
# S3 (SeaweedFS):  http://localhost:9000
make logs   # Logs ansehen
make down   # Stack stoppen

# Variante B: Infrastruktur in Docker, Apps mit Hot-Reload auf dem Host
bun run dev:infra   # Postgres, Redis, SeaweedFS, Mock-LLM, LiteLLM
bun run dev         # Control API :8001, Query API :8002, Worker :8003, Web :5173
```

Lokale Zugangsdaten sind reine Entwicklungs-Defaults (siehe `.env.example`) und dürfen nicht
produktiv verwendet werden. Die Web-App proxied `/api/v1/query*` zur Query API und alle übrigen
`/api/*`-Routen zur Control API – identisch zum Nginx-Konfiguration im Compose-Stack.

## Monorepo-Struktur

```text
apps/
  web/                  React + Vite + shadcn/ui + TanStack Query + Zustand (Studio)
  control-api/          Hono-Control-Plane: System-Info, Workspaces, Quellen/Sync, Pipelines/Dry-Run
  query-api/            Hono-Query-Plane: Auth, Hybrid-Retrieval, Reranking, Zitate, SSE, Feedback
  web/                  Admin-Studio: Login (Service-Token/OIDC-PKCE), Quellen-Assistent, Pipelines, Playground, Evaluation, Mitglieder
  worker/               Bun-Worker: Postgres-Queue-Consumer (SKIP LOCKED), Heartbeats, Ingestion-Pipeline
  mock-llm/             Deterministischer OpenAI-kompatibler Mock (Chat, Embeddings, Rerank)
  mock-enterprise/      Mock für DocuWare REST + WebDAV (Dev/E2E der Enterprise-Konnektoren)
connectors/
  smb/                  SMB/CIFS: Pfadnormalisierung, Delta, NTFS-SID-ACLs (unauflösbar → partial)
  web/                  Web-Crawler: SSRF-Schutz, robots.txt, ETag/Hash-Delta, Größenlimits
  s3/                   S3-kompatibel: paginiertes Listing, Prefix-ACL, Delta/Löschung
  m365/                 Microsoft Graph read-only: Drive-Delta, Permissions, 429-Retry-After
e2e/                    Playwright-Suite gegen den vollständigen Compose-Stack
packages/
  core/                 Kernel: Result, AppError/Problem Details, IDs, Config, Logger
  domain/               ACL-Fail-Closed, Zitationsvalidierung, Pipeline-Spec-Validierung
  api/                  Zod-Verträge (Query, System, Connectors, Quellen/Sync, Pipelines, Problem Details, SSE)
  api-client/           Typisierter Fetch-Client + TanStack-Query-Hooks
  ui/                   shadcn/ui-Komponenten (Button, Badge, Card, Alert, Separator, …)
  db/                   Drizzle-Schema, Migrationen, Workspace-/Quellen-/SyncRun-/Job-/Chunk-/Pipeline-/Query-Log-Repositories
  pipeline/             Parser/Enricher/Chunker/Embedder, Cache, Dry-Run-CLI, Plan-Kompilierung
  connector-sdk/        Connector-Protokoll, Change-Events, Checkpoints, ACL-Snapshots, Contract-Kit, Registry
  index-adapters/       pgvector-HNSW/tsvector-GIN-Adapter, In-Memory-Referenz, RRF-Fusion, Reranking-Fallback
  gateway-client/       Typisierter Chat-/Embedding-/Rerank-Client für LiteLLM
  eval-harness/         Eval-CLI, G0/G1/G4-Datasets, Recall/Faithfulness/Citation-Precision/p95, ACL-Gate, Reports
deploy/
  compose/              docker-compose.yml + LiteLLM-Dev-Konfiguration
  coolify/              Coolify-Produktionsstack (Core ohne Dev-Ports) + Betriebsdoku
  docker/Dockerfile.app Gemeinsames Runtime-Image für Bun-Apps
  docker/Dockerfile.litellm  LiteLLM-Image mit eingebetteter config.yaml
  nginx/default.conf    Reverse Proxy für die Web-App
  e2e-site/             Statische Fixture-Seite für Web-Connector-E2E (robots.txt, Seiten)
  compose/Caddyfile     Optionaler TLS-Reverse-Proxy (Profil tls)
scripts/                Secret-Scan, Lizenz-Gate, doctor, backup, restore, seed-demo, sbom
docs/                   Docusaurus-Dokumentation (Projektüberblick, Roadmap, Architektur, ADRs)
src/, static/           Docusaurus-Site (Landingpage, Styles)
```

## Wichtige Befehle

| Befehl | Zweck |
| --- | --- |
| `bun run lint` / `bun run format` | Biome-Check bzw. Auto-Format |
| `bun run typecheck` | TypeScript strict über alle Workspaces + Skripte |
| `bun run test` | Unit-/Contract-Tests (`bun test`) |
| `bun run build` | Bun-Builds der Services + Vite-Build der Web-App |
| `bun run eval:smoke` | E0-Smoke-Lauf (`g0-smoke`, Fixture-Target); Report unter `reports/` |
| `bun run eval:leaky` | Negativtest: unsicherer Target muss am ACL-Gate scheitern (Exit ≠ 0) |
| `bun run eval:g1` | G1-Baseline-Eval (Recall, Faithfulness, Citation Precision, p95, ACL-Leaks) mit Gate |
| `bun run eval:acl` | G4-ACL-Suite mit 33 Szenarien (überlappende Rechte, Deny, Partial, Cross-Tenant) |
| `bun run pipeline:dry-run -- --file <pfad>` | Dry-Run eines Dokuments (Chunks, Seiten/Abschnitte, Tokens) als JSON |
| `bun run db:migrate` | Drizzle-Migrationen anwenden (benötigt Postgres/pgvector) |
| `bun run db:verify` | pgvector-Extension, `tenants`-Tabelle und CRUD prüfen |
| `bun run db:reset` | Lokale DB zurücksetzen und Migrationen erneut anwenden |
| `bun run security:secret-scan` | Musterbasierter Secret-Scan über das Repository |
| `bun run security:license` | Lizenz-Gate (Apache-2.0-Workspaces, direkte Dependencies) |
| `bun run compose:config` | Docker-Compose-Referenz validieren |
| `bun run docs:typecheck` / `docs:build` | Docusaurus-Typecheck bzw. Produktions-Build |
| `bun run e2e:install` | Playwright-Chromium installieren (einmalig lokal) |
| `bun run e2e` | Playwright-E2E-Suite gegen einen **laufenden** Stack (`make up` oder `dev:infra` + `dev`) |
| `make e2e` / `make e2e-down` | Compose-Stack starten, E2E-Suite ausführen / Stack inkl. Volumes stoppen |
| `make check` | Lint, Typecheck, Tests, Build, Eval-Smoke, Security-Gates |

## H5.2 – Connector-SDK & Baseline-Konnektoren

- **Connector-SDK:** `validateConfig`, `healthcheck`, `discover`, `sync` (Change-Events inkl.
  `checkpoint`-Cursor), `fetch`, `fetchAcl`; gemeinsames Contract-Test-Kit `runConnectorContract`
  prüft Config-Validierung, Healthcheck, Discovery, Voll-Sync, Fetch, ACL-Snapshot, unveränderten
  Delta-Lauf, Änderungs-Upsert und Löschpropagation.
- **SMB:** `@marsaud/smb2`-Transport, Pfadnormalisierung, Include-/Exclude-Globs, Scan-Delta,
  NTFS-SID-Mapping; ohne ACL-Provider oder bei unauflösbaren SIDs fail-closed `acl_status=partial`.
- **Web:** Host-Allowlist, SSRF-Schutz (private/loopback/link-local/Metadaten-IPs, IPv4-gemappte
  IPv6), robots.txt mit Longest-Match, Redirect-Prüfung, Seiten-/Tiefen-/Größenlimits, Hash-/ETag-Delta,
  Löschung nur bei vollständigem Crawl.
- **S3:** AWS SDK v3, paginiertes Listing, Prefix-Filter, ETag-/Größen-Delta, Delete-Erkennung,
  Prefix-ACL (`publicPrefixes` → everyone, `defaultPrincipalRefs` → internal, sonst `partial`).
- **M365 (read-only):** OAuth2 Client Credentials mit Token-Cache, Graph-Delta pro Drive
  (nextLink/deltaLink), Item-Permissions (User/Gruppen/anononym/organisation; nicht auflösbar →
  `partial`), 429-`Retry-After`, Größen-/Typ-Mapping.
- **Quellen & Sync-API:** Quellen und Sync-Läufe werden über Drizzle in PostgreSQL persistiert
  (`sources`, `sync_runs`); der Sync-Lauf im Request liefert Zähler, ACL-Abdeckung, Cursor und
  Fehlerklasse und enqueuet pro Change-Event durable Jobs für den Worker (H5.3).
- **Studio:** Neuer Tab **Konnektoren** zeigt den Katalog aus der Control API inkl. Fähigkeiten.

## H5.3 – Ingestion- & Pipeline-Runner

- **Durable Job-Queue (PostgreSQL):** Tabellen `jobs` und `outbox_events`; Worker-Loop mit
  `FOR UPDATE SKIP LOCKED`, Heartbeats, Sichtbarkeits-Timeout/Stale-Requeue, exponentiachem
  Retry/Backoff, Dead-Letter, Dedupe-Keys und Pools `ingest`, `evaluation`, `maintenance`.
  Parser-/Validierungsfehler sind permanent und landen direkt im Dead-Letter.
- **Pipeline-Spec `map/v1`:** Zod-Validierung, Plan-Kompilierung (DAG/`needs`), Versionierung,
  Validierung, Publish mit aktivem Versions-Pointer über die Control API.
- **Knoten:** `parser` (HTML via linkedom, PDF via unpdf, DOCX via mammoth, XLSX via SheetJS,
  CSV/Markdown/Text; Docling/Tika/OCR-Sidecars bleiben optionale Erweiterung), `metadata_enricher`
  (Sprache DE/EN/FR, Titel, Dokumenttyp, Datums-/Vertragserkennung), `chunker`
  (struktur-/überschreibungsbasiert, Tokenlimits, Overlap, Tabellen als ganze Blöcke, stabile
  `chunk_id`), `embedder` (Batch-Aufrufe über LiteLLM-Gateway, Redis-Embedding-Cache mit
  Graceful-Fallback) und `index_writer` (pgvector + generierte `tsvector`-Spalte mit GIN-Index,
  ACL-Metadaten, Outbox).
- **Idempotenz & Wiederaufnahme:** Deterministische Chunk-IDs, Hash-/ACL-Vergleich (unveränderte
  Dokumente erzeugen keine neuen Chunks/Vektoren), ACL-Only-Update ohne Re-Embedding, Tombstones
  mit Chunk-/Vektor-Löschung, Outbox-Events (`document.indexed`, `acl.changed`, `document.deleted`),
  Job-Recovery über Sichtbarkeits-Timeout. Index-Generationen (`index_generations`) inklusive
  aktivem Pointer sind als Repository-Funktionen vorhanden.
- **Dry-Run:** API (`POST /workspaces/{ws}/pipelines/dry-run`, 1–5 Dokumente als Base64) und CLI
  (`bun run pipeline:dry-run -- --file <pfad> [--spec <json>]`) liefern Chunks mit Seiten- und
  Abschnittsbezug, Tokenzahl, Metadaten, Parser-Warnungen und Fehlerklasse ohne Index-Schreibwirkung.
- **Pipeline-Runs:** Worker schreibt pro Dokument einen Lauf in `pipeline_runs` (Status, Parser,
  Chunk-/Tokenzahl, Dauer, Fehlerklasse/-meldung); `GET …/pipelines/{id}/runs` reportet sie.
- **Grenzen (bewusst offen):** Docling/Tika/Tesseract-OCR-Sidecars sind noch nicht angebunden
  (JS-Parser decken die Basisfälle ab); Roh-/Zwischenartefakte werden noch nicht im Objektspeicher
  archiviert – die Quelle bleibt Wahrheit und Retries fetchen/parsen idempotent erneut; die
  Query-API mit Hybrid-Retrieval und Zitaten ist in H5.4 umgesetzt (siehe unten).

## H5.4 – Hybrid-Index & Query-API mit Quellenangaben

- **Index-Adapter `baseline-pg`:** `PgVectorIndexAdapter` in `@map/index-adapters` mit
  pgvector-HNSW-Index (`vector_cosine_ops`), tsvector-GIN-Volltextsuche (`plainto_tsquery`),
  Pflichtfiltern (`tenant_id`, aktive Generation, `acl_status='valid'`, `allowed_principals &&`,
  `NOT denied_principals &&`, aktive Dokumente) und optionalen Filtern (`source_ids`, `languages`,
  `doc_types`, `modified_after`).
- **Hybrid-Retrieval:** Dense Top-50 + Lexical Top-50 → RRF-Fusion (k=60) → Reranking der Top-30
  über das LiteLLM-Gateway (`mock-rerank` via Infinity-Provider) mit RRF-Fallback → Tokenbudget/
  Top-8-Kontextauswahl; Query-Embedding- und Rerank-Cache mit `cache_hits` in der Usage.
- **Query-API:** `POST /api/v1/query` mit HS256-Service-Token (`Authorization: Bearer …`,
  Claims `sub`, `tid`, `groups`, `roles` inkl. `query:read`; Tenant-Bindung; `X-Workspace-Id`
  muss zur Token-`tid` passen), `answer_mode` `cited`/`strict`/`extractive`, Verweigerung bei
  fehlender Evidenz (`insufficient_evidence`) und bei ungültigen/fehlenden Zitaten (`blocked`,
  `citation_validation_failed`), Zitationsvalidierung gegen übergebene Chunks, SSE-Streaming
  (`status` → `citations` vor erstem `token` → `done`), Query-Log ohne Rohinhalte und Feedback-
  Endpunkt (nur eigene Queries; Cross-Tenant/-User → 404). Dev-Token-Secret:
  `QUERY_API_TOKEN_SECRET` (Default nur für lokale Entwicklung).
- **Evaluation:** G1-Baseline-Dataset (`g1-baseline.jsonl`) mit erweitertem deterministischem
  Judge v1 (Token-Overlap) für Faithfulness/Citation Precision/p95; G4-ACL-Suite mit 33
  Szenarien (überlappende Gruppen, explizites Deny, Partial-ACL, Cross-Tenant); CI-Gates
  `eval:g1`, `eval:acl`, Leaky-Fixture-Negativtest.
- **Grenzen (bewusst offen):** Die produktiven Modelle sind weiterhin deterministische Mock-Routen;
  die Auswahl realer Embedding-/Rerank-/LLM-Modelle (z. B. `bge-m3`, `bge-reranker-v2-m3`,
  lokales LLM via vLLM) und ein LLM-/menschlich kalibrierter Judge auf Referenzhardware stehen in
  H5.5 aus. Der G1-Report ist aktuell ein reproduzierbarer Baseline-Report auf dem Fixture-Korpus,
  kein Benchmark-Nachweis. OIDC-PKCE-Login ist im Studio code-seitig umgesetzt (Validierung gegen realen IdP offen); Presidio-PII-Schutz folgt in H6.

## H5.5 – Admin-Studio, Referenz-Deployment & MVP-Baseline

- **Admin-Studio (`apps/web`):** Login per Service-Token (Dev/Referenz) oder optionalem OIDC
  Authorization Code + PKCE (`VITE_OIDC_AUTHORITY`/`VITE_OIDC_CLIENT_ID`), Workspace-Auswahl,
  Quellen-Assistent (Konnektor wählen, Config-JSON, Verbindungstest, Sync, ACL-Abdeckung,
  Sync-Historie), Pipeline-Ansicht (Versionen, Validierung, Publish, Runs, Dry-Run-Vorschau),
  Query-Playground (Antwort, Zitate, Quellensprung, Feedback), G1-Evaluationsreport-Ansicht und
  Mitglieder-/Rollen-Basisverwaltung (`workspace_members`, Migration `0005`).
- **Control API:** `GET/POST/DELETE …/members`, `GET /api/v1/evaluations/g1` (berechnet den
  deterministischen G1-Baseline-Report inklusive Modellkandidaten).
- **Compose-Profile:** `minimal` (ohne Objektspeicher), `core` (Standard inkl. SeaweedFS),
  `local-ai` (vLLM/TEI-Embedding/TEI-Rerank mit LiteLLM-Routen `local-chat`/`local-embed`/
  `local-rerank`), `tls` (Caddy-Reverse-Proxy mit TLS); `make up` nutzt `--profile core`.
  Mindestressourcen und Modellwahl sind in der Betriebsdoku beschrieben.
- **LiteLLM Admin UI:** Der LiteLLM-Proxy bringt eine offizielle Admin-Oberfläche unter `/ui`
  mit (Modelle, virtuelle Keys, Nutzer/Teams, Budgets/Spend, Logs, Settings; optionales
  Chat-UI `/ui/chat` als Beta). Lokal: <http://localhost:4000/ui> (Login `admin` +
  `AI_GATEWAY_API_KEY`, Dev-Default `sk-map-dev`). Im Coolify-Referenzdeployment ist die UI
  ausschließlich über Tailscale unter <https://litellm.modular.intern.olimo.me/> erreichbar;
  Caddy setzt dafür ein Zertifikat mit SAN und proxied mit `Host: litellm.modular.olimo.me`
  an Coolify/Traefik. Betriebsdetails, DB-Anbindung und Hardening stehen in
  `docs/betrieb/06-quickstart.md`, `deploy/coolify/README.md` und
  `docs/technische-architektur/05-ki-gateway-und-governance.md`.
- **Betriebswerkzeuge:** `doctor` prüft Runtime, Docker, Compose-Konfiguration, freien Speicher,
  Service-Erreichbarkeit, DB-Migrationen, Secret-Hygiene und TLS-Konfiguration;
  `ops:backup`/`ops:restore` sichern bzw. restoren PostgreSQL mit Manifest/SHA-256 und
  Bestätigungspflicht; `seed:demo` legt Workspace, Web-Quelle, Pipeline und Demo-Token idempotent
  an; `release:sbom` erzeugt ein CycloneDX-SBOM.
- **Dokumentation:** Quickstart (`docs/betrieb/06-quickstart.md`), MVP-Abnahmebericht mit
  Nachweisen und offenen Betriebsaufgaben (`docs/betrieb/07-mvp-abnahmebericht.md`), `CHANGELOG.md`.
- **Grenzen (bewusst offen):** Der OIDC-Flow ist implementiert, aber nicht gegen einen realen
  IdP getestet; der Quellen-Assistent persistiert Mitgliedschaften als Basisverwaltung, die
  Query-API prüft weiterhin Token-Claims (fail-closed). Reale lokale Modelle (vLLM/TEI) sind als
  Compose-Profil und LiteLLM-Routen vorbereitet, aber nicht auf Referenzhardware gemessen.
  Frische-VM-Installationsprotokoll, Usability-Test mit 3–5 Personen und formale G1-Abnahme
  bleiben Betriebsaufgaben vor einem Release-Tag.

## H6.1 – DACH-DMS- & Enterprise-Konnektoren

- **DocuWare (`@map/connector-docuware`, Enterprise):** Token-Login, Kabinetts-Discovery und
  paginierter Dokumentabruf, Indexfelder als normalisierte Metadaten (`doc_type`, `supplier`,
  `invoice_no`, `amount`, `date`), Delta/Löschung, ACL-Mapping (User/Group/Role/Everyone, Deny,
  unauflösbare Rechte ⇒ `partial`), 429-Retry und Contract-Tests.
- **WebDAV (`@map/connector-webdav`):** rekursives PROPFIND, ETag/mtime-Delta, Include-/Exclude-
  Globs, Löschung nur bei vollständigem Crawl, ACL-Header mit Default-/Public-Fallback und
  fail-closed `partial`, Basic-Auth-Secret-Referenzen.
- **NFS (`@map/connector-nfs`):** mount-basierter Scan mit mtime/Größe-Delta, POSIX-ACL-Parser
  (`getfacl`) und konfigurierbarem User-/Group-Principal-Mapping; unauflösbare Identitäten ⇒
  `partial`.
- **Exchange Online (`@map/connector-exchange`, Enterprise):** Graph-Mail-Delta pro Postfach,
  `@removed`-Löschung, Sensitivitäts-Blocklist, Postfach-ACL-Mapping, Token-Cache, 429-Retry;
  Anhang-Extraktion ist bewusst nicht in V1.
- **Editions-Gate & Katalog:** `MAP_EDITION=community|enterprise` (Community: SMB/Web/S3/M365/
  WebDAV/NFS; Enterprise zusätzlich DocuWare/Exchange); Katalog und Studio zeigen Edition,
  Reifegrad und Fähigkeiten. Der Referenz-Compose-Stack setzt `MAP_EDITION=enterprise`.
- **Mock-Enterprise & E2E:** `apps/mock-enterprise` liefert DocuWare REST- und WebDAV-Endpunkte
  für Dev/E2E; Playwright prüft Katalog-Metadaten, DocuWare-/WebDAV-Ingestion, ACL-Trennung in der
  Query-API und unveränderte Delta-Läufe (22 E2E-Tests gesamt).
- **DATEV/SAP-Spikes:** Go/No-Go-Entscheidungen und Partnerbedarf in
  `docs/validierung/05-datev-sap-spikes.md` dokumentiert.
- **Grenzen (bewusst offen):** realer DocuWare-Test-Tenant und 5.000-Dokumente-Pilot; realer
  NFS-Mount/AD-ACL-Abgleich (H6.2); realer Exchange-Test-Tenant; finale kommerzielle Lizenzierung
  der Enterprise-Module (ADR-014) nach Rechtsprüfung.

## API-Baseline (H6.1)

| Dienst | Port (Host) | Endpunkte |
| --- | --- | --- |
| Control API | 8001 | `GET /healthz`, `GET /readyz`, `GET /api/v1/system/info`, `GET /api/v1/workspaces`, `GET /api/v1/connectors`, `GET/POST /api/v1/workspaces/{ws}/sources`, `DELETE …/sources/{id}`, `POST …/sources/{id}/test`, `POST …/sources/{id}/sync`, `GET …/sources/{id}/sync-runs`, `GET …/sync-runs/{runId}`, `GET/POST …/pipelines`, `GET/POST …/pipelines/{id}/versions`, `POST …/versions/{v}/validate`, `POST …/versions/{v}/publish`, `GET …/pipelines/{id}/runs`, `POST …/pipelines/dry-run`, `GET/POST/DELETE …/members`, `GET /api/v1/evaluations/g1` |
| Query API | 8002 | `GET /healthz`, `GET /readyz`, `GET /api/v1/query/health` (`pipelineReady=true`), `POST /api/v1/query` (Auth, Answer, SSE), `POST /api/v1/query/{id}/feedback` |
| Worker | 8003 | `GET /healthz`, `GET /readyz` |
| Mock-LLM | 8090 | `GET /healthz`, `POST /v1/chat/completions`, `POST /v1/embeddings`, `POST /v1/rerank` |
| LiteLLM | 4000 | OpenAI-kompatible Routen `mock-chat`, `mock-embed`, `mock-rerank` (Master-Key `sk-map-dev` in Dev), Admin UI unter `/ui` (im Coolify-Stack tailnet-only via `https://litellm.modular.intern.olimo.me/`) |

Fehlerantworten folgen RFC 9457 (`application/problem+json`) mit `trace_id`; jede Antwort trägt
`X-Request-ID`. Die Query-API authentifiziert per Service-Token, bindet jeden Request an den
Mandanten (`tid`) und führt Hybrid-Retrieval, Zitationsprüfung und Verweigerung aus.

## E2E-Tests (vollständiger Stack)

Die Playwright-Suite unter `e2e/` läuft gegen den echten Docker-Compose-Stack (Nginx, Web-Studio,
Hono-APIs, Worker, PostgreSQL/pgvector via Drizzle, LiteLLM, Mock-LLM, SeaweedFS) und deckt ab:

- Erreichbarkeit/Readiness aller Services (inkl. Postgres, LiteLLM-Liveliness, S3-Endpunkt),
- **Drizzle-Persistenz:** Workspace über `@map/db` in PostgreSQL anlegen → Control API liefert ihn
  direkt und über den Nginx-Proxy → Browser-Studio zeigt ihn in der Workspaces-Karte,
- Query-API-Vertrag: `GET /api/v1/query/health` (`pipelineReady=true`), `POST /api/v1/query` ohne
  Token → `401`, ungültige Eingabe → `400`, Trace-ID-Propagation durch Nginx, Feedback unbekannter
  Query → `404`,
- LiteLLM-Gateway → Mock-LLM: Chat-Completion, 1024-dim Embeddings, 401 ohne Auth,
- **S3-Konnektor gegen echtes SeaweedFS:** Bucket über AWS SDK befüllen → Quelle über Control API
  anlegen → Voll-Sync (2 Upserts, ACL valid) → Worker ingestiert innerhalb von ≤ 60 s (Chunks/Vektoren
  mit ACL) → Delta (1 geändert, 1 neu, 1 gelöscht; Tombstone entfernt Chunks/Vektoren) → unveränderter
  Lauf (0 Upserts/Deletes, keine neuen Chunks/Jobs) → Sync-Historie und Quellen-Cursor,
- **Web-Konnektor gegen die Nginx-Fixture-Seite:** Crawl über `http://web/e2e-site/index.html` →
  3 Upserts, `robots.txt`-Seite übersprungen, ACL valid; zweiter Lauf ohne Änderungen,
- **H5.3 Pipeline & Queue:** `map/v1`-Pipeline anlegen/validieren/publizieren, Dry-Run mit
  Seiten-/Abschnittsbezug und Tokenzahl (inkl. Parser-Fehlerklasse), Runs-API nach aktiver
  Ingestion, Postgres-Queue-Mechanik (Dedupe, SKIP LOCKED, Retry/Backoff, Dead-Letter,
  Sichtbarkeits-Timeout, Index-Generations-Pointer), Parser-Fehler stoppen den Lauf nicht,
  Stale-Job-Recovery erzeugt keine Duplikate,
- **H5.4 Hybrid-Query:** echtes S3-Ingestion-Fixture mit ACLs → zitierte Antwort mit Seiten-/Quellbezug,
  Query-Log ohne Rohinhalt, Cache-Hits, Extraktiv-Modus, ACL-Trennung zweier Nutzer bei identischer
  Frage, öffentliche Quelle, Filter, unbeanntwortbare Frage (`insufficient_evidence`), SSE
  (`citations` vor erstem `token`, Abschluss `done`, kein Token bei Verweigerung), Cross-Tenant-
  Workspace-Block (`403`), Feedback-Isolation (`404`) und eigene Feedback-Persistenz,
- **H5.5 Admin-Studio & Betrieb:** Login, Workspace-Auswahl, Quellen-Assistent (anlegen, testen,
  syncen, ACL-Abdeckung), Pipeline anlegen/validieren/publizieren + Dry-Run, Query-Playground mit
  Zitat und Feedback, G1-Report-Ansicht, Mitglieder-Basisverwaltung, `seed:demo`, `doctor`,
  Backup-Skript inklusive Restore-Test in temporäre Datenbank,
- **H6.1 Enterprise-Konnektoren:** Katalog-Metadaten (Edition/Reifegrad), DocuWare-Ingestion mit
  Indexfeldern/ACLs, Query-ACL-Trennung legal vs. HR, unveränderter Delta-Lauf, WebDAV-Ingestion
  mit Header-ACL gegen `mock-enterprise`,
- Browser-Flows: Live-Statuskarten, Fähigkeitslandkarte, Konnektoren-Katalog, Tab-Wechsel über
  Zustand, Dark-Mode-Toggle, keine `pageerror`s.

Aktuell **22 Playwright-Tests**; die Contract-Tests der vier Konnektoren laufen zusätzlich in
`bun run test` (Web gegen lokalen HTTP-Server, S3 gegen Fake-Client, SMB gegen Fake-Transport,
M365 gegen Mock-Graph inkl. 429-Retry).

```bash
bun run e2e:install   # einmalig: Chromium für Playwright
make e2e              # Compose-Stack bauen/starten (inkl. Migration), Tests ausführen
make e2e-down         # Stack und Volumes stoppen
# oder gegen einen bereits laufenden Stack:
bun run e2e
```

Reports/Traces landen unter `e2e/playwright-report` und `e2e/test-results`. In CI ist der Job
**E2E – Full Compose Stack & Playwright** Teil von `.github/workflows/ci.yml` und lädt bei
Fehlern Compose-Logs, Traces, Screenshots und Videos als Artefakt hoch.

## CI-Gates

`.github/workflows/ci.yml` führt auf jedem PR/Push aus:

1. `bun install --frozen-lockfile`
2. Biome (Lint/Format), Typecheck, Tests, Build
3. Postgres/pgvector-Service: Migration, Verify, Reset, Verify
4. E0-Eval-Smoke, G1-Baseline-Eval (`eval:g1`), G4-ACL-Suite (`eval:acl`, 33 Szenarien),
   Leaky-Fixture (muss am ACL-Gate scheitern) und SBOM-Erzeugung
5. Secret-Scan, Lizenz-Gate, DCO-Check (PRs), Docker-Compose-Validierung
6. Upload der Eval-Reports als Artefakt
7. **E2E-Job:** Compose-Stack bauen/starten, Playwright-Chromium installieren, E2E-Suite ausführen,
   bei Fehlern Logs/Reports hochladen

`.github/workflows/docs.yml` baut die Docusaurus-Doku mit Bun und deployt sie auf GitHub Pages.

## Dokumentation & Mitarbeit

Die vollständige Dokumentation (Projektüberblick, H1–H8-Roadmaps, Produkt- und Technische
Architektur, ADRs, Validierung, Betrieb, GTM) liegt unter `docs/` und wird über Docusaurus
veröffentlicht. Arbeitsweise:

- Jede High-Level-Initiative wird als Pull Request umgesetzt; Sub-Tasks sind einzelne Commits.
- PRs werden per Merge-Commit integriert, damit die Historie erhalten bleibt.
- Details: [Doku-Standards & Mitarbeitsleitfaden](docs/mitarbeit/01-doku-standards.md).

> **Hinweis:** Dieses Repository dokumentiert und begründet ein geplantes Open-Core-Vorhaben.
> Förder-, Markt-, Preis- und Benchmarkangaben sind als Annahmen bzw. Herstellerangaben
> gekennzeichnet und keine Rechts- oder Förderberatung.
