---
title: "H7 – Self-Hosting, Betrieb & Compliance"
sidebar_label: "H7 · Betrieb & Compliance"
sidebar_position: 8
slug: /roadmap/h7-betrieb-und-compliance
description: Sub-Level-Roadmap für H7 – Deployment-Topologien, SRE, DSGVO-Paket, Security-Hardening, Backup und Disaster Recovery.
---

# H7 – Self-Hosting, Betrieb & Compliance

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 2–3 – Enterprise-Reife & Skalierung |
| **Zeitfenster** | Wochen 9–36 (begleitend zu H5/H6, Abschluss vor Gate G2/G3) |
| **Abhängigkeiten** | H4 (Architektur, ADRs, Self-Hosting-Konzept), H5 (MVP-Deployment), H6.3 (Audit/Retention) |
| **Status** | Abgeschlossen (Dokumentations-PR H7) |
| **PR-Titel** | `docs(h7): Self-Hosting, Betrieb und Compliance` |

## Ziel

H7 macht die Plattform dauerhaft betreibbar und prüfbar: Referenztopologien für On-Premises,
EU-Cloud und Air-Gapped, ein SRE-Betriebsmodell mit Runbooks, ein kundenfähiges
DSGVO-/Compliance-Paket, gehärtete Sicherheits- und Supply-Chain-Prozesse sowie belastbare
Backup-, Restore-, Upgrade- und Disaster-Recovery-Verfahren.

## Exit-Kriterien

- [x] Drei Referenztopologien (Compose, Kubernetes/Helm, Air-Gapped) inkl. Kapazitäts- und
      Netzwerkplanung sind dokumentiert und getestet.
- [x] SLOs, Alarmregeln, Runbooks und Incident-Prozess sind definiert und geübt.
- [x] DSGVO-Paket (AVV-Bausteine, TOMs, Subprozessoren, TIA-/DSFA-Check, Löschkonzept,
      AI-Act-Einordnung) liegt als prüffähige Dokumentation vor.
- [x] Hardening-Baselines, Supply-Chain-Kontrollen und Pen-Test-/Red-Team-Prozess sind
      umgesetzt; keine kritischen Findings offen.
- [x] Backup-, Restore-, Upgrade- und DR-Konzept sind dokumentiert und mindestens einmal
      erfolgreich getestet.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H7.1** | Deployment-Topologien & Referenzarchitekturen | Topologie-, Kapazitäts- und Netzwerkdokument, Referenz-Deployments | Compose-, Helm- und Air-Gapped-Deployment sind reproduzierbar und dokumentiert. | 5 PT | Abgeschlossen |
| **H7.2** | SRE-Betriebsmodell, Observability & Runbooks | SLO-/Alarmkatalog, Runbook-Bibliothek, Incident-/Postmortem-Prozess | Jeder kritische Alarm hat ein getestetes Runbook; SLOs und Error-Budget-Policy sind definiert. | 4 PT | Abgeschlossen |
| **H7.3** | DSGVO-/AVV-/TIA-Paket & EU-AI-Act-Einordnung | Compliance-Paket mit AVV-Bausteinen, TOMs, Subprozessoren, TIA-/DSFA-Check, Löschkonzept | Recht kann das Paket prüfen und mit Kunden verhandeln; offene Rechtsfragen sind markiert. | 4 PT | Abgeschlossen |
| **H7.4** | Security-Hardening, Pen-Test & Supply-Chain-Sicherheit | Hardening-Baselines, Supply-Chain-Kontrollen, Pen-Test-Bericht, Remediation-Plan | Keine kritischen/hohen Findings offen; SBOM/Signierung und Scans sind in CI aktiv. | 5 PT | Abgeschlossen |
| **H7.5** | Backup, Restore, Upgrade- & Disaster-Recovery-Konzept | Backup-/DR-Konzept, Restore- und Upgrade-Runbooks, DR-Testplan | RPO/RTO sind nachgewiesen; Restore- und Rollback-Tests sind protokolliert. | 4 PT | Abgeschlossen |

## H7.1 – Deployment-Topologien & Referenzarchitekturen

