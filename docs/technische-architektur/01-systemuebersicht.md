---
title: Systemübersicht & Systemkontext
sidebar_label: Systemübersicht
sidebar_position: 1
slug: /technische-architektur/systemuebersicht
description: Systemkontext, Container, Technologie-Stack, Datenflüsse und Vertrauenszonen der Modular AI Platform.
---

# Systemübersicht & Systemkontext

Dieses Dokument ist das Lieferobjekt von **H4.1**. Es zeigt, aus welchen Komponenten die
Modular AI Platform besteht, wie sie mit Nutzern und Quellsystemen interagiert und wo
Vertrauensgrenzen liegen. Die Details der einzelnen Schichten folgen in den Dokumenten H4.2
bis H4.7.

## 1. Architekturprinzipien

1. **Modularer Monolith + Worker:** Control Plane und Query API sind getrennte
   TypeScript-Dienste auf Bun (Hono), teilen aber Codebasis und Datenbank; Ingestion/Eval
   laufen asynchron in Workern. Das hält das Self-Hosting einfach und erlaubt spätere
   horizontale Skalierung (ADR-001, ADR-016).
2. **Deklarative Konfiguration:** Quellen, Pipelines, Policies und Indexprofile sind
   versionierte Daten – keine versteckten Dateien oder manuellen Serverzustände.
3. **Database-per-Installation, Tenant-ID überall:** PostgreSQL ist das System of Record;
   jede mandantenbezogene Zeile trägt `tenant_id` und wird zusätzlich durch RLS geschützt.
4. **Ports-and-Adapters:** Konnektoren, Parser, Index-Backends und Modellrouten sind austauschbare
   Adapter hinter stabilen Schnittstellen.
5. **Sicherer Standard:** Externe Verbindungen nur über Allowlist, TLS überall, Secrets nie im
   Klartext, ACLs serverseitig und fail-closed.
6. **Beobachtbarkeit ohne Inhaltsleck:** Traces/Metriken sind reich an Metadaten, aber arm an
   sensiblen Inhalten; Telemetrie ist standardmäßig lokal und opt-in für Export.

## 2. Systemkontext

```mermaid
flowchart TB
    subgraph People["Nutzer:innen"]
        Admin["Admin / Pipeline-Builder"]
        User["Endnutzer:in"]
        Auditor["Auditor / Datenschutz"]
    end

    subgraph Platform["Modular AI Platform (selbst betrieben / EU-Cloud)"]
        UI["Admin Studio & Query-UI"]
        API["Control API, Query API, Worker, Gateway"]
    end

    subgraph External["Externe Systeme"]
        Sources["Quellsysteme<br/>M365 · SMB/CIFS · NFS · WebDAV · S3 · Web · DocuWare"]
        IdP["Identity Provider<br/>Keycloak · Entra ID · Authentik"]
        Models["Modellrouten<br/>lokal (vLLM/Ollama/TEI) oder EU-Cloud (z. B. Vertex AI EU)"]
        Obs["Monitoring / SIEM<br/>Prometheus · Grafana · Loki · OTel"]
    end

    Admin --> UI
    User --> UI
    Auditor --> UI
    UI --> API
    API --> Sources
    API --> IdP
    API --> Models
    API --> Obs
```

**Externe Schnittstellen:**

| Schnittstelle | Richtung | Protokoll | Daten |
| --- | --- | --- | --- |
| Quellsysteme | eingehend (lesend) | Graph API, SMB, NFS, WebDAV, HTTP, S3, REST (DocuWare) | Dokumente, Metadaten, ACLs, Principals |
| Identity Provider | eingehend/ausgehend | OIDC/OAuth 2.1 | Tokens, Claims, Gruppen |
| Modellrouten | ausgehend (nur bei Policy-Freigabe) | HTTPS/OpenAI-kompatibel, gRPC/TLS | Prompts, Embeddings (PII-geschützt), Antworten |
| Monitoring/SIEM | ausgehend (opt-in) | OTLP/HTTP, Prometheus Remote Write, Syslog | Metriken, Traces, Logs (redigiert) |
| Webhooks (optional) | ausgehend | HTTPS | Ereignisse (z. B. Sync abgeschlossen) |

