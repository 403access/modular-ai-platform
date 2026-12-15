---
title: "H1 – Fundament, Strategie & Positionierung"
sidebar_label: "H1 · Fundament & Strategie"
sidebar_position: 2
slug: /roadmap/h1-fundament-und-strategie
description: Sub-Level-Roadmap für H1 – Dokumentationsbasis, Projektüberblick, Markt- und Förderstrategie.
---

# H1 – Fundament, Strategie & Positionierung

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 0 – Fundierung |
| **Zeitfenster** | Wochen 1–4 |
| **Abhängigkeiten** | keine |
| **Status** | In Arbeit (Abschluss mit PR H1) |
| **PR-Titel** | `docs(h1): Projektfundament, Strategie und Positionierung` |

## Ziel

H1 schafft die gemeinsame Dokumentations-, Strategie- und Entscheidungsbasis für alle weiteren
Initiativen: eine bessere Docusaurus-Seite mit CI, einen präzisen Projektüberblick, eine
belastbare Markt- und Wettbewerbsanalyse, eine realistische Förderstrategie und eine
High-Level-Roadmap mit Sub-Roadmaps und Mitarbeitsstandards.

## Exit-Kriterien

- Docusaurus-Seite baut in CI fehlerfrei (Typecheck und Produktions-Build).
- Projektüberblick, Problem, Zielkunden, Markt, Förderstrategie, Risiken und Glossar sind
  versioniert und intern verlinkt.
- High-Level-Roadmap (H1–H8) und Sub-Level-Roadmap für H1 sind vollständig.
- Git-Workflow (Sub-Task = Commit, High-Level-Item = PR) und Doku-Standards sind dokumentiert.
- Förder- und Wettbewerbsangaben enthalten Quellen- und Verifikationshinweise.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H1.1** | Docusaurus-Grundgerüst, CI & Git-Workflow | Docusaurus-Site, Landingpage, GitHub-Actions-Workflow, PR-Template, README | `npm run build` und Typecheck laufen in CI; Site ist deutschsprachig und responsiv. | 2 PT | Abgeschlossen |
| **H1.2** | Projektüberblick, Vision, Annahmen & Risiken | `intro.md`, Problem/Vision, Zielkunden, Risikoregister | Zielbild, Nutzenversprechen und Risiken sind konsistent und verlinkt. | 2 PT | Abgeschlossen |
| **H1.3** | Markt-, Wettbewerbs- & Self-Hosting-Analyse | Marktanalyse mit US-Anbietern, OSS-Alternativen und Builder-Vergleich | Zehn US-Anbieter, Self-Hosting-Status, Benchmark-Faktencheck und Positionierung sind dokumentiert. | 3 PT | Abgeschlossen |
| **H1.4** | Google-for-Startups-Förderstrategie & Antrags-Checkliste | Förderstrategie, Programmvergleich, DSGVO-/Architekturpunkte, Checkliste, Credits-Allokation | Programme, Voraussetzungen, Stolpersteine und nächste Schritte sind konkret beschrieben. | 2 PT | Abgeschlossen |
| **H1.5** | High-Level-Roadmap & Sub-Roadmap-Struktur | High-Level-Roadmap, Sub-Roadmap H1, Platzhalter für H2–H8 | Acht Initiativen mit Zielen, Abhängigkeiten, Meilensteinen, Gates und Sub-Task-Tabellen. | 2 PT | Abgeschlossen |
| **H1.6** | Doku-Standards, Glossar & Mitarbeitsleitfaden | Glossar, Doku-Konventionen, Commit-/PR-/ADR-Prozess | Begriffe, Workflow und Definition of Done sind für neue Mitwirkende nachvollziehbar. | 1 PT | Abgeschlossen |

## H1.1 – Docusaurus-Grundgerüst, CI & Git-Workflow

**Ziel:** Eine reproduzierbare, automatisiert geprüfte Dokumentationsseite und ein klarer
Git-Workflow als Fundament für alle weiteren Initiativen.

**Umfang:**

- Docusaurus 3 mit TypeScript, deutscher Locale, Mermaid-Unterstützung und automatisch
  generierter Sidebar aus der Ordnerstruktur.
- Individuelle Landingpage mit Zielbild, vier Architekturschichten, Positionierung und
  Dokumentationslandkarte.
- GitHub-Actions-Workflow `.github/workflows/docs.yml`: `npm ci`, Typecheck, Build und
  Deployment nach GitHub Pages bei Pushes auf `main`.
- PR-Template mit Roadmap-Bezug, Sub-Task-Commit-Checkliste und Validierungsschritten.
- README mit lokaler Entwicklung, Struktur und Git-Konventionen.
- Repository-Bootstrap auf `main` (`chore: initialize repository`) und Remote
  `https://github.com/403access/modular-ai-platform.git`.

**Lieferobjekte:** `docusaurus.config.ts`, `sidebars.ts`, `src/pages/index.tsx`,
`src/css/custom.css`, `.github/workflows/docs.yml`, `.github/pull_request_template.md`,
`README.md`, Logo/Favicon/Social Card.

