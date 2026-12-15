---
title: Modulare Pipeline-Engine
sidebar_label: Pipeline-Engine
sidebar_position: 3
slug: /technische-architektur/pipeline-engine
description: Deklarative Pipeline-Spezifikation (map/v1), Knotentypen, Validierung, Ausführungsmodell, Versionierung, Rollback und Plugin-SDK der Pipeline-Engine.
---

# Modulare Pipeline-Engine

Dieses Dokument ist das Lieferobjekt von **H4.3**. Es beschreibt, wie Indexierungspipelines
spezifiziert, validiert, versioniert und ausgeführt werden.

## 1. Aufgaben und Grenzen

Die Pipeline-Engine:

- nimmt normalisierte Änderungsereignisse aus der Ingestion-Schicht (H4.2) entgegen,
- führt die in einer versionierten Spezifikation definierten Knoten aus,
- ruft Embeddings/Reranker ausschließlich über das AI-Gateway ab (H4.5),
- schreibt Chunks/Metadaten/ACLs transaktional und indexiert idempotent über die Index-Adapter,
- stellt Dry-Run, Fortschritt, Fehlerdiagnose, Rollback und Reindexierung bereit.

Sie enthält **keine** quellspezifische Logik (Konnektoren), **keine** Indeximplementierung
(Adapter) und **keine** Modellanbieter-Logik (Gateway).

> **Umsetzungsstand H5.3:** `packages/pipeline` implementiert Parser (HTML/PDF/DOCX/XLSX/CSV/TXT),
> Metadaten-Enrichment, strukturiertes Chunking, Batch-Embedding mit Redis-Cache und Dry-Run-CLI;
> `apps/worker` konsumiert die durable PostgreSQL-Queue (`FOR UPDATE SKIP LOCKED`, Heartbeats,
> Visibility-Timeout, Retry/Backoff, Dead-Letter) und schreibt Dokumente/Versionen/Chunks/ACLs
> transaktional mit Outbox (`@map/db`-Repositories). Die Control API versioniert `map/v1`-Specs
> (Validierung/Publish), führt Dry-Runs aus und reportet `pipeline_runs`. Docling-/Tika-/OCR-
> Sidecars, Objektspeicher-Zwischenartefakte und Reindex/Backfill-Jobs sind als Erweiterungen offen.

## 2. Pipeline-Spezifikation (`map/v1`)

### 2.1 Beispiel

```yaml
apiVersion: map/v1
kind: Pipeline
metadata:
  name: smb-contracts-hybrid
  description: "SMB-Verträge → Hybrid-Index (Deutsch/Englisch)"
spec:
  source_ref: src_smb_contracts
  acl_policy:
    mode: inherit          # inherit | public | manual
    fail_closed: true
  index_profile_ref: hybrid-eu-default
  nodes:
    - id: parse
      type: parser
      config:
        engine: docling          # docling | tika
        ocr: auto                # never | auto | always
        preserve_tables: true
        max_pages: 500
    - id: enrich
      type: metadata_enricher
      needs: [parse]
      config:
        language_detection: true
        extract: [title, doc_type, dates, parties]
    - id: chunk
      type: chunker
      needs: [enrich]
      config:
        strategy: structure_recursive
        max_tokens: 600
        overlap_tokens: 80
        keep_tables_whole: true
    - id: embed
      type: embedder
      needs: [chunk]
      config:
        model_ref: embedding-eu-default
        batch_size: 64
        cache: true
    - id: index
      type: index_writer
      needs: [embed]
      config:
        index_profile_ref: hybrid-eu-default
  retry_policy:
    max_attempts: 3
    backoff: exponential
  resource_profile: cpu-standard
```

### 2.2 Aufbau

| Feld | Bedeutung |
| --- | --- |
| `apiVersion: map/v1` | Version des Spezifikationsschemas; Breaking Changes nur in neuer `apiVersion` |
| `metadata.name` | Eindeutiger Name innerhalb eines Workspaces |
| `spec.source_ref` | Referenz auf die konfigurierte Quelle |
| `spec.acl_policy` | Wie ACLs behandelt werden; `fail_closed` ist im Kern immer `true` |
| `spec.index_profile_ref` | Zielprofil (Embedding-Modell, Index-Backends, Dimension, Distanzmaß) |
| `spec.nodes[]` | DAG aus Knoten mit `id`, `type`, `config`, optional `needs` |
| `spec.retry_policy`, `resource_profile` | Ausführungssteuerung |

