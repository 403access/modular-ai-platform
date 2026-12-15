---
title: Nicht-funktionale Anforderungen & Qualitätsziele
sidebar_label: NFRs & Qualitätsziele
sidebar_position: 6
slug: /produktarchitektur/nfr-und-qualitaetsziele
description: NFR-Katalog der Modular AI Platform – Sicherheit, Datenschutz, Performance, Verfügbarkeit, Skalierbarkeit, Betrieb, Barrierefreiheit, Portabilität und Kosten mit Zielwerten und Gates.
---

# Nicht-funktionale Anforderungen & Qualitätsziele

Dieses Dokument ist das Lieferobjekt von **H3.5**. Es definiert, welche Qualität die Plattform
in MVP (Gate G1) und Enterprise-Reife (Gate G2) nachweisbar erreichen muss.

## 1. Priorisierung bei Zielkonflikten

Bei widerstreitenden Anforderungen gilt folgende Rangfolge:

1. **Sicherheit und Berechtigungsschutz** (kein ACL-Leak, keine Kompromittierung)
2. **Datenschutz und Datenlokalität** (Zweckbindung, Minimierung, EU-first)
3. **Korrektheit und Nachvollziehbarkeit** (Quellen, Zitationen, Verweigerung statt Halluzination)
4. **Verfügbarkeit und Wiederherstellbarkeit**
5. **Benutzbarkeit und Barrierefreiheit**
6. **Performance und Skalierbarkeit**
7. **Kosten und Ressourcenverbrauch**

Ein Zielkonflikt wird im Architektur- oder Roadmap-Review dokumentiert; es wird nie stillschweigend
zufrieden Sicherheit oder Datenschutz „optimiert“.

## 2. NFR-Katalog

### 2.1 Sicherheit

| ID | Anforderung | MVP-Ziel (G1) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **SEC-01** | Authentifizierung | OIDC-Login + lokaler Bootstrap-Admin; MFA über IdP möglich | OIDC mit Gruppen-Mapping, MFA empfohlen/erzwingbar, Session-Revoke | Integrationstest, Konfigurationsprüfung |
| **SEC-02** | Autorisierung | RBAC + serverseitige ACL-Filter, Fail-Closed | + Vier-Augen-Freigabe, Break-Glass mit Audit | Rollen-/ACL-Testsuite |
| **SEC-03** | Mandantentrennung | `tenant_id` in allen Datenpfaden; Cross-Tenant-Tests | Zusätzlich RLS/isolierte Indizes, zertifizierte Mandantenfähigkeit | Pen-Test, automatisierte Cross-Tenant-Tests |
| **SEC-04** | Verschlüsselung | TLS 1.2+ (bevorzugt 1.3) für alle externen/internen Verbindungen; Verschlüsselung at rest über Storage/DB | + KMS/CMK-Option, TLS überall erzwingen | Konfigurationsaudit, Netzwerkscan |
| **SEC-05** | Secrets | Keine Secrets in Git/Logs; Secret-Referenzen, `.env`/K8s-Secrets oder Vault | + externe Secret-Manager (Vault, KMS) | Code-/Config-Review, Secret-Scan in CI |
| **SEC-06** | Schwachstellenmanagement | Keine bekannten kritischen Schwachstellen in Release-Images | Kritische Findings ≤ 7 Tage, hohe ≤ 30 Tage, mittlere ≤ 90 Tage behoben | Image-Scan, Abhängigkeits-Scan, Nachweis |
| **SEC-07** | Supply Chain | Pinning der Abhängigkeiten, SBOM pro Release, signierte Images (Ziel) | Reproduzierbare Builds, Signaturprüfung, SLSA-orientierter Prozess | Build-Nachweis, Verifikation |
| **SEC-08** | Web-/Crawler-Sicherheit | Egress-Allowlist, SSRF-Schutz, Sandbox für Parser, keine Container als root | + Netzwerk-Policies, Ressourcenlimits, regelmäßige Pentests | Security-Tests, Konfigurationsprüfung |
| **SEC-09** | Prompt-Injection-Widerstand | Dokumentinhalte werden nie als Systemanweisung behandelt; Output bleibt an Quellen gebunden | + dokumentierte Angriffstests (G5), Red-Team | G5-Testsuite, Red-Team-Bericht |
| **SEC-10** | Audit-Integrität | Append-only Audit-Log, Zugriff nur für Auditor/Admin | + Hash-Verkettung/Signatur, WORM-Export | Audit-Tests, Manipulationsversuch |