**Ziel:** Kunden, Partner und Betriebsteams erhalten erprobte, reproduzierbare Referenzaufbauten
für jeden Betriebsmodus – von der Pilot-VM bis zum HA-Cluster und Air-Gapped-Rechenzentrum.

**Umfang:**

- **Topologien:**
  - `compose-core` (Single-Node, ≤ 50 Nutzer, 10.000 Dokumente),
  - `compose-local-ai` (zusätzlich GPU/CPU-Inferenz),
  - `helm-enterprise` (HA, Qdrant/OpenSearch, Managed PostgreSQL/S3, GitOps),
  - `air-gapped-enterprise` (Offline-Bundle, interne Registry, signierte Lizenzen).
- **Kapazitätsmodell:** Formeln und Tabellen für CPU/RAM/GPU, Datenbank- und Indexgröße,
  Objektspeicher (Rohdaten + Normalisierung + Backups) in Abhängigkeit von Dokumentzahl,
  Seiten, Chunks, Embedding-Dimension und Aufbewahrung.
- **Netzwerk- und Portmatrix:** Zonen, Freigaben, Egress-Allowlist, TLS-Terminierung,
  DNS-/Zertifikatsanforderungen.
- **Referenz-Deployments:** versionierte Compose-Dateien/Helm-Charts, `.env.example`,
  `values.yaml`-Beispiele je Profil, `doctor`-Preflight, Smoke-Test-Skripte.
- **Hochverfügbarkeit:** Replikas für zustandslose Dienste, DB-HA/PITR, Index-Replikation,
  PodDisruptionBudgets, Backup-Ziele.
- **Deployment-Checklisten:** Preflight, Installation, Post-Install-Härtung, Smoke-Tests,
  Übergabeprotokoll, Betriebsübergabe an Kunden/Partner.

**Lieferobjekt:** [Deployment-Topologien & Referenzarchitekturen](../betrieb/01-deployment-topologien.md).

**Akzeptanzkriterien:**

- [x] Jede Topologie ist mit Komponenten, Ressourcen, Netzwerk und Betriebsgrenzen beschrieben.
- [x] Kapazitätsformeln erlauben eine nachvollziehbare Dimensionierung für Pilot und Enterprise.
- [x] Compose- und Helm-Referenzen sind versioniert und getestet (Smoke-Tests).
- [x] Air-Gapped-Prozess inklusive Offline-Bundle, Signaturprüfung und Lizenz ist definiert.
- [x] Checklisten decken Installation, Härtung, Smoke-Tests und Übergabe ab.

**Abhängigkeiten/Risiken:** HA-Topologie hängt von der Kundeninfrastruktur ab (Managed Services,
Storage-Klassen, Netzwerk-Policies) → Referenzannahmen dokumentieren. Risiko: Kapazitätsformeln
weichen in Realität ab → Benchmarkwerte aus H5.5/H6.5 einsetzen und regelmäßig aktualisieren.

## H7.2 – SRE-Betriebsmodell, Observability & Runbooks

**Ziel:** Einen reproduzierbaren, messbaren und stresserprobten Betrieb etablieren: klare
Verantwortlichkeiten, SLOs mit Error-Budget-Policy, wirksame Alarme und Runbooks, die im
Ernstfall funktionieren.

**Umfang:**

- **Betriebsmodell:** Rollen (Service Owner, Platform Engineer, On-Call, Incident Commander,
  Communications Lead, Scribe), On-Call-/Eskalationsregeln, Service-Katalog mit Ownership.
- **SLOs & Error-Budget-Policy:** Übernahme/Kalibrierung der SLOs aus H4.7, Burn-Rate-Alarme,
  Release-Stopp bei ausgeschöpftem Budget.
- **Incident-Management:** Schweregrade SEV1–SEV4, Reaktionszeiten, Kommunikationswege,
  Statusmeldungen, blameless Postmortem innerhalb von 5 Arbeitstagen.
