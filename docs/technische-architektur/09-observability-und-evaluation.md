---
title: Observability & Evaluation
sidebar_label: Observability & Evaluation
sidebar_position: 9
slug: /technische-architektur/observability-und-evaluation
description: OpenTelemetry-Telemetrie, SLOs, Alarme, FinOps und kontinuierliche Evaluation der Modular AI Platform.
---

# Observability & Evaluation

Dieses Dokument ist Bestandteil von **H4.7**. Es beschreibt, wie Betrieb und Qualität der
Plattform messbar, alarmierbar und kontinuierlich verbesserbar gemacht werden – ohne sensible
Inhalte in die Telemetrie zu tragen.

## 1. Ziele und Prinzipien

1. **Ein durchgängiger Trace:** Vom API-Request über Retrieval und LLM-Aufruf bis zur
   Datenbank/Index-Operation; Ingestion-Jobs ebenso.
2. **Metadaten statt Inhalte:** IDs, Latenzen, Zähler, Tokenzahlen, Status – keine Dokumenttexte,
   Prompts oder PII in Traces/Metriken/Logs.
3. **Standard statt Vendor-Lock-in:** OpenTelemetry (ADR-013), Prometheus, Grafana, Loki.
4. **Opt-in-Telemetrie:** Standardmäßig bleibt alle Telemetrie in der Instanz; Export an
   externe Systeme ist ausdrücklich zu aktivieren.
5. **Qualität ist Teil des Betriebs:** Offline-Evaluationen (CI/Gates) und Online-Signale
   (Feedback, Fehlerraten, Latenz, Kosten) werden gemeinsam betrachtet.
6. **Alarme sind symptomorientiert:** Alarme messen nutzerrelevante Auswirkungen (Fehler,
   Latenz, fehlende Evidenz, Kosten) statt nur CPU-Werte.

## 2. Telemetrie-Architektur

```mermaid
flowchart LR
    subgraph Services["Dienste"]
        CA["control-api"]
        QA["query-api"]
        WK["worker"]
        GW["ai-gateway"]
    end
    CA -->|"OTLP"| OC["otel-collector"]
    QA -->|"OTLP"| OC
    WK -->|"OTLP"| OC
    GW -->|"OTLP"| OC
    OC -->|"Metrics"| PROM["prometheus"]
    OC -->|"Traces"| TEMPO["tempo / jaeger<br/>(optional)"]
    OC -->|"Logs"| LOKI["loki"]
    PROM --> GRAF["grafana"]
    TEMPO --> GRAF
    LOKI --> GRAF
    PROM -->|"Alerts"| AM["alertmanager<br/>Webhook/E-Mail"]
```

- **Instrumentierung:** OpenTelemetry SDK in Python-Diensten; automatische HTTP/DB-
  Instrumentierung plus manuelle Spans für fachliche Schritte.
- **Collector:** zentraler OTLP-Endpunkt; Redaktionsprozessoren entfernen sensible Attribute,
  bevor Daten an Backends gehen.
- **Korrelation:** `trace_id` wird in API-Antworten, Fehlerobjekten und Audit-Events (Metadaten)
  referenziert; Logs enthalten `trace_id`/`span_id`.
- **Kardinalität:** Keine `document_id`/`query_id` als Prometheus-Label (nur in Traces/Logs);
  Metriken nutzen niedrig-kardinale Labels (`route`, `status`, `queue`, `source_type`).

## 3. Traces und Spans

### 3.1 Query-Pfad

| Span | Wichtige Attribute (Beispiele) |
| --- | --- |
| `query.request` | `tenant_id` (gehasht/pseudonym), `query_type`, `answer_mode`, `stream`, `status`, `http.status_code` |
| `authz.check` | `role`, `principal_count`, `result` |
| `embedding.query` | `model_route`, `cache_hit`, `tokens`, `duration_ms` |
| `retrieval.dense` | `backend`, `k`, `candidates`, `duration_ms` |
| `retrieval.lexical` | `backend`, `k`, `candidates`, `duration_ms` |
| `retrieval.fusion` | `rrf_k`, `merged_count` |
| `retrieval.rerank` | `model_route`, `k_in`, `k_out`, `fallback_used`, `duration_ms` |
| `acl.check` | `checked`, `dropped`, `result` (keine Principal-Listen!) |
| `context.build` | `chunks`, `context_tokens` |
| `llm.generate` | `model_route`, `prompt_tokens`, `completion_tokens`, `cost_estimate`, `cache_hit`, `finish_reason` |
| `citations.validate` | `citations_total`, `invalid`, `status` |
| `query.respond` | `status`, `latency_ms`, `degraded` |

