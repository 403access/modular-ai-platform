---
title: Self-Hosting & Betrieb
sidebar_label: Self-Hosting & Betrieb
sidebar_position: 7
slug: /technische-architektur/self-hosting-und-betrieb
description: Deployment-Topologien, Referenzhardware, Netzwerk, Backups, Upgrades, Air-Gapped-Betrieb und Betriebsmodell der Modular AI Platform.
---

# Self-Hosting & Betrieb

Dieses Dokument ist Bestandteil von **H4.7**. Es beschreibt, wie die Modular AI Platform
reproduzierbar installiert, betrieben, gesichert und aktualisiert wird – on-premises, in einer
EU-Cloud oder air-gapped.

## 1. Betriebsprofile

| Profil | Enthaltene Komponenten | Zielumgebung |
| --- | --- | --- |
| **`minimal`** | reverse-proxy/nginx + web, control-api, query-api, worker, ai-gateway, mock-llm (nur Dev), postgres, redis, S3-kompatibler Objektspeicher | Entwicklung, Demo, sehr kleine Installationen |
| **`core`** | wie `minimal` + Observability-Basis (otel-collector, prometheus, grafana, loki) + Backup-Jobs | Pilot, kleine Produktion (≤ 50 Nutzer) |
| **`local-ai`** | `core` + vLLM/TEI (GPU- oder CPU-Inferenz) | souveräner Betrieb ohne externe Modellrouten |
| **`enterprise`** | Helm-Deployment mit HA-Replikas, Qdrant, OpenSearch, externem S3, Managed PostgreSQL, SSO, HA-Observability | Enterprise, Private Cloud, mehrere Hundert Nutzer |
| **`air-gapped`** | `enterprise` oder `local-ai` + Offline-Bundle und signierte Lizenz | regulierte Umgebungen ohne Internetzugang |

## 2. Referenztopologien

### 2.1 Docker Compose (Single-Node)

- **Einsatz:** MVP, Pilot, Entwicklung, kleine Produktion.
- **Aufbau:** Eine VM (oder ein Host) betreibt alle Container über `docker compose` mit
  benannten Volumes für PostgreSQL, Redis, S3-kompatiblen Objektspeicher (Dev: SeaweedFS) und
  optional Qdrant/OpenSearch.
- **Reverse Proxy:** Nginx/Caddy/Traefik terminiert TLS und routet `/` → `web` (Studio),
  `/api/v1/query*` → `query-api`, übrige `/api/*` → `control-api`.
- **Persistenz:** Alle zustandsbehafteten Daten liegen in Volumes oder externem S3/Postgres;
  Container sind austauschbar.
- **Grenzen:** Kein HA; Wartungsfenster für Upgrades; geeignet bis ca. 50 aktive Nutzer und
  10.000 Dokumente (Planungswert).

### 2.2 Kubernetes / Helm (Enterprise)

- **Einsatz:** Enterprise, Private Cloud, Multi-Tenant, HA-Anforderungen.
- **Aufbau:** Helm-Chart mit Deployments/StatefulSets, Services, Ingress, NetworkPolicies,
  PodDisruptionBudgets, HorizontalPodAutoscalern (API/Worker) und Konfiguration über
  `values.yaml`.
- **Abhängigkeiten:** PostgreSQL (HA/Managed oder Operator), S3-kompatibler Objektspeicher,
  Redis (HA), Qdrant/OpenSearch (optional, HA), Secret-Manager, Zertifikatsmanagement
  (cert-manager), Ingress-Controller.
- **Worker-Pools:** getrennte Deployments für `ingest`, `evaluation`, `maintenance`, optional
  `gpu` mit Node-Selectors/Tolerations.
- **Zero-Downtime-Ziel:** Rolling Updates für zustandslose Dienste; Datenbankmigrationen
  abwärtskompatibel (expand/contract).

### 2.3 Air-Gapped

- **Offline-Bundle:** OCI-Images (alle Komponenten + optionale Modelle), Helm-Charts,
  Compose-Dateien, SBOM, Checksummen, Release Notes, Signatur.
- **Import:** Kunde lädt das Bundle in eine interne Registry/auf den Host, verifiziert
  Signaturen/Hashes und führt die gleichen Installationsschritte ohne Internetzugriff aus.
