---
title: Markt- & Wettbewerbsanalyse
sidebar_label: Markt & Wettbewerb
sidebar_position: 3
slug: /projektueberblick/markt-und-wettbewerb
description: Wettbewerbslandschaft, Self-Hosting-Status, Benchmark-Claims und Positionierung der Modular AI Platform.
---

# Markt- & Wettbewerbsanalyse

> **Quellen- und Verifikationshinweis:** Die folgenden Angaben fassen das Projektbriefing
> (Stand Dezember 2026) zusammen. Anbieterangaben – insbesondere Benchmark-Ergebnisse,
> Akquisitionen und Self-Hosting-Umfang – sind Hersteller- oder Pressemitteilungen und wurden
> im Rahmen dieser Dokumentation nicht unabhängig getestet. Vor Produkt- oder
> Investitionsentscheidungen sind Primärquellen, Lizenztexte und aktuelle Produktdokumentation zu prüfen.

## Marktsegmente

Der Markt für „RAG- und Retrieval-Infrastruktur“ ist kein einheitlicher Markt, sondern besteht
aus mehreren Schichten mit unterschiedlichen Wettbewerbern:

| Schicht | Funktion | Repräsentative Anbieter |
| --- | --- | --- |
| Web- & Suchindex-APIs | Crawling, Indexierung und Retrieval von Webinhalten für LLMs und Agenten | Exa, Parallel Web Systems, Tavily, Perplexity, You.com, Firecrawl |
| Managed RAG & Enterprise-Suche | End-to-End-Ingestion, Indexierung, Retrieval und Antworten als Cloud-Dienst | Captain, Contextual AI, Vectara, LlamaCloud, Ragie, Glean, Hebbia |
| Dokument-Parsing & Reranking | Spezialisierte Extraktion, Layout-Verständnis und Reranking | Extend, Reducto, ZeroEntropy, LlamaParse, Docling, Unstructured |
| Vektor- & Hybrid-Infrastruktur | Speicherung und Suche von Embeddings, teils mit Hybrid- und Metadatenfiltern | Pinecone, Chroma, Qdrant, Weaviate, Milvus, pgvector, OpenSearch |
| Automatisierung & RAG-Builder | Workflow-Orchestrierung, Konnektoren und visuelle Pipeline-/Agent-Builder | n8n, Airbyte, deepset Studio/Haystack, Flowise, Langflow, Dify, Onyx |
| Governance & KI-Gateway | Modell-Routing, PII-Schutz, Budgets und Observability | LiteLLM, Presidio, vergleichbare Gateways |

Die Modular AI Platform adressiert die **Integrations- und Betriebsschicht** über diesen
Kategorien: Sie verbindet Quellkonnektoren, modulare Indexierung, AI-Gateway und Self-Hosting
zu einem Builder. Sie tritt nicht als Anbieter eines eigenen Webindex oder eines eigenen
Foundation Models an.

## US-Anbieter im Überblick

Die folgende Tabelle listet zehn im Projektbriefing untersuchte US-Unternehmen aus
Datenaggregation, semantischer Indexierung und LLM-gestützter Abfrage:

