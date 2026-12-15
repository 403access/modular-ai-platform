---
title: "H5 – MVP – Sovereign Core"
sidebar_label: "H5 · MVP – Sovereign Core"
sidebar_position: 6
slug: /roadmap/h5-mvp-core-plattform
description: Sub-Level-Roadmap für H5 – Engineering-Baseline, Baseline-Konnektoren, Pipeline-Runner, Hybrid-Index, Admin-Studio und MVP-Abnahme.
---

# H5 – MVP – Sovereign Core

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 1 – MVP |
| **Zeitfenster** | Wochen 5–20 (16 Wochen) |
| **Abhängigkeiten** | H2 (validierter Scope), H3 (Produktarchitektur/NFRs), H4 (Technische Architektur/ADRs) |
| **Status** | In Umsetzung (H5.1–H5.5 Code-Baseline umgesetzt; formale Abnahme/Release-Tag offen) |
| **PR-Titel** | `docs(h5): MVP – Sovereign Core Roadmap` |

## Ziel

H5 liefert den ersten durchgängigen, souverän betreibbaren Durchstich: Eine Quelle wird
angebunden, Inhalte werden geparst, gechunkt, eingebettet und in einen Hybrid-Index geschrieben;
Nutzer:innen stellen Fragen und erhalten zitierte Antworten, die Berechtigungen der Quelle
respektieren. Der MVP ist als Open-Core-Release (`v0.1.0`) über Docker Compose installierbar.

## Leitplanken

- **Scope-Disziplin:** Genau vier Baseline-Konnektoren (SMB, Web, S3, M365 read-only), ein
  Indexprofil (`baseline-pg`), ein Query-Profil, keine Enterprise-Konnektoren.
- **Vertikale Scheiben:** Jede Woche endet mit einem lauffähigen End-to-End-Pfad, nicht mit
  isolierten Bibliotheken.
- **Sicherheits- und Qualitätsgates von Beginn an:** ACL-Tests und Eval-Harness sind Teil der
  Definition of Done, nicht Nacharbeit.
- **Souveräner Default:** Der MVP funktioniert vollständig ohne externe Modellroute (lokale
  Embedding-/Rerank-Modelle, lokales oder EU-gehostetes LLM optional).
- **Open-Core-Basis:** Repository-Struktur, Lizenzheader und Beitragsregeln sind ab H5.1
  konsistent mit ADR-014.

## Exit-Kriterien

- [ ] End-to-End-Demo: SMB-/Web-/S3-Quelle → Pipeline → zitierte Antwort in ≤ 15 Minuten
      (vorbereitete Umgebung) nutzbar.
- [ ] Mindestens 1.000 Dokumente in einer Referenzinstanz indexiert und abfragbar.
- [ ] Alle Abnahmeszenarien UJ-01 bis UJ-05 aus H3.3 bestanden.
- [ ] Evaluationsreport G1: ACL-Leak = 0, Recall@10 ≥ 0,85, Faithfulness ≥ 0,90,
      Citation Precision ≥ 0,95, p95-Latenz ≤ 8 s (Referenzhardware).
- [ ] Docker-Compose-Referenz-Deployment funktioniert auf frischer VM; Backup/Restore getestet.
- [ ] Release `v0.1.0` mit Apache-2.0-Kern, SBOM, Dokumentation und Changelog veröffentlicht.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H5.1** | Engineering-Baseline, Repo-Struktur & CI/CD-Gates | Monorepo-Gerüst, Qualitätsgates, Test-Baseline, Eval-Runner E0, SDK-Skelett | CI prüft Lint/Typecheck/Tests/Lizenzen; lokale Dev-Umgebung startet per Compose; G0/G4-Smoke-Eval läuft. | 5 PT | Abgeschlossen (Code-Baseline) |
| **H5.2** | Connector-SDK & Baseline-Konnektoren | Connector-SDK, SMB-, Web-, S3- und M365-read-only-Konnektoren, Contract-Tests | Jeder Konnektor besteht Contract-Tests inkl. Delta, Löschung, ACL-Snapshot; Sync-Report in der API. | 15 PT | Abgeschlossen (Code + Contract-Tests; realer M365-Test-Tenant offen) |
| **H5.3** | Ingestion- & Pipeline-Runner | Job-Queue/Worker, Parser-/Chunker-/Enricher-/Embedder-/Index-Writer-Knoten, Dry-Run | Dokument fließt idempotent durch Pipeline; Re-Run erzeugt keine Duplikate; Chunks mit Seitenbezug. | 15 PT | Abgeschlossen (Code; Docling/Tika/OCR-Sidecars optional offen) |
| **H5.4** | Hybrid-Index & Query-API mit Quellenangaben und ACL-Filter | pgvector/FTS-Adapter, Hybrid-Retrieval, Reranking, Query-API, Zitationsvalidierung, Verweigerung | ACL-Leak = 0; G1-Metriken erreicht; API-Vertrag inkl. SSE und Fehlerfällen implementiert. | 15 PT | Abgeschlossen (Code + Baseline-Report; echte Modelle/LLM-Judge in H5.5 offen) |
| **H5.5** | Admin-Studio (Minimum), Referenz-Deployment & MVP-Abnahme | Studio-Basis, Compose-Referenz, `doctor`, Backup/Restore, Abnahmebericht, Release v0.1.0 | UJ-01–UJ-05 bestanden; Installation ≤ 1 Tag; Abnahmebericht G1; Release veröffentlicht. | 10 PT | Abgeschlossen (Code + Tooling; Frische-VM-/Usability-/formale Abnahme offen) |

**Gesamtaufwand (Richtwert):** ca. 60 Personentage Entwicklung + 10 PT Dokumentation/Abnahme.
Bei einem Kernteam von 2–3 Entwickler:innen entspricht das dem 16-Wochen-Fenster.

## H5.1 – Engineering-Baseline, Repo-Struktur & CI/CD-Gates

**Ziel:** Ein belastbares Entwicklungsfundament schaffen, auf dem alle weiteren MVP-Sub-Tasks
ohne Reibungsverluste aufbauen können.

**Umfang (umgesetzt im H5.1-Code-PR auf Basis von ADR-016):**

