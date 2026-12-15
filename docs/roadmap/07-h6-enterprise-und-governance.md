---
title: "H6 – Enterprise-Konnektoren & Governance"
sidebar_label: "H6 · Enterprise & Governance"
sidebar_position: 7
slug: /roadmap/h6-enterprise-und-governance
description: Sub-Level-Roadmap für H6 – DACH-DMS-/ERP-Konnektoren, AD-/Entra-ACL-Sync, Mandanten, Audit, Text-to-SQL und Enterprise-Evaluation.
---

# H6 – Enterprise-Konnektoren & Governance

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 2 – Enterprise-Reife |
| **Zeitfenster** | Wochen 17–32 (16 Wochen) |
| **Abhängigkeiten** | H5 (MVP), H2.2 (Konnektor-Matrix), H4 (Architektur), H3.2 (Rechtekonzept) |
| **Status** | Abgeschlossen (Dokumentations-PR H6) |
| **PR-Titel** | `docs(h6): Enterprise-Konnektoren und Governance Roadmap` |

## Ziel

H6 macht aus dem MVP eine Enterprise-fähige Plattform für den DACH-Markt: DocuWare und weitere
DACH-Quellen werden angebunden, Berechtigungen aus Active Directory/Entra ID zuverlässig
aufgelöst, Mandantenfähigkeit und Audit-Trails ausgebaut, strukturierte Abfragen ermöglicht und
die Qualität über umfassende Evaluationen und Red-Teaming nachgewiesen (Gate G2).

## Leitplanken

- **DACH-Tiefe statt Breite:** DocuWare, AD/Entra-ACL-Sync und Audit sind die kommerziellen
  Kernfunktionen der Enterprise-Edition; DATEV/SAP werden partnergetrieben geprüft.
- **Keine Kompromisse bei ACLs:** Gruppenauflösung, Verschachtelung, Deny-Regeln und
  Löschpropagation müssen vor jedem Enterprise-Piloten getestet sein.
- **Nachweise statt Behauptungen:** G2-Eval-Report, Red-Team-Bericht, Pen-Test und
  Cross-Tenant-Tests sind Pflicht für Gate G2.
- **Rückwärtskompatibilität:** Enterprise-Funktionen erweitern den MVP-Kern, ohne bestehende
  Community-Installationen zu brechen (Upgrade ohne Neuindexierung).

## Exit-Kriterien

- [ ] DocuWare-Konnektor (plus geprüfte WebDAV-/NFS-/Exchange-Konnektoren) besteht Contract-Tests
      und einen Pilot mit realer Testinstanz.
- [ ] AD-/Entra-ID-ACL-Sync löst Benutzer, Gruppen (inkl. Verschachtelung) und Deny-Regeln
      korrekt auf; G4-Testsuite besteht mit ACL-Leak = 0.
- [ ] Multi-Tenant-Betrieb mit RLS, Audit-Export, Retention und Break-Glass ist implementiert
      und getestet.
- [ ] Text-to-SQL beantwortet strukturierte Fragen über allowlistete Read-only-Views sicher
      und korrekt (≥ 95 % Ausführungs-/Korrektheitsquote im G2-Set).
- [ ] G2-Eval-Report, Red-Team-Bericht und Cross-Tenant-Tests belegen Gate G2.
- [ ] Enterprise-Release `v0.2.0` liegt vor.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H6.1** | DACH-DMS- & ERP-Konnektoren | DocuWare-Konnektor, WebDAV/NFS/Exchange, DATEV-/SAP-Spikes & Partnerkonzept | DocuWare-Contract-Tests + Pilot grün; weitere Konnektoren priorisiert und bewertet. | 15 PT | Abgeschlossen |
| **H6.2** | Active-Directory-/Entra-ID-ACL-Synchronisation | Principal-Sync, Gruppenexpansion, SID-/Objekt-ID-Mapping, Deny-Regeln, Cache-Invalidierung | ACL-Leak = 0 in G4; Gruppenänderungen wirken ohne Reindex innerhalb des Freshness-Ziels. | 12 PT | Abgeschlossen |
| **H6.3** | Mandantenfähigkeit, Audit-Trails & Datenherkunft | RLS-Härtung, Audit-Export/Hash-Kette, Retention, Break-Glass, Lineage-Ansicht | Cross-Tenant-Tests grün; Audit-Export manipulationsnachweisbar; Break-Glass vollständig auditiert. | 10 PT | Abgeschlossen |
| **H6.4** | Strukturierte Abfragen: Query-Router & Text-to-SQL | Query-Router, Read-only-Views, SQL-Validator, Ergebnisdarstellung mit Zitaten | Strukturierte Fragen werden korrekt und sicher beantwortet; keine DDL/DML oder Policy-Umgehung. | 10 PT | Abgeschlossen |
| **H6.5** | Enterprise-Evaluation, Red-Teaming & Qualitätsgates | G2-/G3-/G5-Suiten, Red-Team-Bericht, Lasttest, Gate-G2-Report | G2-Schwellenwerte erfüllt; kritische Red-Team-Findings behoben; Abnahmebericht freigegeben. | 8 PT | Abgeschlossen |

