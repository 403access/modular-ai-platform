---
title: Google-for-Startups-Förderstrategie & Antrags-Checkliste
sidebar_label: Förderstrategie Google
sidebar_position: 4
slug: /projektueberblick/foerderstrategie-google
description: Einordnung der Google-Programme (Cloud Program, Accelerator, AI Futures Fund), Voraussetzungen, Architektur- und DSGVO-Punkte sowie Antrags-Checkliste.
---

# Google-for-Startups-Förderstrategie & Antrags-Checkliste

> **Wichtiger Hinweis:** Google bietet für dieses Vorhaben keinen direkten Barzuschuss
> („Grant“) für Produktentwicklung oder Personal. Die relevanten Programme stellen vor allem
> **Google Cloud Credits**, technische Unterstützung und Mentoring bereit; der AI Futures Fund
> kann selektiv eine direkte Kapitalbeteiligung prüfen. Alle Angaben beruhen auf dem
> Projektbriefing (Stand Dezember 2026). Programmbedingungen, Fördersummen, Fristen und
> Eligibility ändern sich regelmäßig und sind vor Antragstellung direkt beim Anbieter zu
> verifizieren. Diese Seite ist keine Förder- oder Rechtsberatung.

## 1. Einordnung: Was Google (nicht) finanziert

| Frage | Einordnung |
| --- | --- |
| Gibt es einen direkten Barzuschuss? | Nein. Die Programme finanzieren primär über Cloud-Guthaben, technische Begleitung und Mentoring. |
| Was lässt sich mit Credits finanzieren? | Entwicklungs-, Test- und Benchmark-Infrastruktur auf Google Cloud, unterstützte Modelle/Dienste (z. B. Gemini/Gemma über Vertex AI) und EU-Regionen wie Frankfurt. |
| Was decken Credits nicht? | Personalgehälter, allgemeine Betriebskosten außerhalb von Google Cloud, viele Drittanbieter-Modelle und Zusatzangebote (z. B. Maps) nur nach eigenen Regeln. |
| Passt das zum Geschäftsmodell? | Ja, für Entwicklung und Validierung. Das Endprodukt bleibt self-hostbar; Credits finanzieren also vor allem die Build- und Testphase, nicht den Kundenbetrieb. |
| Kann der AI Futures Fund investieren? | Selektiv und nur für ausgewählte Teams; keine planbare Finanzierungsquelle, sondern Option. |

**Konsequenz für die Finanzplanung:** Die Förderstrategie ist eine Ergänzung, kein Ersatz für
Eigenkapital, Umsatz oder europäische F&E-Förderung. Die Finanzplanung muss ohne Förderzusage
tragfähig sein (siehe [Risiko R-06](./05-risiken-und-annahmen.md)).

## 2. Relevante Google-Programme

| Programm | Was es bietet | Passung für die Modular AI Platform | Status / Aktion |
| --- | --- | --- | --- |
| **Google for Startups Cloud Program (KI-Schiene)** | Cloud-Guthaben für KI-Start-ups: laut Briefing bis zu **350.000 USD über zwei Jahre** (bis zu 250.000 USD im ersten Jahr, bis zu 100.000 USD im zweiten Jahr), Zugriff auf Gemini-/Gemma-Modelle und technischen Support; Workloads in EU-Regionen (z. B. Frankfurt) möglich. | Sehr hoch für Entwicklung, Tests, Embedding-/Reranking-Benchmarks, Staging in EU-Regionen und Observability. | Antrag vorbereiten, sobald Website und Billing-Account stehen (H8.4). |
| **Google for Startups Accelerator: Europe and Israel** | Dreimonatiges, **equity-free** Programm für europäische Tech-Start-ups mit Mentoring, technischen Deep Dives und möglicherweise Zugang zu Cloud-/TPU-Ressourcen. Kohorten haben teils spezifische Schwerpunkte (z. B. Energie/Grid). | Hoch für Produktreife, GTM und technische Validierung – vorausgesetzt, der aktuelle Call passt zu Architektur und Zielgruppe. | Calls beobachten; Bewerbung an passender Kohorte ausrichten (H8.4). |
| **AI Futures Fund** | Initiative für KI-Start-ups in Regionen mit Gemini-Verfügbarkeit: Cloud-Credits, technische Begleitung und Option auf direkte Kapitalbeteiligung bei ausgewählten Teams. | Mittel bis hoch: Finanzierungsoption und Sichtbarkeit, aber selektiv und nicht planbar. | Nur bewerben, wenn Traction und Produktstory belastbar sind (H8). |
| **Google Cloud-Ökosystem / Partner** | Technische Dokumentation, Architektur-Support, ggf. Marketplace- und Partnerprogramme. | Mittel: nützlich für EU-Regionen, Gemini-Verfügbarkeit und Referenzarchitekturen. | Im Antrag und in Architektur-Doku referenzieren. |