| Unternehmen | Sitz | Kernfokus im Stack | Besonderheit / Differenzierung | Self-Hosting |
| --- | --- | --- | --- | --- |
| **Exa** | San Francisco | Semantische Web-Indexierung & Search-API | Eigener neuronaler Index, der Seiten nach Bedeutung und Verknüpfungen statt nur nach Keywords findet; strukturierte Entitäten (Websets) und Passagen für LLMs. | Nein (proprietäre API) |
| **Parallel Web Systems** | USA | Web-Re-Indexierung & Multi-Hop-Retrieval | Auf Informationsdichte für Agenten optimierte Webindizes; komprimierte, quellenbelegte Exzerpte. | Nein (proprietär) |
| **Tavily** | New York City | Agenten-Suche & Evidence-Retrieval | Kombiniert Suche, Ranking und Extraktion zu zitierfähigem, LLM-fertigem Kontext; Fokus auf verlässliche Quellen. Laut Briefing 2026 von Nebius übernommen. | Nein (proprietär) |
| **Firecrawl** | San Francisco | Web-Crawling & Datenaggregation | Crawlt Webseiten, PDFs und Unterseiten und konvertiert sie in Markdown oder strukturierte JSON-Schemas. | **Ja (Core-Stack)**: Open Source unter AGPL-3.0, Docker Compose/Kubernetes, lokale Extraktion; globaler Suchindex („Alexandria“) bleibt Cloud. |
| **Perplexity** | San Francisco | Antwort-Engine & Search-Index-API | Endkunden-Suche sowie Search- und Agent-APIs mit Web-Retrieval, LLM-Synthese und Inline-Quellen. | Nein (proprietär) |
| **You.com** | Palo Alto | Web-/News-Index & Research-APIs | Live-Web- und vertikale Indizes über LLM-optimierte APIs, Länder-, Sprach- und Aktualitätsfilter, Zero-Data-Retention-Option. | Nein (proprietär) |
| **Glean** | Palo Alto | Enterprise-Wissensgraph & interne Suche | Aggregiert interne Quellen (Tickets, Wikis, Chats, Dokumente) unter Beachtung bestehender Zugriffsrechte für semantische LLM-Abfragen. | Nein (Enterprise-Plattform, ggf. VPC) |
| **Hebbia** | New York City | Dokumenten-Aggregation & Agenten-Analyse | Zerlegt und indexiert große Mengen komplexer Finanz-, Rechts- und Unternehmensdokumente für mehrstufige LLM-Analysen. | Nein (Enterprise-Plattform, ggf. VPC) |
| **Pinecone** | New York City | Verwaltete Vektor- & Hybrid-Indexierung | Infrastruktur-Layer für hochskalierbare semantische Vektor- und Metadatensuche in Echtzeit-RAG-Pipelines. | Nein (Closed-Source-SaaS) |
| **Chroma** | San Francisco | Open-Source-Embedding-Datenbank | Entwicklerorientierte Infrastruktur für lokale oder selbstgehostete semantische Indexierung und Abfrage von Embeddings. | **Ja (vollständig)**: Apache-2.0, Python/Rust/Docker, Single-Node oder verteilt mit Object Storage. |

### Self-Hosting-Einordnung

- **Direkt self-hostbar:** Chroma (Apache-2.0) und der Core-Stack von Firecrawl (AGPL-3.0;
  der globale Web-Suchindex bleibt der Cloud vorbehalten). Bei Firecrawl ist die AGPL-Lizenz
  für eine mögliche Integration in den offenen Kern der Modular AI Platform gesondert zu prüfen;
  daher allenfalls als optionaler, getrennter Dienst.
- **Nicht frei self-hostbar:** Exa, Parallel, Tavily, Perplexity, You.com, Pinecone, Glean und
  Hebbia sind proprietäre Cloud- bzw. Enterprise-Plattformen. Einzelne Anbieter bieten
  Single-Tenant-VPC- oder On-Premises-Deployments für Enterprise-Kunden an, jedoch keine frei
  verfügbare Open-Source-Software.

## Erweiterte Wettbewerbslandschaft: Managed RAG, Parsing & OSS

Über die zehn Unternehmen hinaus sind für die Positionierung folgende Anbieter relevant:

| Anbieter | Sitz | Schicht | Öffentlicher Qualitäts-Claim (Herstellerangabe) | Self-Hosting / Souveränität |
| --- | --- | --- | --- | --- |
| **Captain (runcaptain)** | San Francisco (YC) | Managed multimodales RAG & Collections | 78 % → 95 % auf eigenem Open RAG Benchmark (Retrieval, LLM-as-Judge); 81,3 % auf MRAG-Bench; 0,647 nDCG@10 auf BEIR. | Nein: Kern-Engine proprietär; SDKs/CLI/MCP-Connectoren auf GitHub; Enterprise-BYOC/VPC kommerziell. |
| **Contextual AI** | Mountain View | End-to-End „RAG 2.0“ (Parser, Reranker, Grounded Language Models) | 90–95 % Enterprise-RAG-Genauigkeit in gemeinsamer Elastic-Fallstudie (Hybrid-Suche über bis zu 22 Mio. Chunks). | Nein: SaaS bzw. Enterprise-VPC, kein freies Self-Hosting. |
| **Vectara** | Palo Alto | Enterprise RAG-as-a-Service & Halluzinations-Scoring | Fokus auf messbare Faktentreue (HHEM-Score pro Antwort). | Teilweise: SaaS, VPC, kommerzielles On-Premises. |
| **LlamaCloud / LlamaParse** | San Francisco | Agentisches Dokument-Parsing & Managed Retrieval | 84,7 % auf Vertrags-RAG-Benchmarks (Agentic Plus). | Teilweise: LlamaIndex-Framework MIT; LlamaCloud SaaS/Enterprise-VPC. |
| **Ragie** | USA | Managed RAG-as-a-Service | Turnkey-RAG mit Hybrid-Suche und Reranking ohne eigenes Pipeline-Tuning. | Nein: Managed Cloud. |
| **Extend** | San Francisco | Dokument-Parsing für RAG | 93,1 % Downstream-RAG-Accuracy auf komplexen Verträgen. | Nein: API / Enterprise-Deployment. |
| **Reducto** | San Francisco | Vision-gestütztes Dokument-Parsing | 84,8 % auf komplexen Vertrags-RAG-Benchmarks. | Enterprise-VPC/On-Prem auf Anfrage. |
| **ZeroEntropy** | San Francisco | Reranker (Zerank 2) & Retrieval | Top-Platzierungen bei Reranking-Benchmarks, geringe Latenz. | Nein: kommerzielle API / Enterprise. |
| **Fifth Dimension AI** | London, UK | Spezialisiertes Embedding-Modell (APEX-Embedding-7B) | 90,86 % Rank-1-Accuracy auf eigenem 1.500-Dokumente-Retrieval-Test. | Kein US-Anbieter; Modellfokus statt Full-Stack-Plattform. |
| **Onyx (ehem. Danswer)** | USA / OSS | Full-Stack Enterprise-RAG & Agenten-Suche | Hybrid Search (OpenSearch), Knowledge Graph, Berechtigungen. | Ja: MIT, vollständig air-gapped möglich. |
| **RAGFlow** | China / OSS | Deep Document Understanding & RAG-Engine | Layout-bewusstes Parsing, Hybrid-Retrieval, Citations. | Ja: Apache-2.0. |
| **Cohere / Jina AI** | Kanada / Deutschland (Berlin) | Embedding- & Reranking-Modelle | Rerank 4, jina-reranker-v3; NDCG-Steigerungen in Kombination mit Hybrid-Suche (Herstellerangaben). | Cloud-API; teils kommerzielle On-Prem-Lizenzen. |

### Faktencheck zu „>90 % Genauigkeit“

Die Zahl „über 90 %“ ist ohne Bezugsgröße wenig aussagekräftig. Zu unterscheiden sind:

1. **End-to-End-RAG-Genauigkeit** (Antwort korrekt und durch Quellen gedeckt) – z. B. die
   Elastic-Fallstudie mit Contextual AI (90–95 %).
2. **Retrieval-Genauigkeit** (wurden die richtigen Chunks gefunden) – z. B. Captains
   Open-RAG-Benchmark (95 %) oder MRAG-Bench (81,3 %).
3. **Parser-Genauigkeit** (wurden Tabellen, Layout und Felder korrekt extrahiert) – z. B.
   Extend/Reducto-Angaben.
4. **Embedding-Retrieval auf einem eigenen Testset** – z. B. Fifth Dimension AI mit 90,86 %
   Rank-1 auf 1.500 Dokumenten.

Keine dieser Zahlen ist direkt mit einer anderen vergleichbar. Für die Modular AI Platform gilt
daher: Qualität wird mit einem **eigenen, offenen Evaluationsframework** auf realen DACH-Daten
und mehrsprachigen Fragen gemessen (siehe [H2.3](../roadmap/03-h2-discovery-und-validierung.md)).
Herstellerzahlen dienen nur als Orientierung und Marketingkontext.

## Lücke der US-Anbieter aus europäischer Perspektive

