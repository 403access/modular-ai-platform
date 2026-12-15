---
title: SRE-Betriebsmodell & Runbooks
sidebar_label: SRE & Runbooks
sidebar_position: 2
slug: /betrieb/sre-und-runbooks
description: Betriebsmodell, SLOs, Error-Budget-Policy, Incident-Management, Runbook-Bibliothek und Kommunikations-Templates für den Betrieb der Modular AI Platform.
---

# SRE-Betriebsmodell & Runbooks

Dieses Dokument ist das Lieferobjekt von **H7.2**. Es definiert, wie der Betrieb der Modular AI
Platform organisiert, überwacht und im Störungsfall gesteuert wird.

## 1. Betriebsmodell und Rollen

| Rolle | Verantwortung | Typische Inhaber:innen |
| --- | --- | --- |
| **Service Owner** | End-to-End-Verantwortung für einen Dienst (SLOs, Roadmap, Risiken, Budget) | Technische Leitung, Produktverantwortliche |
| **Platform Engineer** | Betrieb, Automatisierung, Kapazität, Runbooks, Changes | SRE/DevOps |
| **On-Call Primary** | Erste Reaktion auf Alarme, Triage, Sofortmaßnahmen | Rotierendes Team |
| **On-Call Secondary** | Eskalation, Unterstützung, Übernahme bei Nicht-Erreichbarkeit | Erfahrenere Person |
| **Incident Commander (IC)** | Koordination bei SEV1/SEV2, Entscheidungen, Priorisierung | Geschultes Teammitglied (nicht zwingend der technische Lead) |
| **Communications Lead** | Kunden-/Management-Kommunikation, Statusupdates | Produkt/Management |
| **Scribe** | Zeitlinie, Entscheidungen, Maßnahmen dokumentieren | Beliebiges Teammitglied |

**Service-Katalog (Auszug):**

| Dienst | Kritikalität | Service Owner | Abhängigkeiten |
| --- | --- | --- | --- |
| Query-API + Antwortgenerierung | Hoch | Technik | Gateway, PostgreSQL, Index, OIDC |
| Control-API + Studio | Mittel | Technik | PostgreSQL, OIDC, S3 |
| Ingestion/Worker | Hoch (Datenaktualität) | Technik | Quellen, S3, Gateway, PostgreSQL |
| AI-Gateway/PII-Guard | Hoch | Technik | Modelle, Redis |
| Indizes (pgvector/Qdrant/OpenSearch) | Hoch | Technik | PostgreSQL/Storage |
| Backup/Restore | Hoch | Betrieb | Objektspeicher, DB |

## 2. SLOs und Error-Budget-Policy

### 2.1 SLO-Katalog (Startwerte, kalibriert in H5.5/H6.5)

| Dienst | SLI | SLO Pilot / Enterprise | Messung |
| --- | --- | --- | --- |
| Query-API | Anteil erfolgreicher Anfragen (nicht 5xx, kein Timeout) | 99,0 % / 99,5 % | 30 Tage rollierend |
| Query-API | p95-Latenz (nicht-streaming, vollständige Antwort) | ≤ 8 s / ≤ 5 s | 30 Tage |
| Retrieval | p95-Latenz Hybrid-Suche + Reranking | ≤ 1,5 s / ≤ 1,0 s | 30 Tage |
| Ingestion | Anteil erfolgreicher Dokumentverarbeitungen | ≥ 98 % / ≥ 99,5 % | 7 Tage |
| Freshness | p95-Verzögerung Quelle → Index | ≤ 15 min / ≤ 5 min | 7 Tage |
| ACL-Sync | Anteil Quellen mit `acl_status=valid` (keine stale/partial-Flut) | ≥ 99 % / ≥ 99,9 % | täglich |
| Zitate | Anteil Antworten mit gültiger Zitation (bei `answered`) | 100 % | laufend |

### 2.2 Error-Budget-Policy

- **Error-Budget:** `1 − SLO` pro 30-Tage-Fenster (z. B. 0,5 % bei 99,5 %).
- **Burn-Rate-Alarme:** schnelle Verbrennung (14,4× über 1 h → Seite sofort), mittlere
  (6× über 6 h → Ticket/Seite), langsame (1× über 3 Tage → Review).
- **Budget erschöpft (≥ 100 %):** Feature-Releases werden pausiert; Priorität liegt auf
  Stabilität, Root-Cause-Behebung und SLO-Review. Sicherheitsupdates sind ausgenommen.
