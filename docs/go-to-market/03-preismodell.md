---
title: Preis-, Lizenz- & Angebotsmodell
sidebar_label: Preismodell
sidebar_position: 3
slug: /go-to-market/preismodell
description: Preisprinzipien, Value Metric, Preislisten-Hypothesen, Add-ons, Rabattpolitik, Lizenzierung und Validierungsplan der Modular AI Platform.
---

# Preis-, Lizenz- & Angebotsmodell

Dieses Dokument ist das Lieferobjekt von **H8.3**. Alle genannten Preise sind
**Planungshypothesen** zur Validierung mit Kunden und Partnern – keine Angebotspreise.

## 1. Preisprinzipien

1. **Wertorientierung:** Der Preis orientiert sich am Nutzen (schnellere, sichere Wissensarbeit,
  vermiedene US-Cloud-Abhängigkeit, Compliance-Fähigkeit), nicht an Infrastrukturkosten.
2. **Planbarkeit:** Kunden zahlen eine planbare Jahreslizenz; keine Pro-Query- oder
  Pro-Token-Aufschläge auf die Plattform (Token-Kosten externer Modelle trägt der Kunde direkt
  bzw. werden transparent weiterverrechnet).
3. **Keine Bestrafung von Nutzung:** Mehr Nutzer:innen und Fragen erhöhen den Wert – sie
  dürfen nicht durch lineare Preise abgestraft werden.
4. **Open-Core fair:** Die Community-Edition bleibt kostenlos und funktional nutzbar; bezahlt
  wird Enterprise-Wert (DACH-Konnektoren, ACL-Sync, Mandanten, Audit, HA/Air-Gap, Support).
5. **Transparenz:** Öffentliche Preisliste für Standard-Editionen; individuelle Angebote nur
  bei nachvollziehbaren Kriterien (Volumen, Laufzeit, Partner).
6. **Partnerfair:** Partner erhalten planbare Margen; Dienstleistungen bleiben beim Partner.
7. **Souveränität heißt auch Vertragsfreiheit:** Offline-Lizenzen, keine Telemetrie-Pflicht,
  Datenexport und Exit-Regelungen sind Teil des Angebots.

## 2. Value Metric und Editionen

**Value Metric:** **Produktionsinstanz/Workspace pro Jahr** kombiniert mit **Nutzungsstufe**
(aktive Nutzer:innen und/oder indexierte Dokumente) sowie **Add-ons**. Die Metrik ist für
Kunden verständlich, skaliert mit dem Wert und bleibt für Self-Hosting prüfbar.

| Edition | Zielgruppe | Value Metric | Preis-Hypothese (Jahr) |
| --- | --- | --- | --- |
| **Community** | Entwickler, Evaluatoren, kleine Teams | unbegrenzt (Open Source) | 0 € |
| **Enterprise Core** | Mittelstand, 1 Workspace, bis 50 aktive Nutzer:innen / 25.000 Dokumente | Instanz + Nutzerstufe | 18.000 € |
| **Enterprise Professional** | Mittelstand/Enterprise, bis 250 Nutzer:innen / 250.000 Dokumente | Instanz + Nutzerstufe | 28.000 € |
| **Enterprise Scale** | Enterprise, 250+ Nutzer:innen / 1 Mio.+ Dokumente, Multi-Tenant | Instanz + Nutzerstufe | ab 42.000 € (individuell) |
| **Partner / OEM** | Berater, Systemintegratoren, Cloud-Anbieter | Partnerlizenz + Umsatzbeteiligung | ab 15.000 € + 20–30 % Umsatzbeteiligung oder Endkundenlizenzen |
| **Managed Service** | Kunden ohne Betriebsteam | Betriebspauschale + Verbrauch | ab 2.500 €/Monat + Verbrauch (Hypothese) |

> Die Staffelung ist bewusst einfach gehalten (drei Enterprise-Stufen) und wird nach den
> Preisinterviews und den ersten Pilotangeboten angepasst.

## 3. Add-ons und Dienstleistungen

