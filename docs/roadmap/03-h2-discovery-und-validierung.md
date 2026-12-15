---
title: "H2 – Discovery & Validierung"
sidebar_label: "H2 · Discovery & Validierung"
sidebar_position: 3
slug: /roadmap/h2-discovery-und-validierung
description: Sub-Level-Roadmap für H2 – Kundeninterviews, Konnektor-Inventar, Evaluationsframework und Pilotplan.
---

# H2 – Discovery & Validierung

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 0 – Fundierung |
| **Zeitfenster** | Wochen 1–8 |
| **Abhängigkeiten** | H1 (Doku- und Strategiebasis) |
| **Status** | Abgeschlossen (Dokumentations-PR H2) |
| **PR-Titel** | `docs(h2): Discovery- und Validierungsartefakte` |

## Ziel

H2 reduziert die größten Unsicherheiten vor der Produktentwicklung: Wer hat das Problem wirklich,
welche Quellen müssen zuerst angebunden werden, wie wird Qualität objektiv gemessen und wie
sieht ein realistischer Pilot aus? Die Ergebnisse sind **Entscheidungsvorlagen** – sie ersetzen
keine echten Kundeninterviews, sondern definieren, wie diese durchgeführt und ausgewertet werden.

## Exit-Kriterien

- Mindestens 12 leitfadengestützte Interviews mit Vertreter:innen der drei ICPs sind geführt und
  nach dem Scoring-Modell ausgewertet.
- Die Konnektor-Matrix priorisiert Quellen für MVP, Enterprise-Phase und „später/nicht“ –
  inklusive ACL-, Delta- und API-Risiken.
- Das Evaluationsframework definiert Datensätze, Metriken, Schwellenwerte und einen
  reproduzierbaren Harness.
- Ein Pilotierungsplan beschreibt Ablauf, Rollen, Datenschutz, Erfolgskriterien und Abbruchkriterien
  für 6–8 Wochen Pilot.
- Gate G0 kann mit den Ergebnissen entschieden werden.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H2.1** | Kundeninterviews & Problemvalidierung | Interviewleitfaden, Hypothesen, Scoring, Synthese-Template | 12+ Interviews geplant; Leitfaden vermeidet Lösungs-Pitching; Datenschutzregeln definiert. | 4 PT | Abgeschlossen |
| **H2.2** | Quellen- & Konnektor-Inventar für den DACH-Markt | Konnektor-Matrix mit Priorisierung, ACL-/Delta-Fähigkeiten und Risiken | Jeder Konnektor hat Priorität (MVP/V1/Später), Aufwandsschätzung und offene API-Fragen. | 4 PT | Abgeschlossen |
| **H2.3** | Evaluations- & Benchmark-Framework | Metrikdefinition, Goldset-Struktur, Harness-Design, Report-Template | Retrieval, Antworttreue, Zitationen, ACL-Leaks, Latenz und Kosten sind messbar definiert. | 4 PT | Abgeschlossen |
| **H2.4** | Pilotierungs- & Validierungsplan | Pilot-Steckbrief, Phasenplan, Rollen, Datenschutz, Erfolgs-/Abbruchkriterien | Ein 6–8-Wochen-Pilot ist ohne weitere Konzeptarbeit startfähig. | 3 PT | Abgeschlossen |

## H2.1 – Kundeninterviews & Problemvalidierung

**Ziel:** Prüfen, ob der identifizierte Rechercheaufwand in den Zielsegmenten schmerzhaft genug
für Zahlungsbereitschaft und Change-Bereitschaft ist – und welche Quellen, Rollen und
Bedenken in der Praxis dominieren.

**Vorgehen:**

1. **Hypothesen vorab festhalten** (in `docs/validierung/01-kundeninterviews.md`): Problem,
   Datenzugriff, Berechtigungen, Zahlungsbereitschaft, Self-Hosting-Präferenz.
2. **Rekrutierung:** 4–5 Interviews je ICP, gezielt auch kritische Stimmen (z. B.
   Datenschutz, IT-Betrieb), keine ausschließlich affine Wunschkunden.
3. **Probleminterview (45 min):** Vergangene konkrete Suchsituationen, aktuelle Workarounds,
   gescheiterte Lösungen, Entscheidungswege, Budgetverantwortung. Keine Produktdemo, kein
   Pitch in den ersten 35 Minuten.
4. **Auswertung:** Kodierung nach Problemhäufigkeit, Schwere, Zahlungsbereitschaft und
   Datenreife; wörtliche Zitate (anonymisiert) als Evidenz.
