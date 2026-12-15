---
title: Backup, Restore, Upgrade & Disaster Recovery
sidebar_label: Backup & DR
sidebar_position: 5
slug: /betrieb/backup-und-dr
description: Backup-Strategie, Restore- und PITR-Verfahren, Disaster-Recovery-Szenarien, Upgrade-/Rollback-Konzept und Übungsplan der Modular AI Platform.
---

# Backup, Restore, Upgrade & Disaster Recovery

Dieses Dokument ist das Lieferobjekt von **H7.5**. Es beschreibt, wie Daten gesichert,
wiederhergestellt, Upgrades durchgeführt und Ausfallszenarien bewältigt werden.

## 1. Schutzziele und Grundprinzipien

| Prinzip | Umsetzung |
| --- | --- |
| **3-2-1** | Mindestens 3 Kopien, 2 verschiedene Medien/Systeme, 1 Kopie räumlich/getrennt (anderes Konto/Region/Medium) |
| **Verschlüsselung** | Backups at rest und bei Übertragung verschlüsselt; Schlüssel getrennt von Backups verwahrt |
| **Integrität** | Checksummen, Backup-Logs, regelmäßige Restore-Tests; Erkennung stiller Korruption |
| **Unveränderlichkeit** | Enterprise: Object-Lock/WORM oder unveränderliche Snapshots für einen definierten Zeitraum (Ransomware-Schutz) |
| **Least Privilege** | Backup-Prozess nutzt eigene Identität; Löschrechte für Backups nur für wenige Admins; Trennung von Produktivzugriff |
| **Nachvollziehbarkeit** | Jeder Backup-/Restore-Vorgang wird protokolliert (wer, wann, welcher Stand, Ergebnis) |
| **Datenschutz** | Löschung in Backups nach Ablauf der Aufbewahrungsfrist; keine Backups in Drittländer ohne Freigabe |

## 2. Sicherungsobjekte

| Objekt | Methode | Frequenz (Pilot) | Frequenz (Enterprise) | Aufbewahrung |
| --- | --- | --- | --- | --- |
| **PostgreSQL** (Metadaten, ACLs, Chunks, Specs, Jobs, Audit, Query-Logs) | Basisbackup (`pg_dump`/`pg_basebackup`) + WAL-Archiv für PITR | täglich voll; WAL kontinuierlich (optional) | täglich voll + kontinuierliches WAL/PITR | 14–30 Tage (konfigurierbar) |
| **Objektspeicher** (Rohdokumente, normalisierte Artefakte, Reports) | Versionierung + Replikation/Snapshot | täglich inkrementell | kontinuierliche Replikation + tägliche Snapshots | 14–30 Tage |
| **Qdrant** (Enterprise) | Snapshots je Collection | wöchentlich (oder Reindex) | täglich/wöchentlich + Reindex-Fallback | 7–14 Tage |
| **OpenSearch** (Enterprise) | Snapshots in S3-Repository | wöchentlich (oder Reindex) | täglich Snapshot + Reindex-Fallback | 7–14 Tage |
| **Konfiguration/Pipeline-Specs** | in PostgreSQL; zusätzlich Git-Export | mit DB-Backup | mit DB-Backup + GitOps-Repo | wie DB |
| **Secrets** | Secret-Store-Backup (verschlüsselt, getrennt) | bei Änderung/täglich | im Secret-Manager verwaltet | nach Policy |
| **Audit-Log** | Teil des DB-Backups; optional unveränderlicher Export | mit DB-Backup | mit DB-Backup + WORM-Export | 12 Monate (konfigurierbar) |
| **Observability-Daten** | optional (nicht geschäftskritisch) | nicht gesichert | optional | 14–30 Tage |
| **Lizenzdateien** | im Deployment-Repo/Secret-Store | bei Ausstellung | bei Ausstellung | Vertragslaufzeit |

**Wichtig:** Vektoren und Volltextindizes sind aus PostgreSQL + Objektspeicher rekonstruierbar
(Reindex). Backups von Metadaten, ACLs, Audit und Rohdokumenten haben deshalb Priorität; für
große Bestände ist der Reindex-Pfad einem langsamen Index-Restore vorzuziehen.

## 3. RPO/RTO je Topologie