### 3.2 Ingestion-Pfad

`sync.run` → `connector.discover` / `connector.fetch` → `document.parse` → `document.chunk` →
`document.embed` → `document.index` → `sync.finalize`. Attribute: `source_type`, `mode`,
`result`, `pages`, `chunks`, `tokens`, `cache_hit`, `error_class`, `acl_status` – keine Dateinamen
oder Pfade mit personenbezogenen Daten in Attributen (ggf. gehasht).

### 3.3 Regeln für Span-Attribute

- **Verboten:** Dokumenttexte, Chunks, Prompts, Antworten, E-Mail-Adressen, Namen, IP-Adressen
  von Endnutzern (außer gehasht), Tokens/Secrets, vollständige URLs mit Query-Parametern.
- **Erlaubt:** IDs (mandantenübergreifend eindeutig), Zähler, Latenzen, Statuscodes, Modellnamen,
  Routen, Fehlerklassen, Kosten.
- **Sampling:** 100 % für Fehler und langsame Requests (`> p95`), ansonsten Tail-Sampling
  (z. B. 10–20 % im Enterprise-Betrieb) zur Kostenkontrolle; Debug-Modus mit 100 % nur
  zeitlich begrenzt.

## 4. Metriken und Dashboards

### 4.1 Metrikgruppen

| Gruppe | Beispiele | Zweck |
| --- | --- | --- |
| **HTTP/API** | `http_requests_total{route,status}`, `http_request_duration_seconds` | Verfügbarkeit, Fehler, Latenz |
| **Query** | `query_total{status,query_type}`, `query_latency_seconds`, `query_refusals_total`, `degraded_responses_total` | Nutzererlebnis, Verweigerungsquote, Degradation |
| **Retrieval** | `retrieval_candidates`, `rerank_fallback_total`, `acl_filtered_chunks_total`, `queue_*` | Suchqualität/-stabilität |
| **Ingestion** | `ingest_documents_total{result}`, `ingest_pages_total`, `ingest_duration_seconds`, `ingest_freshness_lag_seconds`, `acl_status_total` | Datenaktualität, Durchsatz, ACL-Abdeckung |
| **Jobs** | `job_queue_depth{queue}`, `job_failures_total{job_type}`, `job_oldest_age_seconds` | Rückstau, Dead-Letter |
| **Gateway/LLM** | `llm_requests_total{route,status}`, `llm_tokens_total{route,type}`, `llm_cost_estimate_total{route}`, `llm_cache_hits_total`, `budget_utilization_ratio{workspace}` | Kosten, Stabilität, Cache-Wirkung |
| **Sicherheit** | `auth_failures_total`, `policy_blocks_total{reason}`, `pii_redactions_total`, `pii_guard_errors_total` | Angriffe/Fehlkonfiguration erkennen |
| **System** | CPU/RAM/GPU-Auslastung, DB-Verbindungen, Storage-Wachstum | Kapazität |

### 4.2 Dashboards (Mindestumfang)

1. **Executive/Operations Overview:** Query-Volumen, Erfolgsquote, p95-Latenz, Verweigerungen,
   Budgetverbrauch, offene Alarme.
2. **Query Performance:** Latenz je Stage, Kandidatenzahlen, Rerank-Fallback, Cache-Hits,
   Fehler nach Route.
3. **Ingestion & Freshness:** Dokumente/Seiten pro Stunde, Fehler nach Klasse, Freshness-Lag,
   ACL-Status-Verteilung, Queue-Tiefe.
4. **Quality & Evaluation:** letzte Eval-Läufe, Metriken vs. Baseline, Verweigerungsquote,
   Feedback-Verteilung.
5. **FinOps:** Kosten pro Workspace/Route, Tokens, Embedding-Cache-Hit-Rate, Budget-Auslastung.

## 5. Logs

- **Format:** strukturiertes JSON auf stdout/stderr, Felder: `timestamp`, `level`, `service`,
  `trace_id`, `span_id`, `tenant_id` (gehasht/pseudonym), `event`, `message`, `error_class`.