- **Lizenz:** Signierte Offline-Lizenzdatei mit Ablauf und Grace-Periode (z. B. 30 Tage),
  damit ein ausgelaufener Vertrag den Betrieb nicht sofort stoppt.
- **Modelle:** Lokale Modelle werden als Gewichte im Bundle mitgeliefert oder aus einem
  internen Modell-Repository bezogen.
- **Updates:** gleicher Prozess mit neuem Bundle; Sicherheitsupdates werden mindestens
  quartalsweise bereitgestellt (Enterprise-SLA).

### 2.4 Referenzdiagramm (Compose Core)

```mermaid
flowchart TB
    U["Browser / API-Client"] -->|"443/TLS"| RP["reverse-proxy / nginx"]
    RP -->|"/"| ST["web (Studio)"]
    RP -->|"/api/"| CA["control-api (Hono)"]
    RP -->|"/api/v1/query*"| QA["query-api (Hono)"]

    CA --> PG[("postgres + pgvector")]
    CA --> RD[("redis")]
    CA --> S3[("object-store<br/>S3-kompatibel (Dev: SeaweedFS)")]
    QA --> PG
    QA --> RD
    QA --> S3
    QA --> GW["ai-gateway"]
    WK["worker"] --> PG
    WK --> RD
    WK --> S3
    WK --> GW
    GW --> PII["pii-guard"]
    GW --> AI["lokale Modelle<br/>(vLLM/TEI) oder EU-Route"]
    CA -. OTLP .-> OC["otel-collector"]
    QA -. OTLP .-> OC
    WK -. OTLP .-> OC
    GW -. OTLP .-> OC
```

## 3. Referenzhardware (Planungswerte)

> Die Werte sind Startpunkte für H5.5/H7.1 und werden durch Lasttests kalibriert.

| Profil | CPU | RAM | Storage | GPU | Annahme |
| --- | --- | --- | --- | --- | --- |
| **Entwicklung** | 4 vCPU | 16 GB | 100 GB SSD | – | 1 Entwickler:in, synthetische Daten, externe/EU-Modellroute oder kleines lokales Modell |
| **Pilot (`core`)** | 8 vCPU | 32 GB | 500 GB SSD | optional 1× 24 GB VRAM für 7–14B-Modell | ≤ 50 Nutzer, 10.000 Dokumente, 1–2 Quellen |
| **Pilot (`local-ai`)** | 12 vCPU | 64 GB | 1 TB SSD | 1× 48 GB VRAM (oder 2× 24 GB) | lokale LLM-/Embedding-/Rerank-Modelle, ≤ 50 Nutzer |
| **Enterprise (App-Ebene)** | 3 Nodes × 16 vCPU | 3 × 64 GB | 3 × 500 GB | optional GPU-Pool | 1.000+ Nutzer, HA, Qdrant/OpenSearch |
| **Enterprise Daten** | 8 vCPU | 64 GB | 2 TB NVMe | – | PostgreSQL HA + Qdrant/OpenSearch (jeweils 3 Nodes) + S3 |
| **Embedding/Ingestion-Burst** | 8 vCPU | 32 GB | 1 TB SSD | – | 1 Mio. Dokumente, Batch-Reindex über Worker-Skalierung |

**Hinweise:** Objektspeicher wächst mit Rohdokumenten + normalisierten Artefakten (Faustregel:
3–5× Rohdaten); Vektorspeicher skaliert mit Chunk-Anzahl × Dimension × 4 Bytes (plus
HNSW-Overhead). Konkrete Werte werden in H7.1 als Kapazitätsrechner dokumentiert.

## 4. Netzwerk und Ports

