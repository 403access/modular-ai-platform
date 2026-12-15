---
title: Problem, Vision & Leitprinzipien
sidebar_label: Problem & Vision
sidebar_position: 1
slug: /projektueberblick/problem-und-vision
description: Ausgangslage, Problemstellung, Vision, Mission und Leitprinzipien der Modular AI Platform.
---

# Problem, Vision & Leitprinzipien

## Ausgangslage

Die Nachfrage nach LLM-gestützten Wissensassistenten im Unternehmen ist groß, die
Erfolgsquote vieler RAG-Projekte (Retrieval-Augmented Generation) bleibt jedoch hinter den
Erwartungen zurück. In DACH-Projekten scheitern Vorhaben selten an der Qualität eines einzelnen
Modells. Sie scheitern daran, dass

- relevante Daten in heterogenen Quellsystemen liegen und nicht sauber erschlossen werden,
- Berechtigungen nicht mitwandern und Datenschutzbedenken den Rollout stoppen,
- Suchqualität durch reine Vektorsuche bei Zahlen, Eigennamen, Filtern und mehrsprachigen
  Dokumenten leidet,
- Betrieb, Kosten und Modellabhängigkeiten unterschätzt werden,
- und Anbieter aus den USA rechtlich oder operativ nicht in die europäische Datenstrategie passen.

Gleichzeitig existiert kein einzelnes Produkt, das Enterprise-Konnektoren im DACH-Kontext
(insbesondere Microsoft 365, SMB-Dateifreigaben, Active Directory und DocuWare), eine frei
konfigurierbare Multi-Index-Pipeline, ein integriertes KI-Gateway mit PII-Schutz und
vollständiges Self-Hosting in einem kohärenten Builder vereint.

## Problemstellung im Detail

### 1. Fragmentierte Datenquellen und fehlende Herkunft

Interne Dokumente liegen in SharePoint, OneDrive, Exchange, Dateifreigaben, WebDAV, DMS wie
DocuWare, teils in ERP- oder Fachanwendungen. Jede Quelle hat eigene Authentifizierung,
Berechtigungssemantik, Änderungsmechanismen und Formate. Ohne belastbare Synchronisation,
Normalisierung und Datenherkunft entsteht ein unvollständiger oder veralteter Index.

### 2. Berechtigungslecks als Showstopper

Ein Assistent, der Gehaltslisten oder vertrauliche Belege an unberechtigte Mitarbeitende
ausliefert, ist ein Compliance-Vorfall. Berechtigungen müssen daher bereits bei der Indexierung
erfasst und bei jeder Abfrage erzwungen werden – nicht erst nachträglich durch Prompt-Regeln.

### 3. Unzureichende Retrieval-Qualität

Vektorähnlichkeit allein findet semantisch ähnliche Passagen, ist aber schwach bei exakten
Begriffen, Aktenzeichen, Beträgen, Datumsfiltern, Tabellen und strukturierten Fragen. Eine
Kombination aus Dense-Embeddings, lexikalischer Suche (BM25/Sparse), Metadatenfiltern,
Cross-Encoder-Reranking und optionalem Text-to-SQL ist für belastbare Antworten entscheidend.

### 4. Fehlende Transparenz und Vertrauen

Antworten ohne Quellen sind im Geschäftskontext schwer prüfbar. Nutzer brauchen granulare
Belege (Dokument, Seite, Absatz), Unsicherheits- und Verweigerungsmechanismen sowie die
Möglichkeit, den verwendeten Modellpfad und die Datenflüsse nachzuvollziehen.

### 5. Souveränitäts- und Kostenrisiken

Viele kommerzielle RAG-Plattformen sind proprietäre US-SaaS-Dienste. Datenhaltung und
Rechtsraum (u. a. CLOUD Act) passen oft nicht zu europäischen Anforderungen. Zudem erzeugen
Bulk-Ingestion, Embedding-Läufe und LLM-Aufrufe schnell schwer kalkulierbare Kosten.

