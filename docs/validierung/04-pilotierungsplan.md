---
title: Pilotierungs- & Validierungsplan
sidebar_label: Pilotierungsplan
sidebar_position: 4
slug: /validierung/pilotierungsplan
description: Standardisierter 6–8-Wochen-Pilot für Design-Partner – Scope, Phasen, Rollen, Datenschutz, Erfolgskriterien und Go/No-Go-Prozess.
---

# Pilotierungs- & Validierungsplan

Dieses Dokument ist das Lieferobjekt von **H2.4**. Es beschreibt einen wiederholbaren
6–8-Wochen-Pilot, mit dem die Modular AI Platform bei einem Design-Partner an realen Quellen
validiert wird.

## 1. Pilot-Steckbrief (Standardvorlage)

| Feld | Standardwert | Anpassbar? |
| --- | --- | --- |
| **Ziel** | Nachweis, dass zitierte, berechtigungskonforme Antworten auf reale Fachfragen schneller und belastbarer sind als die heutige Suche | nein |
| **Fachbereich** | ein klar abgegrenzter Bereich (z. B. Vertriebsinnendienst, Rechtsabteilung, technischer Service) | ja |
| **Quellen** | 1–2 Quellen, z. B. SMB-Freigabe + M365-SharePoint oder DocuWare + SMB | ja |
| **Dokumentenumfang** | 1.000–5.000 Dokumente, priorisiert nach Relevanz; keine vollständige Historisierung | ja |
| **Nutzerkreis** | 10–25 Nutzer:innen mit gemischten Berechtigungen, davon 2–3 Power-User | ja |
| **Testfragen** | 40–80 reale Fragen aus dem Fachbereich, davon 10+ ACL-/Negativfälle | ja |
| **Dauer** | 6 Wochen (kompakt) oder 8 Wochen (mit erweiterter Evaluation) | ja |
| **Umgebung** | Kunden-VM/Kubernetes oder dedizierte EU-Cloud-Testinstanz; keine Produktionsdaten ohne Freigabe | ja |
| **Kern-Team** | Kundensponsor, Projektleitung, IT/Admin, Datenschutz, Product Owner, Solution Engineer | nein |

**Nicht im Pilotumfang:** Unternehmensweiter Rollout, Anbindung von mehr als zwei Quellen,
Schreibzugriff auf Quellsysteme, autonome Agenten, individuelle Sonderentwicklungen ohne
Roadmap-Bezug.

## 2. Rollen und Verantwortlichkeiten (RACI)

| Aufgabe | Kundensponsor | Projektleitung Kunde | IT/Admin Kunde | Datenschutz Kunde | Product Owner | Solution Engineer |
| --- | --- | --- | --- | --- | --- | --- |
| Pilotfreigabe & Budget | A | R | I | C | I | I |
| Quelle & Testdaten bereitstellen | I | A | R | C | I | C |
| Installation & Konfiguration | I | C | R | I | C | A |
| Pipeline-Design & Tuning | I | C | C | I | A | R |
| Evaluation & Testfragen | I | A | I | I | R | C |
| Datenschutz-/AVV-Prüfung | A | C | I | R | I | C |
| Nutzertests & Feedback | I | A | I | I | R | C |
| Abschlussbericht & Go/No-Go | A | R | C | C | R | C |

Legende: **R** = Responsible, **A** = Accountable, **C** = Consulted, **I** = Informed.

## 3. Phasenplan (6-Wochen-Variante)

