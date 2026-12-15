---
title: Projektübersicht
sidebar_label: Projektübersicht
sidebar_position: 1
slug: /
description: Einstieg in die Dokumentation der Modular AI Platform – souveräne Datenaggregation, semantische Indexierung und LLM-gestützte Abfrage für Europa.
---

# Projektübersicht: Modular AI Platform

**Modular AI Platform** ist ein geplantes Open-Core-Vorhaben: ein self-hostbarer Builder für
Datenaggregation, mehrsprachige semantische Indexierung und quellenbasierte LLM-Abfragen im
europäischen Raum. Die Plattform verbindet Enterprise-Konnektoren, eine modulare
Indexierungspipeline, ein zentrales KI-Gateway mit Datenschutz- und Governance-Funktionen sowie
reproduzierbares Self-Hosting zu einem durchgängigen Baukasten.

> **Stand:** Dezember 2026 · Dokumentationsstand und H5.1–H5.5-MVP-Code-Baseline plus H6.1-Enterprise-Konnektoren
> (Bun-/TypeScript-Monorepo, Hono-APIs, Compose-Profile inkl. local-ai/tls, Connector-SDK,
> Ingestion- & Pipeline-Runner, Hybrid-Index & Query-API mit Zitaten, Admin-Studio, Doctor,
> Backup/Restore, Eval-Harness). Produktive Modellmessungen, Frische-VM-/Usability-Test und
> formale G1-Abnahme stehen als Betriebsaufgaben aus; es gibt keine Förderzusage, kein
> produktionsreifes Produkt und keine geprüften Benchmark-Ergebnisse.

## Kurzfassung

Europäische Unternehmen wollen interne und externe Wissensquellen für KI-Assistenten nutzen –
von Microsoft 365 über Netzlaufwerke und DocuWare bis zu Webquellen und Fachportalen. Bestehende
Plattformen decken meist nur Teile ab: Die einen liefern mächtige Konnektoren, aber keinen
hybriden Index; andere bieten eine fertige RAG-Blackbox, lassen sich aber nicht souverän
betreiben oder ignorieren gewachsene DACH-DMS- und Dateisystem-Landschaften.

Die Modular AI Platform schließt diese Lücke mit vier klar getrennten Schichten:

```mermaid
flowchart TB
    A["a) Konnektoren &amp; Ingestion<br/>M365 · SMB/CIFS · NFS · WebDAV · DocuWare · Web · S3<br/>ACL-Sync · Delta-Crawling"]
    B["b) Modulare Indexierungs-Pipeline<br/>Parsing · Chunking · Enrichment · Embeddings<br/>Vektorindex · BM25-Index · relationale Metadaten"]
    C["c) KI-Gateway &amp; Governance<br/>LiteLLM · Presidio · Routing · Budgets · Caching<br/>Quellenangaben · Audit"]
    D["d) Deployment &amp; Self-Hosting<br/>Compose · Helm · Air-Gapped · GitOps<br/>Mandanten · Backups · Observability"]
    A --> B --> C --> D
```

## Problem und Antwort

| Problem im Markt | Antwort der Modular AI Platform |
| --- | --- |
| Interne Daten liegen in M365, Netzlaufwerken, DMS/ERP und Webquellen verstreut. | Deklarative Konnektoren mit Delta-Sync, Normalisierung und Herkunftsnachweis. |
| Berechtigungen werden in RAG-Pipelines oft nicht mitgeführt. | ACLs aus Quellsystemen werden als Filter-Metadaten indexiert und bei jeder Abfrage erzwungen. |
| US-RAG-Plattformen sind häufig Closed-Source-SaaS mit US-Datenhaltung. | EU-first-Architektur, self-hostbare Kernkomponenten, Betrieb on-premises, in EU-Cloud oder air-gapped. |
| Reine Vektorsuche liefert bei Zahlen, Namen und Filtern unzuverlässige Treffer. | Hybrid-Retrieval aus Dense-Vektoren, BM25 und strukturierten Metadaten/SQL plus Reranking. |
| LLM-Antworten sind ohne Quellen schwer prüfbar. | Citation-first Antwortvertrag mit Seiten-/Absatzverweisen und optionalem Abstraktions- oder Verweigerungsmodus. |
| KI-Infrastruktur ist schwer reproduzierbar und teuer im Betrieb. | Einheitliches KI-Gateway, PII-Schutz vor externen Calls, Caching, Budgets und OpenTelemetry-basierte Kostentransparenz. |

## Zielbild in einem Satz

> Ein Administrator verbindet eine Quelle, aktiviert eine versionierte Pipeline und stellt
> Mitarbeitenden eine Assistenten- oder API-Schnittstelle bereit, die Fragen mit präzisen,
> berechtigungskonformen Quellenangaben beantwortet – betrieben auf eigener oder souveräner
> EU-Infrastruktur.

## Für wen die Plattform gedacht ist

- **DACH-Mittelstand und Enterprise** mit gewachsener Mischung aus Microsoft 365, Dateifreigaben
  und Dokumentenmanagementsystemen wie DocuWare.
