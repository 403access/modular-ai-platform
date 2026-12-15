# Modular AI Platform

Souveräne Datenaggregation, semantische Indexierung und LLM-gestützte Abfrage für Europa –
als **Bun-/TypeScript-Monorepo** mit Docusaurus-Dokumentation, lauffähigem H5.1-Engineering-Baseline
und CI-Gates.

- **Dokumentation:** <https://403access.github.io/modular-ai-platform/>
- **Status:** H5.1 Engineering Baseline (`v0.1.0`-Vorstufe). Die Query-Pipeline (H5.2–H5.4) ist noch
  nicht implementiert; Endpunkte antworten bewusst mit `501 Problem Details`, statt Antworten zu simulieren.

## Tech-Stack

| Bereich | Technologie |
| --- | --- |
| Runtime / Package Manager | **Bun 1.4** mit Bun Workspaces, **Turborepo**, **Biome** |
| Sprache | **TypeScript** (strict) über alle Apps/Packages; **Zod** für Verträge & Validierung |
| Frontend (`apps/web`) | **React 19**, **Vite**, **Tailwind CSS v4**, **shadcn/ui** (`packages/ui`), **TanStack Query** (Server-State), **Zustand** (Client-State) |
| Backend-APIs | **Hono** auf Bun (`control-api`, `query-api`, `worker`, `mock-llm`) |
| Datenbank | **PostgreSQL 16 + pgvector**, **Drizzle ORM** + `drizzle-kit` |
| Objektspeicher (Dev) | S3-kompatibles **SeaweedFS** (produktiv: Ceph/EU-Cloud-S3) |
| KI-Sidecars (Python) | **LiteLLM** (Gateway), später **Presidio** (PII) und **Docling/Tika/Tesseract** (Parsing) – nur dort, wo das Python-Ökosystem dominiert (ADR-016) |
| Tests / Eval | `bun test`, E0-Eval-Harness (`@map/eval-harness`) mit G0/G4-Datasets und ACL-Gate |

## Schnellstart

Voraussetzungen: Bun ≥ 1.4, Docker mit Compose (für Infrastruktur/Full-Stack).

```bash
bun install

# Variante A: kompletten Referenzstack in Docker starten (Web, APIs, Worker, Postgres, Redis, S3, LiteLLM, Mock-LLM)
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
  control-api/          Hono-Control-Plane: Health, Readiness, System-Info, Fähigkeiten
  query-api/            Hono-Query-Plane: Health, Vertragsprüfung; 501 bis H5.4
  worker/               Bun-Worker: Health/Heartbeat; Queue-Consumer folgt in H5.3
  mock-llm/             Deterministischer OpenAI-kompatibler Mock (Chat, Embeddings, Rerank)
packages/
  core/                 Kernel: Result, AppError/Problem Details, IDs, Config, Logger
  domain/               ACL-Fail-Closed, Zitationsvalidierung, Pipeline-Spec-Validierung
  api/                  Zod-Verträge (Query, System, Problem Details, SSE-Events)
  api-client/           Typisierter Fetch-Client + TanStack-Query-Hooks
  ui/                   shadcn/ui-Komponenten (Button, Badge, Card, Alert, Separator, …)
  db/                   Drizzle-Schema, PostgreSQL/pgvector-Migrationen, Readiness-Check
  pipeline/             Knoten-Registry, Pipeline-Plan-Kompilierung (Basis H5.3)
  connector-sdk/        Connector-Protokoll, Change-Events, ACL-Snapshots, Registry
  index-adapters/       IndexAdapter-Vertrag + In-Memory-Referenz mit ACL-Filter
  gateway-client/       Typisierter Chat-/Embedding-/Rerank-Client für LiteLLM
  eval-harness/         E0-Eval-CLI, G0/G4-Datasets, Metriken, Reports, ACL-Gate
deploy/
  compose/              docker-compose.yml + LiteLLM-Dev-Konfiguration
  docker/Dockerfile.app Gemeinsames Runtime-Image für Bun-Apps
  nginx/default.conf    Reverse Proxy für die Web-App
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
| `bun run db:migrate` | Drizzle-Migrationen anwenden (benötigt Postgres/pgvector) |
| `bun run db:verify` | pgvector-Extension, `tenants`-Tabelle und CRUD prüfen |
| `bun run db:reset` | Lokale DB zurücksetzen und Migrationen erneut anwenden |
| `bun run security:secret-scan` | Musterbasierter Secret-Scan über das Repository |
| `bun run security:license` | Lizenz-Gate (Apache-2.0-Workspaces, direkte Dependencies) |
| `bun run compose:config` | Docker-Compose-Referenz validieren |
| `bun run docs:typecheck` / `docs:build` | Docusaurus-Typecheck bzw. Produktions-Build |
| `make check` | Lint, Typecheck, Tests, Build, Eval-Smoke, Security-Gates |

## API-Baseline (H5.1)

| Dienst | Port (Host) | Endpunkte |
| --- | --- | --- |
| Control API | 8001 | `GET /healthz`, `GET /readyz`, `GET /api/v1/system/info` |
| Query API | 8002 | `GET /healthz`, `GET /readyz`, `GET /api/v1/query/health`, `POST /api/v1/query` (validiert, `501` bis H5.4), `POST /api/v1/query/{id}/feedback` |
| Worker | 8003 | `GET /healthz`, `GET /readyz` |
| Mock-LLM | 8090 | `GET /healthz`, `POST /v1/chat/completions`, `POST /v1/embeddings`, `POST /v1/rerank` |
| LiteLLM | 4000 | OpenAI-kompatible Routen `mock-chat`, `mock-embed` (Master-Key `sk-map-dev` in Dev) |

Fehlerantworten folgen RFC 9457 (`application/problem+json`) mit `trace_id`; jede Antwort trägt
`X-Request-ID`. Die Query-API validiert Anfragen bereits gegen den finalen Zod-Vertrag, führt aber
noch keine Suche aus.

## CI-Gates

`.github/workflows/ci.yml` führt auf jedem PR/Push aus:

1. `bun install --frozen-lockfile`
2. Biome (Lint/Format), Typecheck, Tests, Build
3. Postgres/pgvector-Service: Migration, Verify, Reset, Verify
4. E0-Eval-Smoke (muss bestehen) und Leaky-Fixture (muss am ACL-Gate scheitern)
5. Secret-Scan, Lizenz-Gate, Docker-Compose-Validierung
6. Upload der Eval-Reports als Artefakt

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
