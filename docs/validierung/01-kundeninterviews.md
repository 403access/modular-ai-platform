---
title: Kundeninterviews & Problemvalidierung
sidebar_label: Kundeninterviews
sidebar_position: 1
slug: /validierung/kundeninterviews
description: Interviewleitfaden, Hypothesen, Scoring-Modell und Synthese-Template für die Problemvalidierung der Modular AI Platform.
---

# Kundeninterviews & Problemvalidierung

Dieses Dokument ist das Arbeitswerkzeug für Sub-Task **H2.1**. Es enthält Hypothesen,
Auswahlkriterien, den Interviewleitfaden, das Scoring-Modell und das Template für die Synthese.
Ziel ist **Problemvalidierung**, nicht Produktverkauf.

## 1. Zu validierende Hypothesen

| ID | Hypothese | Widerspruch würde bedeuten | Frage(n) im Leitfaden |
| --- | --- | --- | --- |
| V-01 | Fachbereiche verlieren wöchentlich mehrere Stunden mit der Suche in Dokumenten und wissen nicht, wo die aktuellste Version liegt. | Problem ist latent oder bereits durch M365 Copilot gelöst. | Abschnitt C, F |
| V-02 | Die Kombination aus M365, Dateifreigaben und DMS (z. B. DocuWare) ist typisch und wird als Hauptbarriere empfunden. | Einzelquelle reicht; Konnektorbreite ist kein Differenzierer. | Abschnitt C |
| V-03 | Berechtigungsvererbung ist ein Muss-Kriterium für jeden Produktivrollout. | ACL-Sync kann in Phase 2 verschoben werden. | Abschnitt D |
| V-04 | Es gibt Budget oder zumindest eine benannte Entscheidungsroute für eine souveräne Lösung. | Kein zahlender Markt; Fokus auf Partner/OEM prüfen. | Abschnitt E |
| V-05 | Self-Hosting oder EU-Cloud ist ein echtes Ausschlusskriterium für US-SaaS. | Souveränität ist „nice to have“; Preis/Features dominieren. | Abschnitt D, E |
| V-06 | Ein 6–8-Wochen-Pilot mit zwei Quellen ist realistisch und entscheidungsfähig. | Verkaufszyklen und IT-Freigaben dauern zu lange; Partnervertrieb nötig. | Abschnitt F, G |

## 2. Auswahl der Interviewpartner:innen

**Zielgruppe:** 12–15 Interviews, mindestens 4 je ICP:

- **ICP 1 – DACH-Mittelstand:** IT-Leiter:in, Fachbereichsleitung (z. B. Vertrieb, Recht,
  Finanzen, Projektabwicklung), Anwender:in mit täglicher Dokumentensuche.
- **ICP 2 – Reguliertes Enterprise / öffentliche Hand:** IT-Architekt:in, Datenschutzbeauftragte:r,
  Informationssicherheitsbeauftragte:r, Fachbereich.
- **ICP 3 – Partner:** Geschäftsführung/Consultant einer IT-Beratung mit Kundenprojekten in
  DMS, M365 oder Data & AI.

**Ausschluss:** Personen ausschließlich aus dem eigenen Netzwerk mit gleicher Meinung; reine
Technik-Enthusiasten ohne Budgetbezug; Anbieter von Konkurrenzprodukten (Interessenkonflikt).

**Einladungstext (Kurzfassung):**

> Wir sprechen mit IT- und Fachverantwortlichen darüber, wie Dokumente und Wissen heute
> gefunden und genutzt werden – besonders bei getrennten Systemen wie Microsoft 365,
> Dateifreigaben und DMS. Kein Verkauf, keine Demo: 45 Minuten Erfahrungsaustausch, anonymisiert.

## 3. Interviewleitfaden (45 Minuten)

### A. Einstieg & Einwilligung (3 min)

