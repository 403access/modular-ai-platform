---
title: "H4 – Technische Architektur & ADRs"
sidebar_label: "H4 · Technische Architektur"
sidebar_position: 5
slug: /roadmap/h4-technische-architektur
description: Sub-Level-Roadmap für H4 – Systemarchitektur, Konnektoren, Pipeline, Index, KI-Gateway, APIs und ADRs.
---

# H4 – Technische Architektur & ADRs

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 0 – Fundierung |
| **Zeitfenster** | Wochen 3–8 |
| **Abhängigkeiten** | H1, H2 (laufend), H3 |
| **Status** | Abgeschlossen (Dokumentations-PR H4) |
| **PR-Titel** | `docs(h4): Technische Architektur und ADRs` |

## Ziel

H4 beschreibt, wie die Modular AI Platform technisch aufgebaut ist: Systemkontext und
Container, Konnektor- und Ingestion-Layer, deklarative Pipeline-Engine, Hybrid-Index und
Retrieval, KI-Gateway mit PII-Schutz, Datenmodell und APIs, Self-Hosting, Sicherheit,
Observability und die zugehörigen Architekturentscheidungen (ADRs).

## Exit-Kriterien

- Systemübersicht mit Kontext-, Container- und Vertrauensgrenzen ist dokumentiert.
- Jede Kernschicht (Konnektoren, Pipeline, Index/Retrieval, Gateway/Governance, Betrieb) hat
  ein technisches Architekturdokument mit Verträgen, Datenflüssen und Fehlermodi.
- Datenmodell (ER) und API-Verträge (REST/Streaming/Events) sind definiert.
- 16 ADRs dokumentieren die zentralen Entscheidungen mit Alternativen und Konsequenzen
  (ADR-016 ersetzt ADR-002 und legt den Bun-/TypeScript-Monorepo-Stack fest).
- Sicherheits-/DSGVO-Konzept, Self-Hosting-Topologien und Observability-/Evaluationskonzept
  sind konsistent mit den NFRs aus H3.5.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H4.1** | Systemkontext, Systemübersicht & Architekturentscheidungen | Systemübersicht, Container-Diagramm, ADR-001–ADR-016 | Jede Komponente, Vertrauensgrenze und Technologieentscheidung ist begründet. | 4 PT | Abgeschlossen |
| **H4.2** | Konnektor- & Ingestion-Layer | Connector-SDK-Vertrag, Sync-/ACL-/Delta-Fluss, Parser-Adapter, Fehlertaxonomie | Ein neuer Konnektor ist ohne Eingriff in die Pipeline-Engine ergänzbar; ACL-/Löschpfad ist definiert. | 4 PT | Abgeschlossen |
| **H4.3** | Modulare Pipeline-Engine | Pipeline-Spec, Knotentypen, Ausführungsmodell, Idempotenz, Dry-Run, Versionierung | Jede Pipeline ist als YAML spezifizierbar, versionierbar und reproduzierbar ausführbar. | 4 PT | Abgeschlossen |
| **H4.4** | Indexierungs- & Retrieval-Layer | Indexprofile, Hybrid-Retrieval, ACL-Filter, Reranking, Zitationsbildung, Query-Router | Suche ist mehrsprachig, hybrid, ACL-konform und liefert prüfbare Zitate; Konsistenz-/Löschpfad beschrieben. | 5 PT | Abgeschlossen |
| **H4.5** | KI-Gateway & Governance-Layer | Gateway-Architektur (LiteLLM), Presidio-Fluss, Modell-Policies, Budgets, Caching, Guardrails | Kein Modellaufruf umgeht das Gateway; externe Routen sind policy- und PII-geschützt. | 4 PT | Abgeschlossen |
| **H4.6** | Datenmodell & API-Verträge | ER-Modell, Kernentitäten, REST-/Streaming-APIs, Event-Schema, Fehler-/Idempotenzregeln | Entitäten und APIs sind konsistent mit H3 und den Komponenten; ACL-/Mandantenschutz ist Teil der Verträge. | 4 PT | Abgeschlossen |
| **H4.7** | Self-Hosting, Sicherheit, Observability & Evaluation | Deployment-Topologien, Bedrohungsmodell, DSGVO-Konzept, Telemetrie-/Eval-Architektur | Betrieb ohne US-Cloud ist möglich; Sicherheits-/Compliance-/Observability-Anforderungen sind abgedeckt. | 5 PT | Abgeschlossen |

