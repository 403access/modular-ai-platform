---
title: Datenmodell & API-Verträge
sidebar_label: Datenmodell & APIs
sidebar_position: 6
slug: /technische-architektur/datenmodell-und-apis
description: ER-Modell, Kernentitäten, REST-/Streaming-APIs, Event-Schema, Fehler-/Idempotenzregeln der Modular AI Platform.
---

# Datenmodell & API-Verträge

Dieses Dokument ist das Lieferobjekt von **H4.6**. Es definiert die zentralen Entitäten und
die Schnittstellen zwischen Studio, APIs, Workern und Integrationen.

## 1. Datenmodell

### 1.1 ER-Übersicht

```mermaid
erDiagram
    TENANT ||--o{ SOURCE : owns
    TENANT ||--o{ PIPELINE : owns
    TENANT ||--o{ PRINCIPAL : contains
    TENANT ||--o{ AUDIT_EVENT : records
    TENANT ||--o{ QUERY_LOG : logs
    SOURCE ||--o{ DOCUMENT : yields
    SOURCE ||--o{ SYNC_RUN : executes
    DOCUMENT ||--o{ DOCUMENT_VERSION : has
    DOCUMENT ||--o{ DOCUMENT_ACL : protected_by
    DOCUMENT_VERSION ||--o{ CHUNK : contains
    PRINCIPAL ||--o{ GROUP_MEMBERSHIP : member_of
    PRINCIPAL ||--o{ DOCUMENT_ACL : grants
    PIPELINE ||--o{ PIPELINE_VERSION : versions
    PIPELINE_VERSION ||--o{ PIPELINE_RUN : executes
    PIPELINE_VERSION ||--o{ EVALUATION_RUN : evaluated_by
    QUERY_LOG ||--o{ FEEDBACK : receives
```

### 1.2 Kernentitäten