| Dienst | Standardport (intern) | Exposition | Hinweise |
| --- | --- | --- | --- |
| reverse-proxy | 443 (extern), 80 (Redirect) | öffentlich/Intranet | Nur 443 nach außen; HSTS, Security-Header |
| web (Studio) | 80 | nur über Proxy | Nginx liefert SPA + Proxy-Regeln |
| control-api | 8000 | nur über Proxy | `/api/` (Hono/Bun) |
| query-api | 8000 | nur über Proxy | `/api/v1/query*` (Hono/Bun) |
| worker | 8000 | intern | Health/Heartbeat (Host-Mapping 8003) |
| mock-llm (nur Dev) | 8090 | intern/Host | deterministischer OpenAI-kompatibler Mock |
| ai-gateway (LiteLLM) | 4000 | intern | Python-Sidecar, nur aus App-Zone |
| pii-guard | 8000 | intern | nur Gateway |
| postgres | 5432 | intern | TLS optional im internen Netz, empfohlen |
| redis | 6379 | intern | Passwort/TLS im Enterprise-Profil |
| qdrant | 6333 (HTTP), 6334 (gRPC) | intern | optional |
| opensearch | 9200 | intern | optional; Security-Plugin/TLS empfohlen |
| object-store (S3-kompatibel) | 8333 intern (Dev: SeaweedFS; Host 9000); produktiv 9000/443 | intern | Dev ohne Auth; produktiv TLS + Least-Privilege-Keys |
| otel-collector | 4317 (gRPC), 4318 (HTTP) | intern | OTLP |
| prometheus / grafana / loki | 9090 / 3000 / 3100 | Grafana optional per SSO | Monitoring |

**Egress-Regeln (Allowlist):**

- Quellsysteme (M365/Graph, DocuWare, SMB/NFS, Web-Ziele der Kunden),
- Identity Provider (OIDC),
- freigegebene Modell-Endpunkte (nur bei externer Route),
- Monitoring-/SIEM-Ziel (falls extern),
- Update-/Lizenzendpunkt (nur Enterprise; im Air-Gapped-Betrieb deaktiviert).

## 5. Konfiguration und Secrets

- **Konfiguration:** `.env` (Compose) bzw. `values.yaml` (Helm) mit dokumentierten Pflichtwerten:
  Domains, TLS, OIDC, Datenbank, S3, Redis, Gateway-Routen, Telemetrie, Backup-Ziel.
- **Secrets:** Im Compose-Betrieb Dateien mit restriktiven Rechten oder Docker/K8s-Secrets;
  im Enterprise-Betrieb externe Secret-Manager (Vault, Cloud-KMS) über CSI/External Secrets.
  Secrets stehen nie in Pipeline-Specs, Logs oder API-Antworten.
- **Validierung:** `preflight`/`doctor` prüft vor dem Start Pflichtwerte, Erreichbarkeit,
  TLS-Zertifikate, Ressourcen, Datenbankmigrationen und Portkonflikte.
- **Konfigurationsdrift:** Die aktive Konfiguration wird (ohne Secrets) in der Instanz
  versioniert und über `GET /api/v1/workspaces/{ws}`/Admin-Status sichtbar gemacht.

## 6. Backups, Restore und Disaster Recovery

### 6.1 Sicherungsgegenstände

| Gegenstand | Methode | Frequenz (Pilot) | Aufbewahrung |
| --- | --- | --- | --- |
| PostgreSQL | `pg_dump`/PITR (WAL-Archivierung), verschlüsselt | täglich voll + kontinuierlich WAL (Enterprise) | 14–30 Tage (konfigurierbar) |
| Objektspeicher | Bucket-Replikation/Versionierung oder Snapshot | täglich inkrementell | 14–30 Tage |
| Qdrant/OpenSearch | Snapshots bzw. Reindex aus PostgreSQL/Objektspeicher | wöchentlich; Reindex als Fallback | 7–14 Tage |
| Konfiguration/Specs | in PostgreSQL + Git-Export | mit DB-Backup | wie DB |
| Secrets | im Secret-Store (nicht im DB-Backup) | n/a | nach Secret-Policy |
| Audit-Log | in DB-Backup + optional unveränderlicher Export | mit DB-Backup | gemäß Retention (z. B. 12 Monate) |

**Wichtig:** Vektoren/Indizes sind im Zweifel aus PostgreSQL + Objektspeicher rekonstruierbar;
Backups von Metadaten, ACLs, Audit und Rohdokumenten haben Priorität.

### 6.2 RPO/RTO (Planungswerte)

| Modus | RPO | RTO | Erreichung |
| --- | --- | --- | --- |
| Compose `core` (Pilot) | ≤ 24 h | ≤ 8 h | tägliches Backup, dokumentierter Restore, Neuaufbau der Indizes |
| Helm Enterprise | ≤ 1 h | ≤ 4 h (Kern ≤ 2 h) | PITR, HA-Datenbank, Snapshots, geübter DR-Run |

### 6.3 Restore-Ablauf (Kurzfassung)

