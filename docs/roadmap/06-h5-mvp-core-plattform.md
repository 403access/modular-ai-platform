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
| **Status** | Abgeschlossen (Dokumentations-PR H5) |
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
| **H5.1** | Engineering-Baseline, Repo-Struktur & CI/CD-Gates | Monorepo-Gerüst, Qualitätsgates, Test-Baseline, Eval-Runner E0, SDK-Skelett | CI prüft Lint/Typecheck/Tests/Lizenzen; lokale Dev-Umgebung startet per Compose; G0/G4-Smoke-Eval läuft. | 5 PT | Abgeschlossen |
| **H5.2** | Connector-SDK & Baseline-Konnektoren | Connector-SDK, SMB-, Web-, S3- und M365-read-only-Konnektoren, Contract-Tests | Jeder Konnektor besteht Contract-Tests inkl. Delta, Löschung, ACL-Snapshot; Sync-Report in der API. | 15 PT | Abgeschlossen |
| **H5.3** | Ingestion- & Pipeline-Runner | Job-Queue/Worker, Parser-/Chunker-/Enricher-/Embedder-/Index-Writer-Knoten, Dry-Run | Dokument fließt idempotent durch Pipeline; Re-Run erzeugt keine Duplikate; Chunks mit Seitenbezug. | 15 PT | Abgeschlossen |
| **H5.4** | Hybrid-Index & Query-API mit Quellenangaben und ACL-Filter | pgvector/FTS-Adapter, Hybrid-Retrieval, Reranking, Query-API, Zitationsvalidierung, Verweigerung | ACL-Leak = 0; G1-Metriken erreicht; API-Vertrag inkl. SSE und Fehlerfällen implementiert. | 15 PT | Abgeschlossen |
| **H5.5** | Admin-Studio (Minimum), Referenz-Deployment & MVP-Abnahme | Studio-Basis, Compose-Referenz, `doctor`, Backup/Restore, Abnahmebericht, Release v0.1.0 | UJ-01–UJ-05 bestanden; Installation ≤ 1 Tag; Abnahmebericht G1; Release veröffentlicht. | 10 PT | Abgeschlossen |

**Gesamtaufwand (Richtwert):** ca. 60 Personentage Entwicklung + 10 PT Dokumentation/Abnahme.
Bei einem Kernteam von 2–3 Entwickler:innen entspricht das dem 16-Wochen-Fenster.

## H5.1 – Engineering-Baseline, Repo-Struktur & CI/CD-Gates

**Ziel:** Ein belastbares Entwicklungsfundament schaffen, auf dem alle weiteren MVP-Sub-Tasks
ohne Reibungsverluste aufbauen können.

**Umfang:**

- **Monorepo-Struktur** (Vorschlag):
  ```text
  apps/
    control-api/        FastAPI Control Plane
    query-api/          FastAPI Query Plane
    worker/             Ingestion-/Eval-/Maintenance-Worker
    studio/             React/TypeScript SPA
  packages/
    core/               Domänenmodelle, Config, Policy, Fehler
    connector-sdk/      Connector-Protokoll, Contract-Test-Kit
    pipeline/           Spec-Schema, Knoten-Registry, Runner
    index-adapters/     pgvector/FTS, Qdrant, OpenSearch
    gateway-client/     Typisierter LiteLLM-Client
    eval-harness/       Goldset-Loader, Metriken, Reports
  deploy/
    compose/            Referenz-Compose + .env.example
    helm/               Helm-Chart (Start in H5.5/H7)
  docs/                 Docusaurus (dieses Repository)
  ```
- **Werkzeuge:** Python 3.12 mit `uv` (oder pip-tools) und `ruff`/`mypy`/`pytest`; Frontend mit
  Vite, ESLint, Vitest; `pre-commit`-Hooks.
- **CI-Gates (GitHub Actions):**
  - Lint, Typecheck, Unit- und Integrationstests (mit PostgreSQL/pgvector-Service),
  - OpenAPI-Schema-Validierung, Migrationscheck (Alembic upgrade/downgrade),
  - Secret-Scan, Dependency-/Container-Scan, Lizenz-Gate (AGPL im Kern verboten),
  - Docusaurus-Build (bestehender Workflow),
  - Eval-Smoke (G0/G4-Minimalkorpus) als Pflichtjob.