| Add-on / Leistung | Beschreibung | Preis-Hypothese |
| --- | --- | --- |
| **Connector Pack DACH** | DocuWare, WebDAV, NFS, Exchange Online (Enterprise) | 6.000–9.000 €/Jahr |
| **Connector Pack DATEV/SAP** | Partnergetriebene Konnektoren | individuell (ab 9.000 €/Jahr + Projekt) |
| **Premium-Support** | Erweiterte Reaktionszeiten (z. B. 4 h kritisch, 8×5 oder 24×7), benannter Ansprechpartner | +25–35 % auf Lizenz |
| **Air-Gapped / Offline-Update-Service** | Quartalsweise Offline-Bundles, Signaturprüfung, Update-Unterstützung | +5.000–8.000 €/Jahr |
| **Zusätzliche Produktionsinstanz** | z. B. Test-/Staging-Instanz | 30–50 % der Lizenz |
| **Schulung** | Admin-/Builder-Schulung (2 Tage) | 1.800–2.500 € pro Teilnehmer:in |
| **Discovery-Workshop** | 1–2 Tage Quellen-/Use-Case-Analyse, Pilot-Steckbrief | 2.500–4.500 € (bei Lizenzabschluss anrechenbar) |
| **Pilot-Paket** | 6–8 Wochen Pilot inkl. Setup, Evaluation, Abschlussbericht | 9.500–15.000 € (Lizenz für 3 Monate enthalten) |
| **Implementierungs-Support** | Begleitung durch Hersteller (Remote) | Tagessatz 1.200–1.600 € |

**Dienstleistungen:** Implementierung und Betrieb erfolgen bevorzugt durch Partner; der
Hersteller bietet nur Discovery, Pilotbegleitung, Schulung und technische Eskalation an, um
keinen Kanalkonflikt zu erzeugen.

## 4. Beispielrechnungen

| Szenario | Annahme | Lizenz/Jahr | Add-ons | Gesamt (Jahr 1) |
| --- | --- | --- | --- | --- |
| **A – Mittelstand (ICP 1)** | 120 Nutzer:innen, 80.000 Dokumente, SMB + M365 + DocuWare | Enterprise Professional 28.000 € | Connector Pack DACH 7.500 € + Premium-Support 25 % (7.000 €) | **42.500 €** + einmalig Pilot/Implementierung |
| **B – Reguliertes Enterprise (ICP 2)** | 600 Nutzer:innen, 2 Mio. Dokumente, On-Prem, Air-Gapped | Enterprise Scale 54.000 € | Connector Pack DACH 9.000 € + Air-Gapped 7.000 € + Premium-Support 30 % (16.200 €) | **86.200 €** + Dienstleistungen |
| **C – Partnerprojekt** | Beratung betreut Kunde mit 60 Nutzer:innen | Endkundenlizenz Enterprise Core 18.000 € | Partnerrabatt 20 % → Partner-Einkauf 14.400 €; Verkauf an Kunden 18.000 € + Dienstleistungen | Partner-Marge 3.600 € + Dienstleistungen; Hersteller 14.400 € |

**Wichtig:** Diese Rechnungen dienen der Plausibilisierung von Preislogik und Marge, nicht als
Angebot. Steuern, Reisekosten, externe Modellkosten und individuelle Anpassungen sind nicht
enthalten.

## 5. Rabatt- und Angebotspolitik

| Rabattart | Rahmen (Hypothese) | Bedingung | Genehmigung |
| --- | --- | --- | --- |
| **Pilot-/Einstiegsrabatt** | 50 % auf 3 Monate Pilotlizenz | Pilotvertrag mit definierten Erfolgskriterien | Vertriebsleitung |
| **Mehrjahresrabatt** | 5 % (2 Jahre), 10 % (3 Jahre) | Vorauszahlung oder jährliche Zahlung mit Laufzeitbindung | Vertriebsleitung |
| **Mehrfachinstanz-/Volumenrabatt** | 10–15 % | ab 2. Instanz bzw. Staffelgrenze | Vertriebsleitung |
| **Partnerrabatt** | 20 % (Certified), 25 % (Premier), 30 % (OEM/Managed Service) | gültige Zertifizierung/Partnervertrag | Partner-Manager |
| **Referral-Provision** | 10–15 % des Erstjahresumsatzes | registrierte Opportunity, Vertragsabschluss | Partner-Manager |
| **Strategischer Rabatt** | > 15 % auf Listenpreis | Referenzkunde/Leuchtturm, Fallstudie, definierter Gegenwert | Geschäftsführung, schriftlich begründet |

**Regeln:** Keine Rabatte ohne Gegenwert (Laufzeit, Referenz, Fallstudie, Vorauszahlung);
Rabatte werden im Angebot ausgewiesen; Preislisten werden nicht unterlaufen; Partnerrabatte
sind nicht mit Endkundenrabatten kombinierbar (Ausnahmen genehmigungspflichtig).

## 6. Lizenzierung und Vertragsmechanik

- **Lizenzdatei:** signiert (Ed25519/RSA), enthält Kunde, Edition, Instanz-ID, Nutzerstufe,
  Ablaufdatum, Feature-Flags; offline prüfbar; Grace-Periode 30 Tage bei Ablauf/Verlängerung.
