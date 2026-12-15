---
title: Quellen- & Konnektor-Matrix (DACH)
sidebar_label: Konnektor-Matrix
sidebar_position: 2
slug: /validierung/konnektor-matrix
description: Priorisierte Matrix der Datenquellen und Konnektoren für die Modular AI Platform – Protokoll, Auth, Delta, ACLs, Aufwand und Risiken.
---

# Quellen- & Konnektor-Matrix (DACH)

Dieses Dokument ist das Lieferobjekt von **H2.2**. Es bewertet die relevanten Quellsysteme im
DACH-Mittelstand und Enterprise-Umfeld und priorisiert die Konnektoren für MVP (H5) und
Enterprise-Phase (H6).

**Aufwandsklassen:** S ≈ 1–2 Wochen, M ≈ 3–5 Wochen, L ≈ 6–10 Wochen (jeweils inklusive Tests,
Doku und ACL-Grundlogik; grobe Planungshypothese).

## 1. Bewertungsmethodik

Jeder Konnektor wird nach sechs Kriterien bewertet:

| Kriterium | Frage |
| --- | --- |
| **Kundennutzen** | Wie häufig genannt, wie schmerzhaft, wie viele Zielkunden betroffen? |
| **Differenzierung** | Trägt der Konnektor zum Burggraben bei (DACH-Tiefe, ACLs, Delta)? |
| **Technische Machbarkeit** | Stabile öffentliche API/Protokoll? Testinstanz verfügbar? Dokumentation? |
| **Berechtigungstiefe** | Können Dokument-ACLs zuverlässig gelesen und auf Benutzer/Gruppen abgebildet werden? |
| **Änderungserkennung** | Delta-Tokens, Zeitstempel, ETags, Change Notifications oder nur Vollscan? |
| **Betriebsrisiko** | Rate-Limits, Datenmengen, Formatvielfalt, Sicherheits-/Compliance-Aufwand? |

## 2. Priorisierte Konnektor-Matrix

