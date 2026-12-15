---
title: High-Level-Roadmap
sidebar_label: High-Level-Roadmap
sidebar_position: 1
slug: /roadmap/high-level-roadmap
description: Acht Initiativen (H1–H8), Phasen, Meilensteine, Abhängigkeiten und Exit-Kriterien der Modular AI Platform.
---

# High-Level-Roadmap

Die Roadmap beschreibt, wie aus dem Zielbild der Modular AI Platform ein belastbares,
souveränes Produkt entsteht. Sie ist in **acht High-Level-Initiativen (H1–H8)** gegliedert.
Jede Initiative hat eine eigene **Sub-Level-Roadmap** mit konkreten Sub-Tasks (z. B. H4.3),
Lieferobjekten, Akzeptanzkriterien und Abhängigkeiten.

**Planungshorizont:** 12 Monate ab Projektstart (Annahme: Q1 2027). Die Zeitfenster sind
relative Wochenangaben, damit die Roadmap unabhängig vom tatsächlichen Starttermin lesbar bleibt.
**Prinzip:** Jeder Sub-Task ist genau ein Commit; jede High-Level-Initiative wird in einem eigenen
Pull Request umgesetzt und per Merge-Commit integriert (siehe
[Doku-Standards](../mitarbeit/01-doku-standards.md)).

## Phasen und Leitlinien

| Phase | Zeitfenster | Initiativen | Fokus | Entscheidungsgate |
| --- | --- | --- | --- | --- |
| **Phase 0 – Fundierung** | Wochen 1–8 | H1, H2, H3, H4 | Strategie, Validierung, Produkt- und Technikarchitektur | Gate G0: Scope, Architektur und Pilotfähigkeit bestätigt |
| **Phase 1 – MVP** | Wochen 5–20 | H5 (begleitend H7.1/H7.2) | Ende-zu-Ende lauffähiger „Sovereign Core“ | Gate G1: MVP-Demo erfüllt Qualitäts- und ACL-Kriterien |
| **Phase 2 – Enterprise-Reife** | Wochen 17–32 | H6, H7 | DACH-Konnektoren, ACL-Sync, Mandanten, Compliance, Betrieb | Gate G2: Enterprise-Pilot erfolgreich, Audit-/Security-Nachweise vorhanden |
| **Phase 3 – Markt & Skalierung** | Wochen 25–48 | H8 (begleitend H7.5) | Open-Core-Community, Partner, Pricing, Förderung, Launch | Gate G3: zahlende Kunden/Partner und belastbarer Betrieb |

**Leitlinien für die Umsetzung:**

- **Vertikale Scheiben:** Jede Phase liefert einen nutzbaren Durchstich statt isolierter
  Einzelkomponenten.
- **ACL-first und Evaluation-first:** Berechtigungsprüfung und Qualitätsmessung sind keine
  Nacharbeiten, sondern Bestandteil des ersten Durchstichs.
- **Docs-as-Code:** Architektur, Roadmap und Entscheidungen werden gemeinsam mit dem Code
  versioniert; jede Definition of Done enthält den Doku-Beitrag.
- **Open-Core von Beginn an:** Der offene Kern und die kommerziellen Grenzen werden in H3.4
  geklärt, bevor Code veröffentlicht wird.
- **Förderung als Beschleuniger, nicht als Fundament:** Google-Credits und EU-Fördermittel
  ergänzen Eigenmittel und Umsatz (siehe [Förderstrategie](../projektueberblick/04-foerderstrategie-google.md)).

## Übersicht der High-Level-Initiativen

| ID | Initiative | Phase | Zeitfenster | Abhängigkeiten | Wichtigste Ergebnisse | Sub-Roadmap |
| --- | --- | --- | --- | --- | --- | --- |
| **H1** | Fundament, Strategie & Positionierung | 0 | W1–4 | – | Docusaurus-Doku, Projektüberblick, Markt-/Förderanalyse, Roadmap, Doku-Standards | [H1](./02-h1-fundament-und-strategie.md) |
| **H2** | Discovery & Validierung | 0 | W1–8 | H1 | Validierte ICPs, priorisierte Konnektor-Matrix, Evaluationsframework, Pilotplan | [H2](./03-h2-discovery-und-validierung.md) |
| **H3** | Produktarchitektur & UX-Konzept | 0 | W3–8 | H1, H2 (laufend) | Modulkarte, Rollen-/Rechtekonzept, User Journeys, Editions, NFRs | [H3](./04-h3-produktarchitektur-und-ux.md) |
| **H4** | Technische Architektur & ADRs | 0 | W3–8 | H1, H2, H3 | System- und Komponentenarchitektur, Datenmodell, APIs, ADRs, Security-Konzept | [H4](./05-h4-technische-architektur.md) |
| **H5** | MVP – Sovereign Core | 1 | W5–20 | H2, H3, H4 | Lauffähiger End-to-End-Stack mit Baseline-Konnektoren, Hybrid-Index, Gateway und Compose-Deployment | [H5](./06-h5-mvp-core-plattform.md) |
| **H6** | Enterprise-Konnektoren & Governance | 2 | W17–32 | H5, H2.2 | DocuWare-/DATEV-/SAP-Anbindung, AD-/Entra-ACL-Sync, Mandanten, Audit, Text-to-SQL | [H6](./07-h6-enterprise-und-governance.md) |
| **H7** | Self-Hosting, Betrieb & Compliance | 2–3 | W9–36 | H4, H5 | Referenztopologien, SRE-Runbooks, DSGVO-Paket, Pen-Test, Backup/DR | [H7](./08-h7-betrieb-und-compliance.md) |
| **H8** | Go-to-Market, Förderung & Skalierung | 3 | W13–48 | H2, H5, H6 | Open-Core-Community, Partnerprogramm, Pricing, Google-/EU-Förderung, Launch | [H8](./09-h8-gtm-und-skalierung.md) |