- **Redaktion:** Logger-Filter und Collector-Prozessoren entfernen PII/Secrets; keine
  Request-Bodies/Dokumentinhalte loggen.
- **Aufbewahrung:** Loki/Log-Backend 14–30 Tage (konfigurierbar); Audit-Logs liegen
  unabhängig davon in PostgreSQL (H3.2).
- **Audit vs. Telemetrie:** Audit-Logs sind geschäftliche Nachweise (wer, was, wann) und
  manipulationsgeschützt; Telemetrie dient Diagnose/Performance und ist flüchtiger.

## 6. SLOs, Alarme und Fehlerbudget

### 6.1 Service Level Objectives (Startwerte)

| SLI | SLO (Pilot / Enterprise) | Messfenster |
| --- | --- | --- |
| Query-Verfügbarkeit (nicht-5xx) | 99,0 % / 99,5 % | 30 Tage rollierend |
| Query-Latenz p95 | ≤ 8 s / ≤ 5 s | 30 Tage |
| Ingestion-Erfolgsquote | ≥ 98 % / ≥ 99,5 % | 7 Tage |
| Freshness-Lag p95 | ≤ 15 min / ≤ 5 min | 7 Tage |
| ACL-Sync-Fehlerquote | 0 kritische / < 0,5 % | laufend |
| Anteil ungeprüfter Antworten (Zitationsfehler) | 0 | laufend |

### 6.2 Alarmregeln (Auszug)

| Alarm | Bedingung (Richtwert) | Schwere | Maßnahme |
| --- | --- | --- | --- |
| `QueryHighErrorRate` | 5xx-Anteil > 2 % über 10 min | Kritisch | Runbook Query-Ausfall |
| `QueryLatencyHigh` | p95 > SLO über 15 min | Warnung | Gateways/Index/LLM-Latenz prüfen |
| `AclStaleOrSyncFailed` | Quelle `stale` oder Sync-Fehler > 2 Läufe | Kritisch | Quelle pausieren, Admin informieren |
| `CrossTenantOrAclAlert` | jeder `acl.check`-Block > Schwelle oder Testfehler | Kritisch | Security-Incident-Prozess |
| `BudgetThreshold` | 80 % / 100 % Budget | Warnung/Kritisch | Admin informieren, Route ggf. sperren |
| `JobQueueBacklog` | ältester Job > 30 min oder Dead-Letter > 0 | Warnung | Worker/Queue prüfen |
| `FreshnessLagHigh` | p95 > 2× SLO | Warnung | Quelle/Scheduler/Worker prüfen |
| `PiiGuardUnavailable` | Fehlerrate > 1 % | Kritisch | Externe Routen blockiert, lokale prüfen |
| `BackupFailed` | Backup-Job fehlgeschlagen | Kritisch | Backup sofort wiederholen, Ursache prüfen |

Alarme werden über Alertmanager/Webhook/E-Mail zugestellt; jede Alarmregel verweist auf ein
Runbook (H7.2).

## 7. FinOps und Kapazitätssteuerung

- **Kostenzuordnung:** Jeder Gateway-Aufruf trägt `workspace_id`/`route`; Usage wird pro
  Query, Pipeline-Lauf und Tag aggregiert.
- **Kennzahlen:** Kosten pro 1.000 Dokumente, pro Query, pro aktivem Nutzer, Embedding-Cache-
  Hit-Rate, Anteil externer vs. lokaler Routen, Storage-Wachstum pro Quelle.
- **Steuerung:** Budgets/Rate-Limits (H4.5), Batch-Ingestion außerhalb von Spitzenzeiten,
  Caching, Alarmierung bei Abweichungen > 20 % vom Monatsplan.
- **Kapazität:** Dashboards für DB-Größe, Indexgröße, Queue-Tiefe und GPU-Auslastung;
  Schwellenwerte für Skalierung (HPA/Worker) und Kapazitätsplanung.

## 8. Evaluationsintegration

### 8.1 Offline-Evaluation (CI und geplante Läufe)

