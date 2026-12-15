---
title: Deployment-Topologien & Referenzarchitekturen
sidebar_label: Deployment-Topologien
sidebar_position: 1
slug: /betrieb/deployment-topologien
description: Referenztopologien (Compose, Kubernetes/Helm, Air-Gapped), Kapazitätsmodell, Netzwerkmatrix, HA und Deployment-Checklisten der Modular AI Platform.
---

# Deployment-Topologien & Referenzarchitekturen

Dieses Dokument ist das Lieferobjekt von **H7.1**. Es beschreibt, wie die Modular AI Platform
in unterschiedlichen Umgebungen dimensioniert, vernetzt, installiert und übergeben wird.

## 1. Topologieübersicht

| Topologie | Zielumgebung | Nutzer / Dokumente (Richtwert) | HA | Betriebsverantwortung |
| --- | --- | --- | --- | --- |
| **T1 – Compose Core** | Einzelne VM, Pilot, kleines Unternehmen | ≤ 50 Nutzer, ≤ 10.000 Dokumente | Nein (Wartungsfenster) | Kunde/Partner |
| **T2 – Compose Local AI** | On-Premises mit GPU/CPU-Inferenz | ≤ 50 Nutzer, ≤ 10.000 Dokumente, lokale Modelle | Nein | Kunde/Partner |
| **T3 – Kubernetes/Helm Enterprise** | Private Cloud, Rechenzentrum, Managed Kubernetes (EU) | 1.000+ Nutzer, 1 Mio.+ Dokumente, mehrere Mandanten | Ja | Kunde/Partner, Support durch Anbieter |
| **T4 – Air-Gapped Enterprise** | Regulierte Umgebungen ohne Internetzugang | wie T3 | Ja (innerhalb der Zone) | Kunde, Offline-Updates durch Anbieter |

## 2. T1/T2 – Docker Compose

### 2.1 Komponenten und Ressourcen

| Komponente | T1 (Core) | T2 (Local AI) | Anmerkung |
| --- | --- | --- | --- |
| reverse-proxy (Caddy/Traefik) | 0,5 vCPU / 0,5 GB | 0,5 vCPU / 0,5 GB | TLS, Routing |
| studio | 0,25 vCPU / 0,25 GB | 0,25 vCPU / 0,25 GB | statische Dateien |
| control-api | 1 vCPU / 2 GB | 1 vCPU / 2 GB | Hono auf Bun |
| query-api | 2 vCPU / 4 GB | 2 vCPU / 4 GB | Retrieval + Orchestrierung |
| worker (ingest/eval) | 2 vCPU / 4 GB | 2 vCPU / 4 GB | Parsing benötigt RAM-Spitzen |
| ai-gateway + pii-guard | 1 vCPU / 2 GB | 1 vCPU / 2 GB | LiteLLM + Presidio |
| PostgreSQL/pgvector | 2 vCPU / 8 GB | 2 vCPU / 8 GB | Daten + Vektoren |
| Redis | 0,5 vCPU / 1 GB | 0,5 vCPU / 1 GB | Cache/Locks |
| S3-kompatibler Objektspeicher (Dev: SeaweedFS) | 1 vCPU / 2 GB | 1 vCPU / 2 GB | Objektspeicher |
| Observability (optional) | 1 vCPU / 4 GB | 1 vCPU / 4 GB | OTel/Prometheus/Grafana/Loki |
| vLLM/TEI (optional) | – | GPU 24–48 GB VRAM / 16–32 GB RAM | lokale Modelle |
| **Summe (Richtwert)** | **8 vCPU / 32 GB / 500 GB SSD** | **12 vCPU / 64 GB / 1 TB SSD + GPU** | plus Wachstumsreserve |

### 2.2 Speicher- und Datenwachstum

