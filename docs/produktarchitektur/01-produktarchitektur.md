---
title: Produktarchitektur
sidebar_label: Produktarchitektur
sidebar_position: 1
slug: /produktarchitektur/produktarchitektur
description: Produktarchitektur der Modular AI Platform – Schichten, Module, Kernkonzepte, Control Plane und Data Plane.
---

# Produktarchitektur

Die Modular AI Platform ist ein **self-hostbarer Builder** für souveräne Datenaggregation,
semantische Indexierung und LLM-gestützte Abfrage. Dieses Dokument beschreibt die
Produktarchitektur: die vier Kernschichten, die Querschnittsmodule, zentrale Produktkonzepte
und die Trennung von Control Plane und Data Plane.

## 1. Vom Zielbild zur Produktstruktur

Das Projektbriefing definiert vier Kernbausteine:

- **a) Konnektor- & Ingestion-Layer:** visuelles oder deklaratives Anbinden von Quellen inkl.
  Berechtigungs-Sync (ACLs) und Delta-Crawling.
- **b) Modulare Indexierungs-Pipeline:** knotenbasierter Pipeline-Builder für Parsing,
  Anreicherung und hybride Speicherung.
- **c) KI-Gateway & Governance-Layer:** zentrale Steuerung, Datenschutz und Routing für alle
  LLM- und Embedding-Calls.
- **d) Deployment & Self-Hosting-Kern:** reproduzierbare Bereitstellung beim Kunden oder in
  souveräner EU-Cloud – on-premises, Private Cloud oder air-gapped.

Um diese Bausteine herum liegen vier Querschnittsfunktionen:

| Querschnittsmodul | Aufgabe |
| --- | --- |
| **Identity, Policy & Audit** | Anmeldung (OIDC), Rollen (RBAC), Mandantentrennung, ACL-Erzwingung, Audit-Trail |
| **Admin Studio (Builder-UI)** | Quellen anbinden, Pipelines entwerfen, Indexprofile verwalten, Abfragen testen, Evaluationen starten |
| **Evaluation & Observability** | Qualitätsmessung, Traces, Metriken, Kostenkontrolle, Regression-Gates |
| **Deployment & Fleet Management** | Referenz-Deployments, Preflight-Checks, Lizenzen/Editions, Backup-/Upgrade-Hooks, Offline-Bundles |

## 2. Produktbausteine im Überblick

```mermaid
flowchart TB
    subgraph UX["Admin Studio & APIs"]
        UI["Pipeline-Studio<br/>Quellen-Assistent<br/>Query-Playground<br/>Evaluations-Cockpit"]
    end

    subgraph CORE["Vier Kernschichten"]
        A["a) Konnektoren &amp; Ingestion<br/>Source Manager · Connector SDK<br/>ACL-Sync · Delta-Crawling · Parser"]
        B["b) Modulare Index-Pipeline<br/>Deklarative Spezifikation · Runner<br/>Chunking · Enrichment · Multi-Target-Index"]
        C["c) KI-Gateway &amp; Governance<br/>LiteLLM · Presidio · Policies<br/>Budgets · Caching · Zitate"]
        D["d) Deployment &amp; Self-Hosting<br/>Compose · Helm · Air-Gapped<br/>Secrets · Backups · Observability"]
    end

    X["Querschnitt: Identity, Policy &amp; Audit<br/>Workspaces · Rollen · ACL-Erzwingung · Audit-Trail"]

    UI --> A
    UI --> B
    UI --> C
    UI --> X
    A --> B --> C
    D -. betreibt .-> CORE
    X -. erzwingt Rechte .-> A
    X -. Filtert Treffer .-> B
    X -. prüft Aufrufe .-> C
```

## 3. Control Plane und Data Plane

Die Produktarchitektur trennt strikt zwischen Steuerungsebene (Control Plane) und Datenebene
(Data Plane). Das ermöglicht schlanke, sichere Deployments und später getrennte Skalierung.

| Aspekt | Control Plane | Data Plane |
| --- | --- | --- |
| **Aufgabe** | Konfiguration, Katalog, Policies, Versionierung, UI/API | Verarbeitung von Dokumenten, Aufbau der Indizes, Beantwortung von Abfragen |
| **Produktmodule** | Source Manager, Pipeline Studio/Spec Registry, Policy-Verwaltung, Evaluation-Metadaten, Audit-Metadaten, Fleet Management | Ingestion-Worker, Parser, Embedding-/Reranking-Runtime, Vektor-/Such-/SQL-Indizes, AI Gateway, Query-Service |
| **Zuständig** | Admin, Pipeline-Builder, Auditor | Automatisierte Workloads; Betrieb durch SRE |
| **Daten** | Metadaten, Spezifikationen, Rollen, Policies, Katalog | Rohdokumente, normalisierte Artefakte, Chunks, Embeddings, Antworten, Traces |
| **Zugriff** | OIDC/SSO, RBAC, API-Tokens | mTLS/Service-Tokens, interne Netzwerke, keine direkte Exposition außer Query-API |
| **Persistenz** | PostgreSQL (System of Record), Git (Spezifikationen) | Objektspeicher, PostgreSQL/pgvector, Qdrant, OpenSearch, Cache |

**Kommunikationsregeln:**

1. Die Data Plane liest Konfigurationen/Versionen nur über versionierte APIs oder unveränderliche
   Spezifikations-Snapshots – kein Worker hält eigene, unsichtbare Konfiguration.
2. Jeder Data-Plane-Aufruf trägt `tenant_id` und `trace_id`; Policy-Entscheidungen werden
   serverseitig durchgesetzt, nie im Frontend.