### 2.2 Datenschutz und Compliance

| ID | Anforderung | MVP-Ziel (G1) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **PRI-01** | Datenminimierung | Nur konfigurierte Quellen/Formate werden ingestiert; keine versteckte Telemetrie | + feldgenaue Excludes, PII-Redaktion in Logs | Konfigurationsreview, Inspektion |
| **PRI-02** | PII-Schutz vor externen Calls | Presidio-basierte Erkennung; externe Route standardmäßig aus | + Pseudonymisierung/Re-Hydration, Custom Recognizer | Policy-Tests, Stichproben |
| **PRI-03** | Datenlokalität | Standardrouten lokal/EU; keine US-Dienste im Kern | + konfigurierbare Region-Policies, Nachweis pro Modellroute | Konfigurations- und Netzwerknachweis |
| **PRI-04** | Löschung & Retention | Löschung in Quelle entfernt Chunks innerhalb des Freshness-Ziels; Workspace-Löschung | + Löschprotokoll, Retention-Policies, Nachweis | Löschtests, Audit-Export |
| **PRI-05** | AVV/TOMs | Standard-TOMs und AVV-Muster liegen vor (H7.3) | + TIA-Vorlage, DSFA-Baustein, Subprozessoren-Liste | Dokumentenprüfung durch Recht |
| **PRI-06** | Kein Training mit Kundendaten | Vertraglich und technisch ausgeschlossen; keine Weitergabe an Modellanbieter zum Training | + Nachweis/Policy in Gateway | Vertrags-/Konfigurationsprüfung |
| **PRI-07** | Transparenz (EU AI Act) | Kennzeichnung KI-generierter Antworten, Quellenangaben, Feedback-Kanal | + Rollen-/Zweckbeschreibung, menschliche Prüfung dokumentiert | Review, UI-Prüfung |

### 2.3 Performance und Effizienz

| ID | Anforderung | MVP-Ziel (G1, Referenzhardware) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **PERF-01** | Antwortlatenz (nicht-streaming) | p95 ≤ 8 s | p95 ≤ 5 s | Lasttest, Telemetrie |
| **PERF-02** | Time-to-First-Token (Streaming) | p95 ≤ 2,5 s | p95 ≤ 1,5 s | Lasttest, Telemetrie |
| **PERF-03** | Retrieval-Latenz | p95 ≤ 1,5 s | p95 ≤ 1,0 s | Benchmark, Telemetrie |
| **PERF-04** | Ingestion-Durchsatz | ≥ 20 Seiten/min pro Worker (5-seitige Dokumente) | ≥ 60 Seiten/min pro Worker, horizontal skalierbar | Ingestion-Lasttest |
| **PERF-05** | UI-Reaktionszeit | < 1 s für Standardansichten (p95) | < 500 ms | Frontend-Messung |
| **PERF-06** | Parallele Nutzer | 25 gleichzeitige Abfragen ohne Fehler | 250+ gleichzeitige Abfragen bei Ziel-Latenz | Lasttest |
| **PERF-07** | Parse-Qualität | Textvollständigkeit ≥ 95 % bei digitalen PDFs | ≥ 97 % inkl. Scans/Office | Evaluationsframework (H2.3) |

### 2.4 Verfügbarkeit und Wiederherstellbarkeit

| ID | Anforderung | MVP-Ziel (G1) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **AVL-01** | Query-Verfügbarkeit | ≥ 99,0 % (Pilot, Monatsfenster) | ≥ 99,5 % (HA-Zielbild 99,9 %) | Monitoring, Monatsreport |
| **AVL-02** | RPO (max. Datenverlust) | ≤ 24 h (tägliches Backup) | ≤ 1 h (inkrementell/WAL) | Backup-Konzept, Restore-Test |
| **AVL-03** | RTO (Wiederherstellungszeit) | ≤ 8 h | ≤ 4 h (Kernfunktionen ≤ 2 h) | Restore-Test, Nachweis |
| **AVL-04** | Graceful Degradation | Bei LLM-Ausfall klare Fehlermeldung; Retrieval-Test weiter möglich | + Fallback-Modellroute, Read-only-Modus bei Control-Plane-Ausfall | Chaos-/Fehlertests |
| **AVL-05** | Healthchecks | Liveness/Readiness für alle Dienste; `doctor`-Befehl | + Alarme, automatische Neustarts, Statusseite | Deployment-Test |
| **AVL-06** | Backup-Test | Mindestens einmal vor G1; dokumentiert | Regelmäßig (quartalsweise), Nachweis | Restore-Protokoll |