| Datenart | Faustregel |
| --- | --- |
| Rohdokumente (Objektspeicher) | 1× Originaldokumente |
| Normalisierte Artefakte (JSON/Markdown) | 0,5–1,5× Rohdaten |
| PostgreSQL (Metadaten, Chunks, ACLs, Jobs) | ~2–6 KB pro Chunk + Text (Ø 1–2 KB) + Overhead |
| Vektoren (pgvector) | `Chunks × Dimension × 4 Bytes` + HNSW-Overhead (ca. 30–60 %) |
| Qdrant/OpenSearch (Enterprise) | ähnlich Vektoren + Inverted Index (30–80 % Zusatz) |
| Backups | 1,5–2,5× aktiv genutzter Datenbestand (je Aufbewahrung) |
| Logs/Traces | 1–5 GB pro Monat (Pilot, 50 Nutzer), stark konfigurationsabhängig |

**Beispiel:** 10.000 Dokumente à 10 Seiten, 6 Chunks/Seite (60.000 Chunks), Dimension 1024 →
Vektoren ≈ 60.000 × 1024 × 4 B ≈ 246 MB; mit HNSW-Overhead ≈ 0,3–0,4 GB. Bei 1 Mio. Dokumenten
skaliert dies auf 30–40 GB Vektoren plus Text/Metadaten – verteilte Indizes (T3) werden nötig.

## 3. T3 – Kubernetes/Helm Enterprise

### 3.1 Referenzarchitektur

```mermaid
flowchart TB
    subgraph Ingress["Ingress / Edge"]
        LB["Load Balancer + WAF (optional)"]
        ING["Ingress Controller + TLS"]
    end
    subgraph K8s["Kubernetes-Cluster (EU-Region / Rechenzentrum)"]
        ST["studio (2+ Replicas)"]
        CA["control-api (2+ Replicas)"]
        QA["query-api (2+ Replicas, HPA)"]
        WK["worker ingest/eval/maintenance (HPA, getrennte Pools)"]
        GW["ai-gateway (2 Replicas)"]
        PII["pii-guard (2 Replicas)"]
        OBS["OTel Collector / Prometheus / Grafana / Loki"]
    end
    subgraph Managed["Managed / externe Dienste (EU)"]
        PG[("PostgreSQL HA + PITR")]
        QD[("Qdrant Cluster")]
        OS[("OpenSearch Cluster")]
        S3[("S3-kompatibler Objektspeicher")]
        RD[("Redis HA")]
        SM["Secret Manager / KMS"]
    end
    LB --> ING --> ST
    ING --> CA
    ING --> QA
    CA --> PG
    CA --> RD
    CA --> S3
    QA --> PG
    QA --> QD
    QA --> OS
    QA --> GW
    WK --> PG
    WK --> S3
    WK --> QD
    WK --> OS
    WK --> GW
    GW --> PII
    GW --> LLM["Lokale Modelle (GPU-Pool)<br/>oder EU-Modellroute"]
    ST & CA & QA & WK & GW --> OBS
    CA & QA & WK & GW --> SM
```

### 3.2 HA-Eigenschaften

- **Zustandslose Dienste:** mindestens 2 Replikas, Anti-Affinity über Zonen/Nodes,
  PodDisruptionBudgets, Rolling Updates mit `maxUnavailable: 0`.
- **Datenbank:** Managed PostgreSQL mit HA und Point-in-Time-Recovery (RPO ≤ 1 h, RTO ≤ 4 h).
- **Indizes:** Qdrant/OpenSearch mit Replikation (≥ 1 Replica) und Snapshots; Reindex bleibt
  Fallback.
- **Objektspeicher:** versioniert/repliziert, getrennt vom Cluster oder als Managed Service.
- **Worker:** getrennte Deployments/Pools für `ingest`, `evaluation`, `maintenance`, optional
  `gpu`; HPA nach Queue-Tiefe (KEDA) oder CPU.
- **Observability:** HA-Prometheus oder Managed Monitoring, zentrale Logs, Alerting an
  Kunden-On-Call/SIEM.

### 3.3 GitOps-Repository-Struktur (Vorschlag)

