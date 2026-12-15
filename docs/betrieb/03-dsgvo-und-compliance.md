---
title: DSGVO-, AVV- & Compliance-Paket
sidebar_label: DSGVO & Compliance
sidebar_position: 3
slug: /betrieb/dsgvo-und-compliance
description: Rollen, AVV-Bausteine, TOMs, Subprozessoren, Drittlandtransfer/TIA, DSFA-Prüfung, Betroffenenrechte, EU-AI-Act-Einordnung und Nachweiskalender der Modular AI Platform.
---

# DSGVO-, AVV- & Compliance-Paket

Dieses Dokument ist das Lieferobjekt von **H7.3**. Es ist die fachliche Grundlage für
Datenschutz-, Rechts- und Einkaufsprüfungen. **Es ist keine Rechtsberatung.** Die endgültige
rechtliche Bewertung und Vertragsgestaltung erfolgen durch qualifizierte Rechtsberatung unter
Berücksichtigung des konkreten Kundenfalls.

## 1. Rollen- und Datenlandkarte

| Betriebskonstellation | Verantwortlicher (Art. 4 Nr. 7) | Auftragsverarbeiter (Art. 28) | Drittlandbezug |
| --- | --- | --- | --- |
| **On-Premises / Kunden-Cloud (Self-Hosting)** | Kunde | Keiner durch bloßen Betrieb; bei Wartungszugriff ggf. Wartungsvertrag mit AVV | Nein, außer durch externe Modellrouten oder Support-Zugriff |
| **Managed Service durch Anbieter/Partner (EU-Cloud)** | Kunde | Betreiber | Nein bei EU-Region; Prüfung bei Subprozessoren |
| **Externe Modellroute (EU-gehostet)** | Kunde | Modellanbieter ggf. eigener Verantwortlicher/Auftragsverarbeiter | Nein bei EU-Verarbeitung, aber US-Mutterkonzern → TIA/CLOUD-Act-Risiko prüfen |
| **Externe Modellroute (Nicht-EU)** | Kunde | Modellanbieter | Ja; nur mit ausdrücklicher Freigabe, SCC/TIA und PII-Schutz; Standard-Policy verbietet dies |

### Verarbeitungszwecke und Datenkategorien

| Zweck | Datenkategorien | Betroffene | Rechtsgrundlage (beim Kunden) |
| --- | --- | --- | --- |
| Indexierung und Suche in Quellsystemen | Dokumentinhalte (ggf. personenbezogen, Geschäftsgeheimnisse, besondere Kategorien), Metadaten, ACLs | Mitarbeitende, Kunden, Lieferanten, Dritte je Dokument | Art. 6 Abs. 1 lit. b/f DSGVO bzw. bereichsspezifische Grundlage; Art. 9 nur mit eigener Grundlage |
| Beantwortung von Fragen mit Quellen | Query, Kontext-Chunks, Antwort, Zitate, Nutzungsmetadaten | Nutzer:in, in Dokumenten genannte Personen | wie oben; Zweckbindung |
| Modellaufrufe (lokal/EU) | Prompt/Texte, Embeddings, Antworten | je nach Inhalt | wie oben; bei externer Route zusätzlich Policy-Freigabe |
| Betrieb, Sicherheit, Audit | Logs, Traces (metadatenbasiert), Audit-Events, Query-Metadaten | Nutzer:in, Admins | Art. 6 Abs. 1 lit. f (Sicherheit/Nachweis) bzw. rechtliche Pflichten |
| Feedback | Bewertung, optional Kommentar | Nutzer:in | Einwilligung/berechtigtes Interesse, konfigurierbar |

**Datenminimierung:** Es werden nur konfigurierte Quellen/Formate verarbeitet; Telemetrie ist
standardmäßig lokal und opt-in; Query-Logs enthalten keine Rohinhalte; Debug-Traces sind
redigiert und kurzlebig.

## 2. AVV-/DPA-Bausteine (Art. 28 DSGVO)

Ein AVV mit Kunden (Managed Service) bzw. mit Wartungszugriff enthält mindestens:

