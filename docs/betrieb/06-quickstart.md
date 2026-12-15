---
title: Quickstart – Referenz-Deployment & Admin-Studio
sidebar_label: Quickstart (H5.5)
sidebar_position: 6
slug: /betrieb/quickstart
description: Schnellstart der Modular AI Platform mit Docker Compose (Core/ Minimal/ Local-AI), Admin-Studio, Demo-Daten, Doctor, Backup/Restore und Troubleshooting.
---

# Quickstart – Referenz-Deployment & Admin-Studio

Dieses Dokument beschreibt die lokale/referenzhafte Inbetriebnahme der H5.5-Baseline. Alle
Dev-Zugangsdaten sind lokale Defaults und müssen in produktionsnahen Umgebungen ersetzt werden.

## 1. Voraussetzungen

- Docker Engine/Compose v2 (getestet mit OrbStack/Docker Desktop), mind. 8 vCPU / 16 GB RAM /
  10 GB freier Speicher für `core` (Empfehlung 32 GB RAM, 500 GB SSD gemäß Betriebsdoku).
- Bun ≥ 1.4 (`bun --version`), Node ≥ 20 für Playwright.
- Für `local-ai`: GPU mit ausreichend VRAM (vLLM: 24–48 GB für 7B-Modelle) bzw. CPU-Profil für
  TEI (deutlich höhere Latenz).

## 2. Start (Core-Profil)

```bash
bun install
make up              # docker compose --profile core ... up -d --build --wait
bun run doctor       # Runtime, Docker, Compose, Services, DB-Migrationen, Secrets, TLS prüfen
```

Endpunkte:
- Studio: <http://localhost:8088>
- Control API: `http://localhost:8001/healthz` · Query API: `http://localhost:8002/healthz`
- Worker: `http://localhost:8003/healthz` · LiteLLM: `http://localhost:4000/health/liveliness`

Profile:
- `minimal`: API/Worker/Web/DB/Redis/LiteLLM ohne S3-Objektspeicher
  (`docker compose --profile minimal ... up -d --build --wait` bzw. `make up-minimal`).
- `core`: Standard inkl. SeaweedFS (S3-kompatibel), `make up`.
- `local-ai`: zusätzlich vLLM + TEI-Embedding + TEI-Rerank; LiteLLM-Routen `local-chat`,
  `local-embed`, `local-rerank`; Aktivierung über `QUERY_CHAT_MODEL=local-chat`,
  `EMBEDDING_MODEL_ID=local-embed`, `QUERY_RERANK_MODEL=local-rerank` (bzw. Worker-Env).
  `make up-local-ai`.
- `tls`: optionaler Caddy-Reverse-Proxy mit automatischem TLS:
  `docker compose --profile core --profile tls ... up -d --build --wait` mit `MAP_DOMAIN`.

## 3. Demo-Daten & Login

```bash
bun run seed:demo
```

Das Skript legt idempotent den Workspace `demo`, die Web-Quelle auf die Fixture-Seite
(`http://web/e2e-site/index.html`, überschreibbar via `DEMO_SEED_URL`), eine veröffentlichte
Pipeline und ein 24-h-Demo-Token aus und gibt das Token auf stdout aus. Für Host-Dev-Betrieb
`DEMO_SEED_URL=http://localhost:8088/e2e-site/index.html` setzen.

Im Studio (<http://localhost:8088>) das Demo-Token unter **Anmeldung Admin-Studio →
Service-Token** einfügen und **Anmelden** klicken. Alternativ ist OIDC Authorization Code + PKCE
über `VITE_OIDC_AUTHORITY`, `VITE_OIDC_CLIENT_ID` (Build-Zeit) konfigurierbar; die Validierung
gegen einen realen IdP ist noch offen.

## 4. Admin-Studio-Flows

- **Quellen:** Konnektor wählen, JSON-Konfiguration prüfen, „Quelle anlegen“, „Verbindungstest“,
  „Sync starten“; ACL-Abdeckung und Sync-Historie erscheinen direkt aus der Control API.
- **Pipelines:** Name + `map/v1`-Spec, „Pipeline anlegen“, „Version anlegen“, „Validieren“,
  „Veröffentlichen“, „Dry-Run ausführen“ (Chunks, Seiten/Abschnitte, Tokens).
- **Query-Playground:** Frage stellen, Antwort/Zitate/Quellensprung prüfen, Feedback geben.
- **Evaluation:** G1-Baseline-Report mit Gate, Metriken und Modellkandidaten.
- **Mitglieder:** Principal + Rolle (`admin`/`builder`/`auditor`/`query`) als persistierte
  Basisverwaltung (`workspace_members`).

## 5. Betrieb: Doctor, Backup, Restore, SBOM

```bash
bun run doctor --json           # maschinenlesbarer Check-Report; --strict macht Warnungen zu Fehlern
bun run ops:backup              # backups/map-backup-<ts>.dump + Manifest (SHA-256)
bun run ops:restore -- --file backups/map-backup-<ts>.dump --yes
bun run db:verify               # Schema/CRUD nach Restore prüfen
bun run release:sbom            # reports/sbom.cdx.json (CycloneDX 1.5)
```

Restore überschreibt die Datenbank; ohne `--yes` (oder `RESTORE_CONFIRM=yes`) bricht das Skript
ab. Der automatisierte E2E-Test restored in eine temporäre Datenbank und prüft die Kerntabellen.

## 6. Lokale KI-Option (`local-ai`)

```bash
docker compose --profile local-ai -f deploy/compose/docker-compose.yml up -d --build --wait
# Modelle: Qwen2.5-7B-Instruct (vLLM), BAAI/bge-m3 (TEI-Embeddings), BAAI/bge-reranker-v2-m3 (TEI-Rerank)
```

Die Modelle werden beim ersten Start heruntergeladen (`hfcache`-Volume). Mindestanforderungen:
GPU mit 24–48 GB VRAM für das 7B-Modell, 16–32 GB RAM für TEI, 1 TB SSD. Die Modellwahl muss auf
G1-Referenzhardware noch kalibriert werden (siehe Abnahmebericht).

## 7. Troubleshooting

- `bun run doctor` zeigt nicht erreichbare Services als `warn`; mit `--strict` schlägt der Check fehl.
- Ports belegt? `.env` aus `.env.example` kopieren und `CONTROL_API_PORT`, `QUERY_API_PORT`,
  `WEB_PORT`, `POSTGRES_PORT`, `S3_PORT` anpassen.
- SeaweedFS-Volumes voll/verbraucht? `make e2e-down` (mit Volumes) bzw. `docker compose ... down -v`.
- Studio-Login schlägt fehl: Token muss drei JWT-Teile besitzen und Rolle `query:read` enthalten.
- Worker verarbeitet Sync nicht? `docker compose --profile core ... logs worker` und
  `bun run doctor` prüfen; Migrationen laufen über den einmaligen `migrate`-Service.