```text
deploy-repo/
  clusters/
    customer-a-prod/
      values.yaml            # Referenzen auf Secrets, keine Klartext-Secrets
      kustomization.yaml
  apps/
    modular-ai-platform/
      helm/                  # Chart-Version (gepinnt)
  policies/
    kyverno-or-opa/          # z. B. Non-Root, Image-Signatur, Ressourcenlimits
```

## 4. T4 – Air-Gapped Enterprise

| Schritt | Aktivität | Nachweis |
| --- | --- | --- |
| 1. Bundle erstellen | OCI-Images, Helm-Charts, Compose-Dateien, Modelle, SBOM, Checksummen, Release Notes | Signiertes Bundle-Manifest |
| 2. Transfer | Über kontrolliertes Medium (Data Diode/Wechselmedium) in die isolierte Zone | Transferprotokoll |
| 3. Verifikation | Signaturen/Hashes prüfen, SBOM abgleichen | Prüfprotokoll |
| 4. Import | In interne Registry/auf Hosts laden | Registry-/Host-Nachweis |
| 5. Installation | `helm install`/Compose mit Offline-Werten, lokale Modelle | Installationsprotokoll |
| 6. Lizenz | Signierte Offline-Lizenzdatei mit Ablauf und Grace-Periode (z. B. 30 Tage) | Lizenzstatus in der Instanz |
| 7. Updates | Quartalsweise Sicherheitsupdates oder bei kritischen Findings | Update-/Rollback-Protokoll |

**Einschränkungen:** Keine externen Modellrouten, keine Online-Telemetrie, keine automatischen
Update-Prüfungen; Uhrzeit-/Zeitstempelabweichungen führen zu Fail-Closed bei abgelaufenen
Lizenzen nach der Grace-Periode.

## 5. Netzwerk- und Firewall-Matrix

| Von → Nach | Protokoll/Port | Zweck | Pflicht? |
| --- | --- | --- | --- |
| Nutzer → reverse-proxy | TCP 443 | UI/API | Ja |
| reverse-proxy → studio/control-api/query-api | HTTP 80/8000 | Routing | Ja |
| control-api/query-api/worker → PostgreSQL | TCP 5432 | Daten | Ja |
| control-api/query-api/worker → Redis | TCP 6379 | Cache/Locks | Ja |
| control-api/query-api/worker → S3 | TCP 443/9000 | Objekte | Ja |
| query-api/worker → ai-gateway | HTTP 4000 | Modellaufrufe | Ja |
| ai-gateway → pii-guard | HTTP 8000 | PII-Schutz | Ja (bei externen Routen) |
| query-api/worker → Qdrant/OpenSearch | 6333/6334, 9200 | Enterprise-Indizes | Enterprise |
| ai-gateway → lokale Modelle | HTTP 8000/8080 | vLLM/TEI | bei lokalen Modellen |
| ai-gateway → externe Modell-Endpunkte | TCP 443 | EU-Modellroute | optional, per Policy |
| Dienste → OTel-Collector | 4317/4318 | Telemetrie | optional |
| Dienste → Quellsysteme | HTTPS (443), SMB (445), NFS (2049), LDAP (636/389) | Ingestion | je Quelle |
| Dienste → Identity Provider | TCP 443 | OIDC | Ja |
| Monitoring → Alerting/E-Mail | TCP 443/587 | Alarme | optional |

**Egress-Allowlist:** Nur explizit freigegebene Ziele; Web-Crawler erhalten einen eigenen
Proxy-Pfad mit SSRF-Schutz (H4.2).

## 6. Hochverfügbarkeit und Fehlerdomänen