| Baustein | Inhalt (Muster) |
| --- | --- |
| **Vertragsparteien/Rollen** | Verantwortlicher (Kunde), Auftragsverarbeiter (Betreiber), ggf. Unterauftragsverhältnisse |
| **Gegenstand/Dauer** | Plattformbetrieb, Support/Wartung; Laufzeit entsprechend Hauptvertrag |
| **Art und Zweck** | Indexierung, Suche, LLM-gestützte Beantwortung, Betrieb, Sicherheit |
| **Datenarten/betroffene Personen** | gemäß Datenlandkarte; besondere Kategorien nur nach gesonderter Weisung/Freigabe |
| **Weisungsbindung** | Verarbeitung nur auf dokumentierte Weisung; Weisungsform (Textform), Weisungskatalog |
| **Vertraulichkeit** | Verpflichtung der eingesetzten Personen; Need-to-know |
| **Technische/organisatorische Maßnahmen** | TOMs als Anlage (Abschnitt 3) |
| **Unterauftragsverhältnisse** | Genehmigung (allgemein/spezifisch), Liste, Änderungsbenachrichtigung, Widerspruchsrecht, Haftung |
| **Unterstützung des Verantwortlichen** | Betroffenenrechte, DSFA, Meldepflichten, Sicherheitsvorfälle |
| **Meldung von Verletzungen** | unverzüglich, Unterstützung der 72-Stunden-Frist |
| **Löschung/Rückgabe** | nach Vertragsende, Nachweis, Backup-Fristen |
| **Kontrollrechte** | Audits/Inspektionen, ggf. Nachweise/Zertifizierungen, Vorankündigung |
| **Drittlandtransfer** | nur mit Freigabe und geeigneten Garantien (SCC, TIA) |
| **Haftung/Regress** | nach Hauptvertrag und Art. 82 DSGVO |

**Weisungskatalog (Auszug):** indexierte Quellen und Berechtigungen, Modellrouten-Policy,
Retention-Einstellungen, Support-Zugriffe (Break-Glass), Löschungen.

## 3. TOMs-Matrix (Art. 32 DSGVO)

| Kategorie | Maßnahmen der Modular AI Platform |
| --- | --- |
| **Zutrittskontrolle** | On-Prem im Verantwortungsbereich des Kunden; bei Managed Service Rechenzentrums-/Cloud-Anbietersicherung, Zutrittsprotokolle, Besucherausweise |
| **Zugangskontrolle** | OIDC-Login, MFA über IdP empfohlen/erzwingbar, starke Passwortregeln für Bootstrap-Admin, Session-Revoke, kurze Token-Lebensdauer |
| **Zugriffskontrolle** | RBAC (Least Privilege), serverseitige ACL-Enforcement, Fail-Closed, Mandanten-RLS, Break-Glass nur zeitlich begrenzt und auditiert |
| **Weitergabekontrolle** | TLS 1.2+ überall, Egress-Allowlist, Default Deny für externe Modellrouten, Presidio-Pseudonymisierung, keine Telemetrie nach außen ohne Opt-in |
| **Eingabekontrolle** | Audit-Trail (append-only, Hash-Kette), Query-Logs ohne Rohinhalte, Versionierung von Pipelines/Policies, Änderungsprotokollierung |
| **Auftragskontrolle** | Weisungsbindung, dokumentierte Konfiguration, AVV, Subprozessoren-Liste, Schulung/Verpflichtung, Trennung der Rollen |
| **Verfügbarkeitskontrolle** | Backups (verschlüsselt, getrennt), Restore-Tests, HA-Optionen (Helm), Monitoring/Alarme, Notfall-/DR-Runbooks, Patchmanagement |
| **Trennungskontrolle** | Mandanten-ID in allen Datenpfaden, PostgreSQL-RLS, getrennte Index-Namespaces/Caches/Objektspeicher-Prefixe, physische Trennung bei Bedarf (Single-Tenant) |
| **Pseudonymisierung/Verschlüsselung** | Verschlüsselung at rest (Storage/DB/Backups), TLS, PII-Pseudonymisierung vor externen Aufrufen, Re-Hydration nur lokal und kurzlebig |
| **Organisatorische Maßnahmen** | Rollen/Verantwortlichkeiten, Sicherheitsrichtlinien, Incident-Prozess, Schulung, Löschkonzept, regelmäßige Tests/Übungen |

## 4. Subprozessoren (Vorlage)

| Subprozessor | Zweck | Standort/Region | Datenschutzgrundlage | Status |
| --- | --- | --- | --- | --- |
| *Hosting-/Infrastruktur-Anbieter (nur Managed Service)* | Betrieb der Plattform | EU-Region (z. B. Frankfurt) | AVV mit Anbieter | [ ] bestätigt |
| *Identity-Provider (beim Kunden)* | Anmeldung | Kundenumgebung/EU | Verantwortlichkeit Kunde | [ ] |
| *Externer Modellanbieter (nur bei aktivierter Route)* | LLM/Embedding-Verarbeitung | EU-Region oder Drittland | AVV/DPA + SCC/TIA je nach Route | [ ] nur per Policy |
| *E-Mail-/Benachrichtigungsdienst (optional)* | Alarme/Statusmeldungen | EU | AVV | [ ] |
| *Support-/Ticketing-Dienst (optional)* | Fehleranalyse | EU | AVV + Zugriffsbeschränkung | [ ] |