5. **Entscheidung:** Go/No-Go für ICP-Fokus, Anpassung der Positionierung oder Pivot-Hypothese.

**Lieferobjekte:** [Kundeninterviews & Problemvalidierung](../validierung/01-kundeninterviews.md)
(`docs/validierung/01-kundeninterviews.md`).

**Akzeptanzkriterien:**

- [x] Hypothesen und Abbruchkriterien sind vor der ersten Interviewwelle festgelegt.
- [x] Der Leitfaden enthält keine Suggestivfragen zur Lösung.
- [x] Einwilligung, Anonymisierung und Aufbewahrung von Notizen sind geregelt.
- [x] Ein Scoring-Modell macht Priorisierung zwischen Segmenten nachvollziehbar.

**Abhängigkeiten/Risiken:** Zugang zu Interviewpartner:innen (≥ 12) ist der kritische Pfad.
Risiko: Freundliche Antworten ohne Kaufabsicht → durch konkrete Budgetfragen und die Bitte um
Pilot-LOI (H2.4) adressiert.

## H2.2 – Quellen- & Konnektor-Inventar für den DACH-Markt

**Ziel:** Die Quellenlandschaft der Zielkunden erfassen und eine belastbare Reihenfolge für
Konnektoren festlegen – orientiert an Kundennutzen, Machbarkeit, Berechtigungstiefe und
Differenzierungspotenzial.

**Vorgehen:**

1. **Quellen sammeln:** pro Interview und Marktbeobachtung Quellsysteme, Protokolle, Versionen
   und Berechtigungsmodelle erfassen.
2. **Bewerten:** Nutzen (Häufigkeit × Schmerz), technische Machbarkeit, ACL-Fähigkeit,
   Delta-Fähigkeit, Wartungsaufwand und Lizenzrisiko.
3. **Priorisieren:** MoSCoW-ähnliche Einordnung in MVP (H5), V1/Enterprise (H6) und Später.
4. **Offene Fragen dokumentieren:** API-Zugang, Testinstanzen, Zertifizierungen, Rate-Limits,
   Datenschutzbesonderheiten.

**Lieferobjekt:** [Konnektor-Matrix](../validierung/02-konnektor-matrix.md)
(`docs/validierung/02-konnektor-matrix.md`).

**Akzeptanzkriterien:**

- [x] Jeder priorisierte Konnektor nennt Protokoll/API, Auth, Delta-Fähigkeit, ACL-Quelle,
      Priorität, Aufwandsklasse und offene Risiken.
- [x] MVP-Auswahl ist auf maximal vier Quellentypen begrenzt.
- [x] Enterprise-Konnektoren (DocuWare, DATEV, SAP) sind mit Annahmen und Prüfaufträgen belegt.
- [x] Die Matrix ist mit H5/H6 und dem technischen Konnektor-Konzept abgeglichen.

**Abhängigkeiten/Risiken:** DocuWare- und SAP-API-Details sind im Projektbriefing nicht
abschließend spezifiziert und müssen in Spikes (H6.1) geprüft werden. SMB-ACLs erfordern
eine saubere Auflösung von SIDs zu Benutzern/Gruppen über AD/Entra ID (H6.2).

## H2.3 – Evaluations- & Benchmark-Framework

**Ziel:** Qualität objektiv, reproduzierbar und vergleichbar messen – über Retrieval, Antwort,
Berechtigungen, Latenz und Kosten hinweg. Hersteller-Claims wie „95 % Genauigkeit“ werden durch
ein eigenes, offenes Testverfahren ersetzt.

**Vorgehen:**

1. **Evaluationsdimensionen definieren:** Komponenten- (Parser/Chunker), Retrieval-, Antwort-,
   Berechtigungs- und Betriebsmetriken.
2. **Goldsets aufbauen:** mehrsprachige Fragen (DE/EN, Perspektive FR), verschiedene Fragetypen
   (Faktensuche, Multi-Hop, strukturiert, unbeanntwortbar) und ACL-Szenarien.
3. **Harness spezifizieren:** versionierte Testfälle, isolierte Testmandanten, reproduzierbare
   Läufe, maschinenlesbare Reports.
4. **Schwellenwerte und Gates festlegen:** Mindestwerte für MVP (G1) und Enterprise (G2),
   harte Abbruchkriterien (z. B. ACL-Leak > 0).
5. **LLM-as-Judge kalibrieren:** Richtermodell gegen menschliche Bewertung prüfen, Grenzen
   dokumentieren, keine ausschließliche Automatisierung.