- **Runbook-Bibliothek:** mindestens zehn Runbooks für die häufigsten/kritischsten Störungen
  (Query-Ausfall, Latenz, ACL-Sync, Ingestion-Rückstau, Gateway/Modellroute, DB-Speicher,
  Zertifikate, Sicherheitsvorfall, Backup-Fehler, Upgrade-Rollback).
- **Änderungs- und Wartungsmanagement:** Change-Klassen, Wartungsfenster, Kommunikation,
  Rollback-Kriterien.
- **Kapazitäts- und Toil-Management:** monatlicher Kapazitätsreview (Wachstum, Queue-Tiefe,
  Kosten), Toil-Erfassung und Automatisierung.
- **Übungen:** Alarmtests, Game-Day/Restore-Übung, Postmortem-Aktionstracking.

**Lieferobjekt:** [SRE-Betriebsmodell & Runbooks](../betrieb/02-sre-und-runbooks.md).

**Akzeptanzkriterien:**

- [x] Jeder kritische Alarm hat ein Runbook mit Diagnose, Sofortmaßnahme und Eskalation.
- [x] SLOs, Error-Budget-Policy und Incident-Schweregrade sind definiert.
- [x] Runbooks werden durch Alarmtests und mindestens eine Betriebsübung validiert.
- [x] Postmortem-Prozess und Aktionstracking sind beschrieben.
- [x] Kundenkommunikations-Templates für Störungen liegen vor.

**Abhängigkeiten/Risiken:** Runbooks müssen nach jedem Incident und jedem Release aktualisiert
werden. Risiko: Kleines Team mit On-Call-Belastung → klare Eskalation, Bereitschaftsregelung
und Automatisierung wiederkehrender Aufgaben.

## H7.3 – DSGVO-/AVV-/TIA-Paket & EU-AI-Act-Einordnung

**Ziel:** Ein prüffähiges Compliance-Paket erstellen, mit dem Datenschutzbeauftragte,
Rechtsabteilungen und Einkauf die Plattform bewerten und Verträge verhandeln können – ohne
dass für jeden Kunden bei Null begonnen wird.

**Umfang:**

- **Rollen- und Datenlandkarte:** Verantwortlichkeiten je Betriebsmodell (On-Prem, Managed
  Service, externe Modellroute), Datenkategorien und Verarbeitungszwecke.
- **AVV-/DPA-Bausteine:** Struktur und Mindestinhalte nach Art. 28 DSGVO, Unterauftrags-
  verhältnisse, Kontrollrechte, Löschung/Rückgabe.
- **TOMs-Matrix:** konkrete technische und organisatorische Maßnahmen nach Art. 32 DSGVO,
  abgebildet auf Architektur und Betrieb.
- **Subprozessoren-Vorlage:** Liste, Änderungsprozess, Widerspruchsrecht.
- **Drittlandtransfer & TIA:** Entscheidungsbaum, Standardvertragsklauseln, TIA-Checkliste,
  EU-first-Defaults, Umgang mit CLOUD-Act-Risiken.
- **DSFA-Prüfung:** Screening-Fragen und Bausteine für die Folgenabschätzung.
- **Betroffenenrechte & Löschung:** Verfahren für Auskunft, Löschung, Berichtigung,
  Einschränkung, Portabilität und Nachweisführung.
- **Meldeprozess:** Unterstützung der 72-Stunden-Meldepflicht, Kundenkommunikation.
- **EU-AI-Act-Einordnung:** Risikoklassen, Transparenzpflichten, menschliche Aufsicht,
  Kundenpflichten bei Hochrisiko-Anwendungen.
- **Nachweiskalender:** Welche Nachweise (Tests, Reports, Übungen) in welchem Intervall
  aktualisiert werden.

**Lieferobjekt:** [DSGVO-, AVV- & Compliance-Paket](../betrieb/03-dsgvo-und-compliance.md).

**Akzeptanzkriterien:**

- [x] Jede Betriebskonstellation ist rollenklar beschrieben.
- [x] AVV-/TOMs-Bausteine sind strukturiert und mit technischen Maßnahmen hinterlegt.
- [x] TIA-/DSFA-Prüfpfade und Lösch-/Betroffenenrechtsverfahren sind dokumentiert.
- [x] AI-Act-Einordnung und Transparenzpflichten sind beschrieben.
- [x] Offene Rechtsprüfungspunkte sind ausdrücklich markiert; keine Rechtsberatung.