- Rolle, Branche, Unternehmensgröße, grobe IT-Landschaft.
- Einwilligung zur anonymisierten Protokollierung; Hinweis auf keine Weitergabe personenbezogener
  Daten; Aufnahme nur mit Zustimmung, sonst Notizen.

### B. Kontext & aktuelle Suche (7 min)

1. Wo liegen Ihre wichtigsten Arbeitsunterlagen heute? (M365, Laufwerke, DMS, E-Mail, Fachsysteme)
2. Wie viele Quellen müssen Sie typischerweise durchsuchen, um eine Frage zu beantworten?
3. Welche Werkzeuge nutzen Sie heute dafür? Was funktioniert daran gut, was nicht?

### C. Konkrete Probleme & Auswirkungen (12 min)

4. Erzählen Sie von einer konkreten Situation in den letzten zwei Wochen, in der Sie ein
   Dokument oder eine Information nicht gefunden haben. Was war die Aufgabe?
5. Was haben Sie stattdessen getan? Wie lange hat es gedauert? Wer war beteiligt?
6. Welche Art von Fragen ist am schwierigsten: exakte Nummern/Beträge, semantische Zusammenhänge,
   Tabellen, mehrere Dokumente kombinieren, veraltete Versionen erkennen?
7. Was passiert, wenn jemand ein Dokument nicht findet oder die falsche Version nutzt?

### D. Berechtigungen, Datenschutz & Souveränität (8 min)

8. Wie werden Zugriffe heute geregelt (AD-Gruppen, M365-Berechtigungen, DMS-Rollen)?
9. Was müsste ein System leisten, damit Sie ihm Zugriff auf diese Daten für eine Suche geben?
10. Welche Rolle spielen EU-Datenhaltung, Self-Hosting oder die Vermeidung von US-Anbietern
    bei Entscheidungen? Gibt es konkrete Vorgaben oder Präzedenzfälle?

### E. Entscheidung & Budget (7 min)

11. Wer wäre an einer Entscheidung für eine solche Lösung beteiligt? Wer müsste zustimmen?
12. Gibt es ein Budget oder eine Haushaltslinie für Wissenssuche/KI in den nächsten 12 Monaten?
13. Welche Alternativen würden Sie vergleichen (z. B. Copilot, DMS-Erweiterung, Eigenentwicklung,
    Beratung)? Was müsste ein Anbieter zeigen, um zu gewinnen?

### F. Pilotvorstellungen (5 min)

14. Wenn es eine 6–8-wöchige Pilotmöglichkeit gäbe: Welcher Fachbereich und welche zwei
    Quellen wären ideal? Wer müsste intern mitwirken?
15. Welche drei Kriterien müsste der Pilot erfüllen, damit Sie weitermachen?

### G. Abschluss (3 min)

16. Wen sollten wir unbedingt noch sprechen?
17. Dürfen wir Ihnen die anonymisierte Synthese und ggf. eine Pilot-Skizze senden?

## 4. Scoring-Modell

Jedes Interview wird auf fünf Dimensionen von 0–3 bewertet. Die Summe (max. 15) priorisiert
Segmente und Design-Partner.

| Dimension | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| **Problemschwere** | kein konkretes Beispiel | seltenes Ärgernis | regelmäßiger Zeitverlust | blockiert Arbeit, finanzielle/Compliance-Folgen |
| **Datenreife** | keine digitalen Quellen | eine Quelle, schlechte Struktur | 2–3 Quellen, Export möglich | mehrere Quellen, APIs/Standardprotokolle vorhanden |
| **Berechtigungsbedarf** | keine sensiblen Daten | einfache Rollen | Gruppenrechte, teils sensibel | strenge, dokumentbezogene Rechte, Auditpflicht |
| **Souveränitätsdruck** | egal | Präferenz für EU | interne Vorgabe | gesetzlich/vertraglich zwingend, US-Anbieter ausgeschlossen |
| **Kauf-/Pilotfähigkeit** | kein Budget, kein Prozess | Budget unklar, Prozess lang | Budgetlinie oder Sponsor vorhanden | konkreter Pilotauftrag in ≤ 8 Wochen möglich |