| Konnektor | Protokoll / API | Auth | Delta / CDC | ACL-Quelle | Priorität | Aufwand | Offene Fragen / Risiken |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **SMB/CIFS-Dateifreigabe** | SMB 2/3 (`smbprotocol` o. ä.) | Dienstkonto mit Lesezugriff; optional delegierte Nutzer-Session | Change Notify + Pfad/Zeitstempel-Hash; periodischer Reconciliation-Scan | NTFS-Security-Descriptor (SIDs), Freigabe- und Ordner-ACLs | **MVP** | M | SID-Auflösung zu Benutzern/Gruppen (H6.2); DFS-Namespaces; sehr große Verzeichnisbäume; keine zuverlässige Änderungserkennung bei SMB1. |
| **Web-Crawler (HTTP/HTTPS)** | HTTP, Sitemap, RSS; Headless-Browser optional | Keine, Basic oder Formular-Login (pro Quelle) | ETag, Last-Modified, Content-Hash; Re-Crawl-Intervall | Meist öffentlich; optional Quell-Allowlist statt Dokument-ACL | **MVP** | S–M | SSRF-/Egress-Schutz, robots.txt, JavaScript-Rendering, Rate-Limits, Recht auf Vergessenwerden/Löschung. |
| **S3-kompatibler Objektspeicher** | S3 API (SeaweedFS, Ceph, AWS S3, EU-Cloud-S3) | Access Key/Secret, IAM-Rollen, STS | ETag, Last-Modified, Versionierung, Event Notifications | Bucket-/Prefix-Policies; Objekt-Tags; optional externe ACL-Zuordnung | **MVP** | S | Sehr große Buckets; Lifecycle-Regeln; konsistente ACL-Abbildung auf interne Principals. |
| **Microsoft 365 – SharePoint/OneDrive (read-only)** | Microsoft Graph API | OAuth 2.0 (App-only mit Application Permissions oder delegiert) | Delta-Queries (`/delta`), Change Notifications | Item-/List-/Site-Berechtigungen, SharePoint-Gruppen, Vererbung, „unique permissions“ | **MVP (read-only)** | M–L | Graph-Throttling; Berechtigungsvererbung und „shared with“-Semantik; Sensitivity Labels; sehr große Sites; Änderungen an Berechtigungen ohne Inhaltsänderung. |
| **WebDAV** | WebDAV (RFC 4918) | Basic, Digest oder OAuth (anbieterabhängig) | ETag, Last-Modified, PROPFIND | ACL-Header nur teilweise unterstützt | **V1** | S–M | ACL-Tiefe je Anbieter unterschiedlich; oft nur Ordnerrechte; Timeouts bei großen Verzeichnissen. |
| **NFS-Freigabe** | NFSv3/v4 | Kerberos (krb5) oder Host-/IP-basiert | mtime/ctime, Change Notify (NFSv4), periodischer Scan | POSIX-Modusbits, NFSv4 ACLs, AD-gestützte Kerberos-Identitäten | **V1** | M | POSIX-Rechte bilden keine Gruppen-ACLs vollständig ab; Zuordnung zu AD-Gruppen nötig; Performance bei vielen kleinen Dateien. |
| **Microsoft 365 – Exchange Online** | Microsoft Graph Mail API | OAuth 2.0 (App-only mit Application Permissions) | Delta-Queries auf Mailfolder/Nachrichten | Postfach-/Ordnerberechtigungen; Compliance-Grenzen | **V1** | M | Sehr sensible Inhalte; Berechtigungssemantik (Shared Mailboxes, Delegationen); PII-Gehalt; Aufbewahrungsregeln. |
| **Active Directory / Entra ID (Identitäts- & ACL-Sync)** | LDAP/Kerberos (AD), Microsoft Graph (Entra ID), optional SCIM | Dienstkonto bzw. App-Registrierung | Delta-Sync / USNChanged / Graph Delta | Benutzer, Gruppen, verschachtelte Gruppen, Geräte-/Rollen-Zuordnungen | **Enterprise (H6.2)** | M | Gruppenexpansion und Verschachtelungstiefe; gelöschte Principals; On-Prem-AD ohne Cloud-Bridge; Datenschutz für Personenstammdaten. |
| **DocuWare** | DocuWare REST-API (Cloud und On-Premises) | OAuth 2.0 bzw. anbieterabhängige Authentifizierung | Dokumenten-ID-/Zeitstempel-basierte Synchronisation, Webhooks (falls verfügbar) | Dokumentkabinetts-, Rollen- und Dokumentrechte; Ablage-/Indexfeld-basierte Zuordnung | **Enterprise (H6.1)** | L | API-Funktionsumfang je DocuWare-Version und Lizenz; ACL-Abbildung auf Dokumentebene; Custom-Fields; Testinstanz notwendig. |
| **DATEV** | DATEV-Programm-APIs / DATEVconnect online (produktabhängig) | Starke Authentifizierung, Partner-/Kanzleimodell | Anbieterabhängig | Fachliche Berechtigungen, Kanzlei-/Mandantenstruktur | **Später / Enterprise** | L | Starke regulatorische Anforderungen; Zugang häufig nur über zertifizierte Partner; Erstprüfung in H6.1. |
| **SAP (S/4HANA, SAP DMS)** | OData/SAP Gateway, RFC/BAPI, ggf. SAP Document Management | SAP-Auth, OAuth, Zertifikate | Änderungsbelege, OData-Delta, Zeitstempel | SAP-Berechtigungsobjekte, DMS-ACLs | **Später / Enterprise** | L | Hohe Komplexität, kundenspezifische Customizing-Modelle; Umsetzung vorrangig mit SAP-Partnern. |
| **Relationale Datenbanken (PostgreSQL, MS SQL)** | JDBC/ODBC, Read-only-Views | DB-Benutzer mit Lesezugriff, ggf. IAM-Auth | Wasserzeichen-Spalten (`updated_at`), CDC | Row-Level-Security, View-Rechte, Spaltenfreigaben | **Später / optional** | M | Schema-Drift, PII-Maskierung, große Tabellen; Quelle für Text-to-SQL (H6.4). |
| **Confluence / Jira / Teams** | REST-APIs (Atlassian, Microsoft Graph) | OAuth 2.0 | Webhooks/Delta | Space-/Projekt-/Kanal-Berechtigungen | **Später** | M | Nur bei Kundenbedarf; keine MVP-Relevanz. |