**Gesamtaufwand (Richtwert):** ca. 55 Personentage. Ein Teil der Arbeit (DATEV/SAP, Pen-Test)
wird durch Partner bzw. externe Dienstleister erbracht.

## H6.1 – DACH-DMS- & ERP-Konnektoren

**Ziel:** Die im DACH-Raum entscheidenden Dokumenten- und Fachsysteme anbinden – beginnend mit
DocuWare als Differenzierungsmerkmal, ergänzt um WebDAV/NFS/Exchange und eine belastbare
Entscheidung zu DATEV/SAP.

**Umfang:**

1. **DocuWare-Konnektor (Enterprise-Kern):**
   - Discovery von Dokumentkabinetten, Indexfeldern/Dialogen und Berechtigungsstrukturen.
   - Dokumentabruf (Metadaten + Inhalt) über die DocuWare REST-API; Gleichbehandlung von
     Cloud- und On-Premises-Instanzen, soweit API-kompatibel.
   - Delta-Erkennung über Zeitstempel/IDs (bzw. Webhooks, falls von der Instanz unterstützt),
     periodischer Abgleich als Fallback.
   - ACL-Mapping: Kabinettsrechte, Rollen und dokumentbezogene Rechte → Principals; nicht
     auflösbare Rechte → `acl_status=partial` (fail-closed).
   - Indexfelder als durchsuchbare/filterbare Metadaten (`doc_type`, `supplier`, `invoice_no`,
     `amount`, `date`) für strukturierte Fragen (H6.4).
   - Contract-Tests gegen DocuWare-Testinstanz; Spike-Ergebnisse (API-Versionen, Limits,
     Lizenzvoraussetzungen) dokumentieren.
2. **WebDAV-, NFS- und Exchange-Online-Konnektoren (V1):**
   - WebDAV: PROPFIND/ETag, ACL-Header soweit verfügbar.
   - NFS: Mount-basierter Lesezugriff mit mtime/Change-Notify; POSIX-/NFSv4-ACLs mit
     AD-gestützten Identitäten, sonst `partial`.
   - Exchange Online: Graph Mail Delta für definierte Postfächer, Berechtigungssemantik
     (Shared Mailboxes), PII-Sensitivität und Aufbewahrung.
3. **DATEV-/SAP-Spikes (zeitlich begrenzt):**
   - API-/Partnerzugang, Authentifizierung, Datenmodell, ACL-Fähigkeit und Aufwand bewerten.
   - Ergebnis: Go/No-Go je Konnektor, Partnerbedarf, Aufwandsklasse; keine vollständige
     Implementierung in H6, falls Zugang/Testinstanz fehlen.
4. **Konnektor-Paketierung (Enterprise-Edition):**
   - Auslieferung als separates Enterprise-Modul/Container gemäß ADR-014, inklusive
     Lizenzprüfung und Editions-Gate.
   - Katalog-Einträge mit Fähigkeiten, Reifegrad und Dokumentation.

**Lieferobjekte:** `connectors/docuware` (Enterprise), `connectors/webdav`, `connectors/nfs`,
`connectors/exchange`, Spike-Berichte DATEV/SAP, Contract-Tests, Kunden-Doku.

**Akzeptanzkriterien:**

- [ ] DocuWare-Konnektor besteht Contract-Tests (Voll-Sync, Delta, Löschung, ACL, Fehlerfälle)
      gegen eine Testinstanz.
- [ ] Ein Pilot mit ≥ 5.000 DocuWare-Dokumenten und gemischten Rechten ist erfolgreich.
- [ ] WebDAV/NFS/Exchange sind implementiert oder begründet zurückgestellt.
- [ ] DATEV/SAP haben je eine dokumentierte Go/No-Go-Entscheidung mit Aufwand und Partnerbedarf.
- [ ] Enterprise-Module sind sauber vom Apache-2.0-Kern getrennt.

**Abhängigkeiten/Risiken:** DocuWare-API-Umfang variiert je Version/Lizenz; fehlender
Testzugang ist das größte Risiko → Spike in Woche 17, frühzeitige Partnerschaft mit einem
DocuWare-Integrator. NFS-ACLs sind je nach Umgebung unvollständig → fail-closed und klare
Dokumentation. Exchange-Daten sind besonders sensibel → PII-/Retention-Prüfung vor Pilot.

