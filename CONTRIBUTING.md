# Contributing

Danke für dein Interesse an der Modular AI Platform. Der offene Kern steht unter
Apache-2.0; Beiträge sind willkommen, sofern sie die untenstehenden Regeln einhalten.

## Voraussetzungen

- Bun ≥ 1.4 (`bun --version`)
- Docker mit Compose für Postgres/pgvector und den Dev-Stack
- Git

## Lokales Setup

```bash
bun install
bun run dev:infra   # Postgres, Redis, SeaweedFS (S3), Mock-LLM, LiteLLM
bun run dev         # APIs, Worker und Web-App mit Hot Reload
```

Alternativ startet `make up` den kompletten Referenzstack in Docker. Alle Befehle und Ports
stehen im [README](README.md).

## Qualitätsgates vor jedem Pull Request

```bash
bun run lint
bun run typecheck
bun run test
bun run build
bun run security:secret-scan
bun run security:license
```

Bei Änderungen an der Datenbank: `bun run db:generate` (Migration erzeugen und prüfen) sowie
`bun run db:migrate && bun run db:verify` gegen eine lokale Postgres-Instanz.

Bei Änderungen an der Evaluation: `bun run eval:smoke` muss bestehen; `bun run eval:leaky` muss
mit Exit-Code ≠ 0 am ACL-Gate scheitern.

## Arbeitsweise mit Git

- **DCO:** Jeder Commit muss signiert sein (`git commit -s`, Zeile
  `Signed-off-by: Name <email>`). Der CI-DCO-Check prüft alle Commits eines Pull Requests.
- **Branch-Namen:** `feat/<scope>`, `fix/<scope>`, `docs/<scope>`.
- **Commit-Nachrichten:** Conventional Commits, z. B. `feat(connectors): add SMB contract tests`.
- **Pull Requests:** klein halten, Motivation und Testnachweise beschreiben, keine Secrets oder
  personenbezogenen Daten enthalten. Details zur Doku-Pflege stehen im
  [Mitarbeitsleitfaden](docs/mitarbeit/01-doku-standards.md).
- **Reviews:** mindestens ein Review; sicherheitsrelevante Änderungen (Auth, ACL, Gateway,
  Crawler, SQL) benötigen zwei Reviews.

## Architekturregeln (Kurzfassung)

- **ADR-016:** Produkt-Apps und Packages sind TypeScript auf Bun (Hono, Drizzle, Zod, React,
  shadcn/ui, TanStack Query, Zustand). Python bleibt ausschließlich für Sidecars (LiteLLM,
  Presidio, Parser) hinter klaren HTTP-/JSON-Verträgen.
- **ACL Fail-Closed:** Änderungen an ACL-Logik dürfen niemals Rechte ausweiten; fehlende,
  veraltete oder unauflösbare ACLs geben nichts frei. Tests in `packages/domain` und
  `packages/eval-harness` sind Pflicht.
- **Citation-first:** Generierte Antworten ohne gültige Zitate sind ungültig.
- **API-Verträge:** Änderungen an `/api/v1` nur additiv in `v1`; Breaking Changes erfordern
  eine neue Version und Doku-Update.
- **Keine AGPL/GPL-Abhängigkeiten im Kern:** Das Lizenz-Gate blockiert entsprechende direkte
  Dependencies. Optionale Drittwerkzeuge müssen getrennt und dokumentiert eingebunden werden.
- **Doku:** Architektur-, Roadmap- oder ADR-Änderungen werden im selben PR wie der Code gepflegt.

## Neue Konnektoren oder Knoten

- Konnektoren implementieren das `Connector`-Protokoll aus `@map/connector-sdk` und bestehen
  die Contract-Tests (Config, Discovery, Sync, Delta, Löschung, ACL, Fehlerfälle, Idempotenz).
- Pipeline-Knoten implementieren `PipelineNodeHandler` aus `@map/pipeline` und sind
  deterministisch, idempotent und ohne direkte Modell-/Indexzugriffe.
- Neue Pakete benötigen `"license": "Apache-2.0"`, einen eigenen `tsconfig.json` (extends
  `../../tsconfig.base.json`), Typecheck-/Test-Skripte und ggf. einen Eintrag in der
  Paketlandkarte der Doku.

## Sicherheit

Schwachstellen bitte **nicht** über öffentliche Issues melden, sondern wie in
[SECURITY.md](SECURITY.md) beschrieben.
