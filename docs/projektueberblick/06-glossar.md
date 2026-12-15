---
title: Glossar
sidebar_label: Glossar
sidebar_position: 6
slug: /projektueberblick/glossar
description: Zentrale Begriffe aus Datenaggregation, semantischer Indexierung, LLM-Abfragen, Governance und Self-Hosting.
---

# Glossar

Begriffe sind auf Deutsch erklärt und mit der englischen Fachbezeichnung ergänzt, wo sie in
Produkt, Code oder Ausschreibungen üblich ist.

| Begriff | Erklärung |
| --- | --- |
| **ACL (Access Control List)** | Zugriffssteuerungsliste. Legt fest, welche Benutzer oder Gruppen auf ein Dokument, eine Datei oder ein Objekt zugreifen dürfen. ACLs werden in der Plattform als Filter-Metadaten indexiert. |
| **ACL-aware Retrieval** | Suche, bei der Berechtigungen bereits vor der Trefferausgabe erzwungen werden: Ein Nutzer sieht nur Chunks, für die er laut Quelle berechtigt ist. |
| **ADR (Architecture Decision Record)** | Kurz dokumentierte Architekturentscheidung mit Kontext, Entscheidung, Alternativen und Konsequenzen. |
| **Agentic RAG** | RAG-Ansatz, bei dem ein LLM die Suche in mehreren Schritten plant, zerlegt oder verfeinert (z. B. Multi-Hop-Abfragen). |
| **AI Gateway** | Zentrale Schicht zwischen Anwendungen und Modellanbietern für Routing, Authentifizierung, Budgets, Rate-Limits, Caching und Logging (z. B. LiteLLM). |
| **Air-Gapped** | Betrieb ohne direkte Internetverbindung; Updates und Modelle werden über kontrollierte Offline-Bundles eingebracht. |
| **AVV / DPA** | Auftragsverarbeitungsvertrag bzw. Data Processing Agreement nach Art. 28 DSGVO zwischen Verantwortlichem und Auftragsverarbeiter. |
| **BM25** | Etablierter lexikalischer Ranking-Algorithmus aus der Volltextsuche; gewichtet Begriffe nach Häufigkeit und Seltenheit im Korpus. |
| **BYOC / VPC** | Bring Your Own Cloud bzw. Virtual Private Cloud: Software läuft in der Cloud-Umgebung des Kunden, bleibt aber ggf. kommerziell lizenziert. |
| **CDC (Change Data Capture)** | Verfahren, Änderungen an Quelldaten inkrementell zu erfassen, statt regelmäßig alles neu zu lesen. |
| **Chunk** | Kleinere, indexierbare Einheit eines Dokuments (z. B. Absatz, Abschnitt, Tabelle) mit Metadaten und Positionsangabe für Zitationen. |
| **Citation / Quellenangabe** | Verweis einer Antwort auf die zugrunde liegende Quelle, idealerweise mit Dokument, Seite/Abschnitt und Chunk-ID. |
| **CLOUD Act** | US-Gesetz von 2018, das US-Behörden unter bestimmten Voraussetzungen Zugriff auf bei US-Anbietern gespeicherte Daten ermöglichen kann – ein zentrales Souveränitätsargument gegen US-Cloud-Abhängigkeit. |
| **Cross-Encoder-Reranking** | Zweistufiges Retrieval-Verfahren: Ein Modell bewertet Query und Kandidaten-Chunk gemeinsam und sortiert die vielversprechendsten Treffer neu. |
| **Dense Embedding** | Dichter Vektor, der die Bedeutung eines Textes im hochdimensionalen Raum repräsentiert; Grundlage der semantischen Suche. |
| **DocuWare** | Im DACH-Raum verbreitetes Dokumentenmanagementsystem (DMS) mit REST-API; relevant für den Enterprise-Konnektor in H6. |
| **DSGVO** | Datenschutz-Grundverordnung der EU (VO (EU) 2016/679). |
| **DSFA / DPIA** | Datenschutz-Folgenabschätzung nach Art. 35 DSGVO bei voraussichtlich hohem Risiko für Betroffene. |
| **Embedding-Cache** | Wiederverwendung bereits berechneter Embeddings für unveränderte Texte/Chunks zur Kosten- und Zeitersparnis. |
| **Entra ID / Active Directory** | Identitäts- und Verzeichnisdienste von Microsoft; Quelle für Benutzer, Gruppen und Berechtigungszuordnungen. |
| **Hybrid Search** | Kombination aus lexikalischer Suche (z. B. BM25) und Vektorsuche, oft fusioniert per Reciprocal Rank Fusion (RRF). |
| **Ingestion** | Prozess der Erfassung, Extraktion, Normalisierung und Indexierung von Inhalten aus Quellsystemen. |
| **Konnektor** | Modul, das ein Quellsystem (z. B. M365, SMB, DocuWare) anbindet, Daten synchronisiert und Berechtigungen übernimmt. |
| **LiteLLM** | Open-Source-Gateway, das viele Modellanbieter über eine OpenAI-kompatible API zugänglich macht und Routing, Budgets, Keys und Logging unterstützt. |
| **LLM** | Large Language Model; Sprachmodell zur Textgenerierung und -analyse. |
| **M365 / Microsoft Graph** | Microsoft 365 und die zugehörige Graph-API für SharePoint, OneDrive, Exchange, Teams und Benutzer-/Gruppendaten. |
| **Mandant (Tenant)** | Abgegrenzte Organisationseinheit mit eigenen Daten, Nutzern, Policyen und Ressourcen; Grundlage für Mehrkundenbetrieb. |
| **NFR** | Non-functional Requirement, nicht-funktionale Anforderung (z. B. Performance, Sicherheit, Verfügbarkeit). |
| **Open-Core** | Geschäftsmodell mit offenem Quellcode-Kern und kommerziellen Enterprise-Erweiterungen. |
| **Parser** | Komponente, die Dokumente (PDF, Office, E-Mail, Scans) in strukturierten Text inklusive Layout, Tabellen und Seiteninformationen zerlegt. |
| **pgvector** | PostgreSQL-Erweiterung für Vektorsuche und Metadatenfilterung; ermöglicht einen schlanken Single-Database-Stack. |
| **PII** | Personally Identifiable Information; personenbezogene Daten. |
| **Pipeline** | Deklarativ beschriebene Folge von Verarbeitungsschritten (z. B. Parsen → Chunking → Embedding → Indexierung). |
| **Presidio** | Open-Source-Toolkit von Microsoft zur Erkennung und Anonymisierung personenbezogener Daten. |
| **Qdrant** | Open-Source-Vektordatenbank in Rust mit ausgeprägten Metadatenfiltern und Hybrid-Suche. |
| **Query-Cache** | Speicherung wiederkehrender Anfrageergebnisse zur Reduktion von Latenz und Modellkosten. |
| **RAG (Retrieval-Augmented Generation)** | Verfahren, bei dem ein LLM Antworten auf Basis abgerufener Quellen erzeugt, statt nur aus Modellwissen. |
| **RBAC** | Role-Based Access Control; Rechtevergabe über Rollen (z. B. Plattform-Admin, Pipeline-Builder, Auditor). |
| **Reranker** | Modell, das die Top-k-Kandidaten einer ersten Suche präziser neu bewertet. |
| **RRF (Reciprocal Rank Fusion)** | Rangbasierte Fusion mehrerer Trefferlisten (z. B. Vektor + BM25) zu einer gemeinsamen Rangliste. |
| **Self-Hosting** | Betrieb der Software auf eigener Infrastruktur oder in einer vom Kunden kontrollierten Cloud statt als Anbieter-SaaS. |
| **Souveränität (digitale)** | Fähigkeit, Daten, Infrastruktur, Modelle und Betrieb unabhängig von fremden Rechtsräumen und Anbietern zu kontrollieren. |
| **Sparse Embedding** | Gelernte lexikalische Vektorrepräsentation (z. B. SPLADE), die semantische und Keyword-Eigenschaften verbindet. |
| **SSRF** | Server-Side Request Forgery; Angriffsmuster, bei dem ein Dienst zu unerwünschten internen Requests verleitet wird – relevant für Crawler und Web-Konnektoren. |
| **TIA / Transfer Impact Assessment** | Bewertung der Auswirkungen eines Datentransfers in Drittländer (z. B. USA) nach DSGVO. |
| **TOMs** | Technische und organisatorische Maßnahmen nach Art. 32 DSGVO. |
| **Text-to-SQL** | Übersetzung natürlicher Sprache in SQL-Abfragen für strukturierte Datenbestände, abgesichert durch Allowlists und Read-only-Rechte. |
| **UI / Studio** | Webbasierte Administrations- und Builder-Oberfläche der Plattform (Pipeline-Editor, Quellenverwaltung, Evaluation). |
| **Vektordatenbank** | Datenbank zur Speicherung und Ähnlichkeitssuche von Embeddings, oft mit Metadatenfiltern. |
| **Vendor-Lock-in** | Abhängigkeit von einem Anbieter, die Wechsel oder Eigenbetrieb unwirtschaftlich macht. |

## Verwandte Dokumente

- [Projektübersicht](../intro.md)
- [Technische Architektur – Systemübersicht](../technische-architektur/01-systemuebersicht.md)
- [Doku-Standards & Mitarbeitsleitfaden](../mitarbeit/01-doku-standards.md)