- **Budget > 50 % verbraucht:** Warnung im Weekly Review, Ursachenanalyse einleiten.
- **Ausnahmen:** Geplante Wartungsfenster (mit Ankündigung) und höhere Gewalt werden
  dokumentiert, aber nicht stillschweigend ausgeschlossen.

## 3. Incident-Management

### 3.1 Schweregrade

| Stufe | Definition | Beispiele | Reaktionsziel | Kommunikation |
| --- | --- | --- | --- | --- |
| **SEV1** | Kritischer Ausfall oder Datenleck mit breiter Auswirkung | Query-API komplett down; bestätigter ACL-Leak; Datenverlust | ≤ 15 min | Statusmeldung alle 30 min, Management/Kunde direkt |
| **SEV2** | Erhebliche Beeinträchtigung | p95-Latenz > 2× SLO; Ingestion seit > 2 h gestört; eine Region/Quelle ausgefallen | ≤ 30 min | Statusmeldung alle 60 min |
| **SEV3** | Begrenzte Störung | Einzelne Sync-Fehler; Reranker-Fallback aktiv; UI-Fehler | ≤ 4 h (Geschäftszeit) | Ticket/Update |
| **SEV4** | Geringe Auswirkung / Frage | Kosmetischer Fehler, Doku-Unklarheit | Nächster Sprint | Backlog |

### 3.2 Ablauf

1. **Detect:** Alarm, Kundenmeldung oder Monitoring. Automatische Alarme erzeugen Ticket
   und Seite gemäß Schwere.
2. **Triage (≤ Reaktionsziel):** Auswirkung bestätigen, Schwere festlegen, IC bestimmen
   (bei SEV1/SEV2), Kommunikationskanal öffnen.
3. **Mitigate:** Sofortmaßnahme nach Runbook (z. B. Quelle pausieren, Fallback-Route aktivieren,
   Rollback, Traffic begrenzen). Ziel: Auswirkung stoppen, nicht sofort Root Cause finden.
4. **Resolve:** Dienst wiederherstellen, Smoke-Tests/ACL-Tests durchführen, Status auf „behoben“
   setzen, betroffene Kunden informieren.
5. **Postmortem:** Blameless innerhalb von 5 Arbeitstagen; Zeitlinie, Auswirkung, Ursachen,
   Was gut/schlecht lief, Maßnahmen mit Owner/Frist/Schwere. Aktionen im Issue-Tracker
   verfolgen, bis sie geschlossen sind.
6. **Runbook-Update:** Jede Störung mit unklarem Ablauf führt zu einer Runbook-Überarbeitung.

### 3.3 Eskalation

- **Primär → Sekundär:** nach 10 Minuten ohne Quittierung oder bei unklarer Ursache.
- **Technische Eskalation:** Service Owner, ggf. externe Modell-/Infrastruktur-Anbieter
  (Support-Vertrag/SLA).
- **Sicherheitsvorfall (SEV1):** zusätzlich Datenschutz/Management; Beweissicherung; Prüfung
  der 72-Stunden-Meldepflicht (Art. 33 DSGVO) durch den Verantwortlichen.
- **Kundenkontakt:** über benannte Ansprechpartner; keine Spekulationen zu Ursachen oder
  personenbezogenen Daten in Statusmeldungen.

## 4. Runbook-Bibliothek

Jedes Runbook folgt demselben Aufbau: **Auslöser/Alarm → Sofortprüfung → Diagnose →
Sofortmaßnahme → Eskalation → Verifikation → Prävention**.

### RB-01 – Query-API nicht erreichbar oder hohe 5xx-Rate

- **Alarm:** `QueryHighErrorRate` (> 2 % 5xx über 10 min), Healthcheck rot, Kundenmeldung.
- **Sofortprüfung:** `/healthz` von query-api, reverse-proxy, PostgreSQL, Gateway, Index;
  `kubectl get pods`/`docker compose ps`; letzte Deployments/Changes.
- **Diagnose:** Fehlerklasse in Logs/Traces (`dependency_unavailable`, Timeout, Auth,
  DB-Verbindungen, Migration).
- **Sofortmaßnahme:** betroffene Abhängigkeit neu starten; bei letztem Release Rollback
  (RB-10); bei DB-Überlast Poolgröße/Replikas prüfen; bei Gateway-Ausfall Gateway neu starten
  (RB-05); Statusmeldung an Kunden.