| Woche | Phase | Aktivitäten | Lieferobjekt | Beteiligte |
| --- | --- | --- | --- | --- |
| **Vor Woche 1** | Vorbereitung | Pilot-Steckbrief, Vertraulichkeits-/Pilotvereinbarung, AVV/TOMs, Umgebungszugang, Testdatenumfang | Unterschriebener Steckbrief, freigegebene Umgebung | Sponsor, Projektleitung, Datenschutz, Product Owner |
| **Woche 1** | Setup | Installation (Compose/Helm), Identity-Anbindung, Quelle 1 anbinden, erste Ingestion | Laufende Instanz, erste indexierte Dokumente, Ingestion-Report | IT, Solution Engineer |
| **Woche 2** | Ingestion & Basistests | Quelle 2 anbinden, ACL-Sync prüfen, Parsing-Stichprobe, erste 20 Testfragen | Ingestion-Abdeckung ≥ 95 % der Ziel Dokumente, ACL-Testbericht | Solution Engineer, IT, Product Owner |
| **Woche 3** | Evaluation & Tuning | Vollständiger Baseline-Lauf (G1-Set), Fehleranalyse, Chunking-/Retrieval-Parameter justieren, erneuter Lauf | Evaluationsreport mit Gate-G1-Werten | Product Owner, Solution Engineer |
| **Woche 4** | Nutzertests | Onboarding der Nutzer:innen, geführte Aufgaben, tägliche Feedbackrunde, Sammlung von Fragen und Reibungspunkten | Nutzerfeedback, aktualisiertes Testfragen-Set | Fachbereich, Product Owner |
| **Woche 5** | Nachvalidierung | Regressionstest mit finaler Konfiguration, Lasttest (parallele Nutzer), Prüfung von Audit-/Logging-Nachweisen | Finaler Evaluationsreport, Betriebs-Checkliste | Solution Engineer, IT |
| **Woche 6** | Abschluss | Abschlussbericht, Go/No-Go-Workshop, Preis-/Rollout-Vorschlag, Löschung/Übergabe der Testdaten | Abschlussbericht, Entscheidung, Folgeplan | Alle |

**8-Wochen-Variante:** zusätzliche Woche für erweiterte Quellen (z. B. DocuWare/AD-ACL-Sync)
und eine Woche Puffer für IT-Freigaben oder Datenaufbereitung.

## 4. Datenschutz, Verträge und Sicherheit

### 4.1 Vor Pilotbeginn zu klären

- [ ] **Pilotvereinbarung** mit Zweck, Umfang, Laufzeit, Kosten, Haftung, Vertraulichkeit und
      Regelung für Ergebnisse/Feedback.
- [ ] **AVV** (falls der Anbieter Daten verarbeitet) bzw. Prüfung, ob der Betrieb ausschließlich
      in der Kundenumgebung erfolgt; TOMs als Anlage.
- [ ] **Rollenklärung:** Verantwortlicher bleibt in der Regel der Kunde; bei Betrieb in der
      Kundeninfrastruktur ist der Anbieter ggf. Wartungsdienstleister.
- [ ] **Rechtsgrundlage und Zweckbindung:** nur die vereinbarten Dokumente und Testfragen;
      keine Zweckänderung, kein Training mit Kundendaten.
- [ ] **DSFA-Vorprüfung (DSFA/DPIA):** Prüfen, ob hohes Risiko vorliegt (z. B. umfangreiche
      Überwachung, sensible Datenkategorien); bei Bedarf DSFA begleiten.
- [ ] **Drittlandtransfer:** Bei externen Modellrouten prüfen, ob Daten EU verlassen; im Zweifel
      rein lokale Modelle oder EU-gehostete Modelle ohne Drittlandtransfer konfigurieren.
- [ ] **Löschkonzept:** Testdaten und Index nach Pilotende löschen; Frist, Verantwortliche und
      Nachweis (Löschprotokoll) festhalten.
- [ ] **Zugriffsmanagement:** Testnutzer:innen mit realitätsnahen, aber minimal nötigen Rechten;
      Admin-Zugänge nur für benannte Personen; MFA, wo verfügbar.

### 4.2 Sicherheitsregeln im Pilot

- Keine Produktionszugänge mit Schreibrechten; Quellen nur lesend anbinden.
- Keine personenbezogenen Daten in Testfragen oder Feedbackdokumenten, sofern nicht ausdrücklich
  freigegeben und geschützt.
- Keine Weitergabe von Zugangsdaten über Tickets/Chat; Secrets nur über den Secret-Store.
- Egress-Regeln: nur explizit freigegebene Ziele (z. B. EU-Modell-Endpunkt); Standard ist
  offline/air-gapped.
- Incident-Kontakt und Eskalationsweg vorab festlegen.

## 5. Testdesign und Fragenkatalog

Die 40–80 Testfragen werden gemeinsam mit dem Fachbereich erstellt und in fünf Kategorien
aufgeteilt:

| Kategorie | Anteil | Beispiel |
| --- | --- | --- |
| Faktensuche | 30 % | „Welche Zahlungsfrist gilt im Vertrag mit Lieferant Y?“ |
| Semantische Fragen | 25 % | „Welche Klauseln regeln den Umgang mit Verzögerungen?“ |
| Multi-Hop / Vergleich | 20 % | „Welche Angebote weichen von den Standardbedingungen ab?“ |
| Strukturiert / Tabellen | 10 % | „Wie hoch ist die Vertragsstrafe in Anlage 2?“ |
| Negativ-/ACL-Fälle | 15 % | Fragen zu Dokumenten, die der Testnutzer nicht sehen darf |

