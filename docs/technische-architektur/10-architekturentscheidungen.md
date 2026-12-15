---
title: Architekturentscheidungen (ADRs)
sidebar_label: Architekturentscheidungen (ADRs)
sidebar_position: 10
slug: /technische-architektur/architekturentscheidungen
description: ADR-001 bis ADR-016 – zentrale Architekturentscheidungen der Modular AI Platform mit Kontext, Alternativen und Konsequenzen.
---

# Architekturentscheidungen (ADRs)

Dieses Dokument ist Bestandteil von **H4.1** und führt die zentralen Architekturentscheidungen
der Modular AI Platform. Format angelehnt an MADR: Kontext, Entscheidung, Alternativen,
Konsequenzen. Entscheidungen werden nicht gelöscht; Änderungen erhalten ein neues ADR, das
das alte ausdrücklich ersetzt.

## Übersicht

| ADR | Titel | Status | Bereich |
| --- | --- | --- | --- |
| [ADR-001](#adr-001) | Modularer Monolith mit asynchronen Workern | Akzeptiert | Gesamtarchitektur |
| [ADR-002](#adr-002) | Python/FastAPI als Backend- und Connector-Stack | Ersetzt durch ADR-016 | Backend |
| [ADR-003](#adr-003) | Deklarative YAML-Pipeline-Spezifikationen als Source of Truth | Akzeptiert | Pipeline |
| [ADR-004](#adr-004) | PostgreSQL als System of Record | Akzeptiert | Datenhaltung |
| [ADR-005](#adr-005) | Multi-Target-Index mit pgvector-Baseline, Qdrant/OpenSearch als Enterprise-Profil | Akzeptiert | Indexierung |
| [ADR-006](#adr-006) | Serverseitige ACL-Erzwingung im Query-Pfad (Fail-Closed) | Akzeptiert | Sicherheit |
| [ADR-007](#adr-007) | LiteLLM als zentrales AI-Gateway | Akzeptiert | KI-Infrastruktur |
| [ADR-008](#adr-008) | Presidio als PII-Schutz vor externen Modellaufrufen | Akzeptiert | Governance |
| [ADR-009](#adr-009) | EU-first-Modellrouting, externe Routen nur per Opt-in | Akzeptiert | Souveränität |
| [ADR-010](#adr-010) | Self-Hosting über Docker Compose (MVP) und Helm (Enterprise), Air-Gapped als Bundle | Akzeptiert | Betrieb |
| [ADR-011](#adr-011) | Durable Job-Queue auf PostgreSQL (Outbox + SKIP LOCKED) im MVP | Akzeptiert | Betrieb |
| [ADR-012](#adr-012) | Zitat-Pflicht und Verweigerungsmodus (Citation-first Answer Contract) | Akzeptiert | Produkt/Qualität |
| [ADR-013](#adr-013) | OpenTelemetry als einheitlicher Telemetrie-Standard | Akzeptiert | Observability |
| [ADR-014](#adr-014) | Apache-2.0 für den offenen Kern, kommerzielle Enterprise-Module, keine AGPL im Kern | Vorgeschlagen (Rechtsprüfung ausstehend) | Lizenzierung |
| [ADR-015](#adr-015) | Docling als primärer Parser-Adapter mit austauschbarer Parser-Schnittstelle | Akzeptiert | Ingestion |
| [ADR-016](#adr-016) | Bun-/TypeScript-Monorepo als Produkt-Stack (Hono, Drizzle, React, shadcn/ui, TanStack Query, Zustand) | Akzeptiert (ersetzt ADR-002) | Gesamtstack |

---

## ADR-001

### Modularer Monolith mit asynchronen Workern

- **Status:** Akzeptiert
- **Kontext:** Das Produkt muss on-premises und in kleinen Teams betreibbar sein. Gleichzeitig
  sollen Control Plane, Query-Pfad und Ingestion unabhängig skalieren können. Ein früher
  Microservice-Zoo würde Betriebsaufwand, Netzwerkkomplexität und Fehlerquellen erhöhen.
- **Entscheidung:** Control API, Query API und Worker sind eigenständige Prozesse/Container,
  teilen sich aber eine TypeScript-Codebasis (Bun-Monorepo, ADR-016) und ein Datenbankschema.
  Synchrone Pfade laufen in Hono-Diensten auf Bun, alle langlaufenden Aufgaben in asynchronen
  Workern.
- **Alternativen:**
  - *Fein granularer Microservices:* bessere unabhängige Skalierung, aber hoher Betriebs- und
    Transaktionsaufwand für ein kleines Team.
  - *Reiner Monolith:* einfacher, aber Query-Last und Ingestion-Last würden sich gegenseitig
    blockieren; unabhängige Skalierung nicht möglich.
- **Konsequenzen:**
  - (+) Einfache Deployments, gemeinsame Transaktionen, wenig Overhead.
  - (+) Query API und Worker können später unabhängig skaliert werden.
  - (−) Disziplin bei Modulgrenzen im Monorepo erforderlich; gemeinsame Releases von API/Worker.
  - (−) Getrennte Skalierung einzelner Pipeline-Knoten nur über Worker-Pools.

## ADR-002

### Python/FastAPI als Backend- und Connector-Stack

- **Status:** Ersetzt durch [ADR-016](#adr-016) (Bun-/TypeScript-Monorepo). Die ursprüngliche
  Entscheidung bleibt zur Historie erhalten; Python bleibt ausschließlich für spezialisierte
  KI-Sidecars (LiteLLM, Presidio, Docling/Tika/Tesseract) im Einsatz.
- **Kontext:** Die Kernarbeit umfasst Parsing, NLP, Embeddings, Presidio, LiteLLM und
  Datenbankzugriffe. Das Team ist klein; eine zweite Sprache für Kerndienste erhöht Komplexität.
- **Entscheidung:** Backend, Worker und Connector-SDK werden in Python 3.12 mit FastAPI,
  Pydantic v2, SQLAlchemy 2 und Alembic umgesetzt.
- **Alternativen:**
  - *Go für APIs/Connector-Runtime + Python für ML:* bessere Rohleistung, aber zwei Toolchains,
    doppelte Serialisierung und höherer Wartungsaufwand.
  - *Node.js/TypeScript durchgängig:* starke UI-Integration, aber schwächere Nähe zu
    ML-/Parsing-Ökosystemen (Docling, Presidio, vLLM-Clients).
- **Konsequenzen:**
  - (+) Direkte Nutzung von Docling, Presidio, LiteLLM, SQLAlchemy, pytest.
  - (+) Einheitliche Typisierung mit Pydantic (API- und Spec-Schemas).
  - (−) CPU-/GIL-Grenzen bei Parsing/Embedding → Worker als Prozesse, Batch-Verarbeitung,
    bei Bedarf native/GPU-Sidecars.
  - (−) Leistungsoptimierung erforderlich (Connection Pooling, Async I/O, Streaming).

## ADR-003

### Deklarative YAML-Pipeline-Spezifikationen als Source of Truth

- **Status:** Akzeptiert
- **Kontext:** Kunden und Partner wollen Pipelines versionieren, testen, klonen und per GitOps
  ausrollen. Eine reine UI-Konfiguration in der Datenbank wäre schwer prüfbar und nicht
  portable.
- **Entscheidung:** Jede Pipeline wird als YAML/JSON nach `apiVersion: map/v1` beschrieben.
  Die Datenbank speichert unveränderliche, validierte Snapshots; die Studio-UI ist ein Editor
  für diese Spezifikationen.
- **Alternativen:**
  - *Nur Datenbank/UI-Konfiguration:* einfacher für Gelegenheitsnutzer, aber schlecht
    versionierbar und GitOps-unfreundlich.
  - *Nur Code (Python-DAGs):* maximal flexibel, aber für Admins/Consultants zu technisch und
    schwer abzusichern.
- **Konsequenzen:**
  - (+) Versionierung, Diff, Review, Rollback und Export/Import sind Standard.
  - (+) Schema-Validierung verhindert ungültige Kombinationen vor der Ausführung.
  - (−) Spec-Schema muss versioniert und migrationsfähig gehalten werden.
  - (−) Komplexe dynamische Logik (Schleifen, Bedingungen) benötigt definierte Kontrollknoten
    oder spätere Erweiterungen.

## ADR-004

### PostgreSQL als System of Record

- **Status:** Akzeptiert
- **Kontext:** Die Plattform braucht transaktionale Metadaten, ACLs, Jobs, Audit-Logs und
  einen einfachen Startpunkt – ohne zusätzliche Infrastruktur für jede Aufgabe.
- **Entscheidung:** PostgreSQL 16 ist das System of Record für alle fachlichen Metadaten,
  Pipeline-Specs, ACLs, Job-Queue (ADR-011), Audit und Query-Logs. Row-Level-Security schützt
  Mandantentrennung zusätzlich zur Anwendungslogik.
- **Alternativen:**
  - *Getrennte Stores für Metadaten, Jobs, Audit, Vektoren:* spezialisiert, aber mehr Betrieb,
    mehr Konsistenzprobleme, höhere Einstiegshürde.
  - *Document DB (z. B. MongoDB) als Primärstore:* flexible Schemas, aber schwächere
    Integritätsgarantien und weniger standardisierte Betriebswerkzeuge.
- **Konsequenzen:**
  - (+) Eine Datenbank für Transaktionen, Backups, Point-in-Time-Recovery und RLS.
  - (+) Drizzle-ORM/`drizzle-kit`-Migrationen (ADR-016), vertraute Betriebsprozesse bei Kunden.
  - (−) Sehr große Vektor-/Volltextlasten erfordern Qdrant/OpenSearch (ADR-005).
  - (−) Audit-Volumen und Job-Tabellen benötigen Partitionierung/Retention-Konzepte.

## ADR-005

### Multi-Target-Index mit pgvector-Baseline, Qdrant/OpenSearch als Enterprise-Profil

- **Status:** Akzeptiert
- **Kontext:** Der MVP soll mit möglichst wenigen Komponenten laufen. Gleichzeitig brauchen
  Enterprise-Kunden hohe Skalierung, starke Metadatenfilter und lexikalische/Hybrid-Suche.
- **Entscheidung:** Der Index wird über eine interne `IndexAdapter`-Schnittstelle abstrahiert.
  MVP-Baseline ist PostgreSQL mit pgvector und tsvector-Volltextsuche. Enterprise-Profile
  ergänzen Qdrant (Vektoren) und OpenSearch (BM25/Hybrid). Chunks werden über eine Outbox
  idempotent in alle konfigurierten Ziele geschrieben.
- **Alternativen:**
  - *Nur Qdrant ab MVP:* leistungsfähig, aber zusätzlicher Dienst und Betriebsaufwand für
    kleine Installationen.
  - *Nur pgvector:* einfach, aber bei 100 Mio.+ Chunks und hoher Query-Last begrenzt.
  - *Nur OpenSearch:* starke Suche, aber schwergewichtiger Betrieb; Vektor-Features je Version
    unterschiedlich.
- **Konsequenzen:**
  - (+) MVP bleibt schlank; Kunden können später ohne Neuindexierung auf Qdrant/OpenSearch
    erweitern (Reindex über Pipeline-Version).
  - (+) Austauschbarkeit verhindert Vendor-Lock-in.
  - (−) Mehrere Schreibpfade und Konsistenzprüfungen nötig (Outbox, Reconcile-Job).
  - (−) Unterschiedliche Filter-/Score-Semantiken müssen im Adapter normalisiert werden.

## ADR-006

### Serverseitige ACL-Erzwingung im Query-Pfad (Fail-Closed)

- **Status:** Akzeptiert
- **Kontext:** Ein Berechtigungsleck ist ein Compliance-Showstopper. Berechtigungen aus Quellen
  (NTFS, SharePoint, DocuWare) müssen zuverlässig in die Suche einfließen.
- **Entscheidung:** ACLs sind Pflichtbestandteil jedes Chunks. Der Query-Service filtert
  serverseitig nach `tenant_id`, `acl_status=valid`, erlaubten und verbotenen Principals und
  prüft Treffer vor der Kontextübergabe an das LLM nach. Fehlende, unauflösbare oder veraltete
  ACLs führen zum Ausblenden.
- **Alternativen:**
  - *ACL-Prüfung im Client/UI:* unsicher, nicht auditierbar.
  - *Post-Filterung nach LLM-Antwort:* zu spät, leakt Inhalte in den Kontext.
  - *Prompt-basierte Rechteprüfung:* nicht deterministisch, ungeeignet.
- **Konsequenzen:**
  - (+) Rechte werden deterministisch und testbar durchgesetzt.
  - (+) ACL-Leak-Tests können als hartes Gate in CI laufen.
  - (−) Gruppenauflösung und ACL-Sync werden zum kritischen Pfad (H6.2).
  - (−) ACL-Filter müssen in pgvector, Qdrant und OpenSearch konsistent implementiert sein.

## ADR-007

### LiteLLM als zentrales AI-Gateway

- **Status:** Akzeptiert
- **Kontext:** Embeddings, Reranking und LLM-Antworten sollen über lokale Modelle und
  EU-gehostete Cloud-Modelle laufen – einheitlich, budgetiert und ohne Codeänderungen bei
  Modellwechsel.
- **Entscheidung:** LiteLLM Proxy ist das einzige Gateway zu Modellen. Query API und Worker
  rufen ausschließlich das Gateway auf (OpenAI-kompatible Endpunkte für Chat/Embeddings/Rerank).
  Routing, virtuelle Keys, Budgets, Rate-Limits, Fallbacks und Logging werden dort zentral
  konfiguriert.
- **Alternativen:**
  - *Direkte SDK-Aufrufe in Diensten:* einfacher Start, aber kein zentrales Budget/Logging und
    verstreute Credentials.
  - *Eigenes Gateway:* maximale Kontrolle, aber unnötiger Entwicklungs- und Wartungsaufwand.
  - *Cloud-spezifische Gateways:* Vendor-Lock-in, widerspricht Souveränitätsziel.
- **Konsequenzen:**
  - (+) Ein Ort für Modell-Policies, Budgets und Provider-Wechsel.
  - (+) Lokale (vLLM/Ollama/TEI) und externe Routen teilen dieselbe Schnittstelle.
  - (−) Gateway ist kritischer Pfad; Ausfall betrifft alle Modellaufrufe → Healthchecks,
    Fallbacks, Read-only-Degradation.
  - (−) LiteLLM-Versionen und Konfigurationsschema müssen gepinnt und getestet werden.

## ADR-008

### Presidio als PII-Schutz vor externen Modellaufrufen

- **Status:** Akzeptiert
- **Kontext:** Bei externen Modellrouten dürfen personenbezogene Daten die EU-/Kundenumgebung
  nur nach Policy verlassen. Gleichzeitig sollen Antworten für berechtigte Nutzer vollständig
  bleiben.
- **Entscheidung:** Ein `pii-guard`-Dienst (Presidio Analyzer/Anonymizer) wird vor externen
  LLM-Aufrufen vom Gateway aufgerufen. Erkannte PII wird pseudonymisiert; das Mapping bleibt
  lokal und wird für die Re-Hydration der Antwort verwendet. Bei lokalen Modellrouten ist PII
  standardmäßig nicht blockiert, kann aber policybasiert ebenfalls redigiert werden.
- **Alternativen:**
  - *Keine PII-Prüfung:* rechtlich riskant, besonders bei US-Modellanbietern.
  - *Nur Regex-Regeln:* schnell, aber hohe Fehlerquote bei Namen, Adressen, Kontext.
  - *Externe DLP-Dienste:* zusätzliche Abhängigkeit und Datenabfluss.
- **Konsequenzen:**
  - (+) Externe Routen werden datenschutzfreundlicher; Audit kann PII-Redaktion nachweisen.
  - (+) Adaptierbar für Deutsch (Custom Recognizer für Steuernummern, IBAN, Personalnummern).
  - (−) Zusätzliche Latenz und mögliche Fehlerkennungen → konfigurierbare Schwellenwerte,
    Telemetrie und Human-Review.
  - (−) Re-Hydration-Mapping muss sicher gespeichert und nach der Anfrage gelöscht werden.

## ADR-009

### EU-first-Modellrouting, externe Routen nur per Opt-in

- **Status:** Akzeptiert
- **Kontext:** Datenlokalität und Vermeidung von US-Abhängigkeiten sind Kernversprechen. Gleichzeitig
  können externe Modelle Qualität oder Kosten verbessern.
- **Entscheidung:** Standardmäßig sind nur lokale Modelle und EU-gehostete Modellrouten erlaubt.
  Jede externe Route (auch EU-gehostete US-Anbieter) muss von einem Workspace Admin explizit
  aktiviert werden; die Policy nennt Anbieter, Region, Datenklassifizierung und PII-Regel.
- **Alternativen:**
  - *Alle Anbieter standardmäßig erlauben:* bequem, aber widerspricht Souveränitätsversprechen.
  - *Nur lokale Modelle:* maximale Souveränität, aber Kunden mit Bedarf an Spitzenmodellen
    fehlt die Option.
- **Konsequenzen:**
  - (+) Souveräne Defaults; externe Nutzung ist dokumentiert und auditierbar.
  - (+) Förderfähigkeit und Kundenvertrauen werden gestärkt.
  - (−) Zusätzliche Komplexität in Policy-UI, Audit und Tests.
  - (−) Modellqualität lokaler Modelle muss kontinuierlich evaluiert werden.

## ADR-010

### Self-Hosting über Docker Compose (MVP) und Helm (Enterprise), Air-Gapped als Bundle

- **Status:** Akzeptiert
- **Kontext:** Kunden wollen on-premises, in privater Cloud oder air-gapped betreiben. Der
  Einstieg muss niedrigschwellig sein, der Enterprise-Betrieb hochverfügbar.
- **Entscheidung:** Compose ist das Referenz-Deployment für MVP, Entwicklung und kleine
  Produktion. Helm ist das Enterprise-Deployment für Kubernetes (HA, Skalierung, GitOps).
  Air-Gapped wird über signierte Offline-Bundles (Images, Charts, Modelle, SBOM) unterstützt.
- **Alternativen:**
  - *Nur Kubernetes:* standardisiert, aber zu hohe Einstiegshürde für Piloten/Mittelstand.
  - *Nur Compose:* einfach, aber keine HA-/Skalierungsstory für Enterprise.
  - *Nur Managed Cloud:* widerspricht Self-Hosting-Kern.
- **Konsequenzen:**
  - (+) Niedrige Einstiegshürde und klarer Enterprise-Pfad.
  - (−) Zwei Deployment-Pfade müssen getestet und dokumentiert werden.
  - (−) Air-Gapped erfordert Offline-Update-Prozess und Lizenz-Grace-Perioden.

## ADR-011

### Durable Job-Queue auf PostgreSQL (Outbox + SKIP LOCKED) im MVP

- **Status:** Akzeptiert
- **Kontext:** Ingestion, Embedding, Evaluation und Retention sind langlaufende, wiederholbare
  Aufgaben. Ein zusätzlicher Message-Broker (Kafka/RabbitMQ) erhöht den Betriebsaufwand im
  Self-Hosting deutlich.
- **Entscheidung:** Jobs werden in PostgreSQL-Tabellen persistiert und von Workern mit
  `FOR UPDATE SKIP LOCKED` beansprucht. Eine Outbox-Tabelle treibt Index-/Event-Updates
  zuverlässig voran. Ein optionaler Adapter für Temporal oder einen Broker kann später für
  sehr große Installationen ergänzt werden.
- **Alternativen:**
  - *RabbitMQ/Kafka ab MVP:* leistungsfähig, aber zusätzliche Infrastruktur, Monitoring und
    Fehlerdomänen.
  - *Redis-Queue:* einfach, aber schwächere Persistenz-/Zustellgarantien ohne Zusatzkonfiguration.
  - *Celery + Redis:* verbreitet, aber mehr bewegliche Teile und schwerer zu auditieren.
- **Konsequenzen:**
  - (+) Keine zusätzliche Infrastruktur; Jobs und fachliche Daten in einer Transaktion.
  - (+) Leicht zu sichern und zu inspizieren.
  - (−) Bei extrem hoher Jobrate kann PostgreSQL zum Flaschenhals werden → Partitionierung,
    Archivierung und optionaler Broker-Adapter.
  - (−) Eigene Worker-Loop-/Retry-Logik statt fertiger Broker-Features.

## ADR-012

### Zitat-Pflicht und Verweigerungsmodus (Citation-first Answer Contract)

- **Status:** Akzeptiert
- **Kontext:** Fachliche Nutzer brauchen prüfbare Antworten; Halluzinationen zerstören Vertrauen.
  Eine Antwort ohne Quellen ist im Enterprise-Kontext wertlos.
- **Entscheidung:** Die Query-API liefert generierte Antworten nur mit Quellenangaben auf
  Chunk-/Seitenebene. Fehlt ausreichende Evidenz, wird eine Verweigerung bzw. ein Hinweis auf
  unzureichende Quellen geliefert. Jede Zitation wird gegen die tatsächlich an das Modell
  übergebenen Chunks validiert.
- **Alternativen:**
  - *Antworten ohne Pflichtzitate:* flexibler, aber nicht prüfbar.
  - *Nur extraktive Antworten:* sicher, aber weniger nutzerfreundlich bei komplexen Fragen.
  - *Zitate optional je Prompt:* inkonsistent und schwer testbar.
- **Konsequenzen:**
  - (+) Vertrauen, Prüfbarkeit und Eval-Metriken (Citation Precision/Recall) werden Kernbestandteil.
  - (+) Verweigerung ist ein Erfolgskriterium, kein Fehler.
  - (−) Höhere Prompt-/Kontextkomplexität und ggf. längere Latenz.
  - (−) UI und API müssen Zitationsobjekte und Verweigerungsgründe sauber abbilden.

## ADR-013

### OpenTelemetry als einheitlicher Telemetrie-Standard

- **Status:** Akzeptiert
- **Kontext:** Ingestion, Retrieval und Modellaufrufe verteilen sich über mehrere Prozesse.
  Kunden benötigen eigene Observability-Stacks und Datenschutzvorgaben für Telemetrie.
- **Entscheidung:** Alle Dienste instrumentieren mit OpenTelemetry (Traces, Metriken, Logs über
  OTel-SDK/Collector). Span-Attribute enthalten IDs, Latenzen, Token-/Kostenwerte und Status,
  aber keine rohen Dokumentinhalte oder Klartext-Prompts. Telemetrie-Export ist opt-in.
- **Alternativen:**
  - *Proprietäre Agenten:* schnell integriert, aber Vendor-Lock-in.
  - *Nur Logs:* einfacher, aber schlechtere Diagnose und keine belastbaren SLOs.
- **Konsequenzen:**
  - (+) Kompatibel mit Prometheus, Grafana, Tempo, Jaeger, Loki und Kunden-SIEMs.
  - (+) Einheitliche Trace-ID über API, Worker, Gateway und Datenbank-Korrelation.
  - (−) Semantic-Conventions-Versionen müssen gepflegt werden.
  - (−) Redaktionsregeln für Telemetrie sind sicherheitskritisch und müssen getestet werden.

## ADR-014

### Apache-2.0 für den offenen Kern, kommerzielle Enterprise-Module, keine AGPL im Kern

- **Status:** Vorgeschlagen – Rechtsprüfung vor öffentlichem Release ausstehend
- **Kontext:** Das Open-Core-Modell braucht maximale Adoptionsfreundlichkeit für den Kern und
  einen belastbaren Schutz für Enterprise-Investitionen (DACH-Konnektoren, ACL-Sync, Audit,
  HA/Air-Gap). Bestimmte Drittwerkzeuge (z. B. Firecrawl) stehen unter AGPL-3.0.
- **Entscheidung:** Der Kern wird unter Apache-2.0 veröffentlicht; Enterprise-Module werden
  kommerziell lizenziert und als getrennte Pakete/Container ausgeliefert. AGPL-Komponenten
  werden nicht in den Kern gebündelt, sondern höchstens als optionale, getrennte Dienste
  angeboten. Beiträge über DCO (Signed-off-by), keine vollständige Copyright-Abtretung.
- **Alternativen:**
  - *MIT:* noch permissiver, aber ohne ausdrückliche Patentklausel.
  - *AGPL für den Kern:* starkes Copyleft, aber abschreckend für Enterprise- und Partner-IP.
  - *BUSL/SSPL:* schützt kommerziell stärker, untergräbt aber das Offenheits- und
    Souveränitätsversprechen.
- **Konsequenzen:**
  - (+) Breite Akzeptanz, Partner können Erweiterungen bauen, Kunden können auditieren.
  - (+) Klare Trennung schützt kommerzielle Investitionen.
  - (−) Rechtliche Prüfung von Lizenzkompatibilität und Markenführung erforderlich.
  - (−) Community-Kommunikation muss die Grenze transparent erklären (H8.1).

## ADR-015

### Docling als primärer Parser-Adapter mit austauschbarer Parser-Schnittstelle

- **Status:** Akzeptiert
- **Kontext:** Parsing-Qualität (Layout, Tabellen, Scans) ist der größte Hebel für RAG-Qualität.
  Gleichzeitig müssen verschiedene Formate und Kundenanforderungen abgedeckt werden, ohne die
  Pipeline-Engine an einen Parser zu koppeln.
- **Entscheidung:** Die Pipeline nutzt eine `Parser`-Schnittstelle mit normalisiertem
  Ausgabemodell (Seiten, Blöcke, Tabellen, Metadaten). Primärer Adapter ist Docling; für
  Formatbreite kommt Apache Tika hinzu, für OCR Tesseract (optional). Weitere Parser können
  als Adapter ergänzt werden.
- **Alternativen:**
  - *Nur Unstructured:* breite Formatunterstützung, aber Qualitäts-/Ressourcenprofil je Version
    schwankend.
  - *Nur kommerzielle Parser-APIs (z. B. LlamaParse, Reducto):* starke Qualität, aber externe
    Abhängigkeit und Datenabfluss – widerspricht Souveränitätsdefault.
  - *Eigener Parser:* zu hoher Aufwand, hohes Wartungsrisiko.
- **Konsequenzen:**
  - (+) Gute Layout-/Tabellenqualität ohne externe Abhängigkeit.
  - (+) Austauschbarkeit und kontrollierte Evaluation verschiedener Parser.
  - (−) Zusätzliche Container-Ressourcen (CPU/RAM) für Parsing und OCR.
  - (−) Parser-Versionen müssen gepinnt und in der Evaluation berücksichtigt werden.
  - (−) Docling/Tika/Tesseract bleiben Python-Sidecars/CLIs hinter einem JSON-Vertrag
    (ADR-016); der TypeScript-Worker orchestriert sie nur.

## ADR-016

### Bun-/TypeScript-Monorepo als Produkt-Stack (Hono, Drizzle, React, shadcn/ui, TanStack Query, Zustand)

- **Status:** Akzeptiert (ersetzt ADR-002)
- **Kontext:** Der H5.1-Start soll mit einer einheitlichen, typsicheren und schnell
  iterierbaren Toolchain erfolgen. Produkt-, Vertrags- und UI-Code sollen sich Typen teilen
  (API-Verträge, ACL-/Zitatlogik, Pipeline-Specs). Gleichzeitig bleibt das stärkste Ökosystem
  für Parsing (Docling/Tika/Tesseract), PII-Erkennung (Presidio) und LiteLLM im Python-Umfeld.
  Eine erzwungene Neuimplementierung dieser Sidecars in TypeScript wäre teuer und riskant.
- **Entscheidung:**
  - **Runtime & Workspaces:** Bun 1.4 mit Bun Workspaces, Turborepo als Task-Runner, Biome als
    Linter/Formatter. Alle Produkt-Apps und Packages sind TypeScript (strict) in einem Monorepo
    mit getrennten Verzeichnissen für Apps, Core, Domain, API, API-Client, UI, DB, Pipeline,
    Connector-SDK, Index-Adapter, Gateway-Client und Eval-Harness.
  - **Backend:** Hono auf Bun für Control API, Query API, Worker-Health und Mock-LLM;
    Zod für alle API-/Spec-Verträge; PostgreSQL 16 + pgvector als System of Record; Drizzle ORM
    und `drizzle-kit` für Schema und Migrationen.
  - **Frontend:** React 19, Vite, Tailwind CSS v4, shadcn/ui-Komponenten im Package `@map/ui`,
    TanStack Query für Server-State und Cache, Zustand für reinen Client-/UI-State.
  - **Python-Grenze:** LiteLLM, Presidio und Parser (Docling/Tika/Tesseract) bleiben als
    separate Sidecars/CLIs hinter klar definierten HTTP-/JSON-Verträgen. Sie werden nie aus
    dem TypeScript-Kern importiert oder in ihn hineinkopiert.
  - **Dev-/Referenzbetrieb:** Docker Compose mit PostgreSQL/pgvector, Redis, S3-kompatiblem
    SeaweedFS, LiteLLM, deterministischem Mock-LLM, Bun-APIs/Worker und Nginx-Web-Container.
- **Alternativen:**
  - *Python/FastAPI-Kern + TypeScript-Frontend (ADR-002):* starke ML-Nähe, aber zwei
    Kern-Toolchains, doppelte Typdefinitionen und langsamere Iteration über API/UI-Grenzen.
  - *Alles in Python inklusive UI-naher Logik:* einfacher Stack, aber schwächere
    Typsicherheit im Frontend und keine gemeinsame API-/Domain-Bibliothek.
  - *Node.js/npm statt Bun:* breiter etabliert, aber langsamer Install/Run, kein integrierter
    Test-Runner/Bundler und mehr Tooling-Konfiguration.
- **Konsequenzen:**
  - (+) Eine Sprache und ein Typsystem von der Datenbank-/API-Vertragsdefinition bis zur UI;
    Zod-Schemas werden von API, Client und Eval-Harness geteilt.
  - (+) Sehr schnelle lokale Entwicklungszyklen (Bun-Install/Run, Vite, Biome) und ein
    einheitliches Test-/Build-Modell über Turborepo.
  - (+) shadcn/ui-Komponenten sind quelloffen im Monorepo anpassbar; TanStack Query und
    Zustand trennen Server- und Client-State sauber.
  - (−) Zwei Runtimes (Bun/TypeScript im Kern, Python in Sidecars) müssen im Betrieb und in
    CI gepflegt werden; Sidecar-Verträge benötigen Contract-Tests.
  - (−) Schwere Dokument-Parser/OCR bleiben außerhalb des Kernprozesses; die
    Ressourcenplanung für Parser-Container bleibt bestehen (ADR-015).
  - (−) Das Team muss Bun-spezifische Betriebsdetails (isolierter Linker, Image-Basis,
    `trustedDependencies`) beherrschen; dokumentiert in README/CI.

## Verwandte Dokumente

- [Systemübersicht](./01-systemuebersicht.md)
- [Konnektoren & Ingestion](./02-konnektoren-und-ingestion.md)
- [Pipeline-Engine](./03-pipeline-engine.md)
- [Indexierung & Retrieval](./04-indexierung-und-retrieval.md)
- [KI-Gateway & Governance](./05-ki-gateway-und-governance.md)
- [Self-Hosting & Betrieb](./07-self-hosting-und-betrieb.md)
- [Doku-Standards & Mitarbeitsleitfaden](../mitarbeit/01-doku-standards.md)
- [H4 – Technische Architektur & ADRs](../roadmap/05-h4-technische-architektur.md)