| Entität | Zweck | Wichtigste Felder | Regeln |
| --- | --- | --- | --- |
| **tenant** | Workspace/Mandant | `id`, `slug`, `name`, `edition`, `settings`, `created_at` | `slug` eindeutig; löscht kaskadierend nach Retention-Policy |
| **user** | Plattformbenutzer:in | `id`, `tenant_id`, `subject` (OIDC `sub`), `email`, `display_name`, `status`, `last_login_at` | eindeutig je `(tenant_id, subject)`; gesperrte Nutzer erhalten keine Tokens |
| **role_binding** | Rollenzuweisung | `user_id`, `role`, `scope` (`tenant`), `granted_by`, `granted_at` | Rollen laut H3.2; Änderungen auditieren |
| **principal** | Externe/internal Identität für ACLs | `id`, `tenant_id`, `source_system`, `external_id`, `type` (`user|group|service|everyone`), `display_name`, `status`, `last_synced_at` | eindeutig je `(tenant_id, source_system, external_id)` |
| **group_membership** | Gruppenmitgliedschaft | `group_principal_id`, `member_principal_id`, `valid_from`, `valid_to`, `source` | zeitliche Gültigkeit; Auflösung zur Query-Zeit |
| **secret** | Referenz auf Credential | `id`, `tenant_id`, `name`, `provider`, `secret_ref`, `created_at`, `rotated_at` | **kein Klartext** in der DB; Wert im Secret-Store |
| **source** | Konfigurierte Quelle | `id`, `tenant_id`, `name`, `connector_type`, `config` (JSONB, ohne Secrets), `secret_ref`, `schedule`, `enabled`, `acl_mode`, `status` | Konfiguration schema-validiert; Änderungen auditieren |
| **connector_checkpoint** | Sync-Fortschritt | `source_id`, `mode`, `cursor` (JSONB), `updated_at` | ein Checkpoint je `(source_id, mode)` |
| **sync_run** | Sync-Lauf | `id`, `tenant_id`, `source_id`, `mode`, `status`, `started_at`, `finished_at`, `counters` (JSONB), `error_summary` | Status: `queued|running|completed|completed_with_errors|failed|failed_auth|cancelled` |
| **document** | Dokumentkopf | `id`, `tenant_id`, `source_id`, `external_id`, `canonical_uri`, `title`, `mime_type`, `language`, `doc_type`, `current_version`, `content_hash`, `source_modified_at`, `acl_status`, `status`, `metadata` (JSONB), `deleted_at` | eindeutig je `(tenant_id, source_id, external_id)`; Soft-Delete + Tombstone |
| **document_version** | Unveränderliche Version | `id`, `document_id`, `version`, `content_hash`, `size_bytes`, `raw_object_key`, `normalized_object_key`, `parser_name`, `parser_version`, `created_at` | unveränderlich; `content_hash` verhindert Duplikate |
| **chunk** | Indexierbare Einheit | `id` (deterministisch), `tenant_id`, `document_id`, `document_version_id`, `pipeline_version_id`, `index_generation`, `ordinal`, `text`, `token_count`, `page_from`, `page_to`, `section_path`, `language`, `metadata` (JSONB), `acl_status`, `acl_version`, `embedding_model_id`, `embedding` (pgvector, nullable bei externem Index), `tsv` (FTS, nullable), `is_active` | Partitionierung nach `tenant_id`/Generation; ACL-Felder denormalisiert für Filter |
| **document_acl** | ACL-Einträge | `id`, `tenant_id`, `document_id`, `principal_id` (nullable bei unauflösbar), `principal_external_ref`, `effect` (`allow|deny`), `inherited_from`, `acl_version`, `synced_at` | Deny gewinnt; Auflösung in `allowed_principals`/`denied_principals` beim Indexieren |
| **pipeline** | Pipeline-Kopf | `id`, `tenant_id`, `name`, `description`, `active_version_id`, `created_by`, `created_at` | Name eindeutig je Mandant |
| **pipeline_version** | Unveränderliche Version | `id`, `pipeline_id`, `version`, `api_version`, `spec` (JSONB), `spec_hash`, `status` (`draft|validated|published|archived`), `validation_report`, `published_by`, `published_at`, `notes` | `(pipeline_id, version)` eindeutig; veröffentlichte Versionen unveränderlich |
| **pipeline_run** | Ausführung | `id`, `tenant_id`, `pipeline_version_id`, `source_id`, `document_id`, `document_version_id`, `mode` (`incremental|backfill|dry_run|reindex`), `index_generation`, `status`, `counters`, `error_code`, `started_at`, `finished_at` | idempotent je `dedupe_key` |
| **index_profile** | Indexkonfiguration | `id`, `tenant_id`, `name`, `embedding_model_ref`, `dimension`, `distance`, `backends` (JSONB), `settings` | von Pipelines referenziert |
| **model_policy** | Governance-Policy | `id`, `tenant_id`, `name`, `version`, `routes` (JSONB), `allow_external`, `allowed_regions`, `pii_mode`, `budgets`, `rate_limits`, `active` | versioniert; Änderungen auditieren |
| **evaluation_suite** | Goldset-Metadaten | `id`, `tenant_id`, `name`, `dataset_version`, `storage_uri`, `metrics`, `thresholds` | Dataset-Inhalt versioniert (JSONL) |
| **evaluation_run** | Evaluationslauf | `id`, `tenant_id`, `suite_id`, `pipeline_version_id`, `model_config` (JSONB), `status`, `metrics` (JSONB), `gate_result`, `report_uri`, `started_at`, `finished_at` | unveränderlich; mit Baseline vergleichbar |
| **query_log** | Query-Metadaten | `id`, `tenant_id`, `user_id`, `query_hash`, `query_type`, `filters` (JSONB), `retrieval_config`, `status` (`answered|insufficient_evidence|blocked|error`), `latency_ms`, `token_usage` (JSONB), `cost_estimate`, `model_route`, `citation_ids`, `trace_id`, `created_at` | **keine Rohinhalte** standardmäßig; Retention konfigurierbar |
| **feedback** | Nutzerfeedback | `id`, `tenant_id`, `query_log_id`, `user_id`, `rating`, `comment`, `created_at` | Kommentar optional; Aufbewahrung nach Policy |
| **audit_event** | Audit-Trail | `id`, `tenant_id`, `actor_id`, `actor_type`, `action`, `object_type`, `object_id`, `outcome`, `metadata` (JSONB), `created_at`, `prev_hash`, `hash` | append-only; Hash-Verkettung pro Mandant |
| **outbox_event** | Zuverlässige Ereignisweiterleitung | `id`, `tenant_id`, `aggregate_type`, `aggregate_id`, `event_type`, `payload` (JSONB), `created_at`, `processed_at`, `attempts` | in derselben Transaktion wie Datenänderung |
| **job** | Durable Job-Queue | `id`, `tenant_id`, `queue`, `job_type`, `payload`, `status`, `dedupe_key`, `run_after`, `attempts`, `max_attempts`, `locked_by`, `locked_at` | `FOR UPDATE SKIP LOCKED`; Dead-Letter nach `max_attempts` |