- **Monorepo-Struktur:**
  ```text
  apps/
    web/                React 19 + Vite + shadcn/ui + TanStack Query + Zustand (Studio)
    control-api/        Hono-Control-Plane (Health, Readiness, System-Info, Fähigkeiten)
    query-api/          Hono-Query-Plane (Health, Vertragsprüfung; 501 bis H5.4)
    worker/             Bun-Worker (Health/Heartbeat; Queue-Consumer folgt in H5.3)
    mock-llm/           Deterministischer OpenAI-kompatibler Mock (Chat, Embeddings, Rerank)
  packages/
    core/               Result, AppError/Problem Details, IDs, Config, Logger
    domain/             ACL-Fail-Closed, Zitationsvalidierung, Pipeline-Spec-Validierung
    api/                Zod-Verträge (Query, System, Problem Details, SSE-Events)
    api-client/         Typisierter Fetch-Client + TanStack-Query-Hooks
    ui/                 shadcn/ui-Komponenten (Button, Badge, Card, Alert, Separator, …)
    db/                 Drizzle-Schema, PostgreSQL/pgvector-Migrationen, Readiness-Check
    pipeline/           Knoten-Registry, Pipeline-Plan-Kompilierung (Basis H5.3)
    connector-sdk/      Connector-Protokoll, Change-Events, ACL-Snapshots, Registry
    index-adapters/     IndexAdapter-Vertrag + In-Memory-Referenz mit ACL-Filter
    gateway-client/     Typisierter Chat-/Embedding-/Rerank-Client für LiteLLM
    eval-harness/       E0-Eval-CLI, G0/G4-Datasets, Metriken, Reports, ACL-Gate
  e2e/                  Playwright-Suite gegen den vollständigen Compose-Stack
  deploy/
    compose/            Referenz-Compose + LiteLLM-Dev-Konfiguration (.env.example im Repo-Root)
    docker/             Gemeinsames Bun-Runtime-Image
    nginx/              Reverse Proxy für die Web-App
  scripts/              Secret-Scan, Lizenz-Gate, DCO-Check
  docs/                 Docusaurus-Dokumentation (dieses Repository)
  ```
- **Werkzeuge/Stack:** Bun 1.4 mit Bun Workspaces, TypeScript strict, Turborepo, Biome;
  Hono, Zod, Drizzle ORM/`drizzle-kit`, PostgreSQL 16 + pgvector; React 19, Vite, Tailwind CSS v4,
  shadcn/ui, TanStack Query, Zustand; Python ausschließlich als Sidecars (LiteLLM, Presidio,
  Parser).
- **Baseline-Inhalt:** lauffähige Hono-APIs mit `/healthz`, `/readyz`, System-Info,
  Drizzle-gestütztem `GET /api/v1/workspaces` (liest Mandanten aus PostgreSQL) und
  validierten Query-/Feedback-Verträgen (bewusst `501 Problem Details` bis H5.4);
  Worker-Health/Heartbeat; deterministischer Mock-LLM; LiteLLM-Gateway mit den Dev-Routen
  `mock-chat` und `mock-embed`; Drizzle-Migration für `tenants` + pgvector-Extension;
  vollständiger Web-Studio-Shell mit Control-/Query-Status, Workspaces-Karte (TanStack Query),
  Fähigkeitslandkarte, Architektur- und Roadmap-Ansicht.
- **Dev-/Referenz-Deployment:** Docker Compose mit PostgreSQL/pgvector, Redis, S3-kompatiblem
  SeaweedFS, einmaligem Drizzle-`migrate`-Service, Mock-LLM, LiteLLM, Control-/Query-API,
  Worker und Nginx-Web-Container; `make up` startet den Stack inkl. Migration,
  `bun run dev:infra` + `bun run dev` startet die Infrastruktur in Docker und die Bun-Apps mit
  Hot Reload auf dem Host.
- **E2E-Tests (Playwright):** `e2e/` prüft den vollständigen Compose-Stack: Service-
  Erreichbarkeit/Readiness, Drizzle-Persistenz (Workspace anlegen → Control API → Browser-UI),
  Query-API-Vertrag (`501`/`400`/Trace-ID-Propagation durch Nginx), LiteLLM → Mock-LLM
  (Chat, Embeddings, 401) sowie Studio-Browser-Flows (Live-Status, Tabs via Zustand,
  Dark-Mode-Toggle, keine Page-Errors). `make e2e` startet den Stack und führt die Suite aus.
- **CI-Gates (GitHub Actions):**
  - Biome (Lint/Format), TypeScript-Typecheck über alle Workspaces + Skripte, `bun test`,
    Build der Bun-Services und der Vite-Web-App,
  - PostgreSQL/pgvector-Service: Migration, Schema-Verifikation inkl. CRUD, Reset und erneute
    Verifikation,
  - Eval-Smoke (`g0-smoke` muss bestehen) und Leaky-Fixture (`g4-acl-smoke` muss am ACL-Gate
    scheitern),
  - Secret-Scan, Lizenz-Gate, DCO-Check für PR-Commits, Docker-Compose-Validierung,
    Upload der Eval-Reports,
  - separater E2E-Job: Compose-Stack bauen/starten, Playwright-Chromium installieren,
    Full-Stack-E2E-Suite ausführen, bei Fehlern Logs/Traces/Screenshots als Artefakt hochladen,
  - Docusaurus-Typecheck und -Build im separaten Documentation-Workflow.
- **Test-Baseline:** Unit-/Contract-Tests für Core, Domain (ACL, Zitate, Pipeline-Specs), API,
  API-Client, DB-Schema, Pipeline, Connector-Registry, Index-Adapter, Gateway-Client,
  Mock-LLM, Worker und Eval-Harness; `bun test` über alle Workspaces.
- **Eval-Runner E0:** CLI (`bun run packages/eval-harness/src/cli.ts run --suite g0-smoke` bzw.
  `bun run eval:smoke`), JSONL-Loader mit Zod-Validierung, G0-Smoke- und G4-ACL-Datasets,
  Metriken (Recall@k, Citation Presence, Abstention, ACL-Leak-Rate), JSON-/Markdown-Report,
  Fail-Closed-Gate.