| Topologie | RPO | RTO | Maßnahmen zur Erreichung |
| --- | --- | --- | --- |
| **T1 – Compose Core** | ≤ 24 h | ≤ 8 h | tägliches DB-Backup + Objektspeicher-Sync; Neuaufbau der Indizes per Reindex; dokumentierter Restore |
| **T2 – Compose Local AI** | ≤ 24 h | ≤ 8 h (+ Modell-Ladezeit) | wie T1; Modellgewichte aus Offline-/Modell-Repo erneut bereitstellen |
| **T3 – Helm Enterprise** | ≤ 1 h | ≤ 4 h (Kernfunktionen ≤ 2 h) | PostgreSQL-PITR, HA-Replikas, S3-Replikation, Index-Snapshots, geübter DR-Run |
| **T4 – Air-Gapped** | wie T3 | wie T3 + Transferzeit für Ersatzhardware/Bundle | interne Backups/Replikation, Ersatzhardware-Plan, Offline-Bundles |

> Werte sind Planungsziele (NFR AVL-02/AVL-03) und werden durch Restore-/DR-Tests belegt.

## 4. Backup-Betrieb

### 4.1 Zeitplan (Beispiel Enterprise)

| Zeit (UTC) | Aufgabe | Ziel |
| --- | --- | --- |
| 01:00 | PostgreSQL-Basisbackup + WAL-Archivierung kontinuierlich | DB-Backup-Bucket (versioniert, Object Lock) |
| 01:30 | Objektspeicher-Snapshot/Replikation | separates Backup-Konto/Region |
| 02:00 | Qdrant-/OpenSearch-Snapshots | Backup-Bucket (wöchentlich voll, täglich inkrementell) |
| 03:00 | Integritätsprüfung, Retention-Bereinigung, Report | Monitoring/Dashboard |
| monatlich | Restore-Stichprobe (einzelnes Dokument/Mandant) | Protokoll |
| quartalsweise | Vollständiger Restore-Test in getrennter Umgebung | Protokoll mit RTO-Messung |

### 4.2 Überwachung und Alarme

- Alarm, wenn ein Backup-Job fehlschlägt, das letzte erfolgreiche Backup älter als 24 h ist,
  die Backup-Größe ungewöhnlich abweicht oder der Speicherplatz knapp wird (Runbook RB-09).
- Monatlicher Backup-Report: Abdeckung, Größen, Dauer, Fehler, Restore-Tests, offene Punkte.

### 4.3 Aufbewahrung und Löschung

- Aufbewahrung konfigurierbar (Standard 14–30 Tage, Enterprise länger für Compliance-Bedarf).
- Abgelaufene Backups werden automatisch gelöscht; Löschvorgänge werden protokolliert.
- **Workspace-Löschung:** Operative Daten werden sofort gesperrt und innerhalb von 30 Tagen
  gelöscht; Backups werden nach Ablauf der Backup-Aufbewahrung bereinigt; Nachweis wird
  erbracht (Datenschutz-Anforderung).
- **Object Lock:** In der Enterprise-Edition können Backups für die Aufbewahrungsdauer gegen
  Löschung/Veränderung geschützt werden (Ransomware-Schutz); vor Ablauf ist kein Löschen
  möglich (gesetzliche Pflichten und Aufbewahrung müssen dazu passen).

## 5. Restore-Verfahren

### 5.1 Vollständiger Restore (Disaster Recovery)

1. **Zielumgebung bereitstellen:** gleiche/kompatible Plattformversion, Ressourcen, Netzwerk,
   Secrets aus Secret-Store, Konfiguration.
2. **Datenbank wiederherstellen:** bevorzugt PITR auf gewünschten Zeitpunkt (z. B. vor einem
   Fehlerereignis) oder Basisbackup; Integritätsprüfung (`pg_verifybackup`/Queries), Migrationen.
3. **Objektspeicher wiederherstellen:** Version/Replikation/Snapshot einspielen; Stichproben-
   Checksummen prüfen.
4. **Indexe:** Snapshot wiederherstellen, falls aktuell und konsistent; sonst Reindex-Job aus
   PostgreSQL/Objektspeicher starten (bei großen Beständen in Partitionen).
5. **Anwendung starten:** Dienste in Reihenfolge Reverse Proxy → API/Worker → Gateway;
   Healthchecks.
6. **Verifikation:** Smoke-Query mit Zitat, ACL-/Cross-Tenant-Testfälle, Stichprobe
   Dokumentinhalt vs. Quelle, Audit-Kette/Letzte Ereignisse, Metriken/Alarme.