> **Umsetzungsstand H5.4:** `tenants`, `sources`, `sync_runs`, `jobs`, `outbox_events`,
> `documents`, `document_versions`, `chunks` (pgvector + HNSW + generiertes `search_vector` mit GIN),
> `pipelines`, `pipeline_versions`, `pipeline_runs`, `index_generations` sowie `query_log`
> (Metadaten ohne Rohinhalte) und `feedback` sind als Drizzle-Tabellen in
> `packages/db/src/schema.ts` implementiert; `workspace_members` (Mitglieder-/Rollen-Basisverwaltung) ergänzt Migration `0005` (Migrationen `0000`–`0005`). `sources.config` enthält
> ausschließlich nicht-geheime Einstellungen und Secret-Referenzen (`env:NAME`), niemals aufgelöste
> Secrets. Principals, Audit-Events und Model-Policies folgen in H6.3.

### 1.3 Mandantentrennung im Schema

- Jede mandantenbezogene Tabelle hat `tenant_id NOT NULL` und einen Index mit `tenant_id`
  als führender Spalte.
- **Row-Level-Security (RLS):** Policies prüfen `tenant_id = current_setting('app.tenant_id')::uuid`.
  Der Datenbankzugriff setzt `app.tenant_id` pro Transaktion aus dem authentifizierten Kontext –
  niemals aus einem vom Client frei wählbaren Parameter ohne Token-Prüfung.
- **Ausnahmen:** Globale Katalogtabellen (z. B. Connector-Typen, Schema-Versionen) enthalten
  keine Mandantendaten.
- **Audit-Hash-Kette:** `prev_hash` verweist auf das letzte Audit-Event desselben Mandanten;
  die Verkettung wird transaktional fortgeschrieben.

## 2. API-Konventionen

### 2.1 Basis

| Aspekt | Regel |
| --- | --- |
| **Basispfad** | `/api/v1` (Control API), `/api/v1/query` (Query API), `/healthz`, `/readyz`, `/metrics` (intern) |
| **Format** | JSON (UTF-8); Zeitstempel ISO 8601 UTC; IDs als ULID/UUID-Strings mit Präfix (`src_`, `doc_`, `pl_`, `qry_`) |
| **Auth** | Studio/Admin: OIDC Authorization Code + PKCE, Bearer-JWT; API-Clients: Service-Token (Bearer) mit Scopes oder OIDC-Client-Credentials |
| **Mandant** | Aus dem Token (`tenant_id`-Claim) oder Workspace-Pfad; ein Token ist nie für mehrere Workspaces gültig, außer explizit als Partner-Token mit eingeschränkten Scopes |
| **Autorisierung** | RBAC (H3.2) + Scopes; jede Route prüft serverseitig; UI-Prüfungen sind nur UX |
| **Fehler** | RFC 9457 Problem Details (`application/problem+json`) mit `type`, `title`, `status`, `detail`, `instance`, `trace_id`, optional `errors[]` |
| **Paginierung** | Cursor-basiert: `?limit=50&cursor=...`; Antwort `{ "items": [...], "next_cursor": "..." | null }` |
| **Idempotenz** | `Idempotency-Key`-Header für POST/PUT mit Seiteneffekten; 24 h gespeichert; gleiche Antwort bei Wiederholung |
| **Versionierung** | Pfadversion `/api/v1`; Breaking Changes nur in `/api/v2` mit Übergangsphase; additive Felder erlaubt |
| **Rate-Limits** | Header `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`; 429 mit `Retry-After` |
| **Tracing** | `traceparent` (W3C) akzeptiert/erzeugt; `X-Request-ID` und `trace_id` in Antworten/Fehlern |
| **Doku** | OpenAPI 3.1 aus den Hono-Routen und Zod-Verträgen (`@map/api`) generiert; veröffentlicht unter `/api/docs` (nur intern/Studio) |

### 2.2 Fehlercodes (Auszug)

| HTTP | `type` | Bedeutung |
| --- | --- | --- |
| 400 | `validation_error` | Ungültige Eingabe/Spec; `errors[]` nennt Felder |
| 401 | `unauthenticated` | Fehlendes/ungültiges/abgelaufenes Token |
| 403 | `forbidden` | Rolle/Scope oder Mandant nicht berechtigt |
| 404 | `not_found` | Ressource nicht gefunden (auch zur Vermeidung von Existenz-Leaks über Mandanten) |
| 409 | `conflict` | Versionskonflikt (z. B. Pipeline-Version bereits veröffentlicht) |
| 422 | `unprocessable_spec` | Semantisch ungültige Pipeline/Policy |
| 429 | `rate_limited` | Rate-Limit oder Budget erreicht (`budget_exceeded` als Untertyp) |
| 503 | `dependency_unavailable` | Gateway, Index, DB oder PII-Guard nicht verfügbar; `Retry-After` |