- **Lizenz/Beitrag:** Apache-2.0 (`LICENSE`), `CONTRIBUTING.md`, `SECURITY.md`,
  `CODE_OF_CONDUCT.md`, DCO-Check (`git commit -s`).

**Lieferobjekte:** Monorepo mit 5 Apps und 11 Packages, `deploy/compose` + Nginx/App-Images
(inkl. `migrate`-Service), `.github/workflows/ci.yml` mit E2E-Job, Playwright-Suite unter
`e2e/`, `packages/eval-harness` (E0) inkl. Datasets, Security-/Lizenz-/DCO-Skripte, Projekt-
und Beitragsdokumente.

**Akzeptanzkriterien:**

- [x] Frischer Clone startet den vollständigen Stack mit `make up`; alle Healthchecks sind grün
      (Control-/Query-API, Worker, Web, Postgres, Redis, Objektspeicher, Mock-LLM, LiteLLM).
- [x] CI blockiert Merges bei Lint-/Format-/Typecheck-/Test-/Lizenz-/Secret-/DCO-Fehlern.
- [x] Eval-Smoke-Lauf erzeugt Report und schlägt bei simuliertem ACL-Leak fehl
      (`bun run eval:leaky` endet mit Exit-Code 1).
- [x] Drizzle-Migration wendet `tenants` + pgvector an; `db:verify` und `db:reset` laufen
      erfolgreich (Reset/Neuaufbau statt Down-Migration; expand/contract-Strategie für Releases).
- [x] Web-Studio baut und zeigt Live-Status aus Control- und Query-API sowie Drizzle-gelesene
      Workspaces über TanStack Query.
- [x] Full-Stack-E2E-Suite (Playwright) besteht gegen den Docker-Compose-Stack: 7 Tests
      (Services, Drizzle/Postgres/Control-API/Browser, Query-Vertrag, LiteLLM→Mock-LLM,
      Studio-Tabs/Dark-Mode) inkl. Artefakt-Upload in CI.

**Abhängigkeiten/Risiken:** ADR-016 (Bun-/TypeScript-Monorepo) ersetzt ADR-002 und wird hier
erstmals praktisch validiert; ADR-011 (PostgreSQL-Queue) folgt in H5.3. Risiko: Zwei Runtimes
(Bun-Kern, Python-Sidecars) erhöhen die Betriebsfläche → Sidecar-Verträge werden ab H5.3/H5.4
mit Contract-Tests abgesichert; CI-Gates bleiben schlank (< 10 min) und erweiterte Scans
(Container/SBOM) folgen in H7.4.

## H5.2 – Connector-SDK & Baseline-Konnektoren

**Ziel:** Vier Quellentypen zuverlässig anbinden und mit einem einheitlichen SDK absichern,
sodass weitere Konnektoren in H6 ohne Eingriff in Kernmodule ergänzt werden können.

**Umfang:**

| Konnektor | MVP-Umfang | Bewusst nicht im MVP |
| --- | --- | --- |
| **SMB/CIFS** | Lesezugriff auf Freigaben/Unterpfade, Include-/Exclude-Regeln, NTFS-ACL-Snapshot (SIDs), Change-Notify + periodischer Abgleich, Größenlimits | DFS, SMB1, Schreibzugriff, vollständige AD-Gruppenauflösung (H6.2) |
| **Web-Crawler** | HTTP/HTTPS, Sitemap/RSS, ETag/Last-Modified/Hash, `robots.txt`, Tiefen-/Seitenlimits, Egress-Allowlist, SSRF-Schutz | JavaScript-Rendering (optionales Feature-Flag), Login-Formulare, Suchmaschinen |
| **S3-kompatibel** | Bucket/Prefix, Listing, ETag/Last-Modified, Metadaten, optionale Prefix-ACL als „public/internal“ | Bucket-Policies als vollständige ACL, Event-Notifications (optional) |
| **Microsoft 365 (read-only)** | SharePoint-Sites/OneDrive-Libraries über Graph, Delta-Queries, Item-Berechtigungen (Vererbung/unique permissions) soweit über Graph verfügbar, `acl_status=partial` bei nicht auflösbaren Fällen | Exchange, Teams, Schreibzugriff, Sensitivity-Label-Auswertung |

**Technische Aufgaben:**

1. **Connector-SDK:** Protokoll (`validate_config`, `healthcheck`, `discover`, `sync`, `fetch`,
   `fetch_acl`, optional `sync_principals`), Kontextobjekte (Secrets, Rate-Limiter, Logger,
   Checkpoint), Contract-Test-Kit.
2. **SMB-Konnektor:** Pfadnormalisierung, Share-/Ordner-Traversierung, Change-Notify-Worker,
   Security-Descriptor-Leser (SIDs → `Principal`-Referenzen mit Status `unresolved`),
   Reconciliation-Scan.
3. **Web-Konnektor:** URL-Frontier mit Allowlist, Redirect-Prüfung, DNS-/IP-Sperren gegen
   private Netze, Content-Type-Erkennung, Hash-/ETag-Vergleich, `robots.txt`-Parser.
4. **S3-Konnektor:** Paginierter Listing, Objekt-Metadaten, Streaming-Download in den
   Objektspeicher, Prefix-Filter, Versions-/Delete-Marker-Behandlung.
5. **M365-Konnektor:** OAuth-App mit minimalen Application Permissions (Sites.Read.All,
   Files.Read.All), Graph-Delta pro Drive/Site, Berechtigungsabruf, Umgang mit 429/Retry-After,
   `acl_status=partial` für nicht auswertbare Freigaben.
6. **Sync-API und Reports:** `POST /sources/{id}/test`, `POST /sources/{id}/sync`,
   `GET /sync-runs/{id}` mit Zählern, Fehlerklassen, ACL-Abdeckung.
7. **Contract-Tests:** Test-Container/Test-Server (Samba, S3-kompatibler Speicher wie SeaweedFS, lokaler HTTP-Server, Graph-Mock)
   für Voll-Sync, Delta, Löschung, ACL, Fehlerfälle, Idempotenz.

**Umsetzungsstand H5.2 (Code-PR):**