7. **Nachbereitung:** Restore-Protokoll (Dauer, RPO-Stand, Abweichungen), Kommunikation an
   Stakeholder, Incident-/Postmortem-Prozess.

### 5.2 Punktueller Restore (PITR)

- Für logische Fehler (z. B. versehentliches Löschen einer Quelle) wird die Datenbank auf den
  Zeitpunkt vor dem Ereignis wiederhergestellt – **in einer getrennten Instanz**, nicht über
  die Produktion.
- Betroffene Mandanten/Dokumente werden gezielt exportiert und in die Produktion übernommen;
  Index-/Cache-Invalidierung und ACL-Prüfung sind Teil des Verfahrens.
- Alternativ bei Quelllöschung: erneuter Sync aus der Quelle, falls verfügbar (bevorzugt).

### 5.3 Mandantenbezogener Restore

- Export der Mandanten-Daten aus dem PITR-/Backup-Stand (Tabellen nach `tenant_id`, Objekte
  nach Prefix); Import in eine neue/bereinigte Mandanteninstanz.
- Rechte- und Audit-Konsistenz prüfen; `tenant_id`-Kollisionen vermeiden (neue IDs oder
  saubere Neuinstallation).
- Für Single-Tenant-Kunden ist dies der Standard-Restore-Fall.

### 5.4 Dokument-Restore / Index-Reindex

- Einzelne Dokumente/Versionen können aus dem Objektspeicher (Versionierung) wieder in den
  Index überführt werden (Pipeline-Lauf für `document_id`).
- Vollständiger Reindex: neue `index_generation` aus aktivem Korpus; Umschalten des Pointers
  erst nach erfolgreicher Konsistenzprüfung.

## 6. Disaster-Recovery-Szenarien

| Szenario | Erkennung | Sofortmaßnahmen | Wiederanlauf |
| --- | --- | --- | --- |
| **Datenverlust/korrupte DB** | Integritätsfehler, fehlgeschlagene Queries, Alarm | Schreibzugriffe stoppen, Backup/PITR-Stand bestimmen, Ursache isolieren | DB wiederherstellen, Index reindexieren, Verifikation |
| **Verlust einer Zone/Node (T3)** | Pod-/Node-Alarme, Healthchecks | HA-Failover abwarten, betroffene Komponenten prüfen | Automatisch durch Replikas; Nachkontrolle |
| **Verlust der Primärregion** | Region-Ausfall, anhaltende Fehler | DR-Region aktivieren (falls vorhanden), DNS/Traffic umschalten, Kunden informieren | Restore/Replikation in DR-Region, RTO ≤ 4 h |
| **Ransomware/Kompromittierung** | Verschlüsselte/veränderte Daten, ungewöhnliche Zugriffe, Security-Alarm | Isolation, Beweissicherung, Credentials/Keys rotieren, Backup-Integrität prüfen | Saubere Neuinstallation aus geprüftem Backup, keine Wiederherstellung kompromittierter Artefakte, Postmortem |
| **Objektspeicher-Verlust** | Zugriffsfehler, fehlende Objekte | Replikation/Snapshot prüfen, Schreibzugriffe ggf. stoppen | Objekte wiederherstellen, Checksummen abgleichen, Index abgleichen |
| **Modell-/Gateway-Ausfall** | Gateway-Alarme, Fehlerrate | Fallback-Route (Policy-konform) aktivieren | Betrieb mit Fallback, Root Cause beheben |
| **Falsches Release** | Fehler nach Deployment | Rollback gemäß Abschnitt 7 | Vorherige Version aktiv, Daten konsistent |

## 7. Upgrade- und Rollback-Konzept

### 7.1 Upgrade-Ablauf

1. **Planung:** Release Notes, Breaking Changes, Migrationshinweise, neue Pflichtwerte,
   Kompatibilität von Editionen/Modulen prüfen; Wartungsfenster und Kommunikation.
2. **Vorbereitung:** Pre-Upgrade-Backup + Restore-Fähigkeit verifizieren; Staging-Test mit
   Kopie/Testdaten; Smoke-/Eval-Tests auf Staging.
3. **Durchführung:**
   - **Compose:** neue Images/Charts ziehen, Datenbankmigration ausführen, Dienste neu starten
     (Reihenfolge: Migration → API/Worker → Studio/Proxy).
   - **Helm:** `helm upgrade` mit expand/contract-Migrationen; Rolling Update; bei
     Schemaänderungen erst expand (neue Spalten/Tabellen), dann Code, später contract.