- **Test-Baseline:** Unit-Tests für Kernlogik, Integrationstests gegen echte Container
  (Testcontainers), Contract-Test-Kit für Konnektoren, ACL-Testgerüst.
- **Lokale Entwicklung:** `make dev`/`docker compose -f deploy/compose/docker-compose.dev.yml up`
  startet Postgres/pgvector, Redis, MinIO, LiteLLM (Mock/Testmodell), Control-/Query-API, Worker.
- **Eval-Runner E0:** CLI (`map-eval run --suite g0-smoke`), JSONL-Loader, minimale Metriken
  (Recall@k, Citation Presence, ACL-Leak), JSON/Markdown-Report.
- **Lizenz/Beitrag:** Apache-2.0-Lizenzdatei, SPDX-Header, `CONTRIBUTING.md`, DCO-Check im CI,
  `SECURITY.md`.

**Lieferobjekte:** Repo-Gerüst, CI-Workflows, Dev-Compose, `packages/eval-harness` (E0),
`CONTRIBUTING.md`, `SECURITY.md`, Lizenzdatei.

**Akzeptanzkriterien:**

- [ ] Frischer Clone startet die Dev-Umgebung mit einem Befehl; Healthchecks aller Dienste grün.
- [ ] CI blockiert Merges bei Lint-/Test-/Lizenz-/Secret-Fehlern.
- [ ] Eval-Smoke-Lauf erzeugt Report und schlägt bei simuliertem ACL-Leak fehl.
- [ ] Alembic-Migrationen laufen vorwärts und rückwärts.

**Abhängigkeiten/Risiken:** ADR-011 (PostgreSQL-Queue) und ADR-002 (Python-Stack) werden hier
erstmals praktisch validiert. Risiko: Zu viele CI-Gates verlangsamen die frühe Iteration →
Pflicht-Gates schlank halten (< 10 min), erweiterte Scans nächtlich.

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
7. **Contract-Tests:** Test-Container/Test-Server (Samba, MinIO, lokaler HTTP-Server, Graph-Mock)
   für Voll-Sync, Delta, Löschung, ACL, Fehlerfälle, Idempotenz.

**Lieferobjekte:** `packages/connector-sdk`, `connectors/smb`, `connectors/web`,
`connectors/s3`, `connectors/m365`, Contract-Test-Suite, API-Endpunkte für Quellen/Sync.

**Akzeptanzkriterien:**

- [ ] Jeder Baseline-Konnektor besteht die Contract-Tests (vollständig, Delta, Löschung, ACL).
- [ ] SMB-ACLs werden als `Principal`-Referenzen gespeichert; nicht auflösbare SIDs führen zu
      `acl_status=partial` (Dokument nicht abfragbar).
- [ ] Web-Crawler blockiert private/link-local/Metadaten-IPs und respektiert Größenlimits.
- [ ] M365-Sync läuft mit einem Test-Tenant und dokumentierten App-Berechtigungen.
- [ ] Ein zweiter Sync-Lauf mit unveränderten Daten erzeugt keine neuen Versionen/Chunks.

**Abhängigkeiten/Risiken:** M365-Berechtigungssemantik ist komplex (Vererbung, „shared with“,
Gruppen); im MVP werden nicht auswertbare Fälle bewusst fail-closed behandelt. SMB-Tests
benötigen einen Linux-Testcontainer mit Samba; Graph-Tests einen dedizierten Test-Tenant.
Risiko: Rate-Limits/Throttling → Backoff, Synchronisation in Partitionen.

## H5.3 – Ingestion- & Pipeline-Runner

**Ziel:** Änderungen aus Quellen zuverlässig, wiederaufnehmbar und idempotent durch die
Pipeline (Parsing → Anreicherung → Chunking → Embedding → Indexierung) führen.

**Umfang:**