## 3. Typische Voraussetzungen und Stolpersteine

### 3.1 Aktive Website und Produktreife

Google verlangt eine live erreichbare Website, die Unternehmen, Team/Gründung und Produkt
beschreibt. Reine Platzhalterseiten oder überwiegend KI-generierte Websites werden laut
Briefing abgelehnt.

**Für uns heißt das:**

- Die Docusaurus-Seite ist ein Anfang, ersetzt aber keine authentische Unternehmenswebsite.
- Notwendig sind Seiten zu **Unternehmen** (Rechtsform, Sitz, Gründung), **Team** (echte
  Personen, Rollen, Hintergrund), **Produkt** (Problem, Lösung, Screenshots/Demo, Architektur),
  **Traktion** (Piloten, LOIs, Meilensteine) und **Kontakt**.
- Inhalte müssen substantiell, individuell und überprüfbar sein. Keine erfundenen Kunden,
  keine nicht belegten Benchmark-Zahlen, keine reine LLM-Massenware.
- Die Dokumentation kann als technischer Tiefgang verlinkt werden, sollte aber nicht die
  Unternehmenswebsite ersetzen.

### 3.2 Domain und geschäftliche E-Mail-Adresse

- Bewerbungen laufen über eine geschäftliche E-Mail-Adresse auf der **eigenen Unternehmensdomain**
  (z. B. `name@firma.eu`), nicht über Freemail-Adressen.
- Die **18-stellige Google-Cloud-Billing-Account-ID** wird bei Bewilligung hinterlegt, damit
  Credits direkt gutgeschrieben werden können.
- Voraussetzung: aktiver Google-Cloud-Billing-Account mit korrekten Unternehmensdaten und
  Zahlungsmethode.

### 3.3 Drittanbieter-Modelle und Zusatzangebote

- Credits decken primär Google Cloud und unterstützte Modelle/Dienste ab.
- Drittanbieter-Modelle (z. B. über Vertex-Model-Garden oder Marketplace) und spezielle
  Zusatzangebote (z. B. Maps) unterliegen eigenen Regeln und sind nicht selbstverständlich
  erstattungsfähig.
- Die Architektur muss Modellrouten austauschbar halten (LiteLLM), damit Budgets nicht an
  einen einzigen Anbieter gebunden sind.

### 3.4 Weitere typische Stolpersteine

| Stolperstein | Gegenmaßnahme |
| --- | --- |
| Website wirkt wie ein Platzhalter oder generischer KI-Text. | Echte Team-, Produkt- und Traktionsseiten; spezifische DACH-Story; Screenshots und Architekturdiagramme. |
| Keine EU-Datenlokation erklärt. | Referenzarchitektur mit EU-Regionen, AVV, Self-Hosting und Datenflüssen dokumentieren. |
| Unklare Mittelverwendung. | Credits-Budget auf H8.4 mit konkreten Workloads und KPIs hinterlegen. |
| Accelerator-Call passt nicht zur Zielgruppe. | Kohorten-Fokus prüfen und ggf. auf den nächsten Call warten; nicht blind bewerben. |
| Abhängigkeit von einer Förderzusage. | Finanzplan ohne Credits; Förderung als Beschleuniger behandeln. |
| Widerspruch zwischen Cloud-Credits und Souveränitätsversprechen. | Klarstellen: Credits nur für Entwicklung/Test/Benchmarks; Kundenbetrieb bleibt self-hosted bzw. EU-Cloud nach Wahl. |

## 4. Architektur- und DSGVO-Punkte für EU-Datenaggregation und semantische Suche

Förderanträge und technische Reviews wirken glaubwürdiger, wenn die Architektur die
europäischen Anforderungen sichtbar adressiert:

1. **Datenlokalität und Auftragsverarbeitung (AVV):**
   - EU-Regionen für Compute, Datenbanken, Vektor-/Such-Workloads und Backups (z. B. Frankfurt).
   - Verschlüsselte Pipelines für Ingestion, Chunking, Embedding und Indexierung.
   - Sauberer AVV/DPA mit dem Cloud-Anbieter inklusive Subprozessoren-Liste und
     Technisch-Organisatorischer Maßnahmen (TOMs).
2. **Semantische Indexierung und Retrieval:**
   - Strukturierte Metadatenfilterung (Quelle, Sprache, Zeitstempel, Rechts-/Domänenraum,
     Berechtigungen) kombiniert mit Vektor-/Hybrid-Suche.
   - Quellenangaben (Citations) auf Seiten-/Absatzebene zur Begrenzung von Halluzinationen.
3. **Kostenkontrolle bei Ingestion und LLM-Calls:**
   - Budgets, Rate-Limits, Batch-Verarbeitung und Caching (Embedding- und Query-Cache) von
     Beginn an einplanen.
   - Kosten pro 1.000 Dokumente und pro Query als Kennzahlen in Dashboards führen.