- **Eskalation:** Secondary → Service Owner; bei Datenverlust/Sicherheitsbezug SEV1.
- **Verifikation:** Smoke-Query mit Zitat, Fehlerrate < 1 %, p95 wieder im SLO.
- **Prävention:** Kapazität/Alarme prüfen, Postmortem bei SLO-Verletzung.

### RB-02 – Query-Latenz über SLO

- **Alarm:** `QueryLatencyHigh`, p95 > SLO über 15 min; Burn-Rate.
- **Sofortprüfung:** Latenzaufteilung im Trace (Embedding, Dense/Lexical, Rerank, LLM,
  Indizes); Queue-Tiefe; Gateway-/Modell-Latenz; DB-/CPU-Auslastung; Cache-Hit-Rate.
- **Sofortmaßnahme:** Reranker-Fallback prüfen/aktivieren; überlastete Route auf schnellere
  lokale/EU-Route umstellen (Policy-konform); Cache aktivieren/prüfen; langlebige Queries
  begrenzen; Worker-Last von Query-Last trennen.
- **Verifikation:** p95 wieder unter SLO über 30 min; keine Fehlerzunahme.
- **Prävention:** Kapazitätsreview, Modell-/Reranker-Benchmark, Timeout-/Batch-Tuning.

### RB-03 – ACL-Sync fehlgeschlagen oder veraltet (kritisch)

- **Alarm:** `AclStaleOrSyncFailed`, `acl_status=partial/stale` über Schwelle, Quelle seit
  > 2 Intervallen nicht synchronisiert.
- **Sofortprüfung:** Sync-Report der Quelle; Fehlerklasse (Auth, Rate-Limit, Gruppenauflösung,
  Verzeichnis nicht erreichbar); betroffene Dokumente/Principals.
- **Sofortmaßnahme:** **Fail-Closed ist aktiv** – betroffene Quelle/Dokumente sind nicht
  abfragbar; Quelle pausieren, falls Rechteänderungen nicht nachgeführt werden; Credentials/
  AD-Verbindung prüfen und Sync erneut starten; Admin/Datenschutz informieren.
- **Eskalation:** Sofort an Service Owner; bei möglichem Rechteleck SEV1 und RB-08.
- **Verifikation:** ACL-Testfälle für betroffene Principals, `acl_status=valid` für Quelle,
  Sync-Report ohne unauflösbare Referenzen.
- **Prävention:** Monitoring der Verzeichnis-Erreichbarkeit, Credential-Ablauf, Alarm vor
  Ablauf der Stale-Schwelle.

### RB-04 – Ingestion-Rückstau oder gehäufte Job-Fehler

- **Alarm:** `JobQueueBacklog` (ältester Job > 30 min), Dead-Letter > 0, Fehlerquote > 5 %.
- **Sofortprüfung:** Queue-Tiefe je Pool; Fehlerklassen (transient, Auth, Parser, Policy);
  Worker-Health/Ressourcen (RAM/CPU/GPU); Quell-Rate-Limits; Objektspeicher/DB.
- **Sofortmaßnahme:** Worker-Replikas erhöhen; hängende Jobs zurücksetzen (Visibility-Timeout);
  Dead-Letter nach Fix erneut einreihen; bei Überlast Quelle drosseln/pausieren; bei
  Parser-Ausreißer Dokument isolieren.
- **Verifikation:** Queue sinkt, keine neuen Dead-Letters, Freshness-Lag wieder im Ziel.
- **Prävention:** HPA nach Queue-Tiefe, Größenlimits, Lasttest mit Reindex.

### RB-05 – AI-Gateway oder Modellroute gestört

- **Alarm:** `llm_requests_total` Fehlerrate > 5 %, `PiiGuardUnavailable`, Latenz-Spike.
- **Sofortprüfung:** Gateway-Logs/Health, pii-guard, Modell-Endpunkt (lokal/EU), Budget-/
  Rate-Limit-Status, Zertifikate.
- **Sofortmaßnahme:** Gateway/pii-guard neu starten; lokale Route als Fallback aktivieren
  (Policy-konform); bei Budgetlimit Admin informieren/Erhöhung freigeben; bei externem
  Anbieter auf lokale Route wechseln; externe Routen bleiben bei pii-guard-Ausfall gesperrt.
