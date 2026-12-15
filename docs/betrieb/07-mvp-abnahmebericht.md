---
title: MVP-Abnahmebericht (Gate G1) – H5.5-Baseline
sidebar_label: Abnahmebericht (H5.5)
sidebar_position: 7
slug: /betrieb/mvp-abnahmebericht
description: Nachweise der H5.5-Code-Baseline, G1-Baseline-Report, Security-/Restore-/Latenznachweise und offene Betriebsaufgaben vor Release v0.1.0.
---

# MVP-Abnahmebericht (Gate G1) – H5.5-Baseline

Dieser Bericht dokumentiert den nachweisbaren Stand der Code-Baseline. Er ersetzt nicht die
formale Abnahme auf einer frischen VM mit realen Modellen und menschlicher Bewertung; die offenen
Punkte sind am Ende explizit aufgeführt.

## 1. Nachweise der Code-Baseline

| Prüfpunkt | Nachweis | Status |
| --- | --- | --- |
| Admin-Studio-Flows UJ-01–UJ-03 | Playwright `admin.spec.ts`: Login, Workspace-Auswahl, Quelle anlegen/testen/syncen inkl. ACL-Abdeckung, Pipeline validieren/veröffentlichen/Dry-Run, Query-Playground mit Zitat/Quellensprung/Feedback, G1-Report-Ansicht, Mitglieder anlegen/entfernen, Demo-Seed | erfüllt |
| Hybrid-Retrieval + Reranking + Zitate | Unit-/E2E-Tests Query-API, `query_log` mit `rerankUsed=true` im Compose-Stack, SSE-Reihenfolge | erfüllt |
| ACL-Leak = 0 | G4-ACL-Suite mit 33 Szenarien (`eval:acl`, auch Leaky-Fixture-Negativtest), E2E alice/bob, Unit-Tests Deny/Partial/Cross-Tenant | erfüllt (Fixture/Testinstanz) |
| G1-Baseline-Metriken | `eval:g1`: Recall@k 100 %, Citation Presence 100 %, Abstention 100 %, Faithfulness (Judge v1) 100 %, Citation Precision (Judge v1) 100 %, p95 < 1 ms, ACL-Leaks 0 | erfüllt (Fixture-Baseline, Judge v1) |
| Cross-Tenant-Schutz | Workspace-Header-Konflikt → 403, fremdes Feedback → 404, Mandantenfilter in Indexabfragen | erfüllt (Tests) |
| Backup/Restore | `ops:backup` erzeugt pg_dump-Custom-Archiv + SHA-256-Manifest; E2E restored in temporäre DB und prüft Kerntabellen; Bestätigungspflicht getestet | erfüllt (Testinstanz) |
| Doctor / Referenzkonfiguration | `doctor` prüft Runtime, Docker, Compose-Profile, Speicher, Services, Migrationen, Secrets, TLS; E2E prüft laufenden Stack | erfüllt (Dev/Referenz) |
| SBOM | `release:sbom` erzeugt CycloneDX 1.5 im CI-Job | erfüllt |
| E2E-Gesamtsuite | 20 Playwright-Tests gegen vollständigen Compose-Stack (Nginx, APIs, Worker, Postgres/pgvector, LiteLLM/Mock-LLM, SeaweedFS) | erfüllt |

## 2. Offene Betriebsaufgaben vor einem Release-Tag

1. **Frische-VM-Installationsprotokoll:** `make up` + `seed:demo` + `doctor` auf einer frischen VM
   mit Zeitmessung (Ziel ≤ 1 Arbeitstag). Die H5.5-Baseline ist auf der Entwicklerumgebung
   verifiziert, nicht auf einer frischen VM.
2. **Usability-Kurztest:** 3–5 Personen (Admin + Fachbereich) absolvieren UJ-01–UJ-03 im Studio;
   Erkenntnisse und Findings (Blocker/Should/Must-fix) dokumentieren.
3. **Formale G1-Abnahme mit realen Modellen:** `bge-m3`/`multilingual-e5-large`,
   `bge-reranker-v2-m3`, lokales LLM via vLLM oder EU-Route auf Referenzhardware messen;
   LLM-/menschlich kalibrierten Judge einsetzen (Judge v1 ist Token-Overlap-Baseline).
   Lasttest mit 25 parallelen Queries und p95 ≤ 8 s auf Referenzhardware.
4. **OIDC-Validierung:** Studio-PKCE-Flow gegen einen realen IdP (z. B. Entra ID/Keycloak) testen;
   bis dahin Dev-Service-Token-Login.
5. **Release v0.1.0:** Git-Tag, GitHub-Release mit SBOM/Signaturen/Changelog nach Abschluss der
   Punkte 1–4; `CHANGELOG.md` und SBOM-Skript sind vorbereitet.
6. **Akzeptierte Grenzen aus H5.2–H5.4:** realer M365-Test-Tenant, realer SMB/Samba-ACL-Provider,
   Docling/Tika/OCR-Sidecars, Objektspeicher-Zwischenartefakte, Presidio-PII-Guard.

## 3. Sicherheits-/Grenzen-Hinweise

- Dev-Defaults (`sk-map-dev`, `map-dev-query-token-secret-change-me`, Postgres `map`) sind nur für
  lokale Entwicklung; `doctor` markiert sie in `NODE_ENV=production` als Fehler.
- Der Control-API-Pfad ist in der MVP-Baseline nicht token-geschützt (Admin-/Betriebsnetz);
  die Query-API erzwingt Service-Token, Tenant-Bindung und ACL-Fail-Closed. Auth-Härtung für
  Control-API-OIDC/RBAC bleibt Folgearbeit.
- `workspace_members` ist Basisverwaltung; die Autorisierung der Query-API basiert weiterhin auf
  Token-Claims (`sub`, `tid`, `groups`, `roles`).