**Akzeptanzkriterien:**

- [x] `npm run typecheck` und `npm run build` sind erfolgreich (CI-Workflow definiert).
- [x] Landingpage verlinkt korrekt auf Dokumentation und Roadmap.
- [x] PR-Template erzwingt die Zuordnung von Sub-Tasks zu Commits.

**Abhängigkeiten/Risiken:** Keine fachlichen Abhängigkeiten. Risiko: GitHub Pages muss als
Deployment-Ziel aktiviert sein; Fallback ist der reine Build als CI-Prüfung.

## H1.2 – Projektüberblick, Vision, Annahmen & Risiken

**Ziel:** Ein einheitliches, prüfbares Verständnis von Problem, Lösung, Zielkunden, Annahmen
und Risiken herstellen.

**Umfang:**

- `docs/intro.md` als Projektübersicht mit Kurzfassung, Schichtendiagramm, Problem-Lösungs-
  Tabelle, Zielgruppen, Alleinstellungsmerkmalen, Abgrenzung und Dokumentationslandkarte.
- Problem- und Visionsdokument mit Leitprinzipien und Erfolgsdefinition.
- Zielkunden mit drei ICPs, Personas, Jobs-to-be-done, Qualifizierungskriterien, Anti-Personas
  und Erlöshypothesen.
- Risikoregister mit 13 Risiken (Eintrittswahrscheinlichkeit × Auswirkung), Annahmen und offenen
  Entscheidungen.

**Lieferobjekte:** `docs/intro.md`, `docs/projektueberblick/01-problem-und-vision.md`,
`02-zielkunden-und-nutzenversprechen.md`, `05-risiken-und-annahmen.md`.

**Akzeptanzkriterien:**

- [x] Jede Annahme nennt Validierung und Auswirkung bei Irrtum.
- [x] Jedes Risiko hat Gegenmaßnahmen und einen Frühwarnindikator.
- [x] Zielbild und Abgrenzung widersprechen sich nicht.

**Abhängigkeiten/Risiken:** Annahmen (z. B. A-01, A-02) werden in H2 validiert; das Risikoregister
wird dort und in H5/H7 fortgeschrieben.

## H1.3 – Markt-, Wettbewerbs- & Self-Hosting-Analyse

**Ziel:** Transparente Einordnung gegenüber US-Anbietern, Open-Source-Bausteinen und
Builder-Plattformen sowie Ableitung der eigenen Positionierung.

**Umfang:**

- Marktsegmente von Web-Such-APIs über Managed RAG und Parsing bis zu Vektor-Infrastruktur und
  Automatisierungs-Buildern.
- Zehn US-Unternehmen (Exa, Parallel, Tavily, Firecrawl, Perplexity, You.com, Glean, Hebbia,
  Pinecone, Chroma) inklusive Self-Hosting-Status.
- Erweiterte Landschaft mit Captain, Contextual AI, Vectara, LlamaCloud, Ragie, Extend, Reducto,
  ZeroEntropy, Fifth Dimension AI, Onyx, RAGFlow, Cohere/Jina AI.
- Faktencheck zu „>90 % Genauigkeit“ (End-to-End-RAG vs. Retrieval vs. Parser vs. Embedding).
- Builder-Vergleich (n8n/Airbyte, deepset Studio/Haystack, Onyx, Flowise/Langflow/Dify,
  Captain/Contextual AI) und offene Open-Source-Bausteine.
- Positionierungssatz, Burggraben und Quellenhinweis.

**Lieferobjekte:** `docs/projektueberblick/03-markt-und-wettbewerb.md`.

**Akzeptanzkriterien:**

- [x] Herstellerangaben sind als solche gekennzeichnet und nicht als geprüfte Tatsachen dargestellt.
- [x] Self-Hosting-Aussagen zu Chroma, Firecrawl und Captain sind konsistent mit dem Briefing.
- [x] Die vier Zielbausteine (a–d) werden gegen die Wettbewerber verglichen.

**Abhängigkeiten/Risiken:** Marktangaben veralten; Prüfung vor Außenkommunikation (H8) erforderlich.
Lizenzfragen (AGPL bei Firecrawl) sind in H4.7/H7.4 zu vertiefen.

## H1.4 – Google-for-Startups-Förderstrategie & Antrags-Checkliste

**Ziel:** Realistische Einordnung der Google-Programme und eine direkt nutzbare Checkliste für
die Antragstellung.

**Umfang:**

- Klarstellung: keine direkten Barzuschüsse; Credits, Mentoring und selektiv Kapitalbeteiligung.
- Vergleich von Cloud Program (KI-Schiene), Accelerator: Europe and Israel und AI Futures Fund.
- Voraussetzungen und Stolpersteine: Live-Website, Domain-/Business-E-Mail, 18-stellige
  Billing-Account-ID, Drittanbieter-Regeln, Authentizität der Website.
- Architektur- und DSGVO-Punkte für EU-Datenaggregation und semantische Suche.
- Antrags-Checkliste, Beispiel-Credits-Allokation und ergänzende DACH-/EU-Förderquellen
  (EXIST, ZIM, INVEST, Start-up BW/L-Bank, Horizon Europe/EIC).
