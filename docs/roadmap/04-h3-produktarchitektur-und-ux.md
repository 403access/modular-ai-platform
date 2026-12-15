---
title: "H3 – Produktarchitektur & UX-Konzept"
sidebar_label: "H3 · Produktarchitektur & UX"
sidebar_position: 4
slug: /roadmap/h3-produktarchitektur-und-ux
description: Sub-Level-Roadmap für H3 – Produktarchitektur, Rollen, User Journeys, Editions und NFRs.
---

# H3 – Produktarchitektur & UX-Konzept

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 0 – Fundierung |
| **Zeitfenster** | Wochen 3–8 |
| **Abhängigkeiten** | H1, H2 (laufend) |
| **Status** | Abgeschlossen (Dokumentations-PR H3) |
| **PR-Titel** | `docs(h3): Produktarchitektur und UX-Konzept` |

## Ziel

H3 übersetzt das Zielbild in eine konkrete Produktstruktur: Welche Module und Fähigkeiten hat
die Plattform, wer darf was, wie erleben Admins, Builder und Anwender die Kernabläufe, welche
Editions und welches Open-Core-Modell finanzieren das Vorhaben, und welche nicht-funktionalen
Anforderungen muss das Produkt erfüllen?

## Exit-Kriterien

- Produktarchitektur und Module sind als Fähigkeitslandkarte dokumentiert und von der
  technischen Architektur (H4) abgegrenzt.
- Rollen-, Mandanten- und Berechtigungskonzept definiert ACL-Vererbung, Rollen und Audit.
- Fünf Kern-User-Journeys sind mit Schritten, UX-Anforderungen und Erfolgsmetriken beschrieben.
- Open-Core-/Editions-Modell trennt Community, Enterprise und Partner klar.
- NFRs enthalten messbare Qualitätsziele und sind mit dem Evaluationsframework (H2.3) verzahnt.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H3.1** | Produktarchitektur, Module & Fähigkeitslandkarte | Produktarchitektur, Module/Fähigkeiten, Control-Plane-/Data-Plane-Schnitt | Jedes Modul hat Zweck, Kernfähigkeiten, MVP-/Enterprise-Umfang und Abhängigkeiten. | 3 PT | Abgeschlossen |
| **H3.2** | Rollen-, Mandanten- & Berechtigungskonzept | Rollenmatrix, ACL-Fluss, Mandantenisolation, Audit-Ereignisse | Jede Rolle hat klare Rechte; ACL-Erzwingung ist als Fail-Closed-Prinzip beschrieben. | 3 PT | Abgeschlossen |
| **H3.3** | Kern-User-Journeys & Builder-UX | Fünf Journeys mit Schritten, UX-Anforderungen und Metriken | Jede Journey ist ohne Architekturvorwissen nachvollziehbar und testbar. | 3 PT | Abgeschlossen |
| **H3.4** | Editions-, Open-Core- & Packaging-Modell | Community/Enterprise/Partner-Umfang, Lizenz- und Preishypothesen | Grenze zwischen offenem Kern und kommerziellen Funktionen ist begründet. | 2 PT | Abgeschlossen |
| **H3.5** | Nicht-funktionale Anforderungen & Produktqualität | NFR-Katalog mit Zielwerten, Prüfmethode und Gates | Jede NFR ist messbar oder eindeutig prüfbar; Gates sind G0–G3 zugeordnet. | 3 PT | Abgeschlossen |

## H3.1 – Produktarchitektur, Module & Fähigkeitslandkarte

**Ziel:** Eine gemeinsame Produktstruktur schaffen, die erklärt, aus welchen Bausteinen die
Plattform besteht, wie sie zusammenspielen und was davon in welcher Edition enthalten ist.

**Umfang:**

- Produktarchitektur mit vier Kernschichten (Konnektoren & Ingestion, Indexierungs-Pipeline,
  KI-Gateway & Governance, Deployment & Self-Hosting) und Querschnittsmodulen (Identity/Policy,
  Studio, Evaluation/Observability, Fleet Management).
- Trennung von **Control Plane** (Konfiguration, Katalog, Policies, Studio) und **Data Plane**
  (Ingestion-Worker, Index, Retrieval, Gateway-Aufrufe).
- Modulkatalog M1–M10 mit Fähigkeiten, MVP-/Enterprise-Umfang, Abhängigkeiten und
  produktspezifischen Designregeln.
- Kernkonzepte und Vokabular: Workspace/Mandant, Quelle, Konnektor, Pipeline-Spezifikation,
  Indexprofil, Query-Profil, Modell-Policy, Zitat, Evaluationssuite.

**Lieferobjekte:** [Produktarchitektur](../produktarchitektur/01-produktarchitektur.md),
[Module & Fähigkeiten](../produktarchitektur/02-module-und-faehigkeiten.md).

**Akzeptanzkriterien:**

