---
title: Module & Fähigkeiten
sidebar_label: Module & Fähigkeiten
sidebar_position: 2
slug: /produktarchitektur/module-und-faehigkeiten
description: Modulkatalog M1–M10 der Modular AI Platform mit Kernfähigkeiten, MVP-/Enterprise-Umfang und Abhängigkeiten.
---

# Module & Fähigkeiten

Dieser Modulkatalog übersetzt die Produktarchitektur in zehn konkrete Produktmodule (M1–M10).
Für jedes Modul sind Zweck, Kernfähigkeiten, Umfang im MVP (H5) und in der Enterprise-Edition
(H6/H7) sowie Abhängigkeiten beschrieben.

**Legende:** `MVP` = Bestandteil von H5 · `Enterprise` = H6/H7 oder kommerzielle Edition ·
`Später` = bewusst nach hinten priorisiert.

## 1. Modulübersicht

| ID | Modul | Kurzbeschreibung | Schwerpunkt |
| --- | --- | --- | --- |
| **M1** | Connector Catalog & Source Manager | Quellen konfigurieren, Credentials verwalten, Syncs planen und überwachen | Konnektoren & Ingestion |
| **M2** | Pipeline Studio & Spec Registry | Pipelines visuell und als YAML/JSON entwerfen, validieren, versionieren | Indexierungs-Pipeline |
| **M3** | Ingestion Runtime | Dokumente abrufen, parsen, chunken, anreichern, embedden, indexieren | Indexierungs-Pipeline |
| **M4** | Index & Storage Fabric | Austauschbare Indexziele und Speicher für Metadaten, Vektoren, Volltext, Objekte | Indexierungs-Pipeline |
| **M5** | AI Gateway & Governance | Modellrouting, PII-Schutz, Budgets, Caching, Modell-Policies | KI-Gateway |
| **M6** | Query & Answer Service | Hybrid-Retrieval, Reranking, Query-Router, Antworten mit Zitaten, API/SDK | Abfrage |
| **M7** | Identity, Policy & Audit | OIDC, RBAC, Mandanten, ACL-Erzwingung, Audit-Trail, Aufbewahrung | Governance |
| **M8** | Evaluation & Observability | Goldsets, Eval-Runner, Qualitäts-/Kosten-Dashboards, Traces, Alarme | Governance |
| **M9** | Admin Studio | Webbasierte Oberfläche für alle Builder- und Admin-Aufgaben | UX |
| **M10** | Deployment & Fleet Management | Referenz-Deployments, Preflight, Editionen, Backups, Upgrades, Offline-Bundles | Self-Hosting |

## 2. M1 – Connector Catalog & Source Manager

**Zweck:** Einheitliche Verwaltung aller Datenquellen und ihrer Synchronisation.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| Quelle anlegen/ändern/löschen mit Validierung | Ja | Ja | – |
| Credentials als Secret-Referenz (nie im Klartext in Pipeline-Specs) | Ja | Ja | – |
| Verbindungstest und Healthcheck | Ja | Ja | – |
| Manueller Sync, Zeitplan, Pause/Fortsetzen | Ja | Ja | – |
| Delta-Sync und Checkpoint-Wiederaufnahme | Ja (SMB, S3, M365, Web-Hash) | Ja (DocuWare, AD/Entra) | – |
| Include-/Exclude-Regeln (Pfade, Endungen, Größen, Zeiträume) | Ja | Ja | – |
| ACL-Sync und Principal-Mapping | Teilweise (SMB-SIDs lesen) | Vollständig (AD/Entra, DocuWare) | DATEV/SAP |
| Konnektor-Katalog mit Versionen und Kompatibilitätsmatrix | Basis | Erweitert | Marketplace |
| Sync-Historie und Fehlerdiagnose | Ja | Ja + Audit-Export | – |
| Quell-Konnektoren | SMB, Web, S3, M365 read-only | + WebDAV, NFS, Exchange, DocuWare, AD/Entra | + DATEV, SAP, DBs |

**Abhängigkeiten:** M3 (Ingestion Runtime), M7 (Secrets/Policy), M9 (Assistent), M10 (Deployment).

## 3. M2 – Pipeline Studio & Spec Registry