## H4.1 – Systemkontext, Systemübersicht & Architekturentscheidungen

**Ziel:** Ein gemeinsames technisches Lagebild schaffen: Welche Komponenten gibt es, wo laufen
sie, welche Daten fließen wohin, welche Vertrauensgrenzen gelten und welche Entscheidungen
liegen zugrunde?

**Umfang:**

- Systemkontext (Nutzer, Quellsysteme, Identitätsprovider, Modellanbieter, Observability).
- Container-/Komponentenübersicht mit Verantwortlichkeiten, Technologie-Stack und Ports.
- Datenflüsse für Ingestion und Query (Sequenzdiagramme).
- Vertrauenszonen und Netzwerkgrenzen.
- 16 ADRs (ADR-001 bis ADR-016) zu Backend-Stack (ADR-016 ersetzt ADR-002), Datenhaltung,
  Indexprofilen, ACL-Erzwingung, AI-Gateway, PII-Schutz, EU-Routing, Deployment, Job-Queue,
  Zitatvertrag, Telemetrie, Lizenzierung und Parser-Adaptern.

**Lieferobjekte:** [Systemübersicht](../technische-architektur/01-systemuebersicht.md),
[Architekturentscheidungen](../technische-architektur/10-architekturentscheidungen.md).

**Akzeptanzkriterien:**

- [x] Kontext- und Container-Diagramm sind konsistent mit der Produktarchitektur (H3.1).
- [x] Jede Komponente hat eine klare Verantwortung und Schnittstelle.
- [x] Jede ADR nennt Kontext, Entscheidung, Alternativen und Konsequenzen.
- [x] Offene oder vorgeschlagene Entscheidungen (z. B. Lizenz) sind als solche markiert.

**Abhängigkeiten/Risiken:** Die Entscheidungen sind für die Dokumentationsbasis „akzeptiert“
und werden in H5/H7 anhand von Prototypen und Lasttests überprüft; Änderungen erfordern ein
neues oder ersetzendes ADR.

## H4.2 – Konnektor- & Ingestion-Layer

**Ziel:** Quellen unterschiedlichster Art einheitlich, ausfallsicher und berechtigungskonform
erschließen – ohne dass die Pipeline-Engine für jeden Quelltyp geändert werden muss.

**Umfang:**

- Connector-SDK-Vertrag (Lifecycle, Methoden, Config-Schema, Fehlertaxonomie) und Plugin-Paketierung.
- Sync-Ablauf mit Checkpoints, Delta-Erkennung, Idempotenz und Wiederaufnahme.
- canonical Document Model und ACL-/Principal-Sync inklusive Löschpropagation.
- Parser- und Normalisierungskette (Docling, Tika, Tesseract, Formate, Tabellen, Sprache).
- Secrets, Rate-Limits, Backpressure, Web-Crawler-Sandbox und Contract-Tests.

**Lieferobjekt:** [Konnektoren & Ingestion](../technische-architektur/02-konnektoren-und-ingestion.md).

**Akzeptanzkriterien:**

- [x] Ein neuer Konnektor kann als Plugin ergänzt werden, ohne Kernmodule zu ändern.
- [x] ACL-, Delta- und Löschpfad sind für jeden Konnektor verpflichtend beschrieben.
- [x] Fehlerklassen und Retry-Verhalten sind eindeutig definiert.
- [x] Parser-Adapter liefern ein normalisiertes Dokumentmodell mit Seiten-/Abschnittsinformation.
- [x] Crawler- und Dateizugriffe sind gegen SSRF/Missbrauch abgesichert.

**Abhängigkeiten/Risiken:** Konkrete API-Grenzen von DocuWare, DATEV und SAP werden in H6.1
per Spike geprüft. Risiko: uneinheitliche Delta-Fähigkeiten → Reconciliation-Scans und
Fortschrittsberichte pro Quelle.