- `packages/connector-sdk`: erweitertes Protokoll (`checkpoint`-Events, `skipped`-Events,
  `resolved`-Flag für ACL-Referenzen), `fetchWithRetry` inkl. `Retry-After`, Pfad-Glob-Filter,
  `runConnectorContract`-Contract-Kit und Registry.
- `connectors/smb`: `@marsaud/smb2`-Transport, Pfadnormalisierung, Include-/Exclude-Globs,
  Scan-Delta, SID-basierte ACL-Snapshots (`sid:…`, `resolved: false` ⇒ `partial`). Ohne
  ACL-Provider liefert der Connector fail-closed `partial` mit `entries=[]`.
- `connectors/web`: SSRF-Schutz (IPv4/IPv6, IPv4-gemappte Adressen, Metadaten/Link-Local auch bei
  `allowPrivateNetwork` blockiert), Host-Allowlist, Redirect-Prüfung pro Hop, `robots.txt` mit
  Longest-Match, ETag/Hash-Delta, maxPages/maxDepth/maxBytesPerPage; Löschung nur bei vollständigem,
  fehlerfreiem Crawl; `allowPrivateNetwork` wird in `NODE_ENV=production` abgelehnt.
- `connectors/s3`: AWS SDK v3, paginiertes `ListObjectsV2`, Prefix-Filter, ETag-/Größen-/Zeit-Delta,
  Löschpropagation, Größenlimit, Prefix-ACL (`publicPrefixes` → `everyone`,
  `defaultPrincipalRefs` → internal, sonst `partial`).
- `connectors/m365`: OAuth2 Client Credentials mit Token-Cache, Graph-Delta pro Drive
  (`nextLink`/`deltaLink`), Item-Permissions-Mapping (User/Gruppen/anonym/organisation; nicht
  auflösbare Freigaben ⇒ `partial`), 429-`Retry-After`, Größen-/Typ-Mapping.
- **Drizzle-Persistenz:** Tabellen `sources` und `sync_runs` (Migration `0001`) mit
  `SourceRepository` (Drizzle-Implementierung + In-Memory-Testdouble); Quellen- und
  Sync-Endpunkte in der Control API inkl. Katalog, Verbindungstest, Sync-Report, Cursor,
  Sync-Historie und Löschen.
- **Studio & E2E:** Konnektoren-Tab im Studio; Playwright-E2E prüft den S3-Konnektor gegen echtes
  SeaweedFS sowie den Web-Konnektor gegen die Nginx-Fixture-Seite inklusive `robots.txt`.

**Lieferobjekte:** `packages/connector-sdk`, `connectors/smb`, `connectors/web`,
`connectors/s3`, `connectors/m365`, Contract-Test-Kit, Drizzle-Migration `0001` + Repositories,
API-Endpunkte für Quellen/Sync, Studio-Konnektoren-Tab, E2E-Tests.

**Akzeptanzkriterien:**

- [x] Jeder Baseline-Konnektor besteht die Contract-Tests (vollständig, Delta, Löschung, ACL)
      gegen seine Testumgebung (Web: lokaler HTTP-Server, S3: Fake-Client + echtes SeaweedFS im
      E2E, SMB: Fake-Transport, M365: Mock-Graph inkl. 429-Retry).
- [x] SMB-ACLs werden als `Principal`-Referenzen (`sid:…`) gespeichert; nicht auflösbare SIDs
      führen zu `acl_status=partial` (Dokument nicht abfragbar).
- [x] Web-Crawler blockiert private/link-local/Metadaten-IPs und respektiert Größen- und
      Seitenlimits.
- [ ] M365-Sync läuft mit einem Test-Tenant und dokumentierten App-Berechtigungen.
      **Status:** Mock-Graph-Contract-Tests grün (Token-Cache, Delta-Paginierung, Permissions,
      429-Retry); ein realer Microsoft-365-Test-Tenant mit `Sites.Read.All`/`Files.Read.All`
      steht noch aus (H6.1/Partnerzugang).
- [x] Ein zweiter Sync-Lauf mit unveränderten Daten erzeugt keine neuen Versionen/Chunks
      (Delta-/Unverändert-Tests je Konnektor und Sync-API-Test mit `upsert=0`).

**Abhängigkeiten/Risiken:** M365-Berechtigungssemantik ist komplex (Vererbung, „shared with“,
Gruppen); im MVP werden nicht auswertbare Fälle bewusst fail-closed behandelt. SMB-Tests
benötigen einen Linux-Testcontainer mit Samba; Graph-Tests einen dedizierten Test-Tenant.
Risiko: Rate-Limits/Throttling → Backoff, Synchronisation in Partitionen.

**Umsetzungsstand H5.3 (Code-PR):**

- **Durable Job-Queue:** Drizzle-Migration `0002`/`0003` mit `jobs`, `outbox_events`,
  `documents`, `document_versions`, `chunks` (pgvector `vector(1024)` + generierte
  `search_vector`-Spalte mit GIN-Index), `index_generations`, `pipelines`, `pipeline_versions`
  und `pipeline_runs`; Repository-Funktionen für Enqueue/Claim (`FOR UPDATE SKIP LOCKED`),
  Heartbeat, Complete, Retry/Backoff, Dead-Letter, permanente Fehler, Stale-Requeue,
  Dedupe-Keys und Index-Generations-Pointer. Worker-Loop mit Pools `ingest`, `evaluation`,
  `maintenance`; Control-API-Sync enqueuet Dokument-/ACL-/Delete-Jobs idempotent.
- **Pipeline-Runner:** `packages/pipeline` mit `map/v1`-Kompilierung/Validierung (Schema +
  Semantik/DAG über `@map/domain`), Knoten `parser` (HTML/linkedom, PDF/unpdf, DOCX/mammoth,
  XLSX/SheetJS, CSV/Markdown/Text; Docling/Tika/Tesseract-OCR bleiben optionale Sidecar-Adapter),
  `metadata_enricher` (Sprache DE/EN/FR, Titel, Dokumenttyp, Datums-/Vertrags-/Parteienregeln),
  `chunker` (Struktur/Überschriften, Tokenlimit/Overlap, Tabellen als ganze Blöcke, stabile
  `chunk_id`), `embedder` (Batch über LiteLLM-Gateway, Redis-Cache mit Graceful-Fallback) und
  `index_writer` (transaktionaler Dokument-/Versions-/Chunk-/ACL-/Outbox-Upsert).