- **Verifikation:** Test-Embedding/-Chat erfolgreich, Fehlerrate < 1 %, keine Policy-Umgehung.
- **Prävention:** Healthchecks, Fallback-Tests, Budget-Alarme, Anbieter-SLAs beobachten.

### RB-06 – PostgreSQL-Speicher oder Verbindungen erschöpft

- **Alarm:** Disk-Auslastung > 85 %, DB-Verbindungen > 80 % des Limits, langsame Queries.
- **Sofortprüfung:** Tabellengrößen (Chunks, Audit, Logs, Jobs), WAL-Archiv, Retention-Jobs,
  Verbindungen je Dienst, langlaufende Queries.
- **Sofortmaßnahme:** Retention/Archivierung laufen lassen; alte Jobs/Logs archivieren;
  Connections begrenzen (PgBouncer/pool); Disk erweitern; nicht benötigte Index-Generationen
  bereinigen (nach Rollback-Frist).
- **Verifikation:** Auslastung < 75 %, keine Timeouts, Retention-Job erfolgreich.
- **Prävention:** Kapazitätsalarme, Partitionierung, Wachstumsreport.

### RB-07 – Zertifikat abgelaufen oder kurz vor Ablauf

- **Alarm:** Cert-Manager-/Monitoring-Alarm (< 14 Tage), TLS-Fehler an Clients.
- **Sofortmaßnahme:** Zertifikat erneuern (ACM E/Secret), Proxy/Ingress neu laden; bei
  internem CA-Verfahren Ersatz-Zertifikat ausstellen; Clients informieren, falls HTTPS
  fehlschlägt.
- **Verifikation:** `openssl s_client`/Browser prüfen Ablaufdatum und Kette; HTTPS-Check grün.
- **Prävention:** Automatische Erneuerung + Alarm 14/7/1 Tage vor Ablauf.

### RB-08 – Verdacht auf ACL-Leak oder Sicherheitsvorfall (SEV1)

- **Auslöser:** Alarm aus `acl.check`/Tests, Kundenmeldung, Red-Team-Finding, verdächtige
  Zugriffe, Kompromittierungsanzeichen.
- **Sofortmaßnahmen (Reihenfolge):**
  1. Auswirkung eindämmen: betroffene Quelle/Route/Feature deaktivieren, Tokens/Sessions
     widerrufen, kompromittierte Keys rotieren.
  2. Beweise sichern: Logs, Traces, Audit-Events, DB-Snapshots – unverändert.
  3. Incident Commander + Service Owner + Datenschutz/Management informieren; keine Details
     in breiten Kanälen.
  4. Betroffene Mandanten/Dokumente/Principals identifizieren (Metadaten, keine Inhalte
     unnötig verbreiten).
  5. Ursache abstellen (Patch/Policy), Testwiederholung inkl. G4/Cross-Tenant.
  6. Rechtliche Bewertung: Meldepflichten (DSGVO 72 h) durch den Verantwortlichen,
     Kundeninformation, ggf. Behörden.
- **Verifikation:** Kein weiterer unberechtigter Zugriff, Fix deployed, Tests grün,
  Postmortem mit Maßnahmen.
- **Prävention:** Regelmäßige Pen-Tests, ACL-Tests in CI, Least Privilege, Break-Glass-Audit.

### RB-09 – Backup- oder Restore-Fehler

- **Alarm:** `BackupFailed`, Restore-Test fehlgeschlagen, Backup-Alter > 24 h.
- **Sofortmaßnahme:** Backup-Job manuell erneut starten, Fehler prüfen (Storage voll,
  Credentials, Netzwerk, DB-Last); bei anhaltendem Fehler alternatives Ziel/Admin-Eskalation;
  Restore-Test mit letztem gültigen Backup dokumentieren.
- **Verifikation:** Neues Backup vorhanden, Checksumme/Integrität geprüft, Restore-Stichprobe
  erfolgreich.
- **Prävention:** Backup-Monitoring, Rotation der Credentials, regelmäßige Restore-Übungen,
  Kapazitätsreserve.

### RB-10 – Upgrade fehlgeschlagen / Rollback

- **Alarm:** Healthchecks nach Upgrade rot, Smoke-Tests fehlgeschlagen, Fehlerrate steigt.
- **Sofortmaßnahme:** Deployment stoppen; Rollback auf vorherige Version (Helm `rollback`/
  vorherige Compose-Tags); Datenbank nur zurückrollen, wenn Migration nicht abwärtskompatibel
  ist – sonst Backup-Restore gemäß RB-09/DR-Runbook; Traffic/Status informieren.
