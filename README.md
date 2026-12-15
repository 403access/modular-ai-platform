# Modular AI Platform – Dokumentation

Docusaurus-Dokumentationsseite für die **Modular AI Platform**: einen self-hostbaren Builder für
Datenaggregation, semantische Indexierung und LLM-gestützte Abfrage im europäischen Raum.

> **Status:** Planungsstand Dezember 2026. Das Repository dokumentiert ein geplantes Open-Core-Vorhaben;
> es enthält keine Zusagen zu Förderprogrammen, Benchmarks oder Produktverfügbarkeit.

## Was hier dokumentiert wird

- **Projektüberblick:** Problem, Vision, Zielkunden, Markt- und Wettbewerbsanalyse, Google-for-Startups-Förderstrategie, Risiken, Glossar
- **Roadmap:** High-Level-Roadmap mit acht Initiativen (H1–H8) und je einer Sub-Level-Roadmap
- **Produktarchitektur:** Module, Rollen & Berechtigungen, User Journeys, Editions, nicht-funktionale Anforderungen
- **Technische Architektur:** Konnektoren, Pipeline-Engine, Hybrid-Index & Retrieval, KI-Gateway, Datenmodell & APIs, Self-Hosting, Sicherheit, Observability, ADRs
- **Validierung, Betrieb & Go-to-Market:** Interviewleitfaden, Konnektor-Matrix, Evaluationsframework, Pilotierungsplan, Runbooks, Compliance-Paket, Förder- und Partnerunterlagen

## Lokale Entwicklung

Voraussetzungen: Node.js ≥ 20 und npm.

```bash
npm ci
npm start        # lokaler Entwicklungsserver unter http://localhost:3000/modular-ai-platform/
npm run build    # Produktions-Build nach ./build
npm run serve    # gebaute Seite lokal ausliefern
npm run typecheck
```

Die veröffentlichte Dokumentation liegt unter
<https://403access.github.io/modular-ai-platform/>.

## Struktur

```text
docs/
  intro.md                       Projektübersicht (Einstieg)
  projektueberblick/             Problem, Zielkunden, Markt, Förderung, Risiken, Glossar
  roadmap/                       High-Level-Roadmap + Sub-Roadmaps H1–H8
  produktarchitektur/            Produktarchitektur, Module, Rollen, Journeys, Editions, NFRs
  technische-architektur/        System-, Komponenten- und Sicherheitsarchitektur, ADRs
  validierung/                   Discovery- und Evaluationsartefakte
  betrieb/                       Deployment, SRE, DSGVO, Hardening, Backup/DR
  go-to-market/                  Open-Core, Partner, Pricing, Förderanträge, Launch
  mitarbeit/                     Doku-Standards, Git-Workflow, ADR-Prozess
```

## Arbeitsweise mit Git

- Jede High-Level-Initiative (H1–H8) wird in einem eigenen Pull Request umgesetzt.
- Jeder Sub-Task (z. B. H4.3) ist genau ein Commit auf dem PR-Branch.
- PRs werden per Merge-Commit integriert, damit die Sub-Task-Commits in der Historie von `main` erhalten bleiben.
- Details: [Doku-Standards & Mitarbeitsleitfaden](docs/mitarbeit/01-doku-standards.md).

## Hinweis

Die Dokumentation ist keine Rechts- oder Förderberatung. Programmrichtlinien, Fördersätze,
Benchmark-Angaben und Wettbewerbsinformationen müssen vor einer Antragstellung oder
Produktentscheidung anhand der Primärquellen geprüft werden.