### 2.3 Knotentypen (MVP und Erweiterungen)

| Knotentyp | Eingabe | Ausgabe | Konfiguration (Auszug) | Phase |
| --- | --- | --- | --- | --- |
| `parser` | Rohdokument | normalisiertes Dokument (Seiten, Blöcke, Tabellen) | `engine`, `ocr`, `preserve_tables`, `max_pages` | MVP |
| `metadata_enricher` | normalisiertes Dokument | Dokument + angereicherte Metadaten | Spracherkennung, Feldextraktion, Regeln | MVP |
| `chunker` | normalisiertes Dokument | Chunks mit Seiten-/Abschnittsbezug | Strategie, Tokenlimits, Overlap, Tabellenregeln | MVP |
| `embedder` | Chunks | Vektoren + Modell-/Dimensionsmetadaten | `model_ref`, Batchgröße, Cache | MVP |
| `index_writer` | Chunks + Vektoren + ACLs | Indexeinträge in Zielen | `index_profile_ref`, Upsert-Strategie | MVP |
| `classifier` | Chunks/Dokument | Labels (z. B. Vertrag, Rechnung, öffentlich/intern) | Label-Set, Schwellenwerte | Enterprise |
| `pii_redactor` | Chunks | redigierte Chunks für externe Nutzung | Presidio-Policy, Entitätsarten | Enterprise |
| `webhook_notifier` | Ereignis | HTTP-Call (nur erlaubte Ziele) | URL-Ref, Ereignisse | Später |

Jeder Knotentyp ist ein Plugin mit deklariertem Config-Schema, Ein-/Ausgabetypen, Fehlercodes
und Telemetrie-Attributen. Die Registry validiert beim Laden, dass alle in Specs referenzierten
Typen vorhanden und kompatibel sind.

## 3. Validierung und Dry-Run

Vor dem Speichern/Veröffentlichen laufen vier Prüfstufen:

| Stufe | Prüft | Beispiele |
| --- | --- | --- |
| **Schema** | YAML/JSON gegen JSON Schema (`map/v1`) | fehlende Pflichtfelder, unbekannte Knotentypen, ungültige Typen |
| **Semantik** | DAG-Korrektheit, Erreichbarkeit, Zyklen, Referenzen | `needs` zeigt auf unbekannten Knoten; Zyklus; kein `index_writer` |
| **Kompatibilität** | Zusammenspiel von Indexprofil, Embedding-Modell und Ziel-Backends | Embedding-Dimension passt nicht zu Qdrant-Collection; Reranker nicht verfügbar |
| **Policy** | Erlaubte Modelle/Routen, PII-Regeln, Egress, Lizenz/Connector-Verfügbarkeit | Modellroute durch Workspace-Policy verboten; Konnektor nicht in Edition enthalten |

**Dry-Run:** Führt die Pipeline für 3–5 ausgewählte Dokumente (oder manuell hochgeladene
Beispiele) in einer isolierten Sandbox aus. Die UI zeigt:

- Chunks mit Text, Seiten-/Abschnittsbezug, Tokenzahl und Metadaten,
- Parser-Warnungen (z. B. „kein Textlayer, OCR verwendet“),
- Embedding-Dimension, Tokenverbrauch und geschätzte Kosten,
- ACL-Abdeckung der Beispieldokumente.

Dry-Run-Ergebnisse werden nicht in den produktiven Index geschrieben und nach 24 Stunden
gelöscht.

## 4. Versionierung, Veröffentlichung und Index-Generationen

- **Unveränderliche Versionen:** Jede Veröffentlichung erzeugt eine neue `PipelineVersion`
  mit fortlaufender Nummer, `spec_hash`, Akteur, Zeit, Notiz und Validierungsergebnis.
- **Aktive Version:** Pro Pipeline ist genau eine Version aktiv (`active_version_id`).
  Bestehende Versionen bleiben lesbar und rollbackfähig.
- **Index-Generation:** Jede Veröffentlichung, die Chunking/Embedding/indexierte Felder ändert,
  erzeugt eine neue `index_generation` (z. B. `gen_2027_03_17_01`). Chunks und Indexeinträge
  tragen diese Generation; der Query-Pfad liest nur die aktive Generation der jeweiligen
  Pipeline.