**Regeln:** Keine Subprozessoren ohne dokumentierte Freigabe; Änderungen werden mindestens
30 Tage vorher angekündigt (Widerspruchsrecht); im Self-Hosting-Betrieb entfallen die meisten
Subprozessoren, weil der Kunde die Infrastruktur kontrolliert.

## 5. Drittlandtransfers und TIA-Checkliste

**Entscheidungsbaum:**

1. Liegen Verarbeitung und Speicherung ausschließlich in der EU/im EWR oder on-premises?
   → Kein Drittlandtransfer; dokumentieren.
2. Wird eine externe Modellroute mit EU-Region genutzt, aber der Anbieter unterliegt US-Recht
   (CLOUD Act)? → Als Risiko dokumentieren, TIA durchführen, ggf. lokale Route erzwingen.
3. Wird eine Nicht-EU-Route genutzt? → Standardmäßig **nicht erlaubt**; nur mit ausdrücklicher
   Freigabe, SCCs, Transfer Impact Assessment und PII-Schutz; im Zweifel Ablehnung.

**TIA-Checkliste (Kurzform):**

- [ ] Welche Daten (Kategorien, Sensibilität, Umfang) werden übertragen?
- [ ] An welchen Empfänger, in welches Land, zu welchem Zweck?
- [ ] Welche Übermittlungsinstrumente (Angemessenheitsbeschluss, SCCs, BCRs) greifen?
- [ ] Bestehen gesetzliche Zugriffsrechte von Behörden (z. B. CLOUD Act, FISA) und wie
      wahrscheinlich ist ein Zugriff?
- [ ] Welche zusätzlichen technischen Maßnahmen schützen (Ende-zu-Ende-Verschlüsselung,
      Pseudonymisierung, Schlüsselhoheit beim Kunden, Minimierung)?
- [ ] Sind ergänzende vertragliche Zusicherungen (ZDR, No-Training, Transparenzberichte)
      vorhanden?
- [ ] Ergebnis: Risiko akzeptabel / mit Maßnahmen akzeptabel / nicht akzeptabel; Freigabe
      durch Datenschutz/Recht dokumentiert.

## 6. DSFA-Prüfung (Art. 35 DSGVO)

**Screening-Fragen für den Kunden:**

- [ ] Werden besondere Kategorien personenbezogener Daten (Art. 9) umfangreich verarbeitet?
- [ ] Werden Daten schutzbedürftiger Personen verarbeitet?
- [ ] Erfolgt eine umfangreiche systematische Überwachung?
- [ ] Werden Daten mit anderen Datenquellen in einer Weise zusammengeführt, die hohes Risiko
      erwarten lässt?
- [ ] Werden automatisierte Entscheidungen/Profiling getroffen?
- [ ] Ist die Verarbeitung für Betroffene schwer zu durchschauen (z. B. KI-generierte
      Antworten ohne Quellen)?

**Bei ≥ 2 Ja-Antworten** ist eine DSFA wahrscheinlich. Die Plattform liefert Bausteine:
Datenflussbeschreibung, TOMs, Funktionsbeschreibung der KI-Antwortgenerierung, Protokollierungs-
und Löschkonzept; die DSFA-Verantwortung bleibt beim Kunden.

## 7. Betroffenenrechte, Löschung und Meldeprozess

### 7.1 Betroffenenrechte

| Recht | Umsetzung |
| --- | --- |
| Auskunft (Art. 15) | Export von Metadaten/Audit-Einträgen zu einer Person durch Admin/Auditor; Suchfunktion nach Principal |
| Berichtigung (Art. 16) | Korrektur in der Quelle + Re-Sync; Korrektur von Rollen-/Profildaten im IdP |
| Löschung (Art. 17) | Dokument-/Quelllöschung mit Index-/Cache-Invalidierung; Löschprotokoll; Backup-Bereinigung nach Frist |
| Einschränkung (Art. 18) | Quelle/Dokument deaktivieren (`enabled=false`/Tombstone), Zugriff sperren |
| Datenportabilität (Art. 20) | Export von Specs, Metadaten, ggf. Chunks in offenen Formaten (Enterprise) |
| Widerspruch (Art. 21) | Konfigurierbare Verarbeitung/Zwecke; Eskalation an Verantwortlichen |

### 7.2 Löschkonzept