## H4.3 – Modulare Pipeline-Engine

**Ziel:** Eine deklarative, versionierte und reproduzierbare Ausführungsschicht für
Verarbeitungsketten (Parsing → Chunking → Anreicherung → Embedding → Indexierung) schaffen.

**Umfang:**

- Pipeline-Spezifikation (`map/v1`) mit Schema, Beispiel und Knotentypen.
- Validierung (Schema, Semantik, Policy, Kompatibilität) und Dry-Run mit Beispieldokumenten.
- Ausführungsmodell: Job-Queue, Worker-Pools, Batches, Idempotenz, Retries, Dead-Letter.
- Versionierung, Index-Generationen, Rollback, Backfill und Reindexierung.
- Plugin-/Knoten-SDK, Ressourcenlimits und Telemetrie.

**Lieferobjekt:** [Pipeline-Engine](../technische-architektur/03-pipeline-engine.md).

**Akzeptanzkriterien:**

- [x] Jede Pipeline ist als YAML/JSON vollständig beschreibbar und wird vor Veröffentlichung validiert.
- [x] Veröffentlichte Versionen sind unveränderlich; Rollback und Reindexierung sind definiert.
- [x] Jeder Knoten hat klare Ein-/Ausgaben, Fehlerverhalten und Telemetrie.
- [x] Idempotenz und Wiederaufnahme sind über alle Stages hinweg sichergestellt.
- [x] Die Engine bleibt unabhängig von konkreten Konnektoren, Index-Backends und Modellanbietern.

**Abhängigkeiten/Risiken:** Die Engine nutzt die Job-Queue aus ADR-011; bei sehr hohen
Durchsätzen kann ein optionaler Broker-Adapter nötig werden. Risiko: Zu viele Knotentypen im
MVP → Fokus auf Parser, Chunker, Enricher, Embedder, Index-Writer.

## H4.4 – Indexierungs- & Retrieval-Layer

**Ziel:** Eine mehrsprachige, hybride und berechtigungskonforme Such- und Antwortschnittstelle,
die semantische, lexikalische und strukturierte Abfragen kombiniert und jede Antwort auf
prüfbare Quellen stützt.

**Umfang:**

- Indexprofile und `IndexAdapter`-Schnittstelle (pgvector/Postgres-FTS als Baseline,
  Qdrant/OpenSearch als Enterprise-Profil).
- Hybrid-Retrieval mit Pflichtfiltern, RRF-Fusion, Cross-Encoder-Reranking und ACL-Nachprüfung.
- Query-Router (semantisch, Faktensuche, Metadaten, strukturiert/Text-to-SQL mit Guardrails).
- Kontextaufbau, Zitationsbildung, Verweigerungsmodus und Answer-Modi.
- Cache-Sicherheit (ACL-/Tenant-Bindung), Konsistenz, Löschung, Skalierung und Fehlermodi.

**Lieferobjekt:** [Indexierung & Retrieval](../technische-architektur/04-indexierung-und-retrieval.md).

**Akzeptanzkriterien:**

- [x] Jeder Suchpfad erzwingt Tenant-, ACL- und Filterbedingungen serverseitig (Fail-Closed).
- [x] Hybride Suche, Reranking und Query-Routing sind als nachvollziehbare Pipeline beschrieben.
- [x] Zitate werden gegen die tatsächlich verwendeten Chunks validiert; ohne Evidenz keine Antwort.
- [x] Cache-Keys berücksichtigen Tenant und Berechtigungs-Snapshot (kein ACL-Leak über Cache).
- [x] Skalierungs- und Fehlerpfade (Index-Ausfall, stale ACLs) sind definiert.

**Abhängigkeiten/Risiken:** Gruppenexpansion zur Query-Zeit ist performancekritisch → Caching
effektiver Principals pro Nutzer/Session; Qdrant/OpenSearch-Adapter werden erst mit dem
Enterprise-Profil implementiert und getestet (H6). Text-to-SQL bleibt auf allowlistete
Read-only-Views beschränkt.

## H4.5 – KI-Gateway & Governance-Layer

