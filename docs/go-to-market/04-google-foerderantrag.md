---
title: Google-for-Startups-Antrag & Credits-Governance
sidebar_label: Google-Förderantrag
sidebar_position: 4
slug: /go-to-market/google-foerderantrag
description: Operativer Antragsplan, Unterlagen, Narrativ-Bausteine, Google-Cloud-Setup, Credits-Governance und Stolpersteine für die Google-for-Startups-Programme.
---

# Google-for-Startups-Antrag & Credits-Governance

Dieses Dokument ist das Lieferobjekt von **H8.4** und die operative Umsetzung der in
[H1.4](../projektueberblick/04-foerderstrategie-google.md) beschriebenen Strategie.

> **Hinweis:** Programmbedingungen, Fristen und Fördersummen ändern sich. Vor jeder Einreichung
> sind die aktuellen offiziellen Angaben zu prüfen. Google gewährt keinen direkten Barzuschuss;
> die Programme bieten Cloud-Credits, Mentoring und ggf. selektiv eine Kapitalbeteiligung.

## 1. Programm-Fahrplan

| Programm | Auslöser/Timing | Unterlagen | Verantwortlich | Status |
| --- | --- | --- | --- | --- |
| **Google for Startups Cloud Program (KI-Schiene)** | Sobald Website, Domain-E-Mail und Billing-Account stehen (Ziel: Woche 3–4) | Website, Unternehmensdaten, Billing-Account-ID, Use-Case-Beschreibung, Credits-Plan | CEO/GTM + Technik | [ ] |
| **Accelerator: Europe and Israel** | Passender Call (Kohorten-Fokus prüfen); Bewerbung nach MVP-Demo (`v0.1.0`) oder mit belastbarer Demo | Pitch-Deck, Demo-Video, Team, Traktion, Produkt-/Technikbeschreibung | CEO/GTM | [ ] |
| **AI Futures Fund** | Ab belastbarer Traction (Piloten, Umsatz, Team) | Pitch-Deck, Traction, Finanzplan, Gemini-/Google-Cloud-Bezug | CEO/GTM | [ ] |

## 2. Unterlagen und Owner

| Unterlage | Inhalt | Owner | Frist | Status |
| --- | --- | --- | --- | --- |
| **Unternehmenswebsite** | Unternehmen, Team (echte Personen/Rollen), Produkt, Architektur, Souveränität, Traktion, Kontakt | GTM + Technik | Woche 2 | [ ] |
| **Domain & E-Mail** | Geschäftliche E-Mail auf eigener Domain (`@…`) | GTM | Woche 1 | [ ] |
| **Pitch-Deck** | 10–12 Folien: Problem, Lösung, Markt, Wettbewerb, Team, Traktion, Ask, Use of Funds/Credits | CEO | Woche 3 | [ ] |
| **One-Pager** | Projektzusammenfassung, Zielkunden, Status, Förderbedarf | CEO | Woche 2 | [ ] |
| **Demo-Video** | 5–7 Minuten: Quelle verbinden → Pipeline → Frage → zitierte Antwort → ACL-Hinweis | Technik | nach MVP-Demo | [ ] |
| **Architekturdiagramm** | Vier Schichten, EU-Regionen, Self-Hosting, Datenflüsse, Gateway/PII-Schutz | Technik | Woche 2 | [ ] |
| **DSGVO-/Datenlokations-Kurzfassung** | Datenflüsse, EU-Regionen, AVV, PII-Schutz, Self-Hosting, keine Trainingsnutzung | Technik + Recht | Woche 3 | [ ] |
| **Credits-Budgetplan** | Workloads, Regionen, erwartete Verbräuche, KPIs, Kontrollen | Technik + Finanzen | Woche 3 | [ ] |
| **Traktionsnachweise** | LOIs, Pilotverträge, Interviews, Warteliste, Community-Signale (nur belegbare Zahlen) | GTM | laufend | [ ] |
| **Google-Cloud-Billing-ID** | 18-stellige ID, korrekte Unternehmensdaten | Technik/Finanzen | Woche 2 | [ ] |

## 3. Narrativ-Bausteine

### 3.1 Problem

> Europäische Unternehmen – besonders im DACH-Mittelstand – wollen ihre Dokumente aus
> Microsoft 365, Netzlaufwerken und DMS wie DocuWare für KI-Assistenten nutzen. Bestehende
> RAG-Plattformen sind entweder US-Cloud-Blackboxen, decken DACH-Quellen und Berechtigungen
> nicht ab oder lassen sich nicht souverän selbst betreiben. Gleichzeitig scheitern viele
> Projekte an fehlenden ACLs, schwacher Suchqualität und unkontrollierten Kosten.

### 3.2 Lösung