**Auswertung:** Segment-Score = Durchschnitt der Interviews; Design-Partner-Kandidaten sind
Interviews mit ≥ 11 Punkten und einem konkreten Pilotinteresse. Zusätzlich werden qualitative
Muster (Top-3-Schmerzpunkte, genannte Alternativen, Einwände) kodiert.

## 5. Einwilligung und Datenschutz

- **Einwilligungstext:** Zweck (Produktvalidierung), Freiwilligkeit, Widerrufsrecht,
  Speicherdauer (anonymisierte Notizen max. 24 Monate; Rohnotizen mit Personenbezug nach
  Synthese löschen), keine Weitergabe an Dritte.
- **Protokollierung:** Keine vertraulichen Dokumentinhalte, keine personenbezogenen
  Endkundendaten, keine Gehalts- oder Personalinformationen. Namen werden durch Rollencodes
  ersetzt (z. B. „ICP1-IT-01“).
- **Datenablage:** Nur in einem dafür freigegebenen internen Ordner mit Zugriffsbeschränkung;
  keine Uploads in externe KI-Dienste.
- **Rechtsgrundlage:** Einwilligung (Art. 6 Abs. 1 lit. a DSGVO) für Aufnahme/Notizen;
  berechtigtes Interesse für aggregierte, anonyme Auswertung – im Einzelfall durch Rechtsprüfung
  zu bestätigen.
- **Zitate:** Vor Veröffentlichung (Website/Pitch) Freigabe einholen oder vollständig
  anonymisieren und paraphrasieren.

## 6. Synthese-Template

Nach Abschluss der Interviewwelle (Ziel: 12+) wird eine Synthese von maximal 4 Seiten erstellt:

```markdown
# Discovery-Synthese (Datum, Anzahl Interviews je ICP)

## 1. Kernerkenntnisse (Top 5)
- Erkenntnis … (Evidenz: ICP1-IT-02, ICP2-DS-01; Häufigkeit n=…)

## 2. Segment-Scores
| Segment | n | Ø Problemschwere | Ø Datenreife | Ø Kauf-/Pilotfähigkeit | Gesamt | Empfehlung |
| --- | --- | --- | --- | --- | --- | --- |
| ICP 1 | | | | | | |
| ICP 2 | | | | | | |
| ICP 3 | | | | | | |

## 3. Häufigste Quellen & Schmerzpunkte
…

## 4. Einwände und Widerlegungen
| Einwand | Häufigkeit | Antwort/Test im Pilot |
| --- | --- | --- |

## 5. Design-Partner-Kandidaten
| Code | Segment | Score | Quellen | Nächster Schritt |
| --- | --- | --- | --- | --- |

## 6. Entscheidungen für H3/H4/H5
- Scope-Anpassung: …
- Positionierungsanpassung: …

## 7. Offene Fragen für die nächste Welle
…
```

## 7. Akzeptanzkriterien für H2.1

- [x] Hypothesen, Leitfaden, Scoring und Einwilligungstext sind vor der ersten Welle festgelegt.
- [x] Der Leitfaden enthält offene Fragen und vermeidet Produkt-Pitching vor Abschnitt F.
- [x] Das Scoring ist so definiert, dass zwei Personen unabhängig zu ähnlichen Ergebnissen kommen.
- [x] Synthese-Template und Entscheidungsregeln für Gate G0 sind festgelegt.

## Verwandte Dokumente

- [H2 – Discovery & Validierung](../roadmap/03-h2-discovery-und-validierung.md)
- [Konnektor-Matrix](./02-konnektor-matrix.md)
- [Evaluationsframework](./03-evaluationsframework.md)
- [Pilotierungsplan](./04-pilotierungsplan.md)