4. **Trennung von Entwicklungs- und Kundenbetrieb:**
   - Google-Cloud-Credits finanzieren Entwicklung, Tests, Benchmarks und eine EU-Staging-
     Umgebung. Der spätere Kundenbetrieb läuft in der vom Kunden gewählten Umgebung
     (On-Premises, Private Cloud, EU-Cloud oder air-gapped).
5. **Transparenz über Datenflüsse:**
   - Externe Modellaufrufe sind optionale, explizit aktivierte Routen mit PII-Prüfung
     (Presidio) und dokumentierter Datenlokation.
6. **AI-Act- und Diskriminierungsrisiken:**
   - Rollen- und Zweckbindung dokumentieren, menschliche Prüfung von Antworten ermöglichen,
     Logging und Evaluationsnachweise vorhalten.

## 5. Antrags-Checkliste

Statuslegende: `[ ]` offen, `[x]` erledigt (im Projektverlauf zu aktualisieren).

### Unternehmen & Website

- [ ] Rechtsform und Gesellschaftsvertrag final geklärt.
- [ ] Eigene Unternehmensdomain mit professioneller Website ist live.
- [ ] Über-uns-Seite mit echten Gründer:innen und Rollen.
- [ ] Produktseite mit Problem, Lösung, Zielgruppe und Screenshots/Demo.
- [ ] Architektur- und Souveränitätsseite (EU-Regionen, Self-Hosting, AVV).
- [ ] Traktionsseite (Pilotkunden, LOIs, Meilensteine) – nur mit belegbaren Angaben.
- [ ] Impressum, Datenschutzerklärung, Kontakt.
- [ ] Geschäftliche E-Mail-Adresse auf eigener Domain für alle Antragsteller.

### Google Cloud & Technik

- [ ] Google-Cloud-Organisation und Projektstruktur angelegt.
- [ ] Billing-Account mit korrekten Unternehmensdaten; 18-stellige Billing-Account-ID dokumentiert.
- [ ] EU-Regionen (z. B. `europe-west3` Frankfurt) als Standard konfiguriert.
- [ ] AVV/DPA mit Google Cloud abgeschlossen bzw. geprüft.
- [ ] Kostenloses Startguthaben und Credit-Richtlinien für Drittanbieter-Modelle geprüft.
- [ ] Architekturdiagramm für Antrag (Konnektoren → Pipeline → Gateway → Betrieb).
- [ ] KPI-Liste für Credits: Benchmark-Läufe, Embedding-Volumen, Staging-Verfügbarkeit.

### Antragstexte & Nachweise

- [ ] Pitch-Deck (10–12 Folien) mit Problem, Lösung, Markt, Wettbewerb, Team, Traktion, Ask.
- [ ] Einseitige Projektzusammenfassung („One-Pager“) für Accelerator und Cloud Program.
- [ ] Beschreibung der Mittelverwendung (Credits-Budget, siehe Abschnitt 6).
- [ ] Datenlokations- und DSGVO-Konzept (Kurzfassung, 2–3 Seiten).
- [ ] Produkt-Demo oder Video (5–7 Minuten) mit realem Ablauf.
- [ ] Referenzen oder Letter of Intent eines Pilotkunden (falls vorhanden).

### Prozess & Fristen

- [ ] Aktuelle Calls für Accelerator: Europe and Israel prüfen und Kalendereintrag anlegen.
- [ ] Cloud-Program-Antrag vorbereiten und einreichen (H8.4).
- [ ] AI-Futures-Fund-Eligibility prüfen; Bewerbung nur mit belastbarer Traction.
- [ ] Nach Bewilligung: Credits-Monitoring, Verbrauchsalarme, Nachweise für Verwendungszweck.

## 6. Beispielhafte Credits-Allokation

Die folgende Verteilung ist eine Planungshypothese für bis zu 350.000 USD über zwei Jahre
(laut Briefing). Sie wird in H8.4 anhand realer Workloads verfeinert.

| Budgetblock | Anteil | Typische Workloads | Erfolgskennzahl |
| --- | --- | --- | --- |
| Evaluation, Benchmarks & Modellvergleiche | 35 % | Embedding-/Reranking-Läufe, LLM-Calls für Goldsets, GPU-/TPU-Tests, Lasttests | Anzahl evaluierter Konfigurationen, Qualitätsgewinne |
| Staging- & Integrationsumgebung (EU-Region) | 25 % | Kubernetes/GKE oder VMs, PostgreSQL/pgvector, Qdrant/OpenSearch, Objektspeicher, Observability | Verfügbarkeit der Demo-Umgebung, Pilot-Onboarding-Zeit |
| Datenverarbeitung & Ingestion-Tests | 15 % | Parsing-/OCR-Worker, Batch-Embeddings, Crawler-Tests | Dokumente/Stunde, Kosten pro 1.000 Dokumente |
| Sicherheit, Backups & Compliance-Nachweise | 15 % | Logging, Schwachstellen-Scans, Backups, getrennte Testmandanten | Bestandene Security-Checks, Restore-Zeit |
| Puffer für Preis-/Modelländerungen | 10 % | Unvorhergesehene Tests, neue Modellversionen | -- |