**Zweck:** Indexierungspipelines deklarativ beschreiben, prüfen, versionieren und veröffentlichen.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| YAML/JSON-Spezifikation mit Schema-Validierung | Ja | Ja | – |
| Visueller Pipeline-Editor (Knoten, Kanten, Parameter) | Basis (Lineareditor/Formular) | Vollständiger DAG-Editor | – |
| Versionierung, Diff, Kommentare, Rollback | Ja | Ja + Freigabeworkflow (Vier-Augen) | – |
| Dry-Run/Validierung mit Beispieldokumenten | Ja | Ja | – |
| Templates/Blueprints (z. B. „SMB → Hybrid-Index“, „DocuWare → Vertrags-RAG“) | 2–3 Templates | Template-Bibliothek | Partner-Marktplatz |
| GitOps-Import/Export und CI-Verknüpfung | Export/Import | Git-Sync, Policy-Checks | – |
| Abhängigkeitsprüfung bei Konnektor-/Modellwechsel | Basis | Erweitert | – |

**Abhängigkeiten:** M3 (Knotentypen), M4 (Indexziele), M5 (Modellreferenzen), M7 (Freigaben).

## 4. M3 – Ingestion Runtime

**Zweck:** Dokumente zuverlässig, nachvollziehbar und skalierbar in indexierbare Einheiten
überführen.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| Job-Queue mit Retries, Idempotenz, Dead-Letter-Queue | Ja | Ja + Prioritätsklassen | – |
| Parser für PDF, DOCX, PPTX, XLSX, TXT/MD, HTML, E-Mail (EML) | PDF, DOCX, TXT/MD, HTML, XLSX-Basis | + PPTX, EML, Scans mit OCR | + Spezialformate |
| OCR für Scans | Optional (Tesseract-Adapter) | Ja, mit Layout-Erhalt | – |
| Layout-/Tabellenerhalt (Docling-Adapter) | Ja (Basis) | Ja (erweitert) | – |
| Chunking-Strategien (fix, rekursiv, struktur-/überschreibungsbasiert) | Struktur + rekursiv | + Tabellen-/Fragen-Chunking | – |
| Enrichment: Sprache, Metadaten, Entitäten, Keywords | Sprache + Metadaten | + Entitäten/Klassifikation | Knowledge Graph |
| Embedding-Batching, Rate-Limits, Embedding-Cache | Ja | Ja | – |
| Lösch- und Aktualisierungspropagation (Quelle → Index) | Ja | Ja + Nachweis/Audit | – |
| Multi-Target-Write mit Idempotenz | Ja | Ja | – |
| Backfills und Reindexierung ohne Ausfall | Basis | Ja (blau-grün) | – |

**Abhängigkeiten:** M1 (Daten), M4 (Ziele), M5 (Embeddings/Modelle), M8 (Traces/Metriken).

## 5. M4 – Index & Storage Fabric

**Zweck:** Einheitliche Abstraktion über austauschbare Speicher- und Index-Backends.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| PostgreSQL als System of Record (Metadaten, ACLs, Lineage, Jobs) | Ja | Ja (HA) | – |
| Vektorindex: pgvector | Ja | Ja | – |
| Vektorindex: Qdrant-Adapter | Nein | Ja (empfohlenes Profil) | Weitere Adapter |
| Volltextindex: OpenSearch-Adapter (BM25, Hybrid) | Nein (Postgres-FTS als Fallback) | Ja | – |
| Objektspeicher (S3-kompatibel) für Roh-/Normalisierungsartefakte | Ja | Ja | – |
| Index-Snapshots, Reindex-Kommandos, Konsistenzprüfung | Basis | Ja | – |
| Mandanten-/Indexpartitionierung | Logisch (`tenant_id`) | Physisch/partitioniert | – |
| Verschlüsselung at rest (Storage/DB) | über Deployment | + KMS/CMK | – |

**Abhängigkeiten:** M3 (Schreibpfad), M6 (Lesepfad), M10 (Storage-Konfiguration).

## 6. M5 – AI Gateway & Governance