| Phase | Integration | Automatisierung |
| --- | --- | --- |
| **E0** (H5.1) | Eval-Runner als CLI, lädt Goldset-JSONL, erzeugt Report | CI-Job auf G0/G4-Smoke-Set |
| **E1** (H5.4/H5.5) | G1-Baseline, Judge-Kalibrierung, Gate-G1 | Release-Gate vor MVP-Abnahme |
| **E2** (H6.5) | G2/G3/G5, Mandanten-/ACL-/Red-Team-Szenarien, Lasttests | Release-Gate vor Enterprise-Launch |
| **E3** (H7.2) | Wiederkehrende Regressionläufe bei Modell-/Pipeline-/Indexänderungen | Wöchentlich + bei jedem Release |

- **Report-Speicherung:** `evaluation_run` in PostgreSQL, JSON/Markdown-Report im Objektspeicher
  (`tenant/reports/...`); Historie und Baseline-Vergleich über die Studio-API abrufbar.
- **Reproduzierbarkeit:** Jeder Lauf fixiert Dataset-Version, Pipeline-Version, Modell-IDs,
  Judge-Prompt-Version, Index-Generation und Konfiguration.
- **Regression-Gate:** Verschlechtert sich eine Kernmetrik über Toleranz (z. B. Recall@10
  −2 Punkte, ACL-Leak > 0), wird der Merge/Release blockiert.

### 8.2 Online-Signale

| Signal | Quelle | Nutzung |
| --- | --- | --- |
| **Verweigerungsquote** | `query_total{status}` | Zu hoch → Evidenzschwelle/Parser prüfen; zu niedrig → Halluzinationsrisiko |
| **Feedback-Rate** | `feedback`-Tabelle | Qualitative Fehleranalyse, Kandidaten für Goldset |
| **Latenz/Kosten pro Route** | Gateway-Metriken | Routing-Optimierung, Fallback-Entscheidungen |
| **Freshness/Ingestion-Fehler** | Ingestion-Metriken | Qualität der Datenbasis |
| **Stichproben-Review** | redigierte Query-Logs (opt-in) | Judge-Kalibrierung, neue Testfälle |
| **Drift** | Verteilung von Themen/Quellen/Sprachen | Neue Goldsets, Modell-/Chunking-Review |

### 8.3 Datenschutz in der Evaluation

- Goldsets enthalten keine echten personenbezogenen Daten ohne Freigabe; Testdaten werden
  anonymisiert/synthetisch erzeugt oder in einer isolierten Testinstanz verarbeitet.
- Feedback-Kommentare können Freitext enthalten → Aufbewahrung/Aufbereitung nach Policy,
  keine automatische Weitergabe an externe Dienste.
- Eval-Reports enthalten keine Rohdokumente, nur Metriken, Fehlercluster und ggf. redigierte
  Beispiele.

## 9. Betrieb der Observability-Komponenten

- Observability ist im `core`-Profil enthalten, kann aber abgeschaltet werden (dann bleiben
  Basis-Healthchecks und strukturierte Logs).
- Grafana-Zugriff über SSO/Proxy; Prometheus/Loki/OTel nicht öffentlich exponieren.
- Retention und Storage-Limits werden pro Kunde konfiguriert; Monitoring-Daten liegen in der
  Instanz (kein externer SaaS-Zwang).
- Upgrade der Observability-Komponenten erfolgt mit dem Plattform-Release.

## 10. Offene Punkte

| Punkt | Beschreibung | Klärung |
| --- | --- | --- |
| Konkrete Alarm-Schwellenwerte | nach ersten Lasttests/Realbetrieb kalibrieren | H5.5 / H7.2 |
| Trace-Sampling-Strategie | Tail-Sampling im Enterprise-Profil | H7.2 |
| Online-Eval-Pipeline | Automatische Stichprobenbewertung | E3 (H7.2) |
| Kapazitätsrechner | Storage/CPU/GPU-Formeln | H7.1 |

## 11. Verwandte Dokumente

- [Systemübersicht](./01-systemuebersicht.md)
- [Indexierung & Retrieval](./04-indexierung-und-retrieval.md)
- [KI-Gateway & Governance](./05-ki-gateway-und-governance.md)
- [Self-Hosting & Betrieb](./07-self-hosting-und-betrieb.md)
- [Sicherheit & DSGVO](./08-sicherheit-und-dsgvo.md)
- [Evaluationsframework](../validierung/03-evaluationsframework.md)
- [Nicht-funktionale Anforderungen](../produktarchitektur/06-nfr-und-qualitaetsziele.md)
- [H4 – Technische Architektur & ADRs](../roadmap/05-h4-technische-architektur.md)