## 3. Control-API (Auszug)

| Methode & Pfad | Zweck | Rolle/Scope | Idempotent |
| --- | --- | --- | --- |
| `GET /api/v1/workspaces` | Workspaces auflisten (Drizzle/PostgreSQL; H5.1-Baseline) | Admin, Builder, Auditor (lesen) | – |
| `GET /api/v1/connectors` | Registrierte Konnektoren + Fähigkeiten (ACL, Delta, Principals) | Admin, Builder | – |
| `GET/POST /api/v1/workspaces/{ws}/sources` | Quellen auflisten/anlegen (Drizzle `sources`; H5.2) | Admin, Builder | ja (Key) |
| `DELETE /api/v1/workspaces/{ws}/sources/{id}` | Quelle löschen (kaskadiert Sync-Läufe) | Admin | ja |
| `POST /api/v1/workspaces/{ws}/sources/{id}/test` | Konfiguration + Healthcheck des Konnektors | Admin, Builder | ja |
| `POST /api/v1/workspaces/{ws}/sources/{id}/sync` | Sync ausführen (`mode=delta|full`), Report + Cursor persistieren | Admin, Builder, API-Client (`sources:sync`) | ja |
| `GET /api/v1/workspaces/{ws}/sources/{id}/sync-runs` | Letzte Sync-Läufe der Quelle | Admin, Builder, Auditor | – |
| `GET /api/v1/workspaces/{ws}/sync-runs/{runId}` | Sync-Report (Zähler, ACL-Abdeckung, Fehler, Dauer) | Admin, Builder, Auditor | – |
| `GET /api/v1/workspaces/{ws}` | Workspace-Info, Edition, Status | Admin, Auditor (lesen) | – |
| `GET/POST /api/v1/workspaces/{ws}/sources` | Quellen auflisten/anlegen | Admin, Builder | ja (Key) |
| `POST /api/v1/workspaces/{ws}/sources/{id}/test` | Verbindungstest | Admin, Builder | ja |
| `POST /api/v1/workspaces/{ws}/sources/{id}/sync` | Sync starten (`mode=delta|full`) | Admin, Builder, API-Client (`sources:sync`) | ja |
| `GET /api/v1/workspaces/{ws}/sync-runs/{run_id}` | Sync-Status/Fehler | Admin, Builder, Auditor | – |
| `GET/POST /api/v1/workspaces/{ws}/pipelines` | Pipelines auflisten/anlegen | Admin, Builder | ja |
| `POST /api/v1/workspaces/{ws}/pipelines/{id}/versions` | Neue Version (Entwurf) | Admin, Builder | ja |
| `POST /api/v1/workspaces/{ws}/pipelines/{id}/versions/{v}/validate` | Schema-/Semantik-Validierung (H5.3) | Admin, Builder | ja |
| `GET /api/v1/workspaces/{ws}/pipelines/{id}/runs` | Pipeline-Runs/Fehlerklassen abrufen (H5.3) | Admin, Builder, Auditor | – |
| `POST /api/v1/workspaces/{ws}/pipelines/dry-run` | Dry-Run 1–5 Dokumente (Chunks/Seiten/Tokens, keine Index-Schreibwirkung) | Admin, Builder | ja |
| `POST /api/v1/workspaces/{ws}/pipelines/{id}/versions/{v}/publish` | Version veröffentlichen | Admin (bzw. Builder mit Freigabe) | ja |
| `POST /api/v1/workspaces/{ws}/pipelines/{id}/reindex` | Reindex/Backfill in neue Generation | Admin | ja |
| `GET/PUT /api/v1/workspaces/{ws}/model-policies/{id}` | Policies lesen/ändern | Admin | ja |
| `POST /api/v1/workspaces/{ws}/evaluations/runs` | Evaluationslauf starten | Admin, Builder, API-Client (`evaluations:run`) | ja |
| `GET /api/v1/workspaces/{ws}/evaluations/runs/{id}` | Report/Metriken abrufen | Admin, Builder, Auditor | – |
| `GET /api/v1/workspaces/{ws}/audit-events` | Audit-Log abfragen/exportieren | Auditor, Admin (eingeschränkt) | – |
| `GET/POST /api/v1/workspaces/{ws}/users` | Nutzer/Rollen verwalten | Admin | ja |
| `POST /api/v1/workspaces/{ws}/break-glass` | Zeitlich begrenzte Support-Rolle anfordern | Admin (Enterprise) | ja |
| `GET /api/v1/workspaces/{ws}/documents/{doc_id}` | Dokument-Metadaten (berechtigungsgeprüft) | End User (nur eigene Rechte) | – |