- **Regulierte Organisationen** (Finanzen, Gesundheit, Recht, öffentliche Hand), die Datenlokation,
  Auftragsverarbeitung und Nachvollziehbarkeit vor Funktionsumfang stellen.
- **Berater, Systemintegratoren und IT-Dienstleister**, die Kundenprojekte als versionierbare
  Pipelines und Referenzarchitekturen ausrollen wollen.
- **Entwicklerteams**, die einen offenen Kern selbst betreiben und um eigene Konnektoren oder
  Modelle erweitern möchten.

## Alleinstellungsmerkmale

1. **Souverän by Design:** Der Kern ist ohne US-Cloud-Abhängigkeit betreibbar; externe Modelle sind
   optionale, explizit konfigurierte Routen.
2. **Berechtigungen ab Tag 1:** Dokument- und Gruppen-ACLs sind Teil des Indexschemas, nicht ein
   nachträgliches Add-on.
3. **Builder statt Blackbox:** Konnektoren, Pipeline-Knoten, Indexziele und Modellrouten werden
   deklarativ beschrieben und sind versionierbar, testbar und per GitOps ausrollbar.
4. **Hybrid & strukturiert:** Vektor-, Volltext- und Metadaten-/SQL-Suche werden über einen
   Query-Router kombiniert – inklusive Reranking und Quellenangaben.
5. **DACH-Tiefe:** Konnektoren für DocuWare, SMB-/Active-Directory-Berechtigungen und
   Microsoft-365-Delta-Sync bilden einen schwer kopierbaren Integrationsgraben.
6. **Governance eingebaut:** LiteLLM für Routing und Budgets, Presidio für PII-Schutz, Audit-Trail
   und Datenherkunft sind Bestandteil der Referenzarchitektur.
7. **Open-Core als Vertrauensmodell:** Ein offener Kern schafft Prüfbarkeit und Entwicklerakzeptanz;
   kommerzielle Editionen finanzieren Enterprise-Konnektoren, Betrieb und Support.

## Abgrenzung: Was die Plattform nicht ist

- Kein eigenes Foundation Model und kein Trainings-Framework für LLMs.
- Kein reiner SaaS-Suchindex und kein Ersatz für Quellsysteme wie DMS, M365 oder ERP.
- Keine Rechts- oder Förderberatung; Compliance-Aussagen in dieser Dokumentation sind
  Planungsannahmen und müssen juristisch geprüft werden.
- Kein „autonomer Agent“, der ohne Berechtigungsprüfung oder Quellenbindung agiert.

## Dokumentationslandkarte

| Bereich | Inhalt | Status |
| --- | --- | --- |
| [Projektüberblick](./projektueberblick/01-problem-und-vision.md) | Problem, Vision, Zielkunden, Markt, Förderstrategie, Risiken, Glossar | In Ausarbeitung (H1) |
| [High-Level-Roadmap](./roadmap/01-high-level-roadmap.md) | Acht Initiativen (H1–H8), Phasen, Meilensteine, Abhängigkeiten | In Ausarbeitung (H1) |
| Sub-Level-Roadmaps | Je High-Level-Item eine Seite mit Sub-Tasks, Lieferobjekten und Exit-Kriterien | H1–H8 |
| [Produktarchitektur](./produktarchitektur/01-produktarchitektur.md) | Module, Rollen, Journeys, Editions, nicht-funktionale Anforderungen | Verfügbar (H3) |
| [Technische Architektur](./technische-architektur/01-systemuebersicht.md) | Systemübersicht, Konnektoren, Pipeline, Index, KI-Gateway, APIs, Self-Hosting, ADRs | Verfügbar (H4) |
| [Validierung](./validierung/01-kundeninterviews.md) | Interviewleitfaden, Konnektor-Matrix, Evaluationsframework, Pilotierungsplan | Verfügbar (H2) |
| [Betrieb & Compliance](./betrieb/01-deployment-topologien.md) | Deployment-Topologien, Runbooks, DSGVO-Paket, Hardening, Backup/DR | Verfügbar (H7) |
| [Go-to-Market & Förderung](./go-to-market/01-open-core-community.md) | Open-Core-Community, Partnerprogramm, Pricing, Anträge, Launch | Verfügbar (H8) |

## Empfohlener Einstieg

1. [Problem, Vision und Leitprinzipien](./projektueberblick/01-problem-und-vision.md) lesen.
2. Die [High-Level-Roadmap](./roadmap/01-high-level-roadmap.md) und die zugehörigen
   Sub-Roadmaps durchgehen.
3. Für die Produkt- und Technikperspektive die [Produktarchitektur](./produktarchitektur/01-produktarchitektur.md),
   die [Systemübersicht](./technische-architektur/01-systemuebersicht.md) und die
   [Architekturentscheidungen](./technische-architektur/10-architekturentscheidungen.md) heranziehen.
4. Für die Zusammenarbeit den [Doku-Standards & Mitarbeitsleitfaden](./mitarbeit/01-doku-standards.md)
   beachten.