## 3. Container- und Komponentenübersicht

```mermaid
flowchart LR
    subgraph Edge["Edge-Zone"]
        RP["reverse-proxy<br/>TLS, Routing, Rate-Limit"]
    end

    subgraph App["Application-Zone"]
        Studio["web (Studio)<br/>React · Vite · shadcn/ui"]
        Control["control-api<br/>Hono (Bun)"]
        Query["query-api<br/>Hono (Bun)"]
        Worker["worker<br/>Bun · Ingestion · Eval · Maintenance"]
        GW["ai-gateway<br/>LiteLLM Proxy (Python-Sidecar)"]
        PII["pii-guard<br/>Presidio-Wrapper (Python-Sidecar)"]
    end

    subgraph Data["Data-Zone"]
        PG[("postgres<br/>PostgreSQL 16 + pgvector<br/>System of Record · Jobs · Audit")]
        QD[("qdrant<br/>optional")]
        OS[("opensearch<br/>optional")]
        S3[("object-store<br/>S3-kompatibel")]
        Redis[("redis<br/>Cache · Locks · Rate-Limits")]
    end

    subgraph Model["Model-Zone (optional, lokal)"]
        VLLM["vLLM<br/>LLM"]
        TEI["TEI<br/>Embedding / Rerank"]
    end

    subgraph O11y["Observability-Zone (optional)"]
        OTel["otel-collector"]
        Prom["prometheus"]
        Graf["grafana"]
        Loki["loki"]
    end

    RP --> Studio
    RP --> Control
    RP --> Query
    Control --> PG
    Control --> Redis
    Control --> S3
    Query --> PG
    Query --> QD
    Query --> OS
    Query --> Redis
    Query --> GW
    Worker --> PG
    Worker --> S3
    Worker --> QD
    Worker --> OS
    Worker --> GW
    GW --> PII
    GW --> VLLM
    GW --> TEI
    Control -. OTLP .-> OTel
    Query -. OTLP .-> OTel
    Worker -. OTLP .-> OTel
    GW -. OTLP .-> OTel
    Prom --> Graf
    OTel --> Prom
    OTel --> Loki
```

### 3.1 Komponentenverantwortlichkeiten