4. **Verifikation:** Healthchecks, Smoke-Query mit Zitat, ACL-/Cross-Tenant-Tests, Ingestion-
   Testlauf, Alarm-/Metrikprüfung, Audit-Event.
5. **Abschluss:** Release im Betriebsprotokoll vermerken, Monitoring für 24–48 h verstärken,
   Rollback-Fenster definieren.

### 7.2 Rollback-Kriterien (Beispiele)

- Healthchecks oder Smoke-Tests schlagen fehl.
- Fehlerrate > 2 % oder p95-Latenz > 2× SLO über 15 min nach Upgrade.
- ACL-/Cross-Tenant-Test schlägt fehl (sofortiger Rollback/Stopp).
- Datenbankmigration hat unerwartete Nebenwirkungen oder ist nicht abwärtskompatibel.

### 7.3 Rollback-Verfahren

- **Anwendung:** vorherige Image-Version/Helm-Revision (`helm rollback`, Compose-Tag);
  Konfiguration auf vorherigen Stand.
- **Datenbank:** Bei expand/contract ist kein Daten-Rollback nötig; neue Spalten bleiben
  ungenutzt. Bei inkompatiblen Änderungen: Restore aus Pre-Upgrade-Backup (Datenverlust seit
  Backup = RPO; deshalb vorher Backup und Zeitpunkt dokumentieren).
- **Indizes:** Index-Generationen bleiben bis zur Rollback-Frist erhalten; Pointer zurück-
  schalten oder Reindex.
- **Nachbereitung:** Ursache analysieren, Fix vorbereiten, erneutes Upgrade erst nach
  Nachtest.

## 8. Übungs- und Nachweisplan

| Übung | Häufigkeit | Umfang | Nachweis |
| --- | --- | --- | --- |
| Restore-Stichprobe | monatlich | einzelne Dokumente/Mandant in getrennte Umgebung | Protokoll |
| Vollständiger Restore-Test | vor G1, danach quartalsweise (Enterprise) | DB + Objekte + Index/Reindex, Messung RTO/RPO | Testbericht |
| Upgrade-/Rollback-Test | je Release (Staging) | Upgrade + Smoke-Tests + Rollback | Release-Protokoll |
| DR-Test (Region/Zone) | jährlich (Enterprise) | Failover/DR-Region, Kommunikation | DR-Bericht |
| Ransomware-Szenario | jährlich (Enterprise) | Isolation, sauberer Restore aus unveränderlichem Backup | Übungsbericht |

## 9. Rollen und Verantwortlichkeiten (RACI)

| Aufgabe | Kunde (Self-Hosting) | Anbieter/Partner (Support) | Cloud-/Infrastruktur-Anbieter |
| --- | --- | --- | --- |
| Backup-Konfiguration | A/R | C (Vorlagen) | I |
| Durchführung/Monitoring | R | C | I |
| Restore-Entscheidung | A | C | I |
| Restore-Durchführung | R | C (Unterstützung) | I |
| DR-Übungen | A/R | C | I |
| Backup-Infrastruktur | I | I | R (bei Managed Service) |

## 10. Offene Punkte

| Punkt | Beschreibung | Klärung |
| --- | --- | --- |
| Konkrete Backup-Tooling-Wahl | `pgBackRest`/Cloud-natives PITR, Velero für K8s | H7.1/H7.2 |
| Object-Lock-Konfiguration | Bucket-Policies und Aufbewahrungsdauern | H7.4/H8 |
| DR-Region | Nur für Managed Service/Enterprise-Option relevant | H8.3 |
| Kapazitätsbedarf Reindex | Timeout-/Throughput-Werte für große Bestände | H6.5/H7.1 |

## 11. Verwandte Dokumente

- [Deployment-Topologien](./01-deployment-topologien.md)
- [SRE & Runbooks](./02-sre-und-runbooks.md)
- [DSGVO & Compliance-Paket](./03-dsgvo-und-compliance.md)
- [Security-Hardening](./04-security-hardening.md)
- [Self-Hosting & Betrieb](../technische-architektur/07-self-hosting-und-betrieb.md)
- [Nicht-funktionale Anforderungen](../produktarchitektur/06-nfr-und-qualitaetsziele.md)
- [H7 – Betrieb & Compliance](../roadmap/08-h7-betrieb-und-compliance.md)
