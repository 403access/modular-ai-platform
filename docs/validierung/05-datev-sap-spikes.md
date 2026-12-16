---
title: DATEV-/SAP-Konnektor-Spikes – Go/No-Go-Entscheidungen
sidebar_label: DATEV/SAP-Spikes (H6.1)
sidebar_position: 5
slug: /validierung/datev-sap-spikes
description: Zeitlich begrenzte H6.1-Spikes zu DATEV und SAP mit API-/Auth-/ACL-Bewertung, Aufwandsklassen und Partnerbedarf.
---

# DATEV-/SAP-Konnektor-Spikes – Go/No-Go-Entscheidungen

Die H6.1-Roadmap sieht für DATEV und SAP zeitlich begrenzte Spikes statt vollständiger
Implementierungen vor, solange kein Partner-/Testzugang vorliegt.

## 1. DATEV

| Aspekt | Bewertung |
| --- | --- |
| **Zielsysteme** | DATEVconnect online (Dokumente/Belege/Auftragsdaten), Kanzleisoftware; DATEVschnittstellen sind partner-/lizenzgebunden. |
| **API-Zugang** | OAuth2/Client-Credentials bzw. DATEVconnect-Apps; Freischaltung und Zertifizierung über DATEV-Partner erforderlich. Ohne Partner-Testmandant keine belastbaren Contract-/Pilot-Tests möglich. |
| **Datenmodell** | Belege/Dokumente mit Mandanten-/Kanzlei-Kontext, Index-/Buchungsdaten; Metadaten für strukturierte Fragen (Betrag, Datum, Belegnummer, Sachkonto) geeignet. |
| **ACL-Fähigkeit** | Mandanten-/Kanzleizugriff auf API-Ebene; feingranulare Dokumentrechte nur soweit DATEV sie über die API liefert → nicht auflösbare Rechte zwingend `partial` (fail-closed). |
| **Aufwandsklasse** | Hoch (ca. 15–25 PT inkl. Partnerklärung, Zertifizierung, Testdaten, Metadaten-Mapping, Contract-Tests); ohne Partnerzugang nicht seriös schätzbar. |
| **Partnerbedarf** | Zwingend: DATEV-Integrator/Partner mit Testmandant und API-Freigabe. |
| **Entscheidung** | **No-Go für H6-Vollimplementierung; Go für Partner-Spike in Pilot/H8.** Voraussetzung: schriftliche API-/Lizenzfreigabe, Testzugang und Datenschutz-/AVV-Prüfung (Kanzleidaten). Ein generischer DATEV-Connector wird erst nach positivem Partner-Spike geplant. |

## 2. SAP

| Aspekt | Bewertung |
| --- | --- |
| **Zielsysteme** | SAP S/4HANA (OData V2/V4, CDS-Views), SAP ECC (IDoc/RFC/BAPI selten ohne Middleware); Dateiablagen/Archive oft über CMIS/SAP ArchiveLink. |
| **API-Zugang** | OData-Services sind Standard bei S/4HANA; Zugriff über kommunikatives Benutzerkonto/Service-User mit rollenbasierter Berechtigung. ECC erfordert kundenspezifische APIs oder Middleware (z. B. SAP Gateway). |
| **Datenmodell** | Fachobjekte (Lieferanten, Bestellungen, Rechnungen, Materialien) mit klaren Schlüsseln; für Hybrid-/Text-to-SQL (H6.4) sehr gut geeignet, sofern Read-only-Views/Allowlists freigegeben sind. |
| **ACL-Fähigkeit** | SAP-Berechtigungen (Auth Objects) sind nicht 1:1 als Dokument-ACL exportierbar; Filterung muss über Service-User/Allowlist und Quell-Sichten erfolgen → nicht abbildbare Rechte `partial`. |
| **Aufwandsklasse** | Hoch (ca. 20–30 PT pro Kundenlandschaft für Connector + OData-Mapping + Read-only-Views; ECC/Middleware deutlich mehr). |
| **Partnerbedarf** | Zwingend: SAP-Berater/Partner für Service-User, OData-Freigabe, Transaktions-Code/Sicherheitsfreigabe und Testsystem. |
| **Entscheidung** | **No-Go für generischen H6-Konnektor; Go für kundenspezifischen Partner-Connector** auf S/4HANA-OData-Basis, sobald ein Pilotkunde Testsystem und Read-only-View-Freigabe liefert. Priorisierung: zuerst S/4HANA, ECC nur mit Middleware-Partner. |

## 3. Konsequenzen für H6.1

- Implementiert und per Contract-Tests abgesichert sind **DocuWare (Enterprise)**, **WebDAV**,
  **NFS** und **Exchange Online (Graph Mail)**.
- DATEV/SAP bleiben bewusst Partner-Spikes; die Entscheidungen sind hier dokumentiert und
  verhindern eine Scheinimplementierung ohne Testzugang.
- Für beide gilt: fail-closed ACL-Mapping, keine Schreibzugriffe, Read-only-Service-Accounts,
  AVV-/Lizenzprüfung vor jedem Pilot.