- **Idempotenz & Wiederaufnahme:** Deterministischer Content-Hash-Vergleich, ACL-Only-Update ohne
  Re-Embedding, Tombstones mit Chunk-/Vektorlöschung, Outbox-Events, Sichtbarkeits-Timeout mit
  Requeue; Zwischenartefakte werden in H5.3 nicht im Objektspeicher archiviert (Quelle bleibt
  Wahrheit, Retry fetcht/parst idempotent erneut).
- **Pipeline-API:** `/api/v1/workspaces/{ws}/pipelines` (Liste/Anlegen), Versionen anlegen,
  `validate`, `publish` (aktiver Pointer), `runs` (Report aus `pipeline_runs`) und `dry-run`
  (1–5 Dokumente, Chunks mit Seiten-/Abschnittsbezug, Tokens, Metadaten, Warnungen, Fehlerklasse,
  keine Index-Schreibwirkung); CLI `bun run pipeline:dry-run -- --file <pfad>`.
- **Tests & E2E:** Golden-Files (HTML/CSV/XLSX/DOCX/PDF), Parser-/Chunker-/Cache-/CLI-Tests;
  Playwright-E2E (13 Tests) prüft Queue-Mechanik gegen echtes PostgreSQL, Parser-Fehlerklasse im
  Report/Dead-Letter, Stale-Job-Recovery ohne Duplikate, S3-/Web-Ingestion ≤ 60 s inklusive
  Löschpropagation und FTS-Treffer (`tsvector`), Publish → aktive Pipeline-Runs sowie Dry-Run.

## H5.3 – Ingestion- & Pipeline-Runner

**Ziel:** Änderungen aus Quellen zuverlässig, wiederaufnehmbar und idempotent durch die
Pipeline (Parsing → Anreicherung → Chunking → Embedding → Indexierung) führen.

**Umfang:**

1. **Durable Job-Queue (ADR-011):** PostgreSQL-Tabellen `job` und `outbox_event`; Worker-Loop
   mit `FOR UPDATE SKIP LOCKED`, Heartbeats, Sichtbarkeits-Timeout, Retry/Backoff, Dead-Letter,
   Dedupe-Keys; Queue-Pools `ingest`, `evaluation`, `maintenance`.
2. **Pipeline-Spec & Validierung:** JSON-Schema für `map/v1`, Zod-Modelle, Validierungsstufen
   (Schema, Semantik, Kompatibilität, Policy), Versionierung/Veröffentlichung als Grundlage für
   H5.5.
3. **Knoten:**
   - `parser`: Docling-Adapter (PDF, DOCX, HTML, XLSX-Basis), Tika-Adapter (Formatbreite),
     optional Tesseract-OCR; normalisiertes Dokument mit Seiten/Blöcken/Tabellen.
   - `metadata_enricher`: Spracherkennung (DE/EN/FR), Titel, Dokumenttyp, Datums-, Vertrags-/
     Parteien-Extraktion (regelbasiert).
   - `chunker`: struktur-/überschreibungsbasiert, Tokenlimits, Overlap, Tabellen als ganze
     Blöcke, stabile `chunk_id`.
   - `embedder`: Batch-Aufrufe an das Gateway, Embedding-Cache in Redis, Fehlerbehandlung.
   - `index_writer`: pgvector-Upsert + tsvector-Update + Chunks/ACL-Metadaten in PostgreSQL,
     Outbox für Reconciliation.
4. **Dry-Run:** 3–5 Dokumente durch die Pipeline in einer Sandbox, Vorschau von Chunks,
   Metadaten, Tokenverbrauch und Parser-Warnungen; keine Schreibwirkung auf den produktiven Index.
5. **Idempotenz und Wiederaufnahme:** Deterministische Chunk-IDs, Zwischenartefakte im
   Objektspeicher, Versionsvergleich, Tombstones, Dedupe über Outbox.
6. **Index-Generationen:** `index_generation`-Spalte und aktiver Pointer; Grundlage für
   Rollback/Reindex.

**Lieferobjekte:** `packages/pipeline`, `apps/worker`, Migrationen für Jobs/Outbox/Chunks,
Pipeline-API (`/pipelines`, Versionen, validate, publish, runs), Parser-/Chunker-Tests mit
Golden-Files.

**Akzeptanzkriterien:**

- [x] Ein Web-/SMB-Dokument durchläuft die Pipeline in ≤ 60 s (5-seitiges PDF, Referenzumgebung)
      und ist danach abfragbar. **Status:** Web-/S3-Ingestion im E2E inklusive Zeitbudget ≤ 60 s
      und `tsvector`-Abfrage verifiziert; PDF-Golden-File geparst; ein 5-seitiger Referenz-PDF-
      Benchmark auf Referenzhardware steht noch aus (H5.4/H5.5).
- [x] Ein erneuter Lauf für unveränderte Dokumente erzeugt keine neuen Chunks/Vektoren
      (Content-Hash-/ACL-Vergleich, Embedding-Cache, E2E Delta-/Restart-Test).
- [x] Abbruch mitten im Lauf + Neustart verliert keine Dokumente und erzeugt keine Duplikate
      (Sichtbarkeits-Timeout/Stale-Requeue, Heartbeats, deterministische Chunk-IDs, E2E-Test).
- [x] Löschung in der Quelle entfernt Chunks/Vektoren innerhalb des Freshness-Ziels
      (Tombstone + transaktionale Chunk-Löschung, S3-Delta-E2E).
- [x] Dry-Run zeigt Chunks mit Seiten-/Abschnittsbezug und Tokenzahl in der API/CLI
      (API-Endpunkt inkl. Parser-Fehlerfall, CLI `pipeline:dry-run`, Unit-/E2E-Tests).
- [x] Parser-Fehler eines Dokuments stoppen den Lauf nicht; Fehlerklasse und Report sind korrekt
      (`pipeline_runs.error_class=parser_error`, permanenter Dead-Letter-Job, übrige Dokumente
      werden indexiert).