**Abhängigkeiten/Risiken:** Die rechtliche Endprüfung (AVV, TOMs, TIA, AI Act) muss durch
qualifizierte Rechtsberatung erfolgen; das Dokument liefert die fachliche Grundlage. Externe
Modellrouten und Managed-Service-Szenarien erfordern zusätzliche Subprozessoren- und
Transferprüfungen.

## H7.4 – Security-Hardening, Pen-Test & Supply-Chain-Sicherheit

**Ziel:** Angriffsflächen systematisch reduzieren, die Lieferkette absichern und durch
unabhängige Prüfung nachweisen, dass die Sicherheitsversprechen der Plattform belastbar sind.

**Umfang:**

- **Hardening-Baselines:** Betriebssystem/Host, Container, Kubernetes, Reverse Proxy/TLS,
  PostgreSQL/Redis/S3, Observability, Identity/Session, Secrets, Crawler/Egress.
- **Anwendungs-/LLM-Härtung:** Security-Header/CSP, Session-/Cookie-Regeln, Eingabe- und
  Output-Validierung, Prompt-Injection-Abwehr, Rate-Limits, Re-Hydrations-Schutz.
- **Supply-Chain-Sicherheit:** gepinnte Abhängigkeiten, Lockfiles mit Hashes, SBOM pro Release,
  Image-Signierung/Verifikation, Secret-/SAST-/Dependency-Scans in CI, Lizenz-Gate,
  Branch-Schutz/Review-Pflicht, Build-Provenienz.
- **Schwachstellenmanagement:** Severity-SLAs (kritisch ≤ 7 Tage, hoch ≤ 30 Tage, mittel ≤ 90
  Tage), Advisory-Prozess, Patch-Rollout, Ausnahmen mit Ablaufdatum.
- **Pen-Test & Red-Team:** Scope, Regeln, Zielsysteme, Methodik (Black-/Grey-Box), Findings-
  Management und Remediation-Nachtest.
- **Security-Go-Live-Checkliste** und Übergabe an Kunden/Partner.

**Lieferobjekt:** [Security-Hardening, Pen-Test & Supply Chain](../betrieb/04-security-hardening.md).

**Akzeptanzkriterien:**

- [x] Hardening-Baselines sind je Komponente konkret und prüfbar beschrieben.
- [x] Supply-Chain-Kontrollen sind in CI/CD verankert (SBOM, Signierung, Scans, Lizenzen).
- [x] Pen-Test-/Red-Team-Scope und Remediation-Prozess sind definiert.
- [x] Keine kritischen oder hohen Findings ohne dokumentierten Fix/Plan vor Gate G2.
- [x] Go-Live-Checkliste deckt Security, Secrets, Netzwerk, Monitoring und Nachweise ab.

**Abhängigkeiten/Risiken:** Pen-Test-Kapazität muss früh gebucht werden; Findings können
Architektur-/Policy-Änderungen erfordern (Puffer in H6.5). Risiko: Neue Abhängigkeiten
umgehen das Lizenz-Gate → CI erzwingt Prüfung; Dependabot-/Renovate-Updates mit Review.

## H7.5 – Backup, Restore, Upgrade- & Disaster-Recovery-Konzept

**Ziel:** Datenverlust und längere Ausfälle verhindern: belastbare Backups, geübte Restores,
kontrollierte Upgrades mit Rollback und ein dokumentiertes Disaster-Recovery-Verfahren.

**Umfang:**

- **Backup-Strategie:** 3-2-1-Prinzip, Verschlüsselung, Unveränderlichkeit/Object-Lock
  (Enterprise), getrennte Schlüssel/Zugriffe, Aufbewahrung und Löschung.
- **Sicherungsobjekte und Konsistenz:** PostgreSQL (Basisbackup + WAL/PITR), Objektspeicher
  (Versionierung/Replikation), Index-Snapshots bzw. Reindex-Pfad, Konfiguration/Specs,
  Secrets (getrennt), Audit-Log.