> Die Modular AI Platform ist ein self-hostbarer Builder aus vier Schichten: Enterprise-
> Konnektoren mit ACL- und Delta-Sync, eine deklarative Multi-Index-Pipeline (Vektor, BM25,
> relationale Metadaten), ein zentrales KI-Gateway mit LiteLLM und Presidio sowie
> reproduzierbares Self-Hosting (Compose, Helm, Air-Gapped). Jede Antwort enthält prüfbare
> Quellenangaben; Berechtigungen werden fail-closed durchgesetzt.

### 3.3 Warum jetzt / Warum Europa

> Der EU AI Act, die DSGVO und die Diskussion um US-Cloud-Abhängigkeiten erhöhen den Bedarf
> an souveränen, prüfbaren KI-Infrastrukturen. Gleichzeitig sind DACH-Systeme (DocuWare,
> SMB/Active Directory, M365) in US-Plattformen unterrepräsentiert – hier entsteht eine
> verteidigungsfähige Nische.

### 3.4 Warum Google Cloud (und warum das dem Self-Hosting nicht widerspricht)

> Google Cloud mit EU-Regionen (z. B. Frankfurt), Gemini/Gemma über Vertex AI und verwalteten
> Datenbank-/GPU-Diensten beschleunigt unsere Entwicklung, Benchmark- und IntegrationsTests.
> Die Credits finanzieren **Entwicklung, Tests und Staging** – nicht den späteren Kundenbetrieb.
> Kunden betreiben die Plattform self-hosted, in ihrer EU-Cloud oder air-gapped; externe
> Modellrouten sind optionale, policy-geschützte Bausteine.

### 3.5 Was Credits finanzieren (Kurzfassung)

- Benchmark- und Evaluationsläufe (Embeddings, Reranking, LLM-Vergleiche auf G0–G2-Sets),
- EU-Staging-/Integrationsumgebung (GKE/VMs, PostgreSQL/pgvector, Qdrant/OpenSearch, S3,
  Observability),
- Ingestion- und Parser-Tests (CPU/GPU-Worker),
- Sicherheits-/Compliance-Tests (getrennte Testmandanten, Scans, Backups),
- Puffer für Modell-/Preisänderungen.

**Nicht über Credits:** Personalgehälter, Marketing, Büro, Drittanbieter-Modelle ohne
Förderfähigkeit, Produktionsbetrieb für Kunden.

### 3.6 Team und Traktion

- **Team:** echte Personen mit Rollen, relevantem Hintergrund (Daten/KI, DACH-Enterprise-
  Vertrieb, Compliance, Betrieb); keine erfundenen Beiräte.
- **Traktion:** Anzahl geführter Kundeninterviews, Design-Partner-LOIs, Pilotkunden,
  Community-Signale, Releases – jeweils mit Datum und Nachweis.

## 4. Google-Cloud-Setup und Credits-Governance

### 4.1 Einrichtung

- [ ] Google-Cloud-Organisation und getrennte Projekte: `map-dev`, `map-staging`, `map-eval`
  (kein Produktionskundenbetrieb).
- [ ] Billing-Account mit korrekten Unternehmensdaten; 18-stellige Billing-ID dokumentiert.
- [ ] IAM: Least-Privilege-Rollen, 2FA erzwingen, Dienstkonten pro Workload, keine langlebigen
  User-Keys.
- [ ] Regionen: `europe-west3` (Frankfurt) als Default; Region-Policies gegen versehentliche
  Nicht-EU-Ressourcen.
- [ ] Budgets und Alarme pro Projekt (z. B. 50 %, 80 %, 100 %), harte Quotas für GPU/TPU.
- [ ] AVV/DPA mit Google Cloud abgeschlossen/geprüft, Subprozessoren dokumentiert.
- [ ] Kostenlabels (`project`, `env`, `workload`, `owner`) für Auswertung.
- [ ] Keine produktiven Kundendaten in Google-Cloud-Projekten; nur synthetische/freigegebene
  Testdaten.

### 4.2 Credits-Allokation (Planungshypothese, vgl. H1.4)

| Budgetblock | Anteil | Typische Workloads | KPI |
| --- | --- | --- | --- |
| Evaluation, Benchmarks & Modellvergleiche | 35 % | Embedding-/Rerank-/LLM-Läufe auf Goldsets, GPU-/TPU-Tests | Anzahl evaluierter Konfigurationen, Qualitätsgewinne |
| Staging- & Integrationsumgebung (EU) | 25 % | GKE/VMs, PostgreSQL/pgvector, Qdrant/OpenSearch, S3, Observability | Demo-Verfügbarkeit, Onboarding-Zeit |
| Ingestion- & Parser-Tests | 15 % | CPU-/GPU-Worker, OCR-Batches | Dokumente/Stunde, Kosten pro 1.000 Dokumente |
| Sicherheit, Backups & Nachweise | 15 % | getrennte Testmandanten, Scans, Backups | bestandene Security-Checks, Restore-Zeit |
| Puffer | 10 % | Modell-/Preisänderungen, zusätzliche Tests | -- |