**Abhängigkeiten/Risiken:** Docling/Tika-Ressourcenbedarf (RAM/CPU) → Worker-Limits und
Batch-Steuerung. Risiko: uneinheitliche PDF-Qualität → Golden-Files und Parsing-Metriken aus
H2.3; OCR standardmäßig nur bei Bedarf. Embedding-Modellwahl wird in H5.4 evaluiert, muss aber
bereits hier konfigurierbar sein.

**Umsetzungsstand H5.4 (Code-PR):**

- **Index-Adapter `baseline-pg`:** `PgVectorIndexAdapter` in `packages/index-adapters` mit
  pgvector-HNSW-Index (`vector_cosine_ops`, Migration `0004`), `tsvector`-GIN-Volltextsuche
  (`plainto_tsquery`), Pflichtfiltern in SQL (`tenant_id`, aktive Generation, `acl_status='valid'`,
  `allowed_principals && principal_set`, `NOT denied_principals && principal_set`, aktive
  Dokumente) und optionalen Filtern (`source_ids`, `languages`, `doc_types`, `modified_after`);
  Upsert/Delete-Operationen und In-Memory-Referenz für Tests.
- **Hybrid-Retrieval:** Dense Top-50 + Lexical Top-50, RRF-Fusion (k=60), Reranking der Top-30
  über das Gateway (`mock-rerank` via LiteLLM-Infinity-Provider) mit RRF-Fallback bei Fehler,
  Tokenbudget/Top-8-Auswahl, Query-Embedding- und Rerank-Cache.
- **Query-API:** Service-Token-Auth (HS256-JWT mit `sub`, `tid`, `groups`, `roles` inkl.
  `query:read`), Tenant-Bindung und `X-Workspace-Id`-Prüfung, `cited`/`strict`/`extractive`,
  Zitationsvalidierung (`blocked`/`citation_validation_failed`), Verweigerung
  (`insufficient_evidence`), SSE (`status` → `citations` vor erstem `token` → `done`, kein Token
  bei Verweigerung), Query-Log (`query_log`, ohne Rohinhalte) und Feedback (`feedback`, nur eigene
  Queries; Cross-Tenant/-User → 404).
- **Evaluation:** G1-Baseline-Dataset (`g1-baseline.jsonl`) mit deterministischem Judge v1
  (Token-Overlap für Faithfulness/Citation Precision, p95-Latenz-Gate), G4-ACL-Suite mit 33
  Szenarien (überlappende Gruppen, Deny-Wins, Partial-ACL, Cross-Tenant), CI-Gates `eval:g1`,
  `eval:acl`, Leaky-Fixture. Report-Weise wird der Judge v1 als nicht mit LLM/Mensch kalibrierte
  Baseline gekennzeichnet.
- **E2E (17 Tests):** S3-Ingestion mit ACLs → Query mit Zitaten/Seitenbezug/Score, Query-Log,
  Cache-Hits, Extraktiv-Modus, ACL-Trennung alice/bob bei identischer Frage, öffentliche Quelle,
  Filter, unbeanntwortbare Frage, SSE-Reihenfolge, Cross-Tenant-403/404, Feedback-Persistenz und
  -Isolation.
- **Grenzen (bewusst offen):** Produktive Modellrouten sind weiterhin deterministische Mocks;
  die Auswahl realer Embedding-/Reranking-/LLM-Kandidaten auf Referenzhardware sowie ein
  LLM-/menschlich kalibrierter Judge stehen in H5.5 aus. Der G1-Report ist ein reproduzierbarer
  Fixture-Baseline-Report (kein Benchmark-Nachweis). OIDC-Login im Studio und Presidio-PII-Guard
  folgen in H5.5/H6.

## H5.4 – Hybrid-Index & Query-API mit Quellenangaben und ACL-Filter

**Ziel:** Die Kernfunktion des Produkts: berechtigungskonforme, hybride, mehrsprachige Suche mit
Quellenangaben und belastbarer Verweigerung – messbar über den G1-Evaluationsreport.

**Umfang:**

1. **Index-Adapter `baseline-pg`:**
   - pgvector-HNSW-Index (Dimension/Modell aus Indexprofil), Vektor-Upsert, Delete.
   - PostgreSQL-Volltextsuche (`tsvector`, sprachspezifische Konfiguration, GIN-Index) als
     BM25-ähnlicher lexikalischer Kanal.
   - Pflichtfilter: `tenant_id`, `acl_status='valid'`, `allowed_principals && principal_set`,
     `NOT denied_principals && principal_set`, `index_generation`, optionale Filter
     (Quelle, Sprache, Dokumenttyp, Zeitraum).
2. **ACL-Auflösung im MVP:** Principals werden aus den Quell-ACLs (SMB-SIDs, Graph-IDs) als
   Referenzen gespeichert; der eingeloggte Nutzer wird über OIDC (`sub`/E-Mail) auf einen
   internen Principal abgebildet. Nicht zuordenbare Nutzer/Principals → kein Zugriff
   (Fail-Closed). Gruppenauflösung über AD/Entra folgt in H6.2; bis dahin werden direkte
   Benutzer-ACLs und explizit konfigurierte Testgruppen unterstützt.
3. **Hybrid-Retrieval:** Dense Top-50 + Lexical Top-50, RRF-Fusion (k=60), Cross-Encoder-
   Reranking der Top-30 (lokales Modell über Gateway, Fallback RRF), Token-Budget-Auswahl
   für den Kontext (Top 8).
4. **Query-API (`/api/v1/query`):**
   - Request/Response gemäß H4.6, `answer_mode` (`cited`/`strict`/`extractive`), Filter,
     `stream` (SSE mit `status`, `citations`, `token`, `done`).
   - Auth: OIDC-JWT oder Service-Token; Rollenprüfung `query:read`; Tenant-Bindung.
   - Zitationsvalidierung: Marker ↔ übergebene Chunks; ungültige Zitate → Verweigerung.
   - Verweigerung bei fehlender Evidenz (`insufficient_evidence`), Policy-Block (`blocked`).
   - Query-Log (Metadaten), Feedback-Endpunkt, `trace_id` in Antworten.
5. **Antwortgenerierung:** Prompt-Template mit Rollen-Trennung (System/Kontext/Frage),
   Zitationspflicht, Verweigerungsregel; LLM über Gateway (lokale/EU-Route).