**Lieferobjekt:** [Evaluations- & Benchmark-Framework](../validierung/03-evaluationsframework.md)
(`docs/validierung/03-evaluationsframework.md`).

**Akzeptanzkriterien:**

- [x] Jede Metrik hat Definition, Formel/Berechnungslogik, Zielwert und Erhebungsmethode.
- [x] ACL-Leak-Tests sind ein hartes Gate (Zielwert exakt null).
- [x] Fragetypen, Sprachabdeckung und Datenherkunft der Goldsets sind beschrieben.
- [x] Ein Report-Template macht Ergebnisse zwischen Versionen und Konfigurationen vergleichbar.
- [x] Die Grenzen von LLM-as-Judge und Vendor-Benchmarks sind dokumentiert.

**Abhängigkeiten/Risiken:** Goldsets benötigen freigegebene oder synthetische Daten; echte
Kundendaten dürfen nur mit Einwilligung und in isolierter Umgebung verwendet werden. Gefahr
der Überanpassung an kleine Testsets → getrennte Dev-/Holdout-Sets und regelmäßige Rotation.

## H2.4 – Pilotierungs- & Validierungsplan

**Ziel:** Einen standardisierten 6–8-Wochen-Pilot definieren, mit dem Design-Partner die
Plattform an realen Quellen testen, Qualität belegen und eine fundierte Go/No-Go-Entscheidung
für Enterprise-Funktionen treffen.

**Vorgehen:**

1. **Pilot-Steckbrief:** ein Fachbereich, 1–2 Quellen, 10–25 Nutzer, klar abgegrenzter
   Dokumentenumfang (z. B. 1.000–5.000 Dokumente), definierte Fragen.
2. **Phasenplan:** Setup & Freigaben → Ingestion → Evaluation & Tuning → Nutzertest →
   Abschlussbericht mit Go/No-Go.
3. **Rollen & Verantwortlichkeiten:** Kundensponsor, Projektleitung, IT/Admin, Datenschutz,
   Product Owner, Solution Engineer.
4. **Datenschutz & Verträge:** Pilotvereinbarung, AVV, TOMs, Einwilligungen, ggf. DSFA-Check,
   Löschkonzept nach Pilotende.
5. **Erfolgs- und Abbruchkriterien:** messbar, an das Evaluationsframework (H2.3) gekoppelt.

**Lieferobjekt:** [Pilotierungs- & Validierungsplan](../validierung/04-pilotierungsplan.md)
(`docs/validierung/04-pilotierungsplan.md`).

**Akzeptanzkriterien:**

- [x] Ein Pilot ist mit dem Dokument ohne weitere Konzeptarbeit startfähig.
- [x] Erfolgskriterien verweisen auf konkrete Metriken und Schwellenwerte aus H2.3.
- [x] Datenschutz-, Vertrags- und Löschthemen sind vor Beginn geklärt.
- [x] Ein Abbruch-/Nachsteuerungsprozess ist definiert.

**Abhängigkeiten/Risiken:** Der Pilot hängt von H5 (MVP) und der Verfügbarkeit einer Testumgebung
beim Kunden ab. Risiko: Zu breiter Scope im Pilot → Begrenzung auf zwei Quellen und einen
Fachbereich; Erweiterungen erst nach Gate G1.

## Exit-Kriterien H2

| Kriterium | Nachweis | Status |
| --- | --- | --- |
| 12+ Interviews vorbereitet und auswertbar | Interviewleitfaden, Scoring, Synthese-Template in H2.1 | [x] |
| Konnektor-Priorisierung abgestimmt | Konnektor-Matrix in H2.2 | [x] |
| Evaluationsframework mit Schwellenwerten | H2.3-Dokument inkl. Gate-Definitionen | [x] |
| Startfähiger Pilotplan | H2.4-Dokument inkl. Rollen, Datenschutz, Erfolgskriterien | [x] |
| Gate-G0-Entscheidungsvorlage | Synthese + Architektur-/Scope-Beschluss in H3/H4 | [ ] (G0 nach H4) |

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H1 – Fundament, Strategie & Positionierung](./02-h1-fundament-und-strategie.md)
- [Interviewleitfaden](../validierung/01-kundeninterviews.md)
- [Konnektor-Matrix](../validierung/02-konnektor-matrix.md)
- [Evaluationsframework](../validierung/03-evaluationsframework.md)
- [Pilotierungsplan](../validierung/04-pilotierungsplan.md)
- [Projektüberblick](../intro.md)
- [Risiken & Annahmen](../projektueberblick/05-risiken-und-annahmen.md)