| Komponente | Verantwortung | Nicht zuständig für |
| --- | --- | --- |
| **reverse-proxy** | TLS-Terminierung, Host-/Pfad-Routing (`/` → web/Studio, `/api/v1/query*` → query-api, übrige `/api/*` → control-api), Basis-Rate-Limits, Security-Header | Autorisierung, Geschäftslogik |
| **web (Studio)** | Admin- und Query-Oberfläche (React, shadcn/ui, TanStack Query, Zustand); ruft nur APIs auf | direkte Datenbank-/Indexzugriffe, Policy-Entscheidungen |
| **control-api** | Workspaces, Connector-Katalog, Quellen, Sync-Läufe/Reports, Pipelines/Specs, Policies, Evaluations-Metadaten, Audit-Abfragen, Scheduling | Dokumentverarbeitung, Antwortgenerierung |
| **query-api** | Query-Validierung, AuthZ/ACL-Durchsetzung, Hybrid-Retrieval, Reranking, Antwortgenerierung, Zitate, Feedback | Konfigurationsänderungen, Ingestion |
| **worker** | Queue-Consumer für Sync, Parsing, Chunking, Embedding, Indexierung, Evaluationsläufe, Retention/Löschung | synchrone Nutzeranfragen |
| **ai-gateway** | Einheitlicher Zugriff auf Chat-, Embedding- und Rerank-Modelle; Budgets, Keys, Rate-Limits, Fallbacks, Logging | fachliche Prompt-Logik (bleibt in query-api/worker) |
| **pii-guard** | Presidio-basierte PII-Erkennung, Anonymisierung/Pseudonymisierung, Re-Hydration-Mapping | allgemeine DLP-/Firewall-Funktionen |
| **postgres** | System of Record: Mandanten, Nutzer, Quellen, Pipelines, Dokument-Metadaten, Chunks, ACLs, Jobs, Audit, Query-Logs; im MVP auch Vektoren (pgvector) | Volltextsuche im Enterprise-Profil (dort OpenSearch) |
| **qdrant** | Optionaler Vektorindex (Enterprise-Profil) mit Metadatenfiltern und Hybrid-Unterstützung | Metadaten-System of Record |
| **opensearch** | Optionaler BM25-/Hybrid-Index (Enterprise-Profil) | System of Record, Vektor-Primärspeicher |
| **object-store** | Rohdokumente, normalisierte Artefakte, Reports, Backups (S3-kompatibel) | transaktionale Metadaten |
| **redis** | Embedding-/Query-Cache, verteilte Locks, Rate-Limits, kurzlebige Sessions | dauerhafte Daten, Job-Queue (MVP) |
| **vLLM / TEI** | Lokale Modellinferenz (LLM, Embeddings, Reranking) im GPU-/CPU-Profil | Modellrouting, PII-Schutz |
| **otel-collector / prometheus / grafana / loki** | Telemetrie-Sammlung, Metriken, Dashboards, Logs | Audit-Trail (liegt in PostgreSQL) |

### 3.2 Technologie-Stack

| Bereich | Technologie | Begründung / ADR |
| --- | --- | --- |
| Backend / Worker | TypeScript (strict), Bun 1.4, Hono, Zod, Drizzle ORM, `drizzle-kit` | Einheitliche Typen über API/Domain/UI, schnelle DX; ADR-016 (ersetzt ADR-002) |
| Frontend | React 19, Vite, Tailwind CSS v4, shadcn/ui (`@map/ui`), TanStack Query, Zustand | shadcn/ui im Monorepo anpassbar; klare Trennung von Server- und Client-State |
| Datenbank | PostgreSQL 16, pgvector, Row-Level Security | Ein System of Record, Transaktionen + Vektor-Baseline; ADR-004/005 |
| Vektor-/Suchindex (Enterprise) | Qdrant, OpenSearch | Skalierung, Hybrid-/BM25-Stärke; ADR-005 |
| Objektspeicher | S3-kompatibel (Dev: SeaweedFS; produktiv Ceph, Cloud-S3 in EU) | Portabilität, On-Prem/Air-Gap |
| Cache / Locks | Redis 7 | Einfach, bewährt; kein Broker-Zwang; ADR-011 |
| Job-Queue | PostgreSQL Outbox + `FOR UPDATE SKIP LOCKED` | Keine zusätzliche Infrastruktur im MVP; ADR-011 |
| AI-Gateway | LiteLLM Proxy | OpenAI-kompatible Abstraktion, Budgets, Keys; ADR-007 |
| PII-Schutz | Microsoft Presidio (Analyzer/Anonymizer) als `pii-guard` | Etablierte Erkennung/Anonymisierung; ADR-008 |
| Parsing | Docling (primär), Apache Tika (Breite), Tesseract (OCR) | Layout/Tabellen + Formatbreite; ADR-015 |
| Lokale Modelle | vLLM, Hugging Face TEI, Ollama (Dev) | GPU/CPU-Inferenz, OpenAI-kompatible APIs |
| Observability | OpenTelemetry, Prometheus, Grafana, Loki | Standard, vendor-neutral; ADR-013 |
| Deployment | Docker Compose (MVP), Helm (Enterprise), Offline-Bundles | Self-Hosting-Autonomie; ADR-010 |

## 4. Datenflüsse

### 4.1 Ingestion (Schreibpfad)