**Steuerungsregeln:**

- Monatlicher Budget-Review mit Verbrauchsalarmen (z. B. 50 %, 80 %, 100 %).
- Keine produktiven Kundendaten in der Google-Cloud-Testumgebung; nur synthetische oder
  freigegebene Testdaten.
- Alle externen Modellaufrufe laufen über das LiteLLM-Gateway mit Presidio-Prüfung und
  Logging.
- Kein Auto-Scaling ins Unbegrenzte; harte Budgets pro Projekt und Umgebung.

## 7. Ergänzende europäische und DACH-Förderquellen

Google-Credits finanzieren keine Personalausgaben. Für F&E-Personalkosten, Prototypen und
Kommerzialisierung kommen – abhängig von Rechtsform, Standort und Reifegrad – weitere Programme
in Betracht. Die Eignung ist im Einzelfall mit den Förderstellen zu prüfen:

| Programm | Charakter | Mögliche Passung | Prüfhinweis |
| --- | --- | --- | --- |
| **EXIST** (insb. EXIST-Forschungstransfer / Gründungsstipendium) | F&E-/Gründungsförderung an Hochschulen | Wenn ein Hochschul- oder Forschungstransferbezug besteht | Nur für Hochschulausgründungen bzw. Forschende; nicht für jedes Startup. |
| **ZIM** (Zentrales Innovationsprogramm Mittelstand) | F&E-Förderung für KMU, oft Personalkosten | Technische Weiterentwicklung von Konnektoren, Indexierung und Governance | Antragsberechtigung, De-minimis/Beihilferecht und Eigenanteil prüfen. |
| **INVEST – Zuschuss für Wagniskapital** | Förderung von Investor:innen, die in junge innovative Unternehmen investieren | Indirekt: erleichtert Finanzierungsrunden | Kein direkter Zuschuss an das Startup; Konditionen prüfen. |
| **Start-up BW / L-Bank** (Baden-Württemberg) | Landesprogramme, Wettbewerbe, Darlehen/Beteiligungen | Nur bei Standort und Passung in Baden-Württemberg | Landesabhängig; aktuelle Förderlinien prüfen. |
| **Horizon Europe / EIC Accelerator** | EU-F&E- und Skalierungsförderung | Langfristig für starke europäische Souveränitätsprojekte | Sehr selektiv, hoher Antragsaufwand; erst mit Traction sinnvoll. |

**Empfehlung:** Die Förderstrategie mehrgleisig aufsetzen: Google-Cloud-Credits für
Infrastruktur und Benchmarks, DACH-/EU-Fördermittel für Personal und F&E, Umsatz/Pilotverträge
für den operativen Betrieb. Details zur operativen Umsetzung folgen in
[H8.4 und H8.5](../roadmap/09-h8-gtm-und-skalierung.md).

## 8. Nächste Schritte (Kurzplan)

| Zeitfenster | Schritt | Verantwortlich | Ergebnis |
| --- | --- | --- | --- |
| Woche 1–2 | Unternehmenswebsite und Antragsnarrative finalisieren | Gründungsteam | Live-Website, Pitch-Deck, One-Pager |
| Woche 2 | Google-Cloud-Billing-Account und EU-Projektstruktur prüfen | Technik | Billing-ID, Kostenstellen, Budget-Alarme |
| Woche 3 | Cloud-Program-Antrag einreichen | Gründungsteam | Antrag bestätigt/ eingereicht |
| laufend | Accelerator-Calls prüfen und passende Kohorte wählen | Gründungsteam | Kalendereintrag, Bewerbung |
| ab Monat 3 | AI Futures Fund prüfen, sobald Traction vorliegt | Gründungsteam | Go/No-Go für Bewerbung |
| ab Monat 4 | DACH-/EU-Fördermittel prüfen | Gründungsteam/Partner | Förderfahrplan |

## Verwandte Dokumente

- [Markt- & Wettbewerbsanalyse](./03-markt-und-wettbewerb.md)
- [Risiken & Annahmen](./05-risiken-und-annahmen.md)
- [H1 – Fundament, Strategie & Positionierung](../roadmap/02-h1-fundament-und-strategie.md)
- [H8 – Go-to-Market, Förderung & Skalierung](../roadmap/09-h8-gtm-und-skalierung.md)