1. Neue/bereinigte Zielumgebung mit gleicher Version und Konfiguration bereitstellen.
2. Secrets aus Secret-Store wiederherstellen, Konfiguration prüfen.
3. PostgreSQL-Backup einspielen (oder PITR), Migrationen prüfen.
4. Objektspeicher-Backup einspielen.
5. Externe Indexe aus Snapshots wiederherstellen oder Reindex-/Reconcile-Job starten.
6. Healthchecks, Stichproben-Queries, ACL-Testfälle, Audit-Kontinuität prüfen.
7. Restore-Protokoll mit Dauer, Datenstand (RPO erreicht?) und Abweichungen ablegen.

**Übung:** Mindestens einmal vor Gate G1, danach quartalsweise (Enterprise) mit Nachweis.

## 7. Upgrades und Rollback

1. **Release Notes & Migrationen lesen:** Breaking Changes, neue Pflichtwerte, Schema-Migrationen.
2. **Pre-Upgrade-Backup** erstellen und Restore-Fähigkeit verifizieren.
3. **Migrationsmodus:** Datenbankmigrationen sind expand/contract-freundlich; die vorherige
   Anwendung Version bleibt während der Migration lauffähig (Enterprise Rolling Upgrade).
4. **Deployment:** Compose `docker compose pull && docker compose up -d`; Helm `helm upgrade`
   mit neuen Values/Images.
5. **Healthchecks & Smoke-Tests:** `/healthz`, Query-Smoke-Test, ACL-Test, Ingestion-Testjob.
6. **Rollback:** Compose/Helm auf vorherige Version; Datenbank-Rollback nur über Migrations-
   Down-Pfad oder Backup (bei expand/contract in der Regel nicht nötig).

## 8. GitOps und Automatisierung (Enterprise)

- Helm-Values und Kundenkonfiguration werden in Git versioniert; Pipeline-Specs werden über
  `mapctl apply -f` oder API aus Git ausgerollt.
- CI/CD prüft Specs (Validierung, Policy-Checks) vor dem Apply; Produktions-Deployments
  erfolgen über GitOps-Controller (Argo CD/Flux) oder Kunden-Pipelines.
- Umgebungen: `dev`, `staging`, `production` mit getrennten Secrets, Datenbanken und Domains.

## 9. Betriebsmodell und Verantwortlichkeiten

| Aufgabe | Kunde (Self-Hosting) | Anbieter/Partner (Enterprise-Support) |
| --- | --- | --- |
| Infrastruktur, Netzwerk, OS-Patching | Verantwortlich | Beratung |
| Deployment, Upgrades | Verantwortlich (mit Runbooks) | Unterstützung, Bereitstellung von Releases/Offline-Bundles |
| Backup-Durchführung & Restore-Tests | Verantwortlich | Vorlage, Review auf Wunsch |
| Monitoring/Alarme | Verantwortlich | Dashboards, Alarmregeln, SLO-Definitionen |
| Quellen/Credentials, Berechtigungen | Verantwortlich | Unterstützung bei Konfiguration |
| Sicherheitsupdates der Plattform | Einspielen | Bereitstellung, Schwachstelleninformationen |
| Incident Response (Plattform) | Erstanalyse | Eskalation, Root-Cause-Analyse |

## 10. Offene Punkte

| Punkt | Beschreibung | Klärung |
| --- | --- | --- |
| Kapazitätsrechner | Formeln/Tabellen für Speicher-, RAM- und GPU-Bedarf | H7.1 |
| Konkrete SLO-/Alarmregeln | Schwellenwerte je Metrik | H7.2 |
| Upgrade-Automatisierung | Konkrete CI-Jobs/Helm-Hooks | H5.5 (Compose), H7.2 (Helm) |
| Multi-Arch-Images | amd64 + arm64 | H7.4/H8 |

## 11. Verwandte Dokumente

- [Systemübersicht](./01-systemuebersicht.md)
- [Sicherheit & DSGVO](./08-sicherheit-und-dsgvo.md)
- [Observability & Evaluation](./09-observability-und-evaluation.md)
- [Architekturentscheidungen](./10-architekturentscheidungen.md)
- [Nicht-funktionale Anforderungen](../produktarchitektur/06-nfr-und-qualitaetsziele.md)
- [H7 – Self-Hosting, Betrieb & Compliance](../roadmap/08-h7-betrieb-und-compliance.md)
