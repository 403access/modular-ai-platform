# Modular AI Platform

Souveräne Datenaggregation, semantische Indexierung und LLM-gestützte Abfrage für Europa –
als **Bun-/TypeScript-Monorepo** mit Docusaurus-Dokumentation, lauffähigem H5.3-Ingestion-Baseline
und CI-Gates.

- **Dokumentation:** <https://403access.github.io/modular-ai-platform/>
- **Status:** H5.1 Engineering Baseline, H5.2 Connector-SDK/Baseline-Konnektoren (SMB, Web, S3, M365
  read-only) und H5.3 Ingestion & Pipeline-Runner (Postgres-Queue, Parser/Chunker/Embedder,
  Index-Writer, Dry-Run) sind umgesetzt. Die Query-API (H5.4) antwortet bewusst mit
  `501 Problem Details`, statt Antworten zu simulieren.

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
  query-api/            Hono-Query-Plane: Health, Vertragsprüfung; 501 bis H5.4
  worker/               Bun-Worker: Postgres-Queue-Consumer (SKIP LOCKED), Heartbeats, Ingestion-Pipeline
  mock-llm/             Deterministischer OpenAI-kompatibler Mock (Chat, Embeddings, Rerank)
connectors/
  smb/                  SMB/CIFS: Pfadnormalisierung, Delta, NTFS-SID-ACLs (unauflösbar → partial)
  web/                  Web-Crawler: SSRF-Schutz, robots.txt, ETag/Hash-Delta, Größenlimits
  s3/                   S3-kompatibel: paginiertes Listing, Prefix-ACL, Delta/Löschung
  m365/                 Microsoft Graph read-only: Drive-Delta, Permissions, 429-Retry-After
e2e/                    Playwright-Suite gegen den vollständigen Compose-Stack
packages/
  core/                 Kernel: Result, AppError/Problem Details, IDs, Config, Logger
  domain/               ACL-Fail-Closed, Zitationsvalidierung, Pipeline-Spec-Validierung
  api/                  Zod-Verträge (Query, System, Connectors, Quellen/Sync, Problem Details, SSE)
  api-client/           Typisierter Fetch-Client + TanStack-Query-Hooks
  ui/                   shadcn/ui-Komponenten (Button, Badge, Card, Alert, Separator, …)
  db/                   Drizzle-Schema, Migrationen, Workspace-/Quellen-/SyncRun-/Job-/Chunk-/Pipeline-Repositories
  pipeline/             Parser/Enricher/Chunker/Embedder, Cache, Dry-Run-CLI, Plan-Kompilierung
  connector-sdk/        Connector-Protokoll, Change-Events, Checkpoints, ACL-Snapshots, Contract-Kit, Registry
  index-adapters/       IndexAdapter-Vertrag + In-Memory-Referenz mit ACL-Filter
  gateway-client/       Typisierter Chat-/Embedding-/Rerank-Client für LiteLLM
  eval-harness/         E0-Eval-CLI, G0/G4-Datasets, Metriken, Reports, ACL-Gate
deploy/
  compose/              docker-compose.yml + LiteLLM-Dev-Konfiguration
  docker/Dockerfile.app Gemeinsames Runtime-Image für Bun-Apps
  nginx/default.conf    Reverse Proxy für die Web-App
  e2e-site/             Statische Fixture-Seite für Web-Connector-E2E (robots.txt, Seiten)
scripts/                Secret-Scan, Lizenz-Gate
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
  Query-API mit Hybrid-Retrieval folgt in H5.4.

## API-Baseline (H5.3)

| Dienst | Port (Host) | Endpunkte |
| --- | --- | --- |
| Control API | 8001 | `GET /healthz`, `GET /readyz`, `GET /api/v1/system/info`, `GET /api/v1/workspaces`, `GET /api/v1/connectors`, `GET/POST /api/v1/workspaces/{ws}/sources`, `DELETE …/sources/{id}`, `POST …/sources/{id}/test`, `POST …/sources/{id}/sync`, `GET …/sources/{id}/sync-runs`, `GET …/sync-runs/{runId}`, `GET/POST …/pipelines`, `GET/POST …/pipelines/{id}/versions`, `POST …/versions/{v}/validate`, `POST …/versions/{v}/publish`, `GET …/pipelines/{id}/runs`, `POST …/pipelines/dry-run` |
| Query API | 8002 | `GET /healthz`, `GET /readyz`, `GET /api/v1/query/health`, `POST /api/v1/query` (validiert, `501` bis H5.4), `POST /api/v1/query/{id}/feedback` |
| Worker | 8003 | `GET /healthz`, `GET /readyz` |
| Mock-LLM | 8090 | `GET /healthz`, `POST /v1/chat/completions`, `POST /v1/embeddings`, `POST /v1/rerank` |
| LiteLLM | 4000 | OpenAI-kompatible Routen `mock-chat`, `mock-embed` (Master-Key `sk-map-dev` in Dev) |

Fehlerantworten folgen RFC 9457 (`application/problem+json`) mit `trace_id`; jede Antwort trägt
`X-Request-ID`. Die Query-API validiert Anfragen bereits gegen den finalen Zod-Vertrag, führt aber
noch keine Suche aus.

## E2E-Tests (vollständiger Stack)

Die Playwright-Suite unter `e2e/` läuft gegen den echten Docker-Compose-Stack (Nginx, Web-Studio,
Hono-APIs, Worker, PostgreSQL/pgvector via Drizzle, LiteLLM, Mock-LLM, SeaweedFS) und deckt ab:

- Erreichbarkeit/Readiness aller Services (inkl. Postgres, LiteLLM-Liveliness, S3-Endpunkt),
- **Drizzle-Persistenz:** Workspace über `@map/db` in PostgreSQL anlegen → Control API liefert ihn
  direkt und über den Nginx-Proxy → Browser-Studio zeigt ihn in der Workspaces-Karte,
- Query-API-Vertrag: `POST /api/v1/query` → `501 Problem Details` (kein Fake-Answer), Validierung
  → `400`, Trace-ID-Propagation durch Nginx,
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
- Browser-Flows: Live-Statuskarten, Fähigkeitslandkarte, Konnektoren-Katalog, Tab-Wechsel über
  Zustand, Dark-Mode-Toggle, keine `pageerror`s.

Aktuell **13 Playwright-Tests**; die Contract-Tests der vier Konnektoren laufen zusätzlich in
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
4. E0-Eval-Smoke (muss bestehen) und Leaky-Fixture (muss am ACL-Gate scheitern)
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