- [x] Die vier Schichten aus dem Projektbriefing sind vollständig abgebildet.
- [x] Control Plane und Data Plane sind klar getrennt und ihre Kommunikationswege benannt.
- [x] Jedes Modul hat einen eindeutigen Zweck und eine Abgrenzung zu Nachbarmodulen.
- [x] MVP- und Enterprise-Fähigkeiten sind je Modul unterscheidbar.

**Abhängigkeiten/Risiken:** Die Modulgrenzen werden in H4 in konkrete Komponenten und APIs
übersetzt. Risiko: Zu breite Moduldefinition im MVP → Fähigkeitsmatrix priorisiert bewusst.

## H3.2 – Rollen-, Mandanten- & Berechtigungskonzept

**Ziel:** Rechtssichere und benutzerfreundliche Zugriffskontrolle: klare Rollen für Admins und
Builder, strikte Mandantentrennung und eine fail-closed ACL-Erzwingung im Retrieval.

**Umfang:**

- Leitprinzipien: Least Privilege, Deny by Default, Funktionstrennung, Mandantenisolation,
  Nachvollziehbarkeit.
- Rollenmodell mit acht Rollen und Berechtigungsmatrix über alle Produktmodule.
- Mandantenmodell für Single-Tenant- (MVP) und Multi-Tenant-Deployments (Enterprise).
- ACL-Pipeline: Principals, Gruppenauflösung, Vererbung, Indexfelder, Query-Durchsetzung,
  Fail-Closed-Verhalten und Löschpropagation.
- Audit-Ereignisse, Aufbewahrung und Break-Glass-Zugriff.

**Lieferobjekt:** [Rollen, Mandanten & Berechtigungen](../produktarchitektur/03-rollen-und-berechtigungen.md).

**Akzeptanzkriterien:**

- [x] Jede Rolle hat einen klaren Zweck und eine nachvollziehbare Rechteabgrenzung.
- [x] ACL-Erzwingung ist als serverseitige Pflichtbedingung beschrieben (kein Client-Opt-in).
- [x] Fehlende oder veraltete ACL-Informationen führen zum Ausblenden (Fail-Closed).
- [x] Mandantenisolation ist auf Daten-, Policy- und Audit-Ebene beschrieben.
- [x] Audit-Ereignisse und Break-Glass sind mit Aufbewahrung und Missbrauchsschutz definiert.

**Abhängigkeiten/Risiken:** ACL-Qualität hängt von der Identitäts- und Gruppenauflösung aus
AD/Entra ID ab (H6.2). Risiko: Gruppenexpansion bei großen Verzeichnissen → inkrementelle
Berechnung und Caching der effektiven Principals; regelmäßige Re-Zertifizierung.

## H3.3 – Kern-User-Journeys & Builder-UX

**Ziel:** Die wichtigsten Abläufe aus Sicht der Nutzer:innen so gestalten, dass sie ohne
Architekturvorwissen verständlich, sicher und schnell zum Erfolg führen – und als
Abnahmeszenarien für den MVP testbar sind.

**Umfang:**

- Fünf Kern-Journeys: Quelle anbinden, Pipeline bauen/veröffentlichen, Frage mit Zitat
  beantworten, Berechtigungsvorfall prüfen, Self-Hosting-Deployment und Upgrade.
- Je Journey: Persona, Ziel, Vorbedingungen, Schrittfolge, UX-Anforderungen, Fehlerfälle
  und Erfolgsmetriken.
- Übergreifende UX-Prinzipien und Informationsarchitektur des Admin Studio.

**Lieferobjekt:** [User Journeys & Builder-UX](../produktarchitektur/04-user-journeys.md).

**Akzeptanzkriterien:**

- [x] Jede Journey beschreibt einen konkreten Ablauf mit sichtbarem Ergebnis.
- [x] Fehlerfälle und sichere Standardwerte (z. B. Test vor Veröffentlichung, Fail-Closed)
      sind enthalten.
- [x] Jede Journey hat messbare Erfolgskriterien für Usability-Tests und Abnahme.
- [x] Die Journeys widersprechen nicht dem Rollen- und Berechtigungskonzept (H3.2).

**Abhängigkeiten/Risiken:** Die Journeys werden in H5 als UI-/API-Abnahmeszenarien
implementiert und in Usability-Tests mit 3–5 Personen validiert. Risiko: Zu viele Optionen im
MVP → Progressive Disclosure und Templates für Einsteiger.

## H3.4 – Editions-, Open-Core- & Packaging-Modell

**Ziel:** Eine klare, faire und wirtschaftlich tragfähige Grenze zwischen offenem Kern und
kommerziellen Angeboten definieren – als Vertrauensbasis für Community, Kunden und Partner.

**Umfang:**

- Open-Core-Philosophie und Lizenzstrategie (Apache-2.0-Kern, kommerzielle Enterprise-Module,
  getrennte Prozesse/Dienste, keine AGPL im Kern).