- **Verifikation:** Vorherige Version gesund, Smoke-/ACL-Tests grün, Daten konsistent.
- **Prävention:** Expand/Contract-Migrationen, Staging-Test, Canary/Pre-Upgrade-Backup,
  dokumentierte Rollback-Kriterien.

## 5. Change- und Wartungsmanagement

| Change-Klasse | Beispiele | Freigabe | Fenster |
| --- | --- | --- | --- |
| **Standard** | Konfigurationsänderung ohne Auswirkung, neuer Konnektor in Staging | Peer-Review | jederzeit |
| **Normal** | Plattform-Release, Schema-Migration, Policy-Änderung mit Auswirkung | Service Owner + Review | angekündigtes Wartungsfenster |
| **Emergency** | Sicherheitspatch, akuter Bugfix | Incident Commander/Service Owner | sofort, Nachdokumentation ≤ 24 h |

**Wartungsfenster:** Kunden werden mindestens 5 Arbeitstage vorher informiert (Normal Change);
Rollback-Kriterien und Ansprechpartner werden genannt. Im Pilot genügt 48 h Ankündigung.

## 6. Kapazitäts- und Toil-Management

- **Monatlicher Review:** Dokument-/Chunk-Wachstum, Storage/DB/Index, Token-/Kostenentwicklung,
  Queue-Tiefen, Latenz-Trends, SLO-Historie; Kapazitätsplanung für 3–6 Monate.
- **Toil-Erfassung:** wiederkehrende manuelle Aufgaben > 30 min/Woche werden erfasst und
  automatisiert oder als Runbook/Produktfeature priorisiert.
- **Game-Days:** mindestens halbjährlich ein Chaos-/Restore-/Incident-Test (z. B. Gateway-
  Ausfall, Index-Ausfall, Restore aus Backup).

## 7. Kommunikations-Templates

**Statusmeldung (Initial):**

> Wir untersuchen derzeit eine Störung mit Auswirkungen auf [Funktion]. Betroffen sind
> [Umfang/Region]. Der Dienst ist [eingeschränkt/nicht verfügbar]. Nächste Aktualisierung in
> [30/60] Minuten.

**Statusmeldung (Update):**

> [Zeit]: [Fortschritt/Maßnahme]. Aktuelle Auswirkung: [Beschreibung]. Nächste Aktualisierung
> in [Intervall].

**Statusmeldung (Behoben):**

> Die Störung ist behoben. [Kurzbeschreibung der Ursache und Maßnahme, ohne sensible Details].
> Wir prüfen die Ursache im Postmortem und informieren über vorbeugende Maßnahmen.

**Postmortem-Template:**

```markdown
# Postmortem: <Titel> (<Datum>)

- Schweregrad / Dauer / betroffene Kunden oder Mandanten:
- Incident Commander / Autor:in:
- Status: Entwurf / Review / Abgeschlossen

## Zusammenfassung
## Auswirkung (Nutzer, Daten, SLO)
## Zeitlinie (UTC)
## Ursachenanalyse (5 Whys / Contributing Factors)
## Was gut lief / was schlecht lief
## Maßnahmen
| Maßnahme | Owner | Frist | Priorität | Issue |
| --- | --- | --- | --- | --- |
## Anhänge (Links zu Traces/Reports, keine sensiblen Inhalte)
```

## 8. Offene Punkte

| Punkt | Beschreibung | Klärung |
| --- | --- | --- |
| On-Call-Rotation | Konkrete Bereitschaftszeiten/Anreize im Team | H8 (Organisation) |
| Alerting-Kanal | E-Mail/Webhook/PagerDuty-ähnlicher Dienst | H7.4/H8 |
| SLO-Kalibrierung | Nach ersten Betriebsdaten | H5.5/H6.5 |
| Game-Day-Termine | Halbjährliche Übungen | H8 |

## 9. Verwandte Dokumente

- [Deployment-Topologien](./01-deployment-topologien.md)
- [Backup, Restore & DR](./05-backup-und-dr.md)
- [Observability & Evaluation](../technische-architektur/09-observability-und-evaluation.md)
- [Sicherheit & DSGVO](../technische-architektur/08-sicherheit-und-dsgvo.md)
- [H7 – Betrieb & Compliance](../roadmap/08-h7-betrieb-und-compliance.md)