### 2.5 Skalierbarkeit

| ID | Anforderung | MVP-Ziel (G1) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **SCA-01** | Dokumente | 10.000 Dokumente pro Instanz | 1.000.000+ Dokumente (skaliert) | Last-/Volumentest |
| **SCA-02** | Chunks/Vektoren | 2 Mio. Chunks | 100 Mio.+ Chunks über shardierte Indizes | Kapazitätsplanung, Benchmark |
| **SCA-03** | Nutzer | 50 aktive Nutzer:innen | 1.000+ aktive Nutzer:innen | Lasttest |
| **SCA-04** | Mandanten | 1 Mandant (Single-Tenant) | 100+ Mandanten pro Installation (optional) | Mandantentest |
| **SCA-05** | Worker-Skalierung | Mehrere Ingestion-Worker parallel | Horizontale Skalierung nach Queue-Länge | Skalierungstest |

### 2.6 Betrieb, Wartbarkeit und Portabilität

| ID | Anforderung | MVP-Ziel (G1) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **OPS-01** | Deployment | Docker Compose auf frischer VM in ≤ 1 Tag lauffähig | Helm-Chart (HA) + Air-Gapped-Bundle | Deployment-Test |
| **OPS-02** | Upgrades | Dokumentierter Upgrade-/Rollback-Pfad; Wartungsfenster ≤ 1 h | Rolling Upgrade mit ≤ 15 min Ausfall oder Zero-Downtime für Queries | Upgrade-Test |
| **OPS-03** | Observability | Strukturierte Logs, Prometheus-Metriken, OTel-Traces für Kernpfade | + Dashboards, Alarme, SLO-Reports, Kosten-Telemetrie | Review, Demo |
| **OPS-04** | Konfiguration als Code | Alle Komponenten über `.env`/YAML/Helm-Values konfigurierbar | + GitOps, Policy-Checks in CI | Review, Deployment |
| **OPS-05** | Portabilität | Keine zwingende US-Cloud-Abhängigkeit; S3-kompatibler Speicher; Container-Images | + Multi-Arch (amd64/arm64), austauschbare Backends | Architektur-Review, Test-Deployments |
| **OPS-06** | Telemetrie | Standardmäßig aus; opt-in mit klarer Beschreibung | + getrennte Admin-Kontrolle | Konfigurationsprüfung |
| **OPS-07** | Dokumentation | Betriebs-Runbook, Konfigurationsreferenz, API-Doku im Release | + Schulungsunterlagen, Zertifizierungsleitfaden | Doku-Review |

### 2.7 Benutzbarkeit und Barrierefreiheit

| ID | Anforderung | MVP-Ziel (G1) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **UX-01** | Time-to-First-Answer | ≤ 2 Stunden für Admin mit Anleitung | ≤ 1 Stunde mit Template | Usability-Test |
| **UX-02** | Time-to-First-Sync | ≤ 15 Minuten (SMB, vorbereitete Umgebung) | ≤ 10 Minuten | Usability-Test |
| **UX-03** | Barrierefreiheit | Tastaturbedienung, Kontraste, Fehlermeldungen mit Text; WCAG-2.2-AA-Basis | Geprüfte Konformität WCAG 2.2 AA (Selbstbewertung + Audit) | Accessibility-Audit, ax-tree-Tests |
| **UX-04** | Sprache | Deutsch und Englisch in UI und Doku | + weitere EU-Sprachen für Antworten (Retrieval mehrsprachig) | Review, Tests |
| **UX-05** | Fehlerverständlichkeit | Jede Fehlermeldung nennt Ursache und nächsten Schritt; keine Stacktraces in der UI | + Hilfelinks, Support-Bundle-Export | Review, Usability-Test |
| **UX-06** | Zitattreue | Jede generierte Antwort enthält Quellen oder verweigert mit Begründung | + Quellen-Konfliktansicht, Vertrauensindikatoren | G1-/G2-Evaluationsreport |