- **Aktivierung:** Online (nur Lizenzendpunkt, keine Inhalte) oder Offline per Datei-Upload;
  keine Telemetrie-Pflicht.
- **Metriken:** Aktive Nutzer:innen (Login in 30 Tagen) und indexierte Dokumente werden
  transparent angezeigt; bei Überschreitung wird nicht automatisch gedrosselt, sondern
  Upgrade-Gespräch geführt (Fair-Use-Klausel, Auditrecht).
- **Laufzeit/Kündigung:** Jahresvertrag, Kündigung 3 Monate zum Laufzeitende; Datenexport
  und Exit-Unterstützung sind vertraglich zugesichert.
- **Test-/Entwicklungslizenzen:** kostenlos für Evaluierung, Entwicklung, Schulung;
  nicht für Produktion.
- **Support-SLA:** Standard (Business Hours, Reaktion nach Schweregrad) vs. Premium
  (erweiterte Zeiten, kürzere Reaktionszeiten, benannter Kontakt).

## 7. Validierungsplan

| Methode | Umfang | Fragestellungen | Entscheidungskriterium |
| --- | --- | --- | --- |
| **Preisinterviews** | 5–8 Interviews mit ICP-1/2-Entscheider:innen | Zahlungsbereitschaft je Edition, acceptable/premium/too expensive Preis, bevorzugte Value Metric, Reaktion auf Add-ons | Median-Zahlungsbereitschaft ≥ Listenpreis-Hypothese; < 2× „zu teuer“ |
| **Van-Westendorp-Fragen** | in denselben Interviews | zu billig / günstig / teuer / zu teuer für ein Referenzpaket | Preispunkt zwischen „günstig“ und „teuer“ |
| **Wettbewerbsanker** | Vergleich mit Managed-RAG-SaaS, Enterprise-Suche, Beratungsprojekten | relative Positionierung, Budgetvergleich | Business-Case zeigt Amortisation < 12 Monate |
| **Pilotangebote** | 3–5 konkrete Angebote an Design-Partner | Konversion, Rabattdruck, Einwände | ≥ 2 Annahmen ohne > 20 % Rabatt |
| **Partnerinterviews** | 2–3 Zielpartner | Marge, Endkundenpreis, OEM-Modell | ≥ 1 Partner unterzeichnet Partnervertrag |
| **Win/Loss-Analyse** | nach ersten 5 Entscheidungen | Preis-/Feature-/Vertrauensgründe | Preisanpassung nur mit Evidenz |

**Entscheidungsregel:** Preise werden erst nach mindestens 5 Interviews und 2 Pilotangeboten
finalisiert; Änderungen werden versioniert und mit Partnern kommuniziert.

## 8. Kosten- und Margenüberlegungen

- **COGS Self-Hosting:** gering (Support, Updates, Zertifizierung, Entwicklung); hohe
  Bruttomarge möglich, aber Supportaufwand darf nicht unterschätzt werden.
- **Supportkosten:** Erfahrungswerte aus Piloten (Tickets/Instanz/Monat) fließen in
  Preisstufen und Premium-Support ein.
- **Managed Service:** Infrastruktur-/Betriebskosten (EU-Cloud, Personal, Monitoring,
  Backups) müssen in Betriebspauschale + Verbrauch gedeckt sein; Zielmarge definieren.
- **Förderung:** Google-Credits und F&E-Fördermittel senken Entwicklungs-/Testkosten, nicht
  die Produktpreise; keine Quersubventionierung von Dauerbetrieb.

## 9. Offene Punkte

| Punkt | Beschreibung | Klärung |
| --- | --- | --- |
| Endgültige Preisliste | Nach Interviews/Pilotangeboten | H8.3-Validierung |
| Nutzerstufen-Grenzen | Aktive Nutzer vs. Dokumente – welche Metrik dominiert? | Interviews |
| OEM-Modell | Pauschale vs. Umsatzbeteiligung, White-Label-Umfang | Partnerinterviews |
| Managed-Service-Preise | Nur bei eigenem/Partner-Betriebsangebot | H8.3/H8.5 |
| Währung/Internationalisierung | EUR-Fokus DACH, später weitere Märkte | Jahr 2 |

## 10. Verwandte Dokumente

- [Editions & Packaging](../produktarchitektur/05-editions-und-packaging.md)
- [Partnerprogramm](./02-partnerprogramm.md)
- [Open-Core-Community & DX](./01-open-core-community.md)
- [Risiken & Annahmen](../projektueberblick/05-risiken-und-annahmen.md)
- [H8 – GTM & Skalierung](../roadmap/09-h8-gtm-und-skalierung.md)