## Abhängigkeiten

```mermaid
flowchart LR
    H1["H1 Fundament & Strategie"] --> H2["H2 Discovery & Validierung"]
    H1 --> H3["H3 Produktarchitektur & UX"]
    H1 --> H4["H4 Technische Architektur"]
    H2 --> H3
    H3 --> H4
    H2 --> H5["H5 MVP – Sovereign Core"]
    H3 --> H5
    H4 --> H5
    H5 --> H6["H6 Enterprise & Governance"]
    H4 --> H7["H7 Betrieb & Compliance"]
    H5 --> H7
    H2 --> H8["H8 GTM, Förderung & Skalierung"]
    H5 --> H8
    H6 --> H8
    H7 --> H8
```

**Lesart:** H1 schafft die gemeinsame Sprache und Dokumentationsbasis. H2 validiert Bedarf und
Datenquellen parallel zur Architektur (H3/H4). H5 liefert den ersten Durchstich. H6 und H7 machen
ihn enterprise- und betriebsfähig. H8 skaliert erst, wenn ein belastbarer MVP und Pilotnachweise
existieren.

## Meilensteine

| Meilenstein | Zeitpunkt | Definition of Done | Verantwortlich |
| --- | --- | --- | --- |
| **M0 – Strategie- & Doku-Baseline** | Ende W4 | H1 abgeschlossen; Website/Doku baut fehlerfrei; Förder-Checkliste und Marktbild stehen. | Gründungsteam |
| **M1 – Validierter Scope** | Ende W8 | Mind. 12 Kundeninterviews, 3 Design-Partner-Kandidaten, priorisierte Konnektor-Matrix, Evaluations-Baseline, Architektur-Gate G0. | Produkt + Technik |
| **M2 – MVP-Demo** | Ende W20 | 3 Quellen angebunden, 1.000+ Dokumente indexiert, zitierte Antworten, ACL-Tests grün, Compose-Deployment, Gate G1. | Technik |
| **M3 – Enterprise-Pilot** | Ende W32 | DocuWare- und AD-/Entra-ACL-Sync im Pilot, Mandanten/Audit, DSGVO-Paket, Pen-Test ohne kritische Findings, Gate G2. | Technik + Compliance |
| **M4 – Marktreife & Förderung** | Ende W48 | Open-Core-Release, Preis-/Partnermodell, zahlende Piloten, Google-Anträge eingereicht/bewilligt, Gate G3. | Gründungsteam + GTM |

## Qualitätsgates

| Gate | Prüffragen | Abbruch-/Nachsteuerungskriterien |
| --- | --- | --- |
| **G0 – Architektur & Scope** | Ist der MVP-Scope eindeutig? Sind ACL-Konzept, Index-Topologie und Betriebsmodell entschieden? Sind die kritischen Annahmen validiert? | Mehr als zwei offene Kern-ADRs oder fehlende Design-Partner → Scope verkleinern. |
| **G1 – MVP** | Funktioniert der Durchstich von Quelle zu zitierter Antwort? Werden ACLs erzwungen? Sind Qualitäts- und Latenzschwellen erreicht? | ACL-Leak oder fehlende Zitationen → kein Weiterrollout; Nachbesserung vor H6. |
| **G2 – Enterprise** | Sind DACH-Konnektoren, Mandanten, Audit, AVV/TOMs und Security-Nachweise belastbar? | Kritische Pen-Test-Findings oder offene Rechtsfragen → Launch verschieben. |
| **G3 – Markt** | Gibt es zahlende Kunden/Partner, einen belastbaren Betrieb und eine realistische Finanzierung? | Keine Konversion nach 3 Piloten → Positionierung/Preis überprüfen. |

## Statusmodell und Pflege

Jede Sub-Roadmap führt pro Sub-Task den Status:

| Status | Bedeutung |
| --- | --- |
| `Geplant` | Spezifiziert, aber noch nicht begonnen. |
| `In Arbeit` | Commit/PR existiert, Umsetzung läuft. |
| `Abgeschlossen` | Lieferobjekt erstellt, Akzeptanzkriterien erfüllt, PR gemergt. |
| `Verschoben` | Bewusst aus dem Zeitfenster genommen, Begründung im PR/Issue. |
| `Gestrichen` | Entfällt; Begründung und Auswirkung auf Abhängigkeiten dokumentiert. |

**Änderungsprozess:** Roadmap-Änderungen (neue Initiativen, verschobene Meilensteine, geänderte
Abhängigkeiten) erfolgen über einen Pull Request gegen `main`. Jede Änderung nennt Auswirkungen
auf Budget, Förderung und andere Initiativen. Der Roadmap-Review findet monatlich statt;
Statusaktualisierungen werden im jeweiligen Sub-Roadmap-Dokument vorgenommen. Die
Traceability zwischen High-Level-Item, Sub-Task, Commit und PR wird im
[Mitarbeitsleitfaden](../mitarbeit/01-doku-standards.md) beschrieben.

## Verwandte Dokumente

- [Projektübersicht](../intro.md)
- [Förderstrategie Google](../projektueberblick/04-foerderstrategie-google.md)
- [Risiken & Annahmen](../projektueberblick/05-risiken-und-annahmen.md)
- [Doku-Standards & Mitarbeitsleitfaden](../mitarbeit/01-doku-standards.md)