1. **Durable Job-Queue (ADR-011):** PostgreSQL-Tabellen `job` und `outbox_event`; Worker-Loop
   mit `FOR UPDATE SKIP LOCKED`, Heartbeats, Sichtbarkeits-Timeout, Retry/Backoff, Dead-Letter,
   Dedupe-Keys; Queue-Pools `ingest`, `evaluation`, `maintenance`.
2. **Pipeline-Spec & Validierung:** JSON-Schema für `map/v1`, Pydantic-Modelle, Validierungsstufen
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

- [ ] Ein Web-/SMB-Dokument durchläuft die Pipeline in ≤ 60 s (5-seitiges PDF, Referenzumgebung)
      und ist danach abfragbar.
- [ ] Ein erneuter Lauf für unveränderte Dokumente erzeugt keine neuen Chunks/Vektoren.
- [ ] Abbruch mitten im Lauf + Neustart verliert keine Dokumente und erzeugt keine Duplikate.
- [ ] Löschung in der Quelle entfernt Chunks/Vektoren innerhalb des Freshness-Ziels.
- [ ] Dry-Run zeigt Chunks mit Seiten-/Abschnittsbezug und Tokenzahl in der API/CLI.
- [ ] Parser-Fehler eines Dokuments stoppen den Lauf nicht; Fehlerklasse und Report sind korrekt.

**Abhängigkeiten/Risiken:** Docling/Tika-Ressourcenbedarf (RAM/CPU) → Worker-Limits und
Batch-Steuerung. Risiko: uneinheitliche PDF-Qualität → Golden-Files und Parsing-Metriken aus
H2.3; OCR standardmäßig nur bei Bedarf. Embedding-Modellwahl wird in H5.4 evaluiert, muss aber
bereits hier konfigurierbar sein.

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

- [ ] G1-Report erfüllt: ACL-Leak = 0, Recall@10 ≥ 0,85, Faithfulness ≥ 0,90,
      Citation Precision ≥ 0,95, p95-Latenz ≤ 8 s (Referenzhardware).
- [ ] Zwei Testnutzer mit unterschiedlichen Rechten erhalten bei identischer Frage nur
      unterschiedliche Inhalte, wenn die Rechte es erfordern; kein ACL-Leak.
- [ ] Unbeanntwortbare Fragen führen zu `insufficient_evidence` ohne erfundene Antwort.
- [ ] Jede generative Antwort enthält gültige Zitate mit Dokument, Seite/Abschnitt.
- [ ] SSE-Streaming liefert Zitate vor dem ersten Token und schließt mit `done` ab.
- [ ] Cross-Tenant-Zugriffe werden mit 403/404 abgewiesen.

**Abhängigkeiten/Risiken:** Qualität hängt stark von Chunking/Parser (H5.3) und Modellwahl ab;
Puffer für einen Iterationszyklus einplanen. Risiko: lokale LLM-Qualität reicht nicht für G1 →
EU-gehostete Route als Option dokumentieren, Default bleibt souverän. Reranker-Latenz auf CPU
kann p95-Ziel gefährden → GPU-/Batch-Profil oder kleineres Modell evaluieren.

## H5.5 – Admin-Studio (Minimum), Referenz-Deployment & MVP-Abnahme

**Ziel:** Den MVP für Admins und Pilotkunden benutzbar machen, reproduzierbar ausrollen und
formal abnehmen (Gate G1) – inklusive Release `v0.1.0`.

**Umfang:**

1. **Admin-Studio (Minimum, React/TypeScript):**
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

- [ ] Admin kann ohne CLI eine Quelle anbinden, Pipeline veröffentlichen und eine Frage mit
      Zitaten im Playground stellen (UJ-01 bis UJ-03).
- [ ] Installation auf frischer VM nach Quickstart in ≤ 1 Arbeitstag lauffähig.
- [ ] Backup/Restore-Test erfolgreich; Daten und ACLs nach Restore konsistent.
- [ ] Abnahmebericht G1 liegt vor; alle harten Gates erfüllt oder dokumentiert eskaliert.
- [ ] Release `v0.1.0` ist erstellt und von außen installierbar.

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