**Zweck:** Alle Modellaufrufe (Embedding, Reranking, LLM) zentral, policy-konform und
kostenkontrolliert ausführen.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| OpenAI-kompatible Gateway-Schicht (LiteLLM) | Ja | Ja | – |
| Modellrouten: lokale Modelle (vLLM/Ollama) und EU-gehostete Cloud-Modelle | Ja (mind. 1 lokale + 1 EU-Route) | Ja, mehrere | Weitere Provider |
| Modell-Policies: erlaubte Routen, Region, Datenklassifizierung | Basis | Vollständig | – |
| PII-Erkennung und Anonymisierung vor externen Calls (Presidio) | Ja (Erkennen + Pseudonymisieren) | + Re-Hydration, Custom Recognizer | – |
| Budgets, Rate-Limits, virtuelle Keys pro Mandant/Team | Ja (Basis) | Ja (vollständig) | – |
| Embedding- und Query-Cache | Ja | Ja (verteilt) | Semantischer Cache |
| Prompt-/Response-Logging mit Redaktion und Aufbewahrungsregeln | Ja (redigiert) | + Audit-Export, Retention-Policies | – |
| Fallback- und Retry-Strategien | Basis | Ja | – |
| Guardrails (Prompt-Injection-Hinweise, Output-Prüfung) | Basis | Erweitert | – |

**Abhängigkeiten:** M7 (Keys/Policy), M8 (Kosten-/Qualitätsmetriken), M2 (Modellreferenzen).

## 7. M6 – Query & Answer Service

**Zweck:** Aus Fragen berechtigungskonforme, zitierte und qualitativ hochwertige Antworten
erzeugen – über API, UI und SDK.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| Hybrid-Retrieval (Dense + BM25 + RRF) | Ja (pgvector + FTS; Qdrant/OpenSearch im Enterprise-Profil) | Ja | – |
| Metadatenfilter (Quelle, Sprache, Zeit, Domäne, ACL) | Ja | Ja | – |
| Cross-Encoder-Reranking | Ja (konfigurierbar, lokales Modell) | Ja | – |
| ACL-Filterung als harte Bedingung | Ja | Ja + Mandanten-/RLS | – |
| Antwortgenerierung mit Zitaten (Dokument, Seite, Abschnitt) | Ja | Ja | – |
| Verweigerungs-/Unsicherheitsmodus | Ja | Ja + Kalibrierung | – |
| Query-Router inkl. strukturierter/metadatenbasierter Abfragen | Basis (Metadatenfilter) | Text-to-SQL mit Guardrails (H6.4) | Föderierte Abfragen |
| Multi-Hop/Agentic Retrieval | Nein | Optional (Beta) | Ja |
| Query-API (REST), Streaming (SSE), SDK | REST + SSE | + Webhooks, Batch | – |
| Query-Cache und Antwort-Feedback | Ja (Cache), Feedback-Basis | + Analyse | – |

**Abhängigkeiten:** M4 (Index), M5 (LLM/Embeddings), M7 (ACL), M8 (Evaluation).

## 8. M7 – Identity, Policy & Audit

**Zweck:** Wer darf was sehen, konfigurieren und nachvollziehen?

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| Lokale Benutzerverwaltung (Bootstrap-Admin) | Ja | Ja | – |
| OIDC-Login (Keycloak, Entra ID, Authentik) | Ja (ein Provider) | Ja (Multi-Provider, Gruppen-Mapping) | SCIM |
| RBAC-Rollen und Workspace-Mitgliedschaften | Ja | Ja | – |
| Mandantenfähigkeit | Single-Tenant-Basis (`tenant_id` vorbereitet) | Vollständig multi-tenant | – |
| ACL-Index und serverseitige Durchsetzung | Ja | Ja | – |
| Fail-Closed bei fehlenden ACLs | Ja | Ja | – |
| Audit-Trail (Konfiguration, Sync, Abfrage-Metadaten, Löschung) | Basis | Vollständig, exportierbar, manipulationssicher | – |
| Aufbewahrungs- und Löschregeln | Basis | Vollständig | – |
| Break-Glass-Zugriff mit Begründung und Audit | Nein | Ja | – |

**Abhängigkeiten:** Alle Module (Policy-Entscheidungen), M10 (Auth-Konfiguration).

## 9. M8 – Evaluation & Observability

**Zweck:** Qualität, Sicherheit, Performance und Kosten messbar und steuerbar machen.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| Eval-Runner für Goldsets (Retrieval, Antwort, ACL, Latenz) | Ja (CLI, G0/G1) | Ja (G2/G3/G5, Red-Team) | Kontinuierliche Online-Evals |
| Report-Generierung (JSON/Markdown) und Versionsvergleich | Ja | Ja | – |
| OpenTelemetry-Traces für Ingestion, Retrieval, LLM-Calls | Basis | Vollständig | – |
| Prometheus-Metriken und Grafana-Dashboards | Basis | Vollständig | – |
| Kosten-Dashboards (Tokens, Embeddings, Speicher) pro Mandant | Basis | Vollständig | Chargeback |
| Alarme (Fehler, Latenz, Budget, Freshness) | Basis | Erweitert | – |
| Qualitäts-Monitoring in Produktion (Feedback, Drift) | Nein | Basis (H7.2) | Ja |