- **Backfill/Reindex:** Ein Reindex-Job verarbeitet alle aktiven Dokumente der Quelle mit der
  neuen Version in die neue Generation. Nach erfolgreichem Abschluss (und optionaler
  Evaluation) wird die Generation atomar umgeschaltet (Pointer in PostgreSQL). Die alte
  Generation bleibt bis zum Ablauf der Rollback-Frist (z. B. 7 Tage) erhalten.
- **Rollback:** Zeigt der Pointer wieder auf die vorherige Generation/Version; neue
  Generationen werden erst nach Ablauf der Aufbewahrungsfrist gelöscht (asynchroner
  Maintenance-Job).
- **Freigabe (Enterprise):** Optionaler Vier-Augen-Workflow; ein Entwurf kann erst nach
  Bestätigung durch Workspace Admin/Data Steward veröffentlicht werden.

```mermaid
stateDiagram-v2
    [*] --> Draft: Spec erstellen/importieren
    Draft --> Validated: Validierung + Dry-Run ok
    Draft --> Draft: Änderung
    Validated --> Published: Veröffentlichen (Version n)
    Published --> Backfilling: Reindex in neue Generation
    Backfilling --> Active: Abschluss + Umschalten
    Active --> RolledBack: Rollback auf Version n-1
    RolledBack --> Active: Erneut umschalten / Fix
    Active --> Archived: Neue Version aktiv
```

## 5. Ausführungsmodell

### 5.1 Job-Erzeugung und Queue

- Änderungsereignisse aus der Ingestion werden in der Transaktion als **Outbox-Events**
  (`document.upserted`, `document.deleted`, `acl.changed`) gespeichert.
- Ein Dispatcher liest die Outbox und erzeugt `pipeline_run`-Jobs mit `dedupe_key`
  (`tenant_id`, `document_id`, `document_version`, `pipeline_version_id`), sodass doppelte
  Events keinen doppelten Lauf erzeugen.
- Worker beanspruchen Jobs aus PostgreSQL mit `FOR UPDATE SKIP LOCKED` (ADR-011). Es gibt
  getrennte Worker-Pools/Queues für `ingest`, `evaluation`, `maintenance` und optional `gpu`.

### 5.2 Ausführung eines Dokuments

1. Job laden, Kontext (Tenant, Spec-Snapshot, Index-Generation, ACL-Policy) auflösen.
2. **Knoten in topologischer Reihenfolge ausführen.** Zwischenergebnisse (normalisiertes
   Dokument, Chunks) werden im Objektspeicher unter einem deterministischen Key abgelegt
   (`tenant/source/doc/version/hash/...`), damit ein Retry nicht bei Null beginnt.
3. **Embeddings** werden gebatcht über das Gateway angefordert; bereits vorhandene Vektoren
   werden über den Embedding-Cache (Hash aus Text + Modell-ID + Dimension) wiederverwendet.
4. **Persistenz:** Dokumentstatus, Version, Chunks, ACLs und Outbox-Einträge werden in einer
   PostgreSQL-Transaktion geschrieben. Erst danach werden externe Indexe über den
   Outbox-Prozessor idempotent aktualisiert (Upsert mit deterministischer Chunk-ID).
5. **Abschluss:** Job-Status, Zähler, Dauer und Fehler werden aktualisiert; Trace/Metriken
   werden beendet; bei veraltetem `document_version` wird der Lauf als `superseded` beendet.

### 5.3 Idempotenz und Konsistenz

- **Deterministische IDs:** `chunk_id = hash(tenant_id, document_id, document_version, chunker_version, ordinal)`;
  Index-Upserts sind dadurch wiederholbar.
- **Versionsvergleich:** Ein Lauf für eine ältere `document_version` darf keine neuere
  Version überschreiben (`WHERE current_version <= :version`).
- **Outbox-Muster:** Externe Indexe (Qdrant/OpenSearch) und Webhooks werden erst nach
  erfolgreichem Commit und mit Wiederholungsversuchen aktualisiert; ein Reconcile-Job
  vergleicht regelmäßig PostgreSQL mit externen Indexen und repariert Abweichungen.
- **Tombstones:** Löschungen werden als `deleted_at` + Index-Delete-Outbox umgesetzt;
  Reindex-Jobs überspringen gelöschte Dokumente.

### 5.4 Retries und Fehler