## 4. Query-API

### 4.1 Anfrage

```http
POST /api/v1/query HTTP/1.1
Authorization: Bearer <token>
Content-Type: application/json
Idempotency-Key: 7c0f0e2a-...
```

```json
{
  "query": "Welche Haftungsgrenzen gelten im Rahmenvertrag mit der Beispiel GmbH?",
  "filters": {
    "source_ids": ["src_smb_contracts"],
    "languages": ["de"],
    "modified_after": "2025-01-01T00:00:00Z",
    "doc_types": ["contract"]
  },
  "answer_mode": "cited",
  "top_k": 8,
  "stream": false
}
```

| Feld | Pflicht | Beschreibung |
| --- | --- | --- |
| `query` | ja | Frage in natürlicher Sprache (max. z. B. 2.000 Zeichen) |
| `filters` | nein | Optionale Einschränkungen; werden mit ACL-/Tenant-Filtern UND-verknüpft |
| `answer_mode` | nein | `cited` (Standard), `strict`, `extractive` |
| `top_k` | nein | Anzahl Kontext-Chunks (Begrenzung durch Profil/Tokenbudget) |
| `stream` | nein | `true` für SSE-Streaming |

### 4.2 Antwort

```json
{
  "id": "qry_01JABC...",
  "status": "answered",
  "answer": "Die Haftung ist im Rahmenvertrag auf 12 Monatsentgelte begrenzt [1]. Für Vorsatz und grobe Fahrlässigkeit bleibt die Haftung unbeschränkt [1][2].",
  "citations": [
    {
      "index": 1,
      "chunk_id": "chk_...",
      "document_id": "doc_...",
      "title": "Rahmenvertrag 2026 – Beispiel GmbH",
      "source_id": "src_smb_contracts",
      "source_type": "smb",
      "page_from": 4,
      "page_to": 4,
      "section_path": "2.1 Haftung",
      "score": 0.912,
      "source_modified_at": "2026-11-03T09:12:00Z",
      "uri": "smb://fileserver/contracts/rahmenvertrag-2026.pdf"
    },
    {
      "index": 2,
      "chunk_id": "chk_...",
      "document_id": "doc_...",
      "title": "Allgemeine Einkaufsbedingungen",
      "source_id": "src_smb_contracts",
      "source_type": "smb",
      "page_from": 2,
      "page_to": 3,
      "section_path": "8. Haftung",
      "score": 0.874,
      "source_modified_at": "2026-08-19T14:30:00Z",
      "uri": "smb://fileserver/contracts/aeb.pdf"
    }
  ],
  "status_detail": null,
  "usage": {
    "prompt_tokens": 4210,
    "completion_tokens": 182,
    "embedding_tokens": 24,
    "estimated_cost": 0.0042,
    "model_route": "local-chat",
    "cache_hits": {"query_embedding": false, "rerank": false}
  },
  "trace_id": "4bf92f3577b34da6a3ce929d0e0e4736"
}
```

**Statuswerte:**

| `status` | Bedeutung | `answer`/`citations` |
| --- | --- | --- |
| `answered` | Antwort durch Quellen gedeckt | Antwort mit gültigen Zitaten |
| `insufficient_evidence` | Keine ausreichende Evidenz im berechtigten Korpus | Kurze, quellenbasierte Erklärung; ggf. `citations=[]` |
| `blocked` | Policy-/ACL-Block (z. B. stale ACLs, PII-Guard nicht verfügbar) | `status_detail` mit Code; keine Inhalte |
| `error` | Technischer Fehler | `status_detail`, `trace_id` |

### 4.3 Streaming (SSE)

Bei `stream: true` liefert die API `text/event-stream` mit folgenden Events:

```text
event: status
data: {"status":"retrieving"}

event: citations
data: {"citations":[...]}          # vor dem ersten Token, damit Quellen früh sichtbar sind

event: token
data: {"delta":"Die Haftung ..."}

event: done
data: {"id":"qry_...","status":"answered","usage":{...},"trace_id":"..."}
```

