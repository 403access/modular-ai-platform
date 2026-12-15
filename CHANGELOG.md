# Changelog

Alle wesentlichen Änderungen werden in dieser Datei dokumentiert. Das Format orientiert sich an
Keep a Changelog; Versionen folgen SemVer.

## [0.1.0] – MVP-Baseline (Code-Stand H5.5, Abnahme ausstehend)

### Hinzugefügt
- **H5.1:** Bun-/TypeScript-Monorepo, Hono-APIs, React-Studio, PostgreSQL/pgvector + Drizzle,
  Compose-Stack, LiteLLM/Mock-LLM, E0-Eval-Harness, CI-Gates, Playwright-E2E.
- **H5.2:** Connector-SDK und Baseline-Konnektoren SMB, Web, S3, M365 (read-only) mit
  Contract-Tests, Delta-Sync, ACL-Snapshots, Quellen-/Sync-API.
- **H5.3:** Durable PostgreSQL-Job-Queue (SKIP LOCKED, Heartbeats, Retry/Backoff, Dead-Letter),
  Ingestion-Pipeline (Parser/Enricher/Chunker/Embedder mit Redis-Cache/Index-Writer), Dry-Run-API
  und -CLI, idempotente Chunks/Vektoren, Tombstones, Outbox.
- **H5.4:** pgvector-HNSW-Adapter, tsvector/GIN, Hybrid-Retrieval mit RRF und Reranking,
  authentifizierte Query-API mit ACL-Fail-Closed, Zitationsvalidierung, Verweigerung, SSE,
  Query-Log, Feedback, G1-Baseline-Report und 33 ACL-Szenarien.
- **H5.5:** Admin-Studio (Login, Quellen-Assistent, Pipeline-Ansicht/Dry-Run, Query-Playground,
  Evaluation, Mitglieder-Basisverwaltung), Compose-Profile (`minimal`/`core`/`local-ai`/`tls`),
  Caddy-TLS-Profil, `doctor`, Backup/Restore-Skripte, Demo-Seed, CycloneDX-SBOM-Skript,
  Quickstart und Abnahmebericht-Vorlage.

### Offen vor formalem Release
- Frische-VM-Installationsprotokoll, Usability-Kurztest mit 3–5 Personen.
- Reale Modellmessungen (vLLM/TEI) und LLM-/menschlich kalibrierter G1-Judge auf Referenzhardware.
- OIDC-Validierung gegen einen realen Identity Provider; Presidio-PII-Guard (H6).