6. **Reranking-/Embedding-Auswahl:** Vergleich von 2–3 Kandidatenmodellen auf G1-Baseline,
   Auswahl nach Qualität/Latenz/Lizenz; Ergebnis im Eval-Report dokumentieren.
7. **G1-Evaluation:** G0/G1/G4-Sets auf der Testinstanz, Judge-Kalibrierung, Report mit
   Gate-Entscheidung; ACL-Tests als Pflicht-CI-Job.

**Lieferobjekte:** `packages/index-adapters/pgvector`, `apps/query-api`, Query-Prompt-Templates,
G1-Report, ACL-Test-Suite (mind. 25 Szenarien mit überlappenden Rechten/Deny-Fällen).

**Akzeptanzkriterien:**

- [x] G1-Report erfüllt: ACL-Leak = 0, Recall@10 ≥ 0,85, Faithfulness ≥ 0,90,
      Citation Precision ≥ 0,95, p95-Latenz ≤ 8 s (Referenzhardware). **Status:** reproduzierbarer
      Fixture-Baseline-Report mit Judge v1 (Token-Overlap) besteht alle Gates (`eval:g1`);
      p95-Latenz im E2E-Stack < 8 s gemessen; echte Modellkandidaten/Referenzhardware und
      LLM-/menschlich kalibrierter Judge sind als H5.5-Abnahme offen.
- [x] Zwei Testnutzer mit unterschiedlichen Rechten erhalten bei identischer Frage nur
      unterschiedliche Inhalte, wenn die Rechte es erfordern; kein ACL-Leak (Unit-, 33-Szenarien-
      ACL-Suite und E2E alice/bob; Deny-Wins/Partial/Cross-Tenant fail-closed).
- [x] Unbeanntwortbare Fragen führen zu `insufficient_evidence` ohne erfundene Antwort
      (Engagement-Gate, Unit-/Eval-/E2E-Tests).
- [x] Jede generative Antwort enthält gültige Zitate mit Dokument, Seite/Abschnitt
      (Zitationsvalidierung gegen übergebene Chunks; ungültige/fehlende Marker → `blocked`).
- [x] SSE-Streaming liefert Zitate vor dem ersten Token und schließt mit `done` ab
      (Unit- und E2E-Test; bei Verweigerung kein `token`-Event).
- [x] Cross-Tenant-Zugriffe werden mit 403/404 abgewiesen (Workspace-Header-Konflikt → 403,
      Feedback/Query-Log fremder Mandanten → 404, Mandantenfilter in jeder Indexabfrage).

**Abhängigkeiten/Risiken:** Qualität hängt stark von Chunking/Parser (H5.3) und Modellwahl ab;
Puffer für einen Iterationszyklus einplanen. Risiko: lokale LLM-Qualität reicht nicht für G1 →
EU-gehostete Route als Option dokumentieren, Default bleibt souverän. Reranker-Latenz auf CPU
kann p95-Ziel gefährden → GPU-/Batch-Profil oder kleineres Modell evaluieren.

**Umsetzungsstand H5.5 (Code-PR):**

- **Admin-Studio (`apps/web`):** Login per Service-Token (Dev/Referenz) und optionalem OIDC
  Authorization Code + PKCE; Workspace-Auswahl; Quellen-Assistent (Konnektor/Config/Test/Sync/
  ACL-Abdeckung/Historie); Pipeline-Ansicht (Versionen, Validierung, Publish, Runs, Dry-Run);
  Query-Playground (Antwort, Zitate, Quellensprung, Feedback); G1-Report-Ansicht;
  Mitglieder-/Rollen-Basisverwaltung.
- **Control API:** `GET/POST/DELETE …/members` (Drizzle-Tabelle `workspace_members`, Migration
  `0005`) und `GET /api/v1/evaluations/g1` (deterministischer G1-Baseline-Report inkl.
  Modellkandidaten).
- **Referenz-Deployment:** Compose-Profile `minimal`/`core`/`local-ai`/`tls` inkl. optionalem
  Caddy-TLS-Reverse-Proxy und vLLM/TEI-Services mit LiteLLM-Routen `local-chat`/`local-embed`/
  `local-rerank`; `make up` nutzt `--profile core`; `.env.example` und Quickstart-Doku aktualisiert.
- **Betriebswerkzeuge:** `doctor` (Runtime, Docker, Compose-Konfiguration, Speicher, Services,
  DB-Migrationen, Secret-Hygiene, TLS), `ops:backup`/`ops:restore` (pg_dump custom + SHA-256-
  Manifest, Restore mit Bestätigungspflicht und automatisiertem Test in temporäre DB), `seed:demo`
  (Workspace/Quelle/Pipeline/Demo-Token), `release:sbom` (CycloneDX 1.5) und `CHANGELOG.md`.
- **E2E (20 Tests):** Admin-Studio-Flows UJ-01–UJ-03 inkl. Dry-Run, Playground-Zitat/Feedback,
  G1-Report und Mitglieder; `doctor`, Backup/Restore-Test, Demo-Seed; bestehende H5.1–H5.4-Suiten
  bleiben grün.
- **Offen (Betriebsaufgaben):** Frische-VM-Installationsprotokoll, Usability-Test mit 3–5 Personen,
  reale Modellmessungen/LLM-Judge auf Referenzhardware, OIDC-Test gegen realen IdP, Release-Tag
  `v0.1.0` nach Abschluss dieser Punkte; Control-API-Auth-Härtung. Siehe
  `docs/betrieb/07-mvp-abnahmebericht.md`.

## H5.5 – Admin-Studio (Minimum), Referenz-Deployment & MVP-Abnahme

**Ziel:** Den MVP für Admins und Pilotkunden benutzbar machen, reproduzierbar ausrollen und
formal abnehmen (Gate G1) – inklusive Release `v0.1.0`.

**Umfang:**