- Nächste Schritte für H8.4/H8.5.

**Lieferobjekte:** `docs/projektueberblick/04-foerderstrategie-google.md`.

**Akzeptanzkriterien:**

- [x] Programmangaben enthalten Verifikationshinweis und Stand.
- [x] Credits werden klar von Barzuschüssen und Personalzuschüssen getrennt.
- [x] Checkliste deckt Website, Domain/E-Mail, Billing, Unterlagen und Fristen ab.

**Abhängigkeiten/Risiken:** Programmbedingungen ändern sich; Verantwortung für Aktualisierung
liegt bei H8.4. Keine Förderzusage ohne schriftliche Bestätigung.

## H1.5 – High-Level-Roadmap & Sub-Roadmap-Struktur

**Ziel:** Eine umsetzbare, überprüfbare Roadmap mit klaren Abhängigkeiten, Meilensteinen und
Qualitätsgates.

**Umfang:**

- High-Level-Roadmap mit vier Phasen, acht Initiativen (H1–H8), Abhängigkeitsdiagramm,
  Meilensteinen M0–M4, Gates G0–G3 und Statusmodell.
- Sub-Level-Roadmap für H1 mit sechs Sub-Tasks.
- Struktur für die Sub-Roadmaps H2–H8 (werden in den jeweiligen PRs gefüllt).
- Verknüpfung von Sub-Tasks mit Commits und PRs.

**Lieferobjekte:** `docs/roadmap/01-high-level-roadmap.md`,
`docs/roadmap/02-h1-fundament-und-strategie.md`, Platzhalter für H2–H8.

**Akzeptanzkriterien:**

- [x] Jede High-Level-Initiative hat ein eindeutiges Ergebnis, Zeitfenster und Abhängigkeiten.
- [x] Jeder Sub-Task hat Lieferobjekt, Akzeptanzkriterien und Aufwand.
- [x] Meilensteine und Gates sind objektiv prüfbar.

**Abhängigkeiten/Risiken:** Zeitfenster sind Planungshypothesen. Verzögerungen in H2/H5 wirken
direkt auf H6 und H8; Puffer ist in den Wochenangaben berücksichtigt.

## H1.6 – Doku-Standards, Glossar & Mitarbeitsleitfaden

**Ziel:** Neue Mitwirkende können Dokumentation, Commits und Pull Requests ohne Rückfragen
korrekt beitragen; zentrale Begriffe sind einheitlich definiert.

**Umfang:**

- Glossar mit rund 45 Begriffen aus Datenaggregation, semantischer Suche, LLM-Abfragen,
  Governance, Betrieb und Förderung.
- Mitarbeitsleitfaden mit Grundprinzipien, Repository-Struktur, Frontmatter-/Formatierungsregeln,
  Branch-, Commit- und PR-Konventionen, Traceability-Tabelle, Definition of Done, ADR-Prozess,
  Roadmap-Pflege und Quellenprüfung.
- Festlegung: ein Sub-Task = ein Commit; ein High-Level-Item = ein PR; Merge-Commit statt
  Squash; Korrekturen werden vor dem Push in den Sub-Task-Commit integriert.

**Lieferobjekte:** `docs/projektueberblick/06-glossar.md`,
`docs/mitarbeit/01-doku-standards.md`, `docs/mitarbeit/_category_.json`.

**Akzeptanzkriterien:**

- [x] Commit- und PR-Beispiele sind konkret und entsprechen der tatsächlichen Historie.
- [x] Die Definition of Done deckt Inhalt, Links, Build und Quellenkennzeichnung ab.
- [x] Glossar und Leitfaden verweisen auf bestehende Dokumente.

**Abhängigkeiten/Risiken:** Der Leitfaden wird mit jeder neuen Kategorie (z. B. Betrieb,
Go-to-Market) um Besonderheiten ergänzt. Die ADR-Konvention wird in H4.1 mit den ersten ADRs
validiert.

## Exit-Kriterien H1

| Kriterium | Nachweis | Status |
| --- | --- | --- |
| Docusaurus baut fehlerfrei | CI-Job „Documentation“ (Typecheck + Build) | [x] |
| Projektüberblick, Markt, Förderung, Risiken, Glossar vorhanden | Dateien unter `docs/intro.md` und `docs/projektueberblick/` | [x] |
| High-Level-Roadmap und H1-Sub-Roadmap vollständig | `docs/roadmap/01-…`, `02-…` | [x] |
| Doku-Standards und Git-Workflow dokumentiert | `docs/mitarbeit/01-doku-standards.md` | [x] |
| Quellen- und Verifikationshinweise vorhanden | Hinweisboxen in Markt- und Förderdokument | [x] |

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [Projektübersicht](../intro.md)
- [Förderstrategie Google](../projektueberblick/04-foerderstrategie-google.md)
- [Doku-Standards & Mitarbeitsleitfaden](../mitarbeit/01-doku-standards.md)
