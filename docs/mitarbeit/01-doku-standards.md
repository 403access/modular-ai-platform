---
title: Doku-Standards & Mitarbeitsleitfaden
sidebar_label: Doku-Standards & Mitarbeit
sidebar_position: 1
slug: /mitarbeit/doku-standards
description: Konventionen für Dokumentation, Git-Workflow, Commits, Pull Requests, ADRs und Roadmap-Pflege.
---

# Doku-Standards & Mitarbeitsleitfaden

Dieser Leitfaden beschreibt, wie die Dokumentation der Modular AI Platform gepflegt wird und
wie Änderungen nachvollziehbar über Git und Pull Requests integriert werden.

## 1. Grundprinzipien

1. **Docs-as-Code:** Dokumentation liegt im selben Repository wie die Roadmap und wird über
   Pull Requests geändert.
2. **Ein Sub-Task = ein Commit:** Jeder Sub-Task der Sub-Level-Roadmap wird in genau einem
   eigenen Commit umgesetzt.
3. **Ein High-Level-Item = ein Pull Request:** Jede Initiative H1–H8 wird in einem eigenen
   Pull Request umgesetzt; der PR enthält alle Commits ihrer Sub-Tasks.
4. **Merge-Commit statt Squash:** Beim Mergen wird ein Merge-Commit erzeugt, damit die
   Sub-Task-Commits in der Historie von `main` sichtbar bleiben.
5. **Wahrheit vor Vollständigkeit:** Ungeprüfte Angaben werden als Annahme oder Herstellerangabe
   gekennzeichnet; es werden keine Förderzusagen, Kunden oder Benchmarks erfunden.
6. **Deutsch als Standardsprache:** Fachbegriffe werden beim ersten Auftreten erläutert; die
   englische Bezeichnung steht in Klammern, wo sie im Code oder Markt üblich ist.

## 2. Repository-Struktur

Seit H5.1 ist das Repository ein Bun-/TypeScript-Monorepo (ADR-016); die Doku bleibt unter
`docs/` und wird gemeinsam mit dem Code versioniert.

```text
apps/                               Produktanwendungen (web, control-api, query-api, worker, mock-llm)
connectors/                         Baseline-Konnektoren (smb, web, s3, m365) auf Basis des Connector-SDK
packages/                           Interne Workspaces (core, domain, api, api-client, ui, db, pipeline,
                                    connector-sdk, index-adapters, gateway-client, eval-harness)
e2e/                                Playwright-Suite gegen den vollständigen Compose-Stack
deploy/                             Compose-, Docker-, Nginx- und E2E-Fixture-Referenzen
scripts/                            Secret-Scan, Lizenz-Gate, DCO-Check
docs/
  intro.md                          Projektübersicht (Slug /)
  projektueberblick/                Problem, Zielkunden, Markt, Förderung, Risiken, Glossar
  roadmap/                          High-Level-Roadmap, Sub-Roadmaps H1–H8
  produktarchitektur/               Produktarchitektur, Module, Rollen, Journeys, Editions, NFRs
  technische-architektur/           System-, Komponenten- und Sicherheitsarchitektur, ADRs
  validierung/                      Interviewleitfaden, Konnektor-Matrix, Evaluation, Pilotplan
  betrieb/                          Deployment, SRE, Compliance, Hardening, Backup/DR
  go-to-market/                     Open-Core, Partner, Pricing, Förderanträge, Launch
  mitarbeit/                        Doku-Standards, ADR-Prozess, Vorlagen
src/, static/                       Docusaurus-Landingpage und Assets
```