**Ziel:** Alle Modellaufrufe (Embeddings, Reranking, LLM) laufen über einen zentralen,
policy-konformen und kostenkontrollierten Pfad – mit PII-Schutz, Budgets, Caching und Audit.

**Umfang:**

- Gateway-Architektur mit LiteLLM Proxy, `pii-guard` (Presidio), Model-Runtime-Adaptern und
  Modell-Policy-Engine.
- Modellrouten und EU-first-Policy; externe Routen nur per Opt-in.
- PII-Erkennung, Pseudonymisierung, Re-Hydration und Fail-Closed-Verhalten.
- Budgets, Rate-Limits, virtuelle Keys, Caching und Kosten-Telemetrie.
- Guardrails gegen Prompt Injection, Logging/Redaktion, Fehler- und Fallback-Strategien.

**Lieferobjekt:** [KI-Gateway & Governance](../technische-architektur/05-ki-gateway-und-governance.md).

**Akzeptanzkriterien:**

- [x] Kein Modellaufruf aus Query API oder Worker umgeht das Gateway.
- [x] Externe Routen sind standardmäßig deaktiviert und nur über explizite Policy nutzbar.
- [x] Bei externen Routen wird PII vor dem Verlassen der Umgebung erkannt und pseudonymisiert.
- [x] Budgets/Rate-Limits sind pro Workspace/Team durchsetzbar und sichtbar.
- [x] Logs/Traces enthalten keine rohen Prompts oder PII; Re-Hydration-Mappings sind kurzlebig.

**Abhängigkeiten/Risiken:** LiteLLM- und Presidio-Versionen werden gepinnt und getestet;
Presidio-Erkennung für deutsche PII (z. B. Steuer-ID, Personalnummer) benötigt Custom
Recognizer und Evaluation. Risiko: Fehlerkennungen reduzieren Antwortqualität → Schwellenwerte
konfigurierbar, Telemetrie und manuelle Stichproben.

## H4.6 – Datenmodell & API-Verträge

**Ziel:** Ein konsistentes, mandantenfähiges Datenmodell und stabile API-Verträge schaffen, auf
denen Studio, CLI, SDKs und Partnerintegrationen aufbauen können.

**Umfang:**

- ER-Modell und Kernentitäten (Mandanten, Nutzer, Quellen, Dokumente, Chunks, ACLs, Pipelines,
  Jobs, Evaluationen, Audit, Query-Logs).
- API-Konventionen: Authentifizierung, Autorisierung, Fehlerformat, Paginierung, Idempotenz,
  Versionierung, Rate-Limits.
- Control-API-, Query-API- und Streaming-Verträge mit Beispielen.
- Event-/Webhook-Schema und SDK-/OpenAPI-Strategie.
- Mandanten-/ACL-Schutz in jeder Schnittstelle.

**Lieferobjekt:** [Datenmodell & API-Verträge](../technische-architektur/06-datenmodell-und-apis.md).

**Akzeptanzkriterien:**

- [x] Jede Entität hat Zweck, Schlüsselbeziehungen und Mandantenbindung.
- [x] Query-API liefert ein klar definiertes Antwortobjekt mit Quellen, Status und Usage.
- [x] ACL-/Mandantenregeln sind Teil der API-Verträge (nicht nur der Implementierung).
- [x] Fehler-, Idempotenz- und Versionierungsregeln sind einheitlich definiert.
- [x] Events/Webhooks enthalten keine sensiblen Inhalte und sind signiert.

**Abhängigkeiten/Risiken:** Das Schema wird in H5 als Drizzle-Migration umgesetzt; Änderungen
erfolgen additiv mit Migrationspfad. Offene Punkte: physische Mandantenpartitionierung und
Aufbewahrung großer Audit-/Query-Log-Bestände (H6.3/H7.2).

## H4.7 – Self-Hosting, Sicherheit, Observability & Evaluation

**Ziel:** Die Architektur so vervollständigen, dass die Plattform souverän betrieben, gegen
Bedrohungen abgesichert, messbar überwacht und kontinuierlich evaluiert werden kann.