### 4.3 Governance-Prozess

1. **Monatlicher Credits-Review:** Verbrauch pro Projekt/Workload, Forecast, Abweichungen,
   offene Experimente; Protokoll mit Maßnahmen.
2. **Antragspflicht:** Neue größere Workloads (> definierter Schwellenwert) werden mit
   geschätztem Verbrauch und KPI beantragt.
3. **Verbrauchsalarme:** 50/80/100 % pro Projekt; bei 100 % Stopp neuer nicht-kritischer Jobs.
4. **Nachweise:** Reports zu Evaluationsläufen, Testabdeckung, Sicherheitschecks; keine
   personenbezogenen Daten in Nachweisen.
5. **Verantwortlichkeiten:** Technik (Verbrauch/Architektur), Finanzen (Billing/Reporting),
   CEO (Programmkommunikation, Verlängerung/Aufstockung).

## 5. Typische Stolpersteine und Gegenmaßnahmen

| Stolperstein | Gegenmaßnahme |
| --- | --- |
| Website wirkt wie Platzhalter oder überwiegend KI-generiert | Echte Team-/Produkt-/Traktionsseiten, Screenshots, Architektur, spezifische DACH-Story; keine generischen Textwüsten |
| Freemail-Adresse statt Unternehmensdomain | Domain + geschäftliche E-Mail vor Antrag einrichten |
| Keine oder falsche Billing-Account-ID | 18-stellige ID aus der Google-Cloud-Konsole verifizieren |
| Unklare Mittelverwendung | Credits-Budgetplan mit Workloads, Regionen, KPIs und Kontrollen |
| Widerspruch „Credits vs. Self-Hosting“ | Klarstellung: Credits nur für Entwicklung/Test/Benchmarks; Kundenbetrieb self-hosted/EU |
| Accelerator-Call passt nicht | Kohorten-Fokus prüfen, ggf. auf nächsten Call warten |
| Fehlende Traktion zum Antragszeitpunkt | Frühantrag Cloud Program; Accelerator/AI Futures Fund nach MVP/Pilot |
| Drittanbieter-Modelle/Maps nicht erstattungsfähig | Vorab prüfen; Standardrouten EU/lokal; Drittanbieter separat budgetieren |
| Keine Zeit für Pflege der Anträge | Antragsfahrplan mit Owner/Fristen; Kalendererinnerungen; Unterlagen versioniert |

## 6. Bewerbungs-Checkliste (vor Absenden)

- [ ] Website live, alle Seiten (Unternehmen, Team, Produkt, Architektur, Traktion, Kontakt)
  inhaltlich geprüft und ohne Platzhalter.
- [ ] Geschäftliche E-Mail auf eigener Domain für alle Antragsteller.
- [ ] Billing-Account-ID (18-stellig) und Projektstruktur verifiziert.
- [ ] Pitch-Deck, One-Pager, Demo-Video und Architekturdiagramm aktuell und konsistent.
- [ ] Alle Zahlen (Interviews, LOIs, Piloten, Benchmarks) belegbar und mit Datum versehen.
- [ ] DSGVO-/Datenlokations-Kurzfassung und AVV-Status geklärt.
- [ ] Credits-Budgetplan und Governance beschrieben.
- [ ] Aktuelle Programmrichtlinien und Fristen geprüft.
- [ ] Antrag intern von zwei Personen reviewt (keine Tippfehler, keine Widersprüche).

## 7. KPIs und Reporting

| KPI | Ziel | Rhythmus |
| --- | --- | --- |
| Antrag eingereicht (Cloud Program) | bis Woche 4 | einmalig |
| Bewilligung / Credits aktiviert | innerhalb von 8 Wochen nach Antrag | einmalig |
| Credits-Verbrauch vs. Plan | ±15 % pro Monat | monatlich |
| Evaluationsläufe mit Credits | ≥ 10 im ersten Halbjahr | monatlich |
| Staging-Verfügbarkeit | ≥ 95 % (Geschäftszeit) | monatlich |
| Accelerator-Bewerbung | bei passendem Call eingereicht | quartalsweise prüfen |
| Partnerkontakte (Google/DocuWare/Microsoft) | ≥ 5 qualifizierte Kontakte | quartalsweise |

## 8. Verwandte Dokumente

- [Förderstrategie Google](../projektueberblick/04-foerderstrategie-google.md)
- [Risiken & Annahmen](../projektueberblick/05-risiken-und-annahmen.md)
- [EU-/DACH-Fördermittel & Launch](./05-eu-foerderung-und-launch.md)
- [Open-Core-Community & DX](./01-open-core-community.md)
- [H8 – GTM & Skalierung](../roadmap/09-h8-gtm-und-skalierung.md)