## H6.2 – Active-Directory-/Entra-ID-ACL-Synchronisation

**Ziel:** Berechtigungen aus Windows-/Microsoft-Umgebungen zuverlässig in die Suche übersetzen:
Wer ist wer, welche Gruppen enthält der Nutzer effektiv, und welche Dokumente darf er sehen?

**Umfang:**

1. **Identitätsquellen:**
   - **Entra ID** über Microsoft Graph (Benutzer, Gruppen, transitive Mitgliedschaften,
     gelöschte Objekte, Delta-Queries).
   - **On-Premises Active Directory** über LDAP/Kerberos (Benutzer, Gruppen, verschachtelte
     Gruppen, SID-Auflösung) – auch für SMB-ACLs.
   - **Lokale/Nicht-AD-Quellen:** manuelle Principal-Zuordnung für Sonderfälle, klar
     gekennzeichnet und auditierbar.
2. **Principal- und Mitgliedschaftsmodell:**
   - `principal` mit `source_system`, `external_id`, `type`, `status` (aktiv/deaktiviert/gelöscht).
   - `group_membership` inklusive `valid_from`/`valid_to`; Verarbeitung von
     Gruppenauflösungen (verschachtelte Gruppen, Zyklen, gelöschte Gruppen).
   - Zeitliche Versionierung, damit Audit und Nachvollziehbarkeit gegeben sind.
3. **SID-/Objekt-ID-Mapping:**
   - SMB-/NTFS-SIDs werden über AD auf Benutzer/Gruppen abgebildet; Entra-IDs über Graph.
   - Unbekannte SIDs/Gruppen → `unresolved` → betroffene Dokumente `acl_status=partial`
     (fail-closed), Admin-Warnung mit Liste.
4. **Query-Zeit-Auflösung:**
   - Effektive Principals eines Nutzers = direkter Principal + alle transitiven Gruppen;
     Caching pro Nutzer/Session mit kurzer TTL (z. B. 5 min).
   - Cache-Invalidierung bei Mitgliedschaftsänderung über `acl_epoch` (global oder pro
     Gruppe/Nutzer), damit Rechteänderungen ohne vollständige Neuindexierung wirken.
   - OIDC-Gruppen-Claims können als zusätzliche Quelle dienen, ersetzen aber nicht den
     vollständigen Sync.
5. **Berechtigungs-Simulation und Diagnose:**
   - Admin-/Auditor-Werkzeug: „Welche Dokumente sind für Testnutzer X sichtbar?“ (nur
     Metadaten/Counts, keine unberechtigten Inhalte).
   - Sync-Report: Anzahl Principals, Gruppen, unauflösbare Referenzen, Änderungen.
6. **Tests (G4):**
   - Direkte Benutzerrechte, Gruppenrechte, verschachtelte Gruppen, Deny-Regeln, gemischte
     Quellen (SMB + SharePoint + DocuWare), gelöschte/gesperrte Nutzer, unbekannte SIDs.
   - Erwartung: ACL-Leak = 0, keine fälschlich ausgeblendeten berechtigten Treffer unter
     definierten Testbedingungen.

**Lieferobjekte:** `packages/identity-sync` (AD/Entra-Adapter), Principal-/Membership-Sync-Jobs,
Cache-Invalidierungsmechanismus, Simulations-API, G4-Testsuite, Admin-Dokumentation.

**Akzeptanzkriterien:**

- [ ] Ein Benutzer mit 100+ Gruppen (inkl. Verschachtelung) wird korrekt und in < 1 s
      aufgelöst (gecacht).
- [ ] Entfernen eines Nutzers aus einer Gruppe oder Deaktivieren eines Kontos wirkt innerhalb
      des Freshness-Ziels (Ziel ≤ 15 min) auf den Indexfilter, ohne Reindex.
- [ ] Unauflösbare SIDs/Gruppen führen zu `partial` und nicht zu einer Freigabe.
- [ ] G4-Testsuite läuft in CI und blockiert Merges bei jedem ACL-Leak.
- [ ] Audit-Events protokollieren Sync-Läufe, unauflösbare Referenzen und Simulationszugriffe.

**Abhängigkeiten/Risiken:** AD-/LDAP-Zugang und Service-Accounts beim Kunden sind
voraussetzungsreich; große Verzeichnisse (100k+ Nutzer) erfordern inkrementelles Delta und
Partitionierung. Risiko: Gruppenexpansion wird langsam → materialisierte Sichten/Caching;
Rechteänderungen werden verzögert → Alarm bei Sync-Verzug, Fail-Closed bei `stale`.

## H6.3 – Mandantenfähigkeit, Audit-Trails & Datenherkunft