### 2.8 Kosten und FinOps

| ID | Anforderung | MVP-Ziel (G1) | Enterprise-Ziel (G2) | Prüfmethode |
| --- | --- | --- | --- | --- |
| **FIN-01** | Kostenkontrolle | Budgets und Rate-Limits im Gateway konfigurierbar; Verbrauch pro Lauf sichtbar | + pro Mandant/Team, Alarme, Chargeback-Report | Konfigurations-/Funktionstest |
| **FIN-02** | Caching | Embedding-Cache aktiv; Query-Cache optional | + verteilter Cache, Hit-Rate-Monitoring | Benchmark, Metriken |
| **FIN-03** | Kostentransparenz | Kosten pro 1.000 Dokumente und pro Query werden gemessen und berichtet | + Forecast und Abweichungsalarme | Report, Review |
| **FIN-04** | Keine Kostenfallen | Harte Limits verhindern unkontrollierte Massen-Calls; Batch-Verarbeitung mit Drosselung | + genehmigungspflichtige Budgeterhöhung | Test, Review |

## 3. Zuordnung zu Qualitätsgates

| Gate | Relevante NFR-Gruppen | Mindestnachweise |
| --- | --- | --- |
| **G0 – Architektur & Scope** | Alle (Design) | NFR-Katalog verabschiedet; Zielkonflikte entschieden; ADRs vorhanden |
| **G1 – MVP** | SEC-01/02/04/05/08, PRI-01/02/03, PERF-01/03/04, AVL-01/02/03/05, SCA-01, OPS-01/02/03/04/05, UX-01/02/03/05/06, FIN-01/02 | Eval-Report G1, Lasttest, Restore-Test, Deployment-Test, Usability-Test |
| **G2 – Enterprise** | Alle, insbesondere SEC-03/06/07/09/10, PRI-04/05/06/07, PERF-02/05/06, AVL-04/06, SCA-02/03/04, OPS-07, UX-04, FIN-03/04 | Pen-Test, Red-Team, Cross-Tenant-Tests, HA-/Upgrade-/DR-Tests, Compliance-Paket |
| **G3 – Markt** | Betriebs- und Supportfähigkeit | SLO-Reports, Support-Prozess, Kundenfeedback, Kostenmodell |

## 4. Messung und Nachweisführung

- Jede NFR hat eine **Prüfmethode**; Nachweise werden als versionierte Reports oder
  Testprotokolle im Repository bzw. in der Betriebsdokumentation abgelegt (ohne sensible Daten).
- Lasttests laufen auf definierter **Referenzhardware** (siehe H7.1); Abweichungen werden im
  Report genannt.
- Zielwerte werden nicht „weich“ interpretiert: Ein verfehltes hartes Gate blockiert den
  Phasenübergang, bis eine dokumentierte Entscheidung (Fix, Scope-Anpassung oder begründete
  Ausnahme mit Restrisiko) vorliegt.
- NFR-Änderungen laufen über einen Roadmap-/Architektur-PR mit Auswirkungsanalyse.

## 5. Offene Kalibrierungspunkte

| Punkt | Aktueller Stand | Kalibrierung |
| --- | --- | --- |
| Referenzhardware für Latenz-/Durchsatzziele | noch nicht festgelegt | H5.5 / H7.1 (Referenzprofile) |
| Konkrete Kostenbudgets pro Query/Dokument | Baseline wird gemessen | H5.4 / H8.3 |
| HA-Zielbild 99,9 % | Enterprise-Option | H7.1 (Kosten/Nutzen mit Kunden validieren) |
| Umfang der Barrierefreiheitsprüfung | Basis in H5, Audit in H7 | H7.4 / H8.3 |

## 6. Verwandte Dokumente

- [Produktarchitektur](./01-produktarchitektur.md)
- [Module & Fähigkeiten](./02-module-und-faehigkeiten.md)
- [Rollen, Mandanten & Berechtigungen](./03-rollen-und-berechtigungen.md)
- [User Journeys](./04-user-journeys.md)
- [Evaluationsframework](../validierung/03-evaluationsframework.md)
- [H3 – Produktarchitektur & UX-Konzept](../roadmap/04-h3-produktarchitektur-und-ux.md)
- [H4 – Technische Architektur & ADRs](../roadmap/05-h4-technische-architektur.md)
