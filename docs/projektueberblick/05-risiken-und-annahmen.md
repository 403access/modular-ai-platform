---
title: Risiken, Annahmen & offene Entscheidungen
sidebar_label: Risiken & Annahmen
sidebar_position: 5
slug: /projektueberblick/risiken-und-annahmen
description: Zentrale Annahmen, Risikoregister und offene Produktentscheidungen für die Modular AI Platform.
---

# Risiken, Annahmen & offene Entscheidungen

Dieses Dokument hält die wichtigsten Annahmen fest, auf denen die Roadmap basiert. Annahmen
werden in den jeweiligen Sub-Tasks validiert; Risiken werden im Roadmap-Review monatlich
überprüft.

## Zentrale Annahmen

| ID | Annahme | Validierung | Auswirkung bei Irrtum |
| --- | --- | --- | --- |
| A-01 | DACH-Unternehmen mit M365, SMB und DocuWare haben einen ausreichend schmerzhaften Rechercheaufwand und Zahlungsbereitschaft für eine souveräne Lösung. | H2.1 Kundeninterviews, H2.4 Piloten | Produktfokus und Preisgestaltung müssen angepasst werden. |
| A-02 | DocuWare und Active Directory/Entra ID lassen sich mit vertretbarem Aufwand über öffentliche APIs bzw. Standardprotokolle anbinden. | H2.2 Konnektor-Inventar, H6.1/H6.2 | Enterprise-Konnektoren werden teurer oder benötigen Partnerzugang. |
| A-03 | Hybrid-Retrieval mit Reranking und Metadatenfiltern erreicht auf realen DACH-Dokumenten eine messbar bessere Qualität als reine Vektorsuche. | H2.3 Evaluationsframework, H5.4/H6.5 | Architektur und Aufwand für Enrichment/Reranking müssen überdacht werden. |
| A-04 | Ein offener Kern plus kommerzielle Enterprise-Edition ist für Kunden und Investoren attraktiv. | H2.1, H8.3 | Lizenz- und Packaging-Modell anpassen. |
| A-05 | Self-Hosting mit Compose/Helm ist für die Zielgruppe operativ beherrschbar. | H2.4 Piloten, H7.1–H7.2 | Managed-Service-Angebot und Deployment-Automatisierung ausbauen. |
| A-06 | Google for Startups bietet vor allem Credits und Mentoring, keine direkten Barzuschüsse; europäische Programme können F&E-Personalkosten ergänzen. | H1.4, H8.4, H8.5 | Förderplanung und Finanzierungslücke neu bewerten. |
| A-07 | Kleine Teams können mit einem fokussierten MVP (3 Quellen, ein Indexprofil) einen belastbaren Nachweis liefern. | H5, H2.4 | Scope reduzieren oder Zeitplan verlängern. |

## Risikoregister

Bewertung: Eintrittswahrscheinlichkeit (W) und Auswirkung (A) jeweils von 1 (niedrig) bis 5 (hoch);
Risikowert = W × A. Schwellenwerte: ≥ 15 kritisch, 8–14 hoch, 4–7 mittel, ≤ 3 niedrig.