1. **Rechtsraum & Datenhaltung:** Viele Web- und Enterprise-Indizes laufen primär auf
   US-Infrastruktur und unterliegen US-Recht (u. a. CLOUD Act). Für sensible europäische
   Unternehmens- oder Behördendaten ist das oft ein Ausschlusskriterium.
2. **Europäische Quellentiefe & Mehrsprachigkeit:** US-Crawler und Managed-RAG-Plattformen
   gewichten englischsprachige US-Quellen stärker als europäische Register, Fachportale,
   nationale Gesetzestexte, DMS-Landschaften oder mehrsprachige regionale Quellen.
3. **Vorhandene Dateien statt kontinuierlicher Aggregation:** Captain, Contextual AI, Vectara
   und Ragie setzen meist voraus, dass Dokumente bereits in S3, SharePoint oder Google Drive
   liegen. Kontinuierliche Aggregation aus SMB-Freigaben, DocuWare oder Fachanwendungen bleibt
   oft dem Kunden überlassen.
4. **Fehlende DACH-Integrationstiefe:** Active-Directory-/Entra-ID-ACLs, SMB-Freigaben und
   DocuWare sind in US-Plattformen selten erstklassig unterstützt.
5. **Kein souveräner Baukasten:** Entweder ist der Kern Closed-Source-SaaS, oder es fehlt die
   integrierte Kombination aus Konnektoren, Multi-Index-Pipeline, KI-Gateway und Self-Hosting.

## Builder- und Plattformvergleich

Kein einzelnes US- oder EU-Produkt vereint nach aktuellem Kenntnisstand alle vier Zielbausteine
in einem souveränen Self-Hosting-Builder:

| Plattform / Projekt | a) Enterprise-Konnektoren (M365, SMB, DMS) | b) Modulare Index-Pipeline (Vektor + BM25 + SQL) | c) Integriertes AI-Gateway (LiteLLM / PII) | d) 100 % Self-Hosting & EU-Fokus | Hauptlücke zum Zielprodukt |
| --- | --- | --- | --- | --- | --- |
| **n8n / Airbyte** | Sehr stark (hunderte Konnektoren) | Nur generische Workflow-/ETL-Knoten | Nein (nur manuell über HTTP-Nodes) | Ja (Fair-Code / OSS) | Kein nativer Hybrid-Suchindex, kein ACL-aware Retrieval, kein integriertes AI-Gateway. |
| **deepset Studio / Haystack (DE)** | Begrenzt (S3, Azure, SharePoint, Web) | Sehr stark (modulare RAG- und Index-Pipelines) | Teilweise (Model-Routing, kaum PII-Gateway) | Haystack OSS ja; Studio kommerziell | Fehlende Tiefe bei DACH-DMS (DocuWare, SMB-ACLs) und integrierter Infrastruktur-Orchestrierung. |
| **Onyx (ehem. Danswer)** | Gut (M365, Google, Slack, Confluence, File-Upload) | Fest verdrahtet (Vespa/OpenSearch), kein freier Builder | Basis-LLM-Anbindung, kein Presidio-Gateway | Ja (MIT) | Monolithische Enterprise-Search-App statt frei konfigurierbarem Pipeline- und Infra-Builder. |
| **Flowise / Langflow / Dify** | Basis-Loader (Dateien, Web, Notion, Drive) | Visueller Agent-/RAG-Builder | Basis-Model-Switcher | Ja (Apache-2.0 / MIT) | Fokus auf Prompt- und Agent-Flows, nicht auf robuste Enterprise-Ingestion, ACL-Sync oder komplexe Index-Topologien. |
| **Captain / Contextual AI** | Fokus auf Cloud-Storage (S3, Drive, SharePoint) | Verwaltete Blackbox-Pipeline | Geschlossene Plattform | Nein (US-SaaS, teils VPC) | Weder self-hostbar noch offen erweiterbar für lokale DMS/Netzlaufwerke oder eigene Gateways. |
| **Chroma / Firecrawl (Einzelkomponenten)** | Nur Crawling (Firecrawl) bzw. nur Vektorstore (Chroma) | Teilweise | Nein | Teilweise (Firecrawl-Index Cloud) | Keine Gesamtplattform; nur Bausteine. |
| **Modular AI Platform (Zielbild)** | **Ja:** M365, SMB/CIFS, NFS, WebDAV, DocuWare, Web, S3; AD/Entra-ID-ACL-Sync | **Ja:** deklarative Pipeline, PostgreSQL/pgvector, Qdrant, OpenSearch, Text-to-SQL | **Ja:** LiteLLM, Presidio, Budgets, Caching, Audit | **Ja:** Open-Core, On-Prem/EU-Cloud/Air-Gapped | Umsetzung, Nachweise und Partner-Ökosystem müssen aufgebaut werden. |