- **Quelllöschung:** Tombstone + Index-Delete + Cache-Invalidierung innerhalb des Freshness-Ziels.
- **Workspace-Löschung:** sofortige Sperrung, Löschung der operativen Daten innerhalb von
  30 Tagen, Bereinigung der Backups nach Ablauf der Backup-Aufbewahrung (Nachweis).
- **Aufbewahrungsfristen:** Query-Logs 90 Tage, Debug-Traces 7 Tage, Audit 12 Monate
  (konfigurierbar; gesetzliche Pflichten gehen vor), Backups 14–30 Tage – jeweils mit
  automatischem Retention-Job und Report.

### 7.3 Verletzung personenbezogener Daten (Art. 33/34)

1. Erkennen und Eindämmen (Runbook RB-08).
2. Bewertung: Art, Umfang, betroffene Daten/Personen, Risiko; Dokumentation im Verletzungs-
   register (Art. 33 Abs. 5).
3. Unterstützung des Verantwortlichen bei der Meldung an die Aufsichtsbehörde binnen 72 h
   (sofern erforderlich) und bei der Benachrichtigung Betroffener (Art. 34).
4. Nachbereitung: Ursachenanalyse, Maßnahmen, Nachweis.

## 8. EU-AI-Act-Einordnung

| Aspekt | Einordnung / Maßnahme |
| --- | --- |
| **Risikoklasse der Plattform** | Infrastruktur-/Integrationsplattform; typische interne Wissenssuche = minimales Risiko. Kein eigenes GPAI-Modell. |
| **Transparenz (Art. 50)** | Kennzeichnung KI-generierter Antworten, Quellenangaben, Feedback-Kanal, Hinweis auf Grenzen |
| **Menschliche Aufsicht** | Quellenprüfung durch Nutzer:in; optionaler `strict`/`extractive`-Modus; keine autonomen Entscheidungen |
| **Hochrisiko-Nutzung durch Kunden** | Anhang-III-Zwecke (z. B. Bewerbung, Bildung, Kredit, kritische Infrastruktur) können erweiterte Pflichten auslösen; Kunde bleibt für Konformitätsbewertung verantwortlich; Plattform liefert Logging, Dokumentation, Datenqualitäts-/Evaluationsnachweise |
| **Externe GPAI-Modelle** | Anbieter verantwortlich für Modellpflichten; Plattform dokumentiert Route, Version und Datenflüsse |
| **Dokumentation** | Technische Beschreibung, Evaluationsreports, Änderungshistorie, Vorfallsprotokolle als Nachweise |

## 9. Nachweiskalender (Auszug)

| Nachweis | Intervall | Verantwortlich |
| --- | --- | --- |
| Restore-Test | vor G1, danach quartalsweise (Enterprise) | Betrieb |
| Pen-Test / Red-Team | vor G2, danach jährlich oder bei wesentlichen Änderungen | Security |
| Schwachstellen-Scan / Patch-Report | kontinuierlich, Report monatlich | Technik |
| Review Subprozessoren/AVV | jährlich und bei Änderungen | Recht/Datenschutz |
| TIA bei neuen externen Routen | vor Aktivierung | Datenschutz/Recht |
| DSFA-Screening beim Kunden | vor Produktivstart | Kunde |
| Lösch-/Retention-Report | monatlich | Betrieb |
| Incident-/Game-Day-Übung | halbjährlich | Betrieb |
| Schulung/Awareness | jährlich | Organisation |
| Audit-Log-Integritätsprüfung | quartalsweise | Auditor |

## 10. Offene Punkte (Rechtsprüfung)

- Endgültige AVV-/TOMs-Fassung und Subprozessoren-Liste für Managed-Service-Szenarien.
- TIA-Vorlage und Bewertung konkreter externer Modellrouten (inkl. US-Mutterkonzerne mit
  EU-Region).
- AI-Act-Einordnung für konkrete Kundenanwendungsfälle (Hochrisiko-Screening).
- Zertifizierungen (z. B. ISO 27001, C5) erst bei Enterprise-Bedarf entscheiden.
- Marken-/Lizenzrechtliche Prüfung von ADR-014 (Apache-2.0/Enterprise-Module).

## 11. Verwandte Dokumente

- [Sicherheit & DSGVO](../technische-architektur/08-sicherheit-und-dsgvo.md)
- [SRE & Runbooks](./02-sre-und-runbooks.md)
- [Security-Hardening](./04-security-hardening.md)
- [Backup & DR](./05-backup-und-dr.md)
- [Rollen, Mandanten & Berechtigungen](../produktarchitektur/03-rollen-und-berechtigungen.md)
- [H7 – Betrieb & Compliance](../roadmap/08-h7-betrieb-und-compliance.md)