1. **Admin-Studio (Minimum, React/TypeScript, shadcn/ui, TanStack Query, Zustand):**
   - Login über OIDC, Workspace-Übersicht mit Status/Warnungen.
   - Quellen-Assistent: Konnektor wählen, Konfiguration, Verbindungstest, Sync starten,
     Fortschritt/Fehler/ACL-Abdeckung sehen.
   - Pipeline-Ansicht: Versionen, Validierung, Veröffentlichen, Lauf-Historie; YAML-Ansicht
     und Formular für die Baseline-Knoten; Dry-Run-Vorschau.
   - Query-Playground mit Zitaten, Quellensprung (soweit berechtigt) und Feedback.
   - Evaluations-Report-Ansicht (G1), Benutzer-/Rollen-Basisverwaltung.
2. **Referenz-Deployment (`deploy/compose`):**
   - `docker-compose.yml` mit Profilen `minimal`/`core`/`local-ai`, `.env.example`,
     Healthchecks, Volumes, Reverse Proxy (Caddy/Traefik) mit TLS.
   - `doctor`-CLI/Befehl: prüft Ressourcen, Ports, TLS, DB-Migrationen, Erreichbarkeit.
   - Backup-/Restore-Skripte und dokumentierter Restore-Test.
   - Seed-/Demo-Daten und „Erste Schritte“-Anleitung (Quickstart).
3. **Lokale KI-Option:** Compose-Profil `local-ai` mit vLLM/TEI (Embedding/Rerank/LLM) und
   dokumentierten Mindestanforderungen; alternativ EU-Modellroute per Policy.
4. **MVP-Abnahme (Gate G1):**
   - Abnahmebericht mit UJ-01–UJ-05, G1-Eval-Report, Lasttest (25 parallele Queries),
     Restore-Test, Sicherheits-Smoke (ACL-/Cross-Tenant-Tests), Installationsprotokoll
     (frische VM, Zeitmessung).
   - Usability-Kurztest mit 3–5 Personen (Admin + Fachbereich), Erkenntnisse dokumentiert.
   - Offene Findings klassifiziert (Blocker/Should/Must-fix) und entschieden.
5. **Release `v0.1.0`:**
   - Git-Tag, Changelog, SBOM, Container-Images (amd64, optional arm64), signierte Hashes,
     Apache-2.0-Kern, Doku-Update mit Quickstart und Betriebshinweisen.

**Lieferobjekte:** `apps/studio`, `deploy/compose`, `doctor`, Backup-/Restore-Skripte,
Quickstart-Doku, Abnahmebericht G1, Release `v0.1.0`.

**Akzeptanzkriterien:**

- [x] Admin kann ohne CLI eine Quelle anbinden, Pipeline veröffentlichen und eine Frage mit
      Zitaten im Playground stellen (UJ-01 bis UJ-03) – E2E `admin.spec.ts`.
- [ ] Installation auf frischer VM nach Quickstart in ≤ 1 Arbeitstag lauffähig.
      **Status:** Quickstart, Compose-Profile, `seed:demo` und `doctor` vorhanden; frisches
      VM-Installationsprotokoll als Betriebsaufgabe offen.
- [x] Backup/Restore-Test erfolgreich; Daten und ACLs nach Restore konsistent – `ops:backup`/
      `ops:restore` + automatisierter Restore-Test in temporäre DB (Kerntabellen/Chunks/ACLs);
      vollständiger Daten-/ACL-Vergleich auf Referenzinstanz bleibt Teil der Abnahme.
- [ ] Abnahmebericht G1 liegt vor; alle harten Gates erfüllt oder dokumentiert eskaliert.
      **Status:** Baseline-Abnahmebericht (`docs/betrieb/07-mvp-abnahmebericht.md`) mit
      reproduzierbarem G1-Fixture-Report (Judge v1) und offenen Betriebsaufgaben liegt vor;
      reale Modell-/Referenzhardware-Abnahme und Usability-Test stehen aus.
- [ ] Release `v0.1.0` ist erstellt und von außen installierbar.
      **Status:** `CHANGELOG.md` und SBOM-Skript vorbereitet; Tag/Publikation erst nach den
      offenen Abnahmepunkten.

**Abhängigkeiten/Risiken:** H5.5 bündelt die Ergebnisse aus H5.1–H5.4; UI-Umfang muss streng
auf die Journeys begrenzt bleiben. Risiko: Letzte Wochen werden durch UI-Politur und
Dokumentation unterschätzt → Puffer und klare „Nice-to-have“-Liste für H6. GPU-Verfügbarkeit
für Tests lokaler Modelle frühzeitig klären.

## MVP-Abnahmecheckliste (Gate G1)

| Prüfpunkt | Nachweis | Status |
| --- | --- | --- |
| Vier Baseline-Konnektoren funktionieren | Contract-Test-Bericht | [ ] |
| Pipeline versioniert, validiert, wiederaufnehmbar | Integrationstests, Demo | [ ] |
| Hybrid-Retrieval + Reranking + Zitate | G1-Report | [ ] |
| ACL-Leak = 0, Cross-Tenant-Tests grün | ACL-Test-Suite, CI-Job | [ ] |
| G1-Schwellenwerte erreicht | G1-Report mit Gate-Entscheidung | [ ] |
| NFR-Basisprüfungen (Latenz, Durchsatz, Restore) | Lasttest-/Restore-Protokoll | [ ] |
| Studio-Journeys UJ-01–UJ-05 | Abnahmebericht | [ ] |
| Compose-Installation auf frischer VM | Installationsprotokoll | [ ] |
| Release v0.1.0 inkl. SBOM/Changelog | Git-Tag, Release-Artefakte | [ ] |

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H2 – Discovery & Validierung](./03-h2-discovery-und-validierung.md)
- [H3 – Produktarchitektur & UX-Konzept](./04-h3-produktarchitektur-und-ux.md)
- [H4 – Technische Architektur & ADRs](./05-h4-technische-architektur.md)
- [H6 – Enterprise-Konnektoren & Governance](./07-h6-enterprise-und-governance.md)
- [H7 – Self-Hosting, Betrieb & Compliance](./08-h7-betrieb-und-compliance.md)
- [Architekturentscheidungen](../technische-architektur/10-architekturentscheidungen.md)
- [Nicht-funktionale Anforderungen](../produktarchitektur/06-nfr-und-qualitaetsziele.md)
- [User Journeys](../produktarchitektur/04-user-journeys.md)
- [Evaluationsframework](../validierung/03-evaluationsframework.md)