```mermaid
sequenceDiagram
    autonumber
    participant Admin as Admin / Scheduler
    participant API as control-api
    participant DB as postgres
    participant W as worker
    participant Src as Quellsystem
    participant S3 as object-store
    participant GW as ai-gateway
    participant Idx as pgvector / Qdrant / OpenSearch
    Admin->>API: Sync starten (source_id, mode)
    API->>DB: SyncRun + Job (Queued) + AuditEvent
    W->>DB: Job beanspruchen (SKIP LOCKED)
    W->>Src: discover / sync(cursor) / fetch / fetch_acl
    Src-->>W: Dokument + ACL + neuer Cursor
    W->>S3: Rohdokument + Checksum ablegen
    W->>W: Parsen → Normalisieren → Chunken → Enrichment
    W->>GW: Embeddings anfordern (Cache, Batch)
    GW-->>W: Vektoren + Usage
    W->>DB: Dokument, Version, Chunks, ACLs, Outbox (Transaktion)
    W->>Idx: Idempotenter Upsert (Chunk-ID + Version)
    W->>DB: SyncRun/Job aktualisieren, Metriken/Trace, Audit
```

**Konsistenz:** Metadaten und Chunks werden transaktional in PostgreSQL geschrieben; die
Aktualisierung externer Indizes (Qdrant/OpenSearch) erfolgt idempotent über einen Outbox-Prozess.
Bei Fehlern wird der Job erneut versucht; ein `document_version`-Vergleich verhindert doppelte
oder veraltete Einträge.

### 4.2 Query (Lesepfad)

```mermaid
sequenceDiagram
    autonumber
    participant U as Nutzer:in / API-Client
    participant RP as reverse-proxy
    participant Q as query-api
    participant DB as postgres
    participant Idx as Vektor-/Volltextindex
    participant GW as ai-gateway
    participant LLM as Modellroute
    U->>RP: POST /api/v1/query (Bearer-Token, Frage, Filter)
    RP->>Q: Weiterleitung
    Q->>DB: Token prüfen, Rollen, effektive Principals, tenant_id
    Q->>GW: Query-Embedding (Cache)
    GW-->>Q: Vektor
    Q->>Idx: Hybrid-Suche mit Pflichtfiltern (Tenant, ACL, Filter)
    Idx-->>Q: Kandidaten-Chunks
    Q->>Q: Fusion (RRF) + ACL-Nachprüfung (Fail-Closed)
    Q->>GW: Cross-Encoder-Reranking
    GW-->>Q: Top-k + Scores
    Q->>GW: Antwortgenerierung (Kontext + Zitationsauftrag)
    GW->>GW: Policy-/PII-Prüfung (bei externer Route)
    GW->>LLM: Prompt (ggf. pseudonymisiert)
    LLM-->>GW: Antwort + Usage
    GW-->>Q: Antwort (ggf. rehydriert)
    Q->>Q: Zitationsvalidierung, Verweigerung bei Evidenzmangel
    Q->>DB: Query-Log (Metadaten), Trace, Audit
    Q-->>U: Antwort mit Quellenangaben (oder Verweigerung)
```

### 4.3 Lösch- und Aktualisierungspfad

- Änderungen in Quellen erzeugen neue `document_version`-Einträge; alte Chunks werden
  versioniert und nach erfolgreichem Upsert der neuen Version als inaktiv markiert.
- Löschungen erzeugen einen Tombstone im System of Record und entfernen Chunks/Vektoren aus
  allen Indexzielen innerhalb des Freshness-Ziels (NFR: ≤ 15 min Pilot, ≤ 5 min Enterprise).
- Retention-Jobs löschen abgelaufene Rohdokumente, Traces und Query-Logs nach Policy und
  protokollieren den Vorgang im Audit-Log.

## 5. Vertrauenszonen und Netzwerkgrenzen