**Umfang:**

- Self-Hosting-Topologien (Compose, Kubernetes/Helm, Air-Gapped), Referenzhardware,
  Netzwerk-/Portlayout, Backups, Restore, Upgrades und DR.
- Bedrohungsmodell, Sicherheitskontrollen, Secure SDLC/Supply Chain, DSGVO-/AI-Act-Einordnung
  und Shared-Responsibility-Modell.
- OpenTelemetry-Telemetrie, SLOs, Alarme, Dashboards, FinOps und Evaluationsintegration.
- Exit-Kriterien H4 und Übergang zu H5/H7.

**Lieferobjekte:** [Self-Hosting & Betrieb](../technische-architektur/07-self-hosting-und-betrieb.md),
[Sicherheit & DSGVO](../technische-architektur/08-sicherheit-und-dsgvo.md),
[Observability & Evaluation](../technische-architektur/09-observability-und-evaluation.md).

**Akzeptanzkriterien:**

- [x] Ein Betrieb ohne US-Cloud ist mit dokumentierten Referenztopologien möglich.
- [x] Bedrohungen und Gegenmaßnahmen sind systematisch beschrieben; DSGVO-Rollen und
      AVV-/TOMs-Bausteine sind benannt.
- [x] Backups, Restore, Upgrades und Air-Gapped-Prozesse sind beschrieben.
- [x] Telemetrie, SLOs und Evaluationsläufe sind verzahnt; Telemetrie ist datenschutzfreundlich.
- [x] Offene Punkte für H5/H7 sind klar markiert.

**Abhängigkeiten/Risiken:** Konkrete Pen-Tests, Zertifizierungen und rechtlichen Prüfungen
erfolgen in H7.3/H7.4. Risiko: Referenzhardware und SLOs müssen in H5.5/H7.2 mit Lasttests
kalibriert werden.

## Exit-Kriterien H4

| Kriterium | Nachweis | Status |
| --- | --- | --- |
| Systemkontext, Container, Vertrauenszonen | `docs/technische-architektur/01-systemuebersicht.md` | [x] |
| 16 ADRs mit Alternativen und Konsequenzen | `docs/technische-architektur/10-architekturentscheidungen.md` | [x] |
| Konnektoren, Pipeline-Engine, Index/Retrieval, Gateway | H4.2–H4.5-Dokumente | [x] |
| Datenmodell, APIs und Events | `docs/technische-architektur/06-datenmodell-und-apis.md` | [x] |
| Self-Hosting, Sicherheit/DSGVO, Observability/Evaluation | H4.7-Dokumente | [x] |
| Architektur-Gate G0 vorbereitet | Offene Punkte markiert; bereit für H5-Start | [x] |

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H3 – Produktarchitektur & UX-Konzept](./04-h3-produktarchitektur-und-ux.md)
- [Produktarchitektur](../produktarchitektur/01-produktarchitektur.md)
- [Konnektor-Matrix](../validierung/02-konnektor-matrix.md)
- [Systemübersicht](../technische-architektur/01-systemuebersicht.md)
- [Konnektoren & Ingestion](../technische-architektur/02-konnektoren-und-ingestion.md)
- [Pipeline-Engine](../technische-architektur/03-pipeline-engine.md)
- [Indexierung & Retrieval](../technische-architektur/04-indexierung-und-retrieval.md)
- [KI-Gateway & Governance](../technische-architektur/05-ki-gateway-und-governance.md)
- [Datenmodell & APIs](../technische-architektur/06-datenmodell-und-apis.md)
- [Self-Hosting & Betrieb](../technische-architektur/07-self-hosting-und-betrieb.md)
- [Sicherheit & DSGVO](../technische-architektur/08-sicherheit-und-dsgvo.md)
- [Observability & Evaluation](../technische-architektur/09-observability-und-evaluation.md)
- [Architekturentscheidungen](../technische-architektur/10-architekturentscheidungen.md)
- [H5 – MVP – Sovereign Core](./06-h5-mvp-core-plattform.md)
- [H7 – Self-Hosting, Betrieb & Compliance](./08-h7-betrieb-und-compliance.md)