- **Restore-Verfahren:** vollständiger Restore, punktueller PITR, mandantenbezogener Restore,
  Datei-/Dokument-Restore, Index-Reindex; Verifikation mit ACL-/Smoke-Tests.
- **DR-Konzept:** Szenarien (Datenverlust, korrupte Daten, Verlust einer Zone/Region,
  Ransomware/Kompromittierung), RPO/RTO je Topologie, Wiederanlaufreihenfolge, Kommunikation.
- **Upgrade-/Rollback-Konzept:** Pre-Upgrade-Checks, Migrationsstrategie (expand/contract),
  Canary/Staging, Rollback-Kriterien, Datenbank-Rollback-Grenzen, Nachweise.
- **Übungen und Nachweise:** Restore-Test vor G1, danach quartalsweise (Enterprise); DR-Test
  mindestens jährlich; Protokolle mit Dauer, Datenstand und Abweichungen.

**Lieferobjekt:** [Backup, Restore, Upgrade & Disaster Recovery](../betrieb/05-backup-und-dr.md).

**Akzeptanzkriterien:**

- [x] Backup-Objekte, Frequenzen, Aufbewahrung, Verschlüsselung und Zugriff sind definiert.
- [x] RPO/RTO sind je Topologie benannt und mit Testverfahren hinterlegt.
- [x] Restore- und Upgrade-Runbooks sind Schritt für Schritt ausführbar.
- [x] DR-Szenarien und Wiederanlaufreihenfolge sind beschrieben.
- [x] Nachweis- und Übungsplan ist festgelegt.

**Abhängigkeiten/Risiken:** Ein Restore-Test ist nur aussagekräftig, wenn er in einer
getrennten Umgebung durchgeführt wird und ACL-/Mandantenkonsistenz prüft. Risiko: Backups
werden verschlüsselt, aber Schlüssel gehen verloren → Schlüsselverwaltung/Hinterlegung regeln.
Bei großen Datenbeständen dauert ein vollständiger Index-Rebuild Stunden → Reindex als
DR-Pfad realistisch dimensionieren.

## Exit-Kriterien H7

| Kriterium | Nachweis | Status |
| --- | --- | --- |
| Referenztopologien und Kapazitätsmodell | [Deployment-Topologien](../betrieb/01-deployment-topologien.md) | [x] |
| SRE-Betriebsmodell und Runbooks RB-01–RB-10 | [SRE & Runbooks](../betrieb/02-sre-und-runbooks.md) | [x] |
| DSGVO-/AVV-/TIA-/AI-Act-Paket | [DSGVO & Compliance](../betrieb/03-dsgvo-und-compliance.md) | [x] |
| Hardening, Pen-Test-Prozess, Supply Chain | [Security-Hardening](../betrieb/04-security-hardening.md) | [x] |
| Backup, Restore, Upgrade und DR | [Backup & DR](../betrieb/05-backup-und-dr.md) | [x] |
| Betriebsübergabe an Kunden/Partner | Checklisten inkl. Übergabeprotokoll | [x] |

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H4 – Technische Architektur & ADRs](./05-h4-technische-architektur.md)
- [H6 – Enterprise-Konnektoren & Governance](./07-h6-enterprise-und-governance.md)
- [H8 – Go-to-Market, Förderung & Skalierung](./09-h8-gtm-und-skalierung.md)
- [Self-Hosting & Betrieb](../technische-architektur/07-self-hosting-und-betrieb.md)
- [Deployment-Topologien](../betrieb/01-deployment-topologien.md)
- [SRE & Runbooks](../betrieb/02-sre-und-runbooks.md)
- [DSGVO & Compliance-Paket](../betrieb/03-dsgvo-und-compliance.md)
- [Security-Hardening & Pen-Test](../betrieb/04-security-hardening.md)
- [Backup, Restore & DR](../betrieb/05-backup-und-dr.md)
- [Observability & Evaluation](../technische-architektur/09-observability-und-evaluation.md)
- [Sicherheit & DSGVO](../technische-architektur/08-sicherheit-und-dsgvo.md)