- Drei Editions: Community, Enterprise, Partner/OEM sowie optionaler Managed Service.
- Preishypothesen und Value Metric für Self-Hosting.
- Packaging-Guardrails (keine künstlichen Kernlimits, keine nachträgliche Entfernung von
  Kernfunktionen, Upgrade ohne Neuindexierung).
- Beitrags-, Marken- und Security-Disclosure-Regeln.

**Lieferobjekt:** [Editions, Open-Core & Packaging](../produktarchitektur/05-editions-und-packaging.md).

**Akzeptanzkriterien:**

- [x] Jede Edition hat eine klare Zielgruppe, einen Umfang und eine Upgrade-Perspektive.
- [x] Die Grenze zwischen Kern und Enterprise ist fachlich begründet, nicht willkürlich.
- [x] Lizenzen und Beitragsmodell (DCO/CLA) sind beschrieben.
- [x] Preishypothesen nennen Value Metric und offene Validierungsfragen.

**Abhängigkeiten/Risiken:** Die finale Lizenzwahl wird in ADR-014 (H4.1) formalisiert und ist
vor dem ersten öffentlichen Release juristisch zu prüfen. Risiko: Open-Core-Kannibalisierung
(R-07) → Enterprise-Wert klar an Organisationsthemen (ACL-Sync, Audit, Support, HA) knüpfen.

## H3.5 – Nicht-funktionale Anforderungen & Produktqualität

**Ziel:** Qualität messbar machen: Sicherheit, Datenschutz, Performance, Verfügbarkeit,
Skalierbarkeit, Betriebbarkeit, Barrierefreiheit, Portabilität und Kosten erhalten konkrete
Zielwerte und Prüfmethoden.

**Umfang:**

- NFR-Katalog in acht Kategorien mit Zielwerten für MVP (G1) und Enterprise (G2), Prüfmethode
  und zugehörigem Gate.
- Priorisierungsregeln bei Zielkonflikten (z. B. Sicherheit vor Latenz).
- Verzahnung mit dem Evaluationsframework (H2.3) und den Betriebs-/Security-Konzepten (H4.7, H7).
- Abnahmekriterien für die Usability- und Barrierefreiheitsprüfung.

**Lieferobjekt:** [Nicht-funktionale Anforderungen & Qualitätsziele](../produktarchitektur/06-nfr-und-qualitaetsziele.md).

**Akzeptanzkriterien:**

- [x] Jede NFR ist mit Zielwert, Prüfmethode und Gate versehen.
- [x] Sicherheits- und ACL-Anforderungen sind harte Gates, keine „Best Effort“-Ziele.
- [x] Zielkonflikte und Prioritäten sind eindeutig geregelt.
- [x] NFRs sind mit H2.3-Metriken und H7-Betriebskonzept konsistent.

**Abhängigkeiten/Risiken:** Zielwerte hängen von Referenzhardware ab und werden nach den ersten
Lasttests (H5.5) kalibriert. Risiko: Zu ehrgeizige Enterprise-Ziele im MVP → klare Trennung
zwischen MVP- und Enterprise-Zielen; keine stillen Absenkungen.

## Exit-Kriterien H3

| Kriterium | Nachweis | Status |
| --- | --- | --- |
| Produktarchitektur und Module M1–M10 | `docs/produktarchitektur/01-…`, `02-…` | [x] |
| Rollen-, Mandanten- und ACL-Konzept | `docs/produktarchitektur/03-rollen-und-berechtigungen.md` | [x] |
| Fünf User Journeys mit Abnahmeszenarien | `docs/produktarchitektur/04-user-journeys.md` | [x] |
| Editions- und Open-Core-Modell | `docs/produktarchitektur/05-editions-und-packaging.md` | [x] |
| NFR-Katalog mit Zielwerten und Gates | `docs/produktarchitektur/06-nfr-und-qualitaetsziele.md` | [x] |
| Verzahnung mit H4 (Technik) | [Systemübersicht](../technische-architektur/01-systemuebersicht.md), [ADRs](../technische-architektur/10-architekturentscheidungen.md) | [x] |

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H2 – Discovery & Validierung](./03-h2-discovery-und-validierung.md)
- [Produktarchitektur](../produktarchitektur/01-produktarchitektur.md)
- [Module & Fähigkeiten](../produktarchitektur/02-module-und-faehigkeiten.md)
- [Rollen, Mandanten & Berechtigungen](../produktarchitektur/03-rollen-und-berechtigungen.md)
- [User Journeys](../produktarchitektur/04-user-journeys.md)
- [Editions & Packaging](../produktarchitektur/05-editions-und-packaging.md)
- [Nicht-funktionale Anforderungen](../produktarchitektur/06-nfr-und-qualitaetsziele.md)
- [Evaluationsframework](../validierung/03-evaluationsframework.md)
- [H4 – Technische Architektur & ADRs](./05-h4-technische-architektur.md)
- [Projektübersicht](../intro.md)