**Abhängigkeiten:** M3, M5, M6 (Telemetrie), M10 (Monitoring-Stack).

## 10. M9 – Admin Studio

**Zweck:** Die Produktoberfläche für Admins, Builder und Auditoren – schnell erlernbar und
vollständig in Spezifikationen übersetzt.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| Quelle hinzufügen und Verbindung testen (Assistent) | Ja | Ja | – |
| Pipeline-Editor mit Formular + YAML-Ansicht | Ja (Basis) | Ja (DAG-Editor, Freigaben) | – |
| Sync-Übersicht und Fehlerdetails | Ja | Ja | – |
| Query-Playground mit Zitaten und ACL-Testnutzer | Ja | Ja | – |
| Benutzer-/Rollenverwaltung | Ja (Basis) | Ja (Gruppen-Mapping) | – |
| Evaluations-Cockpit | Basis (Report-Ansicht) | Ja | – |
| Audit-Ansicht und Export | Nein | Ja | – |
| Mandanten-/Fleet-Übersicht | Nein | Ja | – |
| Barrierefreiheit (WCAG 2.2 AA) | Basis | Vollständig geprüft | – |

**Abhängigkeiten:** M1–M8 (API-Schicht), Designsystem.

## 11. M10 – Deployment & Fleet Management

**Zweck:** Die Plattform reproduzierbar, wartbar und souverän beim Kunden oder in der EU-Cloud
betreiben.

| Fähigkeit | MVP (H5) | Enterprise | Später |
| --- | --- | --- | --- |
| Docker-Compose-Referenz-Deployment (Single-Node) | Ja | Ja (Dev/Pilot) | – |
| Helm-Chart für Kubernetes (HA-fähig) | Nein | Ja | – |
| Air-Gapped-Offline-Bundle (Images, Modelle, Helm-Charts) | Nein | Ja | – |
| Preflight-/Doctor-Checks (Ressourcen, Dependencies, Ports, Zertifikate) | Basis | Ja | – |
| Backup-/Restore-Skripte und dokumentierte RPO/RTO | Basis | Ja | – |
| Edition-/Lizenzprüfung (offline-fähig) | Nein | Ja | – |
| Upgrade-/Migrationsmechanismus mit Rollback | Basis | Ja | – |
| GitOps-/CI-Unterstützung (Values, Kustomize) | Nein | Ja | – |
| Fleet-Übersicht über mehrere Instanzen | Nein | Ja (optional) | – |

**Abhängigkeiten:** M4 (Storage), M7 (Secrets), M8 (Monitoring), H7-Referenztopologien.

## 12. Fähigkeitsmatrix nach Editionen (Kurzfassung)

| Fähigkeit | Community | Enterprise | Partner/OEM |
| --- | --- | --- | --- |
| Kernmodule M2–M6, M8 (Basis), M9 (Basis) | Ja | Ja | Ja |
| Baseline-Konnektoren (SMB, Web, S3, M365 read-only) | Ja | Ja | Ja |
| DACH-Konnektoren (DocuWare, WebDAV, NFS, Exchange) | Nein | Ja | Ja |
| AD-/Entra-ACL-Sync, Mandanten, Audit-Export, Break-Glass | Nein | Ja | Ja |
| HA-Helm-Chart, Air-Gapped-Bundle, Support | Nein | Ja | Ja |
| DATEV-/SAP-Konnektoren | Nein | Optional | Ja (Partner) |
| White-Label-/OEM-Rechte | Nein | Nein | Ja |
| Multi-Tenant-Fleet-Management | Nein | Optional | Ja |

## 13. Verwandte Dokumente

- [Produktarchitektur](./01-produktarchitektur.md)
- [Rollen, Mandanten & Berechtigungen](./03-rollen-und-berechtigungen.md)
- [Editions & Packaging](./05-editions-und-packaging.md)
- [Nicht-funktionale Anforderungen](./06-nfr-und-qualitaetsziele.md)
- [H5 – MVP – Sovereign Core](../roadmap/06-h5-mvp-core-plattform.md)
- [H6 – Enterprise-Konnektoren & Governance](../roadmap/07-h6-enterprise-und-governance.md)