## Vision

> **Eine souveräne, offene und modular erweiterbare KI-Integrationsplattform, mit der
> europäische Organisationen ihre verteilten Datenquellen sicher erschließen, mehrsprachig
> indexieren und per LLM mit nachvollziehbaren Quellen abfragen können – auf eigener
> Infrastruktur oder in einer vertrauenswürdigen EU-Cloud.**

## Mission

Wir bauen einen Builder, der die vier Kernschichten – Konnektoren, Index-Pipeline, KI-Gateway
und Self-Hosting – als versionierbare, testbare Bausteine bereitstellt. Kunden und Partner
kombinieren diese Bausteine zu Lösungen, ohne proprietäre Blackboxen akzeptieren zu müssen.

## Leitprinzipien

| Prinzip | Bedeutung in der Praxis |
| --- | --- |
| **Souveränität zuerst** | Der Kern funktioniert ohne US-Cloud; externe Dienste sind optionale, explizit erlaubte Routen mit dokumentierten Datenflüssen. |
| **Berechtigungen sind Teil des Index** | ACLs werden zusammen mit dem Dokument indexiert und bei jeder Suche als harte Filterbedingung angewandt. |
| **Deklarativ statt Klickstrecke** | Jede Pipeline, jeder Konnektor und jede Indexkonfiguration lässt sich als versionierte YAML/JSON-Spezifikation speichern, prüfen und ausrollen. |
| **Evidenz vor Behauptung** | Antworten enthalten Quellen; Qualität wird mit offenen Testsets und reproduzierbaren Metriken gemessen. |
| **Module statt Monolith** | Komponenten kommunizieren über klare Verträge; Kunden können Speicher-, Modell- und Parser-Backends austauschen. |
| **Betreibbarkeit ist Feature** | Observability, Backups, Upgrades und Ressourcenlimits werden wie Produktfunktionen behandelt. |
| **Offenheit mit nachhaltigem Geschäftsmodell** | Der Kern ist offen prüfbar; Enterprise-Funktionen und DACH-Konnektoren finanzieren Entwicklung und Support. |
| **Europäische Mehrsprachigkeit** | Deutsch, Englisch und weitere EU-Sprachen werden bei Parsing, Chunking, Suche und Evaluation mitgedacht. |
| **Kostenbewusstsein** | Caching, Budgets, Rate-Limits und kostentransparente Telemetrie sind von Beginn an eingebaut. |
| **Sicherheit durch Minimierung** | Daten werden nur so lange und so weit wie nötig verarbeitet; PII verlässt die Kontrolle nur nach Policy-Prüfung. |

## Was Erfolg bedeutet

Die Plattform ist erfolgreich, wenn:

1. Ein Kunde mit einem Referenz-Deployment in unter einem Arbeitstag eine erste Quelle anbinden
   und eine zitierte Antwort auf eine reale Frage erhalten kann.
2. Berechtigungs- und Mandantentrennung in automatisierten Tests nachweisbar sind
   (Ziel: null ACL-Lecks in der Testsuite).
3. Ein Pilotprojekt mit realen DACH-Quellen (z. B. SMB-Freigabe, M365, DocuWare) messbare
   Qualitätsverbesserungen gegenüber einer Baseline aus reiner Vektorsuche zeigt.
4. Der Kern vollständig on-premises oder in einer EU-Cloud ohne US-Dienste betreibbar ist.
5. Ein zahlendes Enterprise- oder Partnermodell existiert, das die Weiterentwicklung des offenen
   Kerns finanziert.

## Verwandte Dokumente

- [Zielkunden & Nutzenversprechen](./02-zielkunden-und-nutzenversprechen.md)
- [Markt- & Wettbewerbsanalyse](./03-markt-und-wettbewerb.md)
- [High-Level-Roadmap](../roadmap/01-high-level-roadmap.md)