## Open-Source-Bausteine für den souveränen Stack

Für die nicht self-hostbaren Schichten kommen etablierte Open-Source-Komponenten infrage:

| Schicht | Kandidaten | Rolle im Zielbild |
| --- | --- | --- |
| Vektor- & Hybrid-Index | Qdrant (Rust, starke Metadatenfilter & Hybrid-Suche), Weaviate (Vektor + BM25), Milvus (große verteilte Indizes), pgvector in PostgreSQL | Austauschbare Indexziele hinter einem gemeinsamen Index-Adapter. |
| Lexikalische Suche | OpenSearch / Elasticsearch | BM25, Sparse-Vektoren, hybrides Ranking, Filteraggregationen. |
| Web-Aggregation | SearXNG (Meta-Suche), Crawl4AI (LLM-optimierter Crawler), Apache Nutch / Scrapy | Optionale Web-Quellen; Lizenz- und Betriebsprüfung je Baustein. |
| Dokument-Parsing | Docling, Unstructured, Apache Tika, Tesseract | Layout-, Tabellen- und OCR-Extraktion in der Pipeline. |
| RAG-Orchestrierung | Haystack, LlamaIndex | Referenz für Knoten- und Pipeline-Abstraktionen; eigene Runtime bleibt schlank und deklarativ. |
| AI-Gateway & PII | LiteLLM, Microsoft Presidio | Pflichtbausteine der Governance-Schicht. |
| Laufzeitmodelle | vLLM, Ollama, EU-gehostete Modell-APIs (z. B. Gemini über Vertex AI in EU-Regionen) | Lokale und externe Modellrouten hinter einer OpenAI-kompatiblen Schnittstelle. |
| Objektspeicher | S3-kompatibel (SeaweedFS, Ceph, EU-Cloud-S3) | Rohdokumente, normalisierte Artefakte, Backups. |

## Strategische Positionierung und Burggraben

**Positionierungssatz:**

> Für europäische Unternehmen und Integratoren, die ihre heterogenen Datenquellen sicher für
> LLM-Assistenten nutzen wollen, ist die Modular AI Platform der self-hostbare Builder, der
> DACH-Konnektoren, ACL-aware Hybrid-Indexierung und KI-Governance in einem offenen,
> versionierbaren Stack vereint – ohne US-Cloud-Abhängigkeit.

**Verteidigbare Differenzierung entsteht nicht durch das LLM**, sondern durch:

1. **Konnektor- und ACL-Tiefe** in DACH-Systemen (DocuWare, SMB + Active Directory, M365).
2. **Deklarative, versionierbare Pipelines** und Referenzarchitekturen, die Partner
   wiederverwendbar ausrollen können.
3. **Betriebs- und Compliance-Nachweise** (AVV/TOMs, Audit, Air-Gap, Evaluationsberichte).
4. **Community und Partner-Ökosystem** rund um einen offenen Kern.
5. **Evaluationsdaten und Benchmarks** auf realen deutschsprachigen Unternehmensdaten.

## Verwandte Dokumente

- [Zielkunden & Nutzenversprechen](./02-zielkunden-und-nutzenversprechen.md)
- [Google-for-Startups-Förderstrategie](./04-foerderstrategie-google.md)
- [Risiken & Annahmen](./05-risiken-und-annahmen.md)
- [H2 – Discovery & Validierung](../roadmap/03-h2-discovery-und-validierung.md)