3. Die Control Plane speichert keine Dokumentinhalte; die Data Plane ist ohne Control Plane
   nicht administrierbar, aber laufende Abfragen können bei Control-Plane-Ausfall über einen
   Read-only-Cache weiterlaufen (Zielbild Enterprise).
4. Deployments können beide Ebenen gemeinsam (Compose, Single-Cluster) oder getrennt
   (Kubernetes, getrennte Namespaces) betreiben.

## 4. Kernkonzepte

| Konzept | Beschreibung | Wichtigste Eigenschaften |
| --- | --- | --- |
| **Workspace (Mandant)** | Abgegrenzte Organisationseinheit mit eigenen Quellen, Indizes, Nutzern und Policies | Datenisolation, eigene Budgets, eigene Audit-Sicht |
| **Quelle (Source)** | Konfiguration eines Konnektors (z. B. SMB-Freigabe, SharePoint-Site, DocuWare-Kabinett) | Credentials als Secret-Referenz, Sync-Zeitplan, Include-/Exclude-Regeln |
| **Konnektor** | Implementierung des Connector-SDK für einen Quelltyp | deklarative Konfiguration, ACL- und Delta-Fähigkeit, Healthcheck |
| **Pipeline-Spezifikation** | Versionierte YAML/JSON-Beschreibung einer Verarbeitungskette | Git-fähig, validierbar, mit Dry-Run und Diff |
| **Pipeline-Version** | Unveränderlicher Snapshot einer veröffentlichten Spezifikation | Reproduzierbarkeit, Rollback, Evaluationsbezug |
| **Indexprofil** | Kombination aus Indexzielen (z. B. pgvector, Qdrant, OpenSearch), Embedding-Modell und Filtern | austauschbar, mehrere Profile pro Mandant möglich |
| **Modell-Policy** | Erlaubte Modellrouten, Datenlokation, PII-Regeln, Budgets | EU-first, externe Routen nur explizit freigegeben |
| **Query-Profil** | Retrieval-Strategie (Hybrid, Reranking, Top-k, Query-Router) | pro Anwendungsfall konfigurierbar, versioniert |
| **Zitat (Citation)** | Verweis auf Dokument, Version, Seite/Abschnitt und Chunk | Pflicht bei generierten Antworten; prüfbar |
| **Evaluationssuite** | Versionierte Fragen, Gold-Chunks, ACL-Fälle und Schwellenwerte | Kopplung an Pipeline-/Modellversion, CI-Gate |

## 5. Zentrale Designregeln

1. **Deklarativ vor Klickstrecke:** Jede UI-Aktion erzeugt oder ändert eine versionierte
   Spezifikation. Die UI ist ein Editor für Spezifikationen, keine separate Wahrheit.
2. **ACL-first und Fail-Closed:** Fehlen Berechtigungsinformationen für einen Chunk, wird er
   nicht ausgeliefert. Berechtigungen werden bei der Suche erzwungen, nicht erst im Prompt.
3. **Citation-first:** Generierte Antworten müssen Quellen referenzieren. Ohne ausreichende
   Evidenz wird das System unsicher und verweigert die Antwort, statt zu raten.
4. **Modell-agnostisch:** Embeddings, Reranker und LLMs sind austauschbare Routen hinter
   klaren Schnittstellen; der Kern setzt kein bestimmtes Modell voraus.
5. **Multi-Target-Index:** Dieselben Chunks können in mehreren Indexzielen liegen (Vektor,
   Volltext, relationale Metadaten), um strukturierte, semantische und Hybrid-Abfragen zu
   ermöglichen.
6. **Souverän by Default:** Standardkonfiguration nutzt lokale/EU-Komponenten; jede externe
   Route erfordert eine explizite Policy-Freigabe.
7. **Alles ist beobachtbar:** Jeder Ingestions-Lauf, jede Abfrage und jeder Modellaufruf erzeugt
   Trace- und Metrikdaten – ohne sensible Inhalte in Telemetrie zu duplizieren.
8. **Open-Core mit klarer Grenze:** Der Kern ist ohne kommerzielle Sperren nutzbar; Enterprise-
   Wert liegt in DACH-Konnektoren, ACL-Sync, Mandanten-/Audit-Funktionen und Support.

## 6. Editionsübergreifende Produktprinzipien

- **Ein Datenmodell, mehrere Editions:** Alle Editionen nutzen dieselben Kernentitäten und
  Schnittstellen; Enterprise-Funktionen erweitern sie, statt eine zweite Codebasis zu schaffen.
- **Upgrade-Pfad:** Community → Enterprise erfordert keine Neuindexierung; Lizenzen schalten
  Fähigkeiten frei, Daten und Spezifikationen bleiben kompatibel.
- **API-first:** Alles, was die Studio-UI kann, ist auch über API/CLI möglich (GitOps-fähig).
- **Barrierearme UI:** Kontraste, Tastaturnavigation und verständliche Fehlermeldungen sind
  Pflicht (Orientierung an WCAG 2.2 AA / BITV für öffentliche Auftraggeber).

## 7. Verwandte Dokumente

- [Module & Fähigkeiten](./02-module-und-faehigkeiten.md)
- [Rollen, Mandanten & Berechtigungen](./03-rollen-und-berechtigungen.md)
- [User Journeys](./04-user-journeys.md)
- [Editions & Packaging](./05-editions-und-packaging.md)
- [Nicht-funktionale Anforderungen](./06-nfr-und-qualitaetsziele.md)
- [Technische Architektur – Systemübersicht](../technische-architektur/01-systemuebersicht.md)