Jede Hauptkategorie besitzt eine `_category_.json` (Label, Position, Aufklappverhalten). Die
Sidebar wird in `sidebars.ts` automatisch aus der Ordnerstruktur erzeugt. Code-Konventionen
(Commit-Sign-off/DCO, Tests, Lizenz-Gate, Stack-Regeln) stehen in
[`CONTRIBUTING.md`](https://github.com/403access/modular-ai-platform/blob/main/CONTRIBUTING.md).

## 3. Frontmatter und Formatierung

Jedes Dokument beginnt mit folgendem Frontmatter:

```yaml
---
title: Vollständiger Seitentitel
sidebar_label: Kurzer Sidebar-Titel
sidebar_position: 2
slug: /kategorie/kurzer-slug
description: Ein Satz, der die Seite für Suche und Vorschau zusammenfasst.
---
```

Regeln:

- `slug` ist sprechend, kleingeschrieben und enthält keine Umlaute oder Ordnernummern
  (z. B. `/technische-architektur/pipeline-engine`).
- Dateinamen beginnen mit einer zweistelligen Nummer (`01-…`), die Reihenfolge in der Sidebar
  steuert `sidebar_position`.
- Interne Links verwenden **relative Dateipfade** (z. B. `../roadmap/01-high-level-roadmap.md`),
  damit Docusaurus Basis-URLs und Linkprüfung korrekt auflöst.
- Überschriften beginnen auf Ebene `#` (Seitentitel) und werden hierarchisch ohne Sprünge
  verwendet (`##`, `###`).
- Tabellen werden für Vergleiche, Checklisten und Statusübersichten genutzt; Entscheidungen
  und Kontext stehen als Fließtext.
- Diagramme werden mit **Mermaid** in Codeblöcken erstellt (`flowchart`, `sequenceDiagram`).
  Komplexe Diagramme werden zusätzlich im Text erklärt.
- Keine Emojis in Fließtext oder Überschriften; Statuswerte werden als Text oder Checkbox
  (`[x]`, `[ ]`) dargestellt.
- Keine personenbezogenen Daten, Zugangsdaten, internen Preise oder vertraulichen Kundeninfos.
- Jede Seite endet mit einem Abschnitt **Verwandte Dokumente** mit relevanten Links.

## 4. Branch-, Commit- und PR-Konventionen

### Branch-Namen

```text
docs/h1-fundament-und-strategie
docs/h2-discovery-und-validierung
docs/h3-produktarchitektur-und-ux
docs/h4-technische-architektur
docs/h5-mvp-core-plattform
docs/h6-enterprise-und-governance
docs/h7-betrieb-und-compliance
docs/h8-gtm-und-skalierung
```

Weitere Änderungen außerhalb der Roadmap nutzen `fix/<kurzbeschreibung>` oder
`docs/<kurzbeschreibung>`.

### Commit-Nachrichten

Format: `docs(h<X>.<Y>): <kurze Beschreibung im Imperativ>`

Beispiele:

```text
docs(h1.1): bootstrap Docusaurus workspace, landing page and CI
docs(h3.2): add role, tenant and permission model
docs(h4.4): add hybrid indexing and retrieval architecture
```

Regeln:

- Der Scope (`h4.4`) verweist eindeutig auf den Sub-Task.
- Ein Commit enthält genau die Änderungen dieses Sub-Tasks (Dokument plus ggf. notwendige
  Link-/Index-Anpassungen).
- Nachträgliche Korrekturen werden nicht als „fix typo“-Commit angehängt, sondern vor dem
  Push per `git commit --amend` in den Sub-Task-Commit integriert – so bleibt die 1:1-Zuordnung
  erhalten.
- Größere ungeplante Arbeiten werden als neuer Sub-Task in der Roadmap ergänzt, nicht als
  undokumentierter Commit eingeschmuggelt.

### Pull Requests

- Ein PR pro High-Level-Item, Titel im Format `docs(h<X>): <Titel der Initiative>`.
- Der PR-Body nutzt das Template `.github/pull_request_template.md` und listet jeden
  Sub-Task mit seinem Commit-Hash.
- Der PR wird erst gemergt, wenn `npm run typecheck` und `npm run build` erfolgreich sind
  (CI-Job „Documentation“) und keine ungeklärten Broken Links vorliegen.
- Merge über GitHub mit **Create a merge commit**; der Branch wird anschließend gelöscht.
- Nach dem Merge wird der nächste Branch von aktuellem `main` abgezweigt.

### Traceability

| Ebene | Artefakt | Beispiel |
| --- | --- | --- |
| High-Level-Item | PR + Sub-Roadmap-Seite | H4 · Technische Architektur & ADRs |
| Sub-Task | Zeile in der Sub-Roadmap + genau ein Commit | H4.4 · Indexierungs- & Retrieval-Layer |
| Lieferobjekt | Datei(en) im Commit | `docs/technische-architektur/04-indexierung-und-retrieval.md` |
| Validierung | CI-Lauf + manuelle Prüfung | `npm run build`, Linkprüfung, Mermaid-Sichtprüfung |

## 5. Definition of Done für Sub-Tasks

Ein Sub-Task ist abgeschlossen, wenn:

- [ ] Das Lieferobjekt gemäß Sub-Level-Roadmap vollständig erstellt ist.
- [ ] Die Akzeptanzkriterien des Sub-Tasks erfüllt und im Dokument nachvollziehbar sind.
- [ ] Alle internen Links auflösen und die Seite im Kontext der Sidebar erreichbar ist.
- [ ] Mermaid-Diagramme und Tabellen im Produktions-Build korrekt rendern.
- [ ] Annahmen, Herstellerangaben und Risiken klar gekennzeichnet sind.
- [ ] `npm run typecheck` und `npm run build` erfolgreich sind.
- [ ] Der Commit-Nachricht den Sub-Task-Scope enthält und der PR die Zuordnung dokumentiert.

## 6. Architekturentscheidungen (ADRs)

Architekturentscheidungen werden in
[Architekturentscheidungen](../technische-architektur/10-architekturentscheidungen.md) als
nummerierte ADRs geführt (`ADR-001`, `ADR-002`, …).

Ein neues ADR enthält mindestens:

- **Titel und Status** (`Vorgeschlagen`, `Akzeptiert`, `Ersetzt`, `Abgelehnt`)
- **Kontext:** Problem, Randbedingungen, relevante Anforderungen
- **Entscheidung:** die gewählte Option in einem Satz
- **Alternativen:** geprüfte Alternativen mit Vor- und Nachteilen
- **Konsequenzen:** positive und negative Folgen, Folgeentscheidungen
- **Datum / Verantwortlich:** ohne personenbezogene Details, Rolle genügt

ADRs werden nicht gelöscht. Eine geänderte Entscheidung erhält ein neues ADR, das das alte
ausdrücklich ersetzt (`Ersetzt ADR-00X`).

## 7. Roadmap-Pflege

- Statuswerte in Sub-Roadmaps: `Geplant`, `In Arbeit`, `Abgeschlossen`, `Verschoben`, `Gestrichen`.
- Statuswechsel werden über einen PR vorgenommen; die Commit-Nachricht nennt den Sub-Task
  oder „roadmap“ als Scope.
- Neue High-Level-Items erhalten die nächste freie Nummer (`H9`, …), eine Sub-Roadmap nach
  demselben Muster und einen Eintrag in der [High-Level-Roadmap](../roadmap/01-high-level-roadmap.md).
- Verschobene oder gestrichene Sub-Tasks werden nicht entfernt, sondern mit Begründung und
  Datum markiert, damit die Entscheidungshistorie erhalten bleibt.
- Der monatliche Roadmap-Review prüft Termine, Abhängigkeiten, Risiken und Förderfristen.

## 8. Quellen, Zitate und Prüfung

- Förder- und Programmangaben: Quelle und Stand nennen (z. B. „Projektbriefing, Stand Dezember
  2026“) und vor Antragstellung anhand der Primärquelle prüfen.
- Wettbewerbs- und Benchmark-Angaben: als Herstellerangabe kennzeichnen, Bezugsgröße
  (Retrieval, End-to-End-RAG, Parser) erläutern und nicht als unabhängig geprüft darstellen.
- Technische Aussagen zu Drittprodukten (z. B. Lizenzen, APIs): auf offizielle Dokumentation
  verweisen und bei Änderungen zeitnah aktualisieren.
- Externe Links werden bevorzugt auf Primärquellen gesetzt; tote Links werden im Rahmen von
  Prüfungen ersetzt.

## 9. Qualitätssicherung

Vor jedem Push:

```bash
npm run typecheck
npm run build
```

Zusätzlich prüft ein Review:

- fachliche Konsistenz mit High-Level-Roadmap, Produkt- und Technischer Architektur,
- keine Widersprüche zwischen NFRs, ADRs und Komponenten,
- Verständlichkeit für neue Mitwirkende ohne Vorwissen,
- keine Broken Links, keine unbestätigten Zusagen, keine vertraulichen Daten.

## Verwandte Dokumente

- [High-Level-Roadmap](../roadmap/01-high-level-roadmap.md)
- [H1 – Fundament, Strategie & Positionierung](../roadmap/02-h1-fundament-und-strategie.md)
- [Glossar](../projektueberblick/06-glossar.md)
- [Architekturentscheidungen](../technische-architektur/10-architekturentscheidungen.md)