Jede Frage erhält eine Referenzantwort und die erwarteten Quellen (Dokument/Seite). Die
Erwartungshaltung an das System wird vorab dokumentiert, um nachträgliche Zielverschiebung zu
vermeiden.

## 6. Erfolgs- und Abbruchkriterien

### 6.1 Erfolgskriterien (Go)

Der Pilot gilt als erfolgreich, wenn **alle** harten Kriterien und mindestens vier von fünf
weichen Kriterien erfüllt sind:

| Art | Kriterium | Zielwert | Quelle |
| --- | --- | --- | --- |
| Hart | ACL-Leak-Rate | 0 | H2.3 |
| Hart | Citation Precision | ≥ 0,95 | H2.3 |
| Hart | Faithfulness | ≥ 0,90 | H2.3 |
| Hart | Recall@10 | ≥ 0,85 | H2.3 |
| Hart | Ingestion-Abdeckung der Ziel Dokumente | ≥ 95 % | Ingestion-Report |
| Weich | p95-Antwortlatenz | ≤ 8 s | H2.3 |
| Weich | Zeitersparnis bei Testaufgaben gegenüber Baseline (Selbstauskunft) | ≥ 30 % | Nutzertest |
| Weich | Nutzerzufriedenheit („würde ich weiterempfehlen“) | ≥ 70 % positiv | Feedbackbogen |
| Weich | Neue wertvolle Fragen im Testset | ≥ 10 | Fachbereich |
| Weich | Betriebsaufwand für Admin | ≤ 2 PT/Woche | Betriebsprotokoll |

### 6.2 Abbruch- oder Nachsteuerungskriterien (No-Go / Pivot)

- ACL-Leak > 0 oder ein datenschutzrechtlicher Vorfall → sofortiger Stopp, Ursachenanalyse,
  Information der Beteiligten.
- Ingestion-Abdeckung < 80 % nach Woche 3 ohne realistischen Fix → Scope/Quelle anpassen oder
  Pilot abbrechen.
- Recall@10 < 0,70 nach Tuning in Woche 4 → Architektur-/Parser-Review, Pilot ggf. verlängern.
- Kein belastbarer Nutzen für den Fachbereich (Zeitersparnis/Zufriedenheit unter Schwelle)
  → Positionierung oder Zielsegment überdenken.
- Fehlende IT-/Datenschutzfreigabe bis Woche 2 → Start verschieben oder Pilot beenden.

### 6.3 Abschlussbericht

Der Abschlussbericht (max. 6 Seiten) enthält: Steckbrief, tatsächlicher Ablauf, Metriken mit
Vergleich Baseline/Zielwerten, Top-5-Fehlercluster, Nutzerfeedback, Betriebsaufwand, offene
Risiken, Go/No-Go-Empfehlung, Rollout-/Preisvorschlag und Löschbestätigung.

## 7. Nach dem Pilot

| Ergebnis | Nächste Schritte |
| --- | --- |
| **Go** | Enterprise-Angebot, Rollout-Plan, ggf. Erweiterung auf DocuWare/AD-ACL-Sync (H6), Referenzfreigabe (anonymisiert). |
| **Go mit Auflagen** | Nachbesserungspaket mit Frist, begleiteter Second Pilot, erneute Gate-Prüfung. |
| **No-Go** | Abschlussgespräch, dokumentierte Learnings, Löschung, ggf. Empfehlung für Partnerlösung. |

## 8. Akzeptanzkriterien für H2.4

- [x] Pilot-Steckbrief, Phasenplan, Rollen und RACI sind definiert.
- [x] Datenschutz-, Vertrags- und Sicherheitsfragen sind vor Pilotbeginn abhakbar.
- [x] Erfolgs- und Abbruchkriterien sind messbar und mit H2.3 verzahnt.
- [x] Abschlussbericht und Weiterverarbeitung der Ergebnisse sind beschrieben.

## Verwandte Dokumente

- [H2 – Discovery & Validierung](../roadmap/03-h2-discovery-und-validierung.md)
- [Kundeninterviews](./01-kundeninterviews.md)
- [Konnektor-Matrix](./02-konnektor-matrix.md)
- [Evaluationsframework](./03-evaluationsframework.md)
- [Risiken & Annahmen](../projektueberblick/05-risiken-und-annahmen.md)