| Fehlerdomäne | Auswirkung (T1) | Auswirkung (T3) | Gegenmaßnahme |
| --- | --- | --- | --- |
| App-Pod/Container | Dienst kurz nicht erreichbar | Keine (Replica übernimmt) | Replikas, Healthchecks, PDB |
| Datenbank-Node | Query/Ingestion gestört bis Neustart | Failover in Sekunden–Minuten | Managed HA, PITR, Connection Retry |
| Vektor-/Suchindex-Node | Suche gestört | Replica übernimmt | Replikation, Snapshot, Reindex-Fallback |
| Objektspeicher | Ingestion/Ansichten gestört | Keine bei Replikation | Versionierung, Replikation |
| GPU/Modell-Node | Lokale Modellroute gestört | Fallback auf andere Route | Fallback-Policy, mehrere Replikas |
| Zone/Rechenzentrum | Ausfall | Teilausfall bei Multi-Zone | Multi-Zone-Verteilung, DR-Runbook |
| Externe Modellroute | Fallback auf lokale Route/degraded | wie T1 | Fallback in Gateway-Policy |

## 7. Deployment-Checklisten

### 7.1 Preflight

- [ ] Hardware/Ressourcen gemäß Kapazitätsmodell geprüft, GPU-Treiber (falls nötig) vorhanden.
- [ ] DNS-Einträge, TLS-Zertifikate (oder ACME/Interner CA), Zeitsynchronisation (NTP) ok.
- [ ] Ports/Firewall-Regeln gemäß Matrix gesetzt, Egress-Allowlist definiert.
- [ ] Secret-Store/Secret-Dateien vorbereitet (keine Secrets in Git).
- [ ] Backup-Ziel erreichbar und verschlüsselt; Restore-Weg dokumentiert.
- [ ] OIDC-Client/Redirect-URIs registriert; Testnutzer/Gruppen angelegt.
- [ ] `doctor`-Befehl ohne Fehler.

### 7.2 Installation

- [ ] Compose/Helm mit gepinnten Versionen ausrollen; Healthchecks grün.
- [ ] Datenbankmigrationen ausgeführt; Schema-Version geprüft.
- [ ] Bootstrap-Admin angelegt, Passwort sicher übergeben, OIDC aktiviert.
- [ ] Modellrouten/Policy konfiguriert (Default: lokal/EU; externe Routen nur bei Freigabe).
- [ ] Erste Quelle verbunden, Test-Sync und ACL-Abdeckung geprüft.
- [ ] Smoke-Test-Query mit Zitat erfolgreich; Audit-Event sichtbar.

### 7.3 Post-Install-Härtung & Übergabe

- [ ] Standard-Passwörter geändert, unnötige Ports/Konsolen deaktiviert, TLS erzwungen.
- [ ] Monitoring/Alarme aktiv, Testalarm ausgelöst und zugestellt.
- [ ] Erstes Backup erfolgreich, Restore-Test (Stichprobe) durchgeführt.
- [ ] Runbook-Übergabe, Ansprechpartner/Eskalationswege, Wartungsfenster dokumentiert.
- [ ] Betriebsübergabeprotokoll mit Version, Topologie, Abweichungen und offenen Punkten.

## 8. Offene Punkte

| Thema | Beschreibung | Klärung |
| --- | --- | --- |
| Benchmarkwerte | Reale Durchsatz-/Latenzwerte je Referenzprofil | H5.5/H6.5 in Kapazitätsmodell übernehmen |
| Multi-Arch | arm64-Images für Graviton/Ampere | H7.4/H8 |
| Managed-Service-Topologie | Mehrkundenbetrieb durch Anbieter/Partner | H8.3 (Geschäftsmodell) |
| Terraform-/IaC-Module | Für EU-Cloud-Referenzen | optional H8 |

## 9. Verwandte Dokumente

- [Self-Hosting & Betrieb](../technische-architektur/07-self-hosting-und-betrieb.md)
- [SRE & Runbooks](./02-sre-und-runbooks.md)
- [Backup & DR](./05-backup-und-dr.md)
- [Nicht-funktionale Anforderungen](../produktarchitektur/06-nfr-und-qualitaetsziele.md)
- [H7 – Betrieb & Compliance](../roadmap/08-h7-betrieb-und-compliance.md)