## 3. Priorisierung und Begründung

### MVP (H5) – „Sovereign Core“

1. **SMB/CIFS** – am häufigsten genannte Alt-Datenquelle im Mittelstand; ACLs über AD-SIDs
   bilden den Kern der Berechtigungsgeschichte.
2. **Web-Crawler** – schnell demonstrierbarer Mehrwert für öffentliche Quellen und
   Fachportale; niedrige Einstiegshürde, klare Sandbox-Anforderungen.
3. **S3-kompatibler Speicher** – einfacher, standardisierter Connector; zugleich Basis für
   interne Tests und Kunden mit Objektspeicher.
4. **Microsoft 365 (SharePoint/OneDrive, read-only)** – größter Nutzen im DACH-Raum, aber
   ACL- und Delta-Komplexität; im MVP bewusst auf Lesen und Kernberechtigungen begrenzt.

### V1 / Enterprise (H6) – „DACH-Tiefe und Governance“

5. **Active Directory / Entra ID** – Voraussetzung für belastbare ACL-Auflösung bei SMB und
   für Rollen-/Gruppen-Sync.
6. **DocuWare** – wichtigster DMS-Differenzierer im DACH-Mittelstand.
7. **WebDAV, NFS, Exchange Online** – schließen häufige Lücken in gewachsenen Umgebungen.
8. **DATEV und SAP** – hoher Wert für ausgewählte Segmente, aber nur mit Partner- und
   Spike-Aufwand; nicht Teil des ersten Enterprise-Release.

### Später

- Confluence/Jira/Teams, relationale Datenbanken als Voll-Konnektoren (Text-to-SQL kann
  zunächst über einen separaten Query-Router ohne Voll-Ingestion erfolgen).

## 4. Prüfaufträge für H6.1 (Spikes)

Vor Beginn der Implementierung von DocuWare, DATEV und SAP sind folgende Fragen zu klären:

| Frage | Nachweis | Abbruchkriterium |
| --- | --- | --- |
| Welche DocuWare-Versionen/Lizenzen stellen welche REST-Endpunkte bereit? | API-Doku, Testinstanz | Kein Zugriff auf Dokumentrechte oder Delta ohne teure Zusatzlizenz. |
| Lassen sich Dokument-ACLs zuverlässig auf interne Principals abbilden? | Prototyp mit 3 Berechtigungsszenarien | ACL nicht auslesbar → nur manuelle Zuordnung, dokumentieren und Risiko bewerten. |
| Welche Rate-Limits/Seitengrößen gelten? | Lasttest mit 10.000 Dokumenten | Durchsatz reicht nicht für Pilotgröße → Batch/Export-Pfad prüfen. |
| Gibt es Partnerzugang/Testinstanz für DATEV/SAP? | Partnerkontakt, Sandbox | Kein Zugang → Priorität auf „Später“ verschieben. |
| Welche Datenformate (Scans, E-Mails, Tabellen) dominieren? | Stichprobe aus Interviews | Format erfordert Spezialparser → Parser-Roadmap ergänzen. |

## 5. Schnittstelle zum technischen Konnektor-Konzept

Jeder Konnektor implementiert unabhängig von der Quelle denselben Vertrag:

- `validate_config` (Konfiguration und Credentials prüfen)
- `discover` (Quellen, Container, Berechtigungsstruktur erfassen)
- `sync_full` / `sync_delta` (Dokumente und Änderungen liefern)
- `fetch_acl` / `sync_principals` (Berechtigungen und Gruppen liefern)
- `healthcheck` (Erreichbarkeit, Rate-Limits, Kontingente)

Die technische Ausgestaltung steht in
[Konnektoren & Ingestion](../technische-architektur/02-konnektoren-und-ingestion.md) (H4.2).

## Verwandte Dokumente

- [H2 – Discovery & Validierung](../roadmap/03-h2-discovery-und-validierung.md)
- [Kundeninterviews](./01-kundeninterviews.md)
- [Evaluationsframework](./03-evaluationsframework.md)
- [Pilotierungsplan](./04-pilotierungsplan.md)
- [H6 – Enterprise-Konnektoren & Governance](../roadmap/07-h6-enterprise-und-governance.md)