| Zone | Komponenten | Zugriff von außen | Regeln |
| --- | --- | --- | --- |
| **Edge** | reverse-proxy | nur 443/TCP | TLS-Terminierung, Security-Header, Rate-Limits, keine Admin-Ports exponiert |
| **Application** | studio, control-api, query-api, worker, gateway, pii-guard | nur über Edge (studio/APIs); Gateway/PII/Worker nur intern | mTLS oder Netzwerk-Policies zwischen Diensten; keine Datenbankports nach außen |
| **Data** | postgres, redis, qdrant, opensearch, object-store | nein | nur aus Application-Zone erreichbar; Verschlüsselung at rest; Backups verschlüsselt |
| **Model** | vLLM, TEI (optional) | nein | nur Gateway-Zugriff; GPU-/CPU-Ressourcenlimits |
| **Observability** | otel-collector, prometheus, grafana, loki | Grafana optional über SSO/Edge | Telemetrie redigiert; Standard-Telemetrie bleibt lokal |
| **Extern** | Quellsysteme, IdP, EU-Modellanbieter | ausgehend | Egress-Allowlist, TLS, Secrets über Secret-Store |

## 6. Betriebsmodi

| Modus | Komponenten | Zielumgebung |
| --- | --- | --- |
| **Compose Core** | proxy/nginx + web, control-api, query-api, worker, gateway, pii-guard (ab H5.4), postgres, redis, object-store (S3-kompatibel, Dev: SeaweedFS) | Pilot, Entwicklung, kleine Produktion (≤ 50 Nutzer) |
| **Compose + Local AI** | zusätzlich vLLM/TEI (GPU/CPU) | souveräner Pilot ohne externe Modellroute |
| **Helm Enterprise** | alle Komponenten inkl. Qdrant, OpenSearch, HA-Replicas, Observability | Enterprise, Private Cloud, mehrere Hundert Nutzer |
| **Air-Gapped** | Helm/Compose + Offline-Bundle (Images, Charts, Modelle) | regulierte Umgebungen ohne Internet |

## 7. Querschnittsregeln

- **Konfiguration:** Alle Dienste werden über Umgebungsvariablen/Helm-Values konfiguriert;
  fachliche Konfiguration (Quellen, Pipelines, Policies) liegt in PostgreSQL und ist über
  die API versioniert.
- **Fehlerformat:** APIs liefern RFC-9457-Problem-Details mit `type`, `title`, `status`,
  `detail`, `instance`, `trace_id`; keine Stacktraces nach außen.
- **Idempotenz:** Schreibende API-Aufrufe akzeptieren `Idempotency-Key`; Worker-Jobs sind
  idempotent über `(tenant_id, job_type, dedupe_key)`.
- **Versionierung:** APIs unter `/api/v1`, Pipeline-Specs mit `apiVersion: map/v1`,
  DB-Migrationen über Drizzle/`drizzle-kit` (vorwärts getestet, Reset/Neuaufbau in CI).
- **Zeit und Sprache:** UTC in Datenbank/Logs, ISO-8601 in APIs; UTF-8 überall;
  mehrsprachige Analysen (DE/EN/FR) in Parsing, Suche und Evaluation.

## 8. Verwandte Dokumente

- [Architekturentscheidungen](./10-architekturentscheidungen.md)
- [Konnektoren & Ingestion](./02-konnektoren-und-ingestion.md)
- [Pipeline-Engine](./03-pipeline-engine.md)
- [Indexierung & Retrieval](./04-indexierung-und-retrieval.md)
- [KI-Gateway & Governance](./05-ki-gateway-und-governance.md)
- [Datenmodell & APIs](./06-datenmodell-und-apis.md)
- [Self-Hosting & Betrieb](./07-self-hosting-und-betrieb.md)
- [Sicherheit & DSGVO](./08-sicherheit-und-dsgvo.md)
- [Observability & Evaluation](./09-observability-und-evaluation.md)
- [Produktarchitektur](../produktarchitektur/01-produktarchitektur.md)