**Ziel:** Mehrere Workspaces sicher in einer Installation betreiben, alle relevanten Aktionen
manipulationssicher protokollieren und die Herkunft jeder Antwort von der Quelle bis zum Zitat
nachweisen können.

**Umfang:**

1. **Mandantenhärtung:**
   - Row-Level-Security (RLS) auf allen mandantenbezogenen Tabellen; erzwungener
     `app.tenant_id`-Kontext pro Transaktion; Tests, die RLS auch bei fehlerhafter
     Anwendungsabfrage nachweisen.
   - Getrennte Index-Namespaces/Collections/Präfixe pro Mandant (Qdrant/OpenSearch/S3);
     Cache-Keys mit `tenant_id`; Job-/Queue-Trennung und mandantengebundene Worker-Kontexte.
   - Tenant-Lifecycle: Erstellung, Sperrung, Export und Löschung (inkl. Backups nach Frist).
   - Optionale mandantenspezifische Verschlüsselung (CMK) im Enterprise-Betrieb.
2. **Audit-Trail:**
   - Append-only `audit_event` mit Hash-Verkettung (`prev_hash`/`hash`) pro Mandant;
     periodische Signierung/Verankerung der Kettenköpfe.
   - Ereignisklassen gemäß H3.2: Auth, Konfiguration, Datenzugriff (Metadaten), Berechtigungen,
     Löschung/Retention, Sicherheit.
   - Export (CSV/JSON) mit Integritätsnachweis; optional WORM-/Object-Lock-Ziel.
   - Konfigurierbare Aufbewahrung (Standard 12 Monate), Partitionierung und Archivierung.
3. **Break-Glass und Support-Sitzungen:**
   - Zeitlich begrenzte Rolle mit Begründung, Freigabe, `support_session_id` in jedem
     Audit-Event, automatischer Ablauf, Kundenbenachrichtigung.
   - Keine Einsicht in Klartext-Credentials; eingeschränkte UI-Sicht.
4. **Datenherkunft (Lineage):**
   - Vom Chunk/Zitat rückverfolgbar: Dokument → Version → Quell-URI → Sync-Lauf →
     Pipeline-Version → Index-Generation → ACL-Version.
   - Lineage-Ansicht im Studio und API-Endpunkt für Auditor:innen.
   - Nachweis, welche Chunks einer Quelle gelöscht/aktualisiert wurden (Löschprotokoll).
5. **Retention-Engine:**
   - Konfigurierbare Regeln pro Workspace/Quelle für Rohdokumente, Chunks, Query-Logs,
     Debug-Traces, Feedback, Audit; nächtliche Jobs mit Report; Aufbewahrungsnachweise.
   - Sonderfall „Recht auf Vergessenwerden“: gezielte Löschung einzelner Dokumente/Quellen
     inklusive Cache-Invalidierung und Nachweis.
6. **Tests und Nachweise:**
   - Cross-Tenant-Testsuite (API, Query, Cache, Jobs, Objektspeicher) mit Ziel 0 Lecks.
   - Audit-Integritätstest (Manipulationsversuch wird erkannt).
   - Break-Glass-Ablauftest (Ablauf, Audit, Benachrichtigung).
   - Restore-Test mit Mandanten- und Audit-Konsistenz.

**Lieferobjekte:** RLS-/Mandanten-Härtung, Audit-Export & Integritätsprüfung, Break-Glass-Workflow,
Lineage-API/-Ansicht, Retention-Jobs, Test-Suiten.

**Akzeptanzkriterien:**

- [ ] Cross-Tenant-Testsuite besteht mit 0 Lecks (API, Query, Cache, Objekte, Jobs).
- [ ] Audit-Export enthält alle geforderten Ereignisse; Manipulation wird erkannt.
- [ ] Break-Glass ist nur mit Freigabe und Zeitlimit möglich und vollständig auditiert.
- [ ] Lineage-Nachweis für Stichproben (Zitat → Quelle → Pipeline-Version → ACL-Version)
      ist vollständig.
- [ ] Retention-Läufe löschen nachweislich und protokollieren Ergebnisse.

**Abhängigkeiten/Risiken:** Mandantenfähigkeit verändert viele Pfade (DB, Cache, Index, S3) →
gründliche Tests und schrittweise Aktivierung. Audit-Volumen kann stark wachsen → Partitionierung
und Archivierung früh einplanen. Risiko: RLS-Lücken durch falsche Session-Kontexte →
zentrale Kontextsetzung im Repository-Layer und Negativtests.

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H5 – MVP – Sovereign Core](./06-h5-mvp-core-plattform.md)
- [Konnektor-Matrix](../validierung/02-konnektor-matrix.md)
- [Konnektoren & Ingestion](../technische-architektur/02-konnektoren-und-ingestion.md)