| ID | Risiko | Kategorie | W | A | Wert | Gegenmaßnahmen | Frühwarnindikator |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-01 | **ACL-Leak:** Nutzer erhalten Inhalte, für die sie keine Berechtigung haben. | Sicherheit / Compliance | 3 | 5 | 15 | ACL als Pflichtfilter im Retrieval-Kern; negative Tests in CI; Pentest; Fail-Closed bei fehlenden ACL-Daten. | Erste Testfälle mit gemischten Rechten; Kundenfeedback zu Berechtigungsmodell. |
| R-02 | **Scope Creep:** MVP umfasst zu viele Konnektoren, Formate und Funktionen. | Projekt | 4 | 4 | 16 | Feste MVP-Auswahl in H5; Änderungen nur über Roadmap-PR; wöchentliches Scope-Review. | Neue Muss-Anforderungen ohne Streichung anderer Features. |
| R-03 | **Konnektor-Komplexität:** DMS-/ERP-APIs, SMB-ACLs oder M365-Delta verhalten sich anders als erwartet. | Technik | 4 | 4 | 16 | Frühzeitige Spikes in H2/H6; Connector-SDK mit Contract-Tests; Fallback auf manuelle ACL-Zuordnung. | Spike dauert > 2 Wochen oder API-Doku fehlt. |
| R-04 | **Retrieval-Qualität:** Antworten sind unvollständig oder halluziniert. | Produkt / Qualität | 3 | 4 | 12 | Hybrid-Retrieval, Reranking, Citation-Pflicht, Verweigerungsmodus, kontinuierliche Evaluation. | Recall@10 oder Citation-Precision unter Schwellenwert in Evaluationsläufen. |
| R-05 | **Kostenkontrolle:** Embedding- und LLM-Kosten laufen aus dem Ruder. | Finanzen / Betrieb | 3 | 3 | 9 | Budgets und Rate-Limits im Gateway, Embedding-/Query-Cache, Batch-Ingestion, Kosten-Dashboards pro Mandant. | Kosten pro 1.000 Dokumente oder pro Query über Planwert. |
| R-06 | **Förderung:** Google-Programm oder europäische Förderung wird abgelehnt bzw. deckt keine Personalausgaben. | Finanzen | 3 | 3 | 9 | Mehrgleisige Förderstrategie (H1.4, H8.4, H8.5), realistische Finanzplanung ohne Förderannahme. | Fristen verpasst oder Rückfragen zu Produktreife/Website. |
| R-07 | **Open-Core-Kannibalisierung:** Kunden nutzen nur die Community-Edition. | Geschäftsmodell | 3 | 3 | 9 | Klare Grenze zwischen Kern und Enterprise-Wert (ACL-Sync, DACH-Konnektoren, Audit, Support); Partnerprogramm. | Konversionsrate von Pilot zu Enterprise. |
| R-08 | **Lizenzrisiken:** AGPL-/Copyleft-Komponenten kontaminieren den offenen Kern. | Recht | 3 | 4 | 12 | License-Gate in CI; AGPL-Tools nur als optionale, getrennte Dienste; Herstellerfreigaben dokumentieren. | Neue Abhängigkeit ohne Lizenzprüfung. |
| R-09 | **Sicherheitsvorfälle:** Prompt Injection, SSRF über Crawler, kompromittierte Images. | Sicherheit | 3 | 5 | 15 | Sandboxing, Egress-Policy, Read-only-Tokens, Signierung/SBOM, Dependency-Scanning, Incident-Runbook. | Schwachstellenfunde, ungewöhnliche Egress-Verbindungen. |
| R-10 | **Schlüsselpersonen:** Wissen über Architektur und Kunden hängt an wenigen Personen. | Organisation | 3 | 3 | 9 | Dokumentation als Teil jeder Definition of Done, Code-Reviews, ADRs, Pairing. | Bus-Faktor 1 in kritischen Modulen. |
| R-11 | **Compliance-Verzögerung:** AVV, DSFA oder TIA blockieren Pilot/Launch. | Recht / Vertrieb | 3 | 4 | 12 | Compliance-Paket früh in H7.3; standardisierte AVV/TOMs; Datenschutz in Piloten ab Tag 1. | Offene Rechtsfragen > 4 Wochen vor Go-live. |
| R-12 | **Vendor-API-Brüche:** Änderungen bei M365, DocuWare oder Modellanbietern brechen Konnektoren. | Technik / Lieferanten | 3 | 3 | 9 | Abstraktionsschichten, Contract-Tests, Monitoring, dokumentierte Fallback-Modelle, Versionierung. | Wiederholte API-Fehler oder Deprecation-Hinweise. |
| R-13 | **Marktpositionierung:** US-Anbieter bringen ähnliche Self-Hosting-Angebote oder senken Preise. | Wettbewerb | 3 | 3 | 9 | Fokus auf DACH-Konnektoren, Berechtigungstiefe, Offenheit und Förder-/Souveränitätsargument; schnelle Pilotnachweise. | Neue Konkurrenten mit DACH-DMS-Fokus oder Preissenkungen. |

## Offene Entscheidungen

| ID | Entscheidung | Optionen | Benötigt bis | Status |
| --- | --- | --- | --- | --- |
| D-01 | Primärer Stack für Backend und Connectoren | Bun/TypeScript-Monorepo (entschieden) vs. Python/FastAPI + Worker | Ende H4 | Entschieden in ADR-016 (ersetzt ADR-002) |
| D-02 | Standard-Vektorindex im MVP | pgvector (einfach) vs. Qdrant (skalierbarer, hybrid-stark) | Ende H4 | Vorschlag: pgvector als Pflicht, Qdrant als empfohlenes Profil (ADR-005) |
| D-03 | Lizenzmodell des offenen Kerns | Apache-2.0 (empfohlen) vs. MIT vs. BUSL | Ende H3/H4 | Vorschlag in ADR-014 |
| D-04 | Erstes DMS für Enterprise-Konnektor | DocuWare (empfohlen) vs. DATEV vs. SAP | Ende H2.2 | Interview- und API-Prüfung |
| D-05 | Ob und wann ein Managed-Service angeboten wird | nur Partnerbetrieb vs. eigener EU-Cloud-Service | Ende H8 | Geschäftsmodellvalidierung |

## Verwandte Dokumente

- [Projektüberblick](../intro.md)
- [Förderstrategie Google](./04-foerderstrategie-google.md)
- [Architekturentscheidungen](../technische-architektur/10-architekturentscheidungen.md)
- [High-Level-Roadmap](../roadmap/01-high-level-roadmap.md)