- Bei `insufficient_evidence` wird kein `token`-Event mit generiertem Text gesendet, sondern
  `done` mit `status=insufficient_evidence` und Erklärung.
- Abbruch durch Client beendet die Verarbeitung; bis dahin anfallende Tokens werden in der
  Usage erfasst.

### 4.4 Feedback und Dokumentzugriff

- `POST /api/v1/query/{query_id}/feedback` mit `{ "rating": "up|down", "comment": "..." }` –
  nur für eigene Queries; Feedback wird Pseudonym/User-ID gebunden gespeichert.
- `GET /api/v1/documents/{document_id}` liefert Metadaten und – nur bei nachgewiesener
  Berechtigung – eine Vorschau/Chunks; für unberechtigte Nutzer `404`.

## 5. Ereignisse und Webhooks

### 5.1 Interne Domänenereignisse (Outbox)

| Event-Typ | Auslöser | Payload (Auszug) |
| --- | --- | --- |
| `source.sync.completed` | SyncRun abgeschlossen | `source_id`, `sync_run_id`, Zähler, `status` |
| `document.indexed` | Pipeline-Lauf erfolgreich | `document_id`, `version`, `pipeline_version_id`, `index_generation` |
| `document.deleted` | Löschung/Tombstone | `document_id`, `source_id` |
| `acl.changed` | ACL-Sync | `document_id`, `acl_version`, `acl_status` |
| `pipeline.published` | Veröffentlichung | `pipeline_id`, `version`, `published_by` |
| `evaluation.completed` | Eval-Lauf fertig | `evaluation_run_id`, `gate_result`, Report-URI |
| `budget.threshold` | 50/80/100 % erreicht | `workspace_id`, `route`, `threshold` |
| `security.policy_block` | Policy-Block | `reason`, `trace_id`, `actor_id` |

### 5.2 Externe Webhooks (Enterprise, optional)

- Registrierung pro Workspace mit Ziel-URL (HTTPS, Allowlist), Ereignisfiltern und Secret.
- Signatur: HMAC-SHA256 über den Rohbody mit `X-MAP-Signature` und Zeitstempel;
  Wiederholungsversuche mit Backoff (mind. 24 h), Dead-Letter nach 8 Versuchen.
- Payloads enthalten **keine** Dokumentinhalte, Prompts oder PII – nur IDs, Status und Zähler.

## 6. SDK, CLI und OpenAPI

- **OpenAPI 3.1:** aus den Hono-Routen und Zod-Verträgen generiert; Vertragsänderungen werden
  im CI gegen gespeicherte Snapshots geprüft (Breaking-Change-Erkennung).
- **TypeScript-SDK (`@map/api-client`, H5.1-Basis):** typisierter Fetch-Client mit
  TanStack-Query-Hooks; Streaming-/Polling-Wrapper folgen mit H5.4.
- **Python-SDK (geplant):** generierter Client plus Hand-Wrapper für Query-Streaming,
  Polling von Sync-/Eval-Runs und Idempotenz.
- **CLI (`mapctl`, geplant):** Login, Quellen/Pipelines als YAML anwenden (`mapctl apply -f`),
  Sync/Status, Evaluation starten, Audit exportieren – GitOps-freundlich.

## 7. Offene Punkte

| Thema | Beschreibung | Klärung |
| --- | --- | --- |
| Partner-Token | Föderierte Tokens über Workspaces hinweg (nur lesende/metadata-Fälle) | H8.2 (Partnerprogramm) |
| Bulk-Export | Export von Chunks/Dokumenten für Kundenmigration | H6.3 (Datenportabilität) |
| Audit-Partitionierung | Monatspartitionen + Archivierung | H6.3/H7.2 |
| GraphQL | Nicht geplant; REST + Events decken die Anforderungen | bei Bedarf später evaluieren |

## 8. Verwandte Dokumente

- [Systemübersicht](./01-systemuebersicht.md)
- [Konnektoren & Ingestion](./02-konnektoren-und-ingestion.md)
- [Indexierung & Retrieval](./04-indexierung-und-retrieval.md)
- [KI-Gateway & Governance](./05-ki-gateway-und-governance.md)
- [Rollen, Mandanten & Berechtigungen](../produktarchitektur/03-rollen-und-berechtigungen.md)
- [H4 – Technische Architektur & ADRs](../roadmap/05-h4-technische-architektur.md)