| Fehler | Behandlung |
| --- | --- |
| Gateway 429/5xx, Timeout | Retry mit Backoff/Jitter gemäß `retry_policy`; Job bleibt `retrying` |
| Parser-Fehler (dokumentbezogen) | Dokument `parse_failed`, Job `completed_with_errors`; kein Retry |
| Policy-Block (Modellroute/PII) | Job `blocked`, Audit-Event, kein Retry ohne Konfigurationsänderung |
| Datenbanktransaktion fehlgeschlagen | Retry des gesamten Jobs (Zwischenartefakte sind idempotent wiederverwendbar) |
| Max. Versuche überschritten | Job in Dead-Letter-Queue (`failed`), Admin-Alarm mit Fehlerdetails und Retry-Aktion |

### 5.5 Ressourcen und Parallelität

- Worker lesen `resource_profile` (`cpu-standard`, `cpu-high`, `gpu-embedding`) und begrenzen
  parallele Jobs pro Pool (Semaphore) sowie Batchgrößen.
- Große Dokumente werden nicht aufgeteilt (ein Job pro Dokument), aber in der Verarbeitung
  gestreamt/gebatcht; sehr große Quellen werden über mehrere Sync-Runs und Parteien
  (Pfadpartitionen) verarbeitet.
- Ein globales Ingestions-Budget (Seiten/Minute, Tokens/Tag) verhindert Überlastung von
  Quellsystemen und Modellrouten.

## 6. Plugin-/Knoten-SDK

```ts
import type { PipelineNodeHandler } from '@map/pipeline';

export const parserNode: PipelineNodeHandler = {
  type: 'parser',
  description: 'Docling/Tika-Adapter: normalisiertes Dokument mit Seiten, Blöcken und Tabellen',
  async execute(ctx, node, input) {
    // input: Rohdokument-Referenz; ruft den Parser-Sidecar über einen JSON-Vertrag auf.
    return { document: await ctx.parsers.parse(node.config, input) };
  },
};
```

Regeln für Knoten:

- **Deterministisch und idempotent** (bei gleicher Eingabe/Konfiguration gleiches Ergebnis),
  Zufall/Zeit nur über injizierte Kontextdienste.
- **Keine Secrets in Fehlermeldungen**, keine direkten Modellaufrufe (nur `ctx.gateway`),
  keine direkten Indexzugriffe außer über `ctx.index`.
- **Versionierte Konfiguration:** Jede Änderung an Bedeutungen/Defaults erfordert eine neue
  `apiVersion` oder ein neues Plugin-Versionsschema.
- **Testbarkeit:** Jeder Knoten wird mit Golden-Files (Eingabe → erwartete Ausgabe) getestet.

## 7. Telemetrie

| Metrik/Span | Beschreibung |
| --- | --- |
| `pipeline_run_duration_seconds{pipeline,version,node}` | Dauer pro Lauf und Knoten |
| `pipeline_node_errors_total{node,error_class}` | Fehler nach Klasse |
| `pipeline_chunks_total`, `pipeline_tokens_total` | Verarbeitete Chunks/Tokens |
| `pipeline_backfill_progress{generation}` | Fortschritt von Reindexierung/Backfill |
| `embedding_cache_hits_total` | Cache-Trefferquote |
| Span-Folge `pipeline.run → node.parse → node.chunk → node.embed → index.upsert` | Korrelierte Trace-Kette |

## 8. Offene Punkte

| Thema | Beschreibung | Klärung |
| --- | --- | --- |
| Bedingte Verzweigungen | z. B. OCR nur bei Scans (aktuell über `ocr: auto` im Parser) | Bei Bedarf `router`-Knoten in späterer `apiVersion` |
| Sehr große Einzeldokumente | > 500 Seiten / 100 MB | Partitionierung in Sub-Dokumente mit gemeinsamer `document_id` |
| Externe Job-Adapter | Temporal/Broker für sehr hohe Durchsätze | Evaluieren, wenn PostgreSQL-Queue an Grenzen stößt |
| Knoten-Marktplatz | Partner-Knoten mit Signatur/Review | H8.2 (Partnerprogramm) |

## 9. Verwandte Dokumente

- [Konnektoren & Ingestion](./02-konnektoren-und-ingestion.md)
- [Indexierung & Retrieval](./04-indexierung-und-retrieval.md)
- [KI-Gateway & Governance](./05-ki-gateway-und-governance.md)
- [Datenmodell & APIs](./06-datenmodell-und-apis.md)
- [Architekturentscheidungen](./10-architekturentscheidungen.md)
- [H4 – Technische Architektur & ADRs](../roadmap/05-h4-technische-architektur.md)
