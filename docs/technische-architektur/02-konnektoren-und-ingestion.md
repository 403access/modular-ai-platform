---
title: Konnektoren & Ingestion
sidebar_label: Konnektoren & Ingestion
sidebar_position: 2
slug: /technische-architektur/konnektoren-und-ingestion
description: Connector-SDK-Vertrag, Sync- und ACL-Fluss, Delta-Crawling, Parser-Adapter, Fehlertaxonomie und Sicherheitsregeln der Ingestion-Schicht.
---

# Konnektoren & Ingestion

Dieses Dokument ist das Lieferobjekt von **H4.2**. Es beschreibt, wie die Modular AI Platform
Quellsysteme anbindet, Dokumente und Berechtigungen synchronisiert, Inhalte normalisiert und
Fehler behandelt.

## 1. Verantwortlichkeiten und Abgrenzung

**Die Ingestion-Schicht ist zuständig für:**

- Verbindung zu Quellsystemen, Authentifizierung und Secret-Nutzung,
- Discovery von Containern (Freigaben, Sites, Kabinette, Buckets, URLs),
- Voll- und Delta-Synchronisation von Dokumenten, Metadaten, ACLs und Principals,
- Ablage von Rohdokumenten im Objektspeicher und Normalisierung in ein kanonisches Dokumentmodell,
- Parser-Aufrufe (Docling, Tika, Tesseract), Sprache/Metadaten-Anreicherung und Chunk-Vorbereitung,
- Checkpoints, Idempotenz, Fehlerbehandlung, Rate-Limits und Telemetrie.

**Nicht zuständig:** Embedding-Berechnung und Index-Schreiben (Pipeline-Engine, H4.3),
Retrieval/Antwort (H4.4), Modell-Policies (H4.5), Rechteprüfung zur Query-Zeit (H4.4).

## 2. Connector-SDK-Vertrag

Jeder Konnektor ist ein TypeScript-Paket, das das `Connector`-Protokoll aus
`@map/connector-sdk` implementiert und über die `ConnectorRegistry` geladen wird
(Workspace-Paket oder Plugin-Verzeichnis). Die Runtime stellt Kontextobjekte für Secrets,
HTTP/SMB-Clients, Rate-Limiter, Checkpoints und Telemetrie bereit (ADR-016).

```ts
import type { Connector } from '@map/connector-sdk';
import { z } from 'zod';

const SmbConfigSchema = z.object({ share: z.string().min(1), path: z.string().default('/') });

export const smbConnector: Connector = {
  connectorType: 'smb',
  configSchema: SmbConfigSchema,
  capabilities: { acl: true, delta: true, principals: false },
  validateConfig: (config) => {
    const parsed = SmbConfigSchema.safeParse(config);
    return parsed.success
      ? { ok: true, issues: [] }
      : { ok: false, issues: parsed.error.issues.map((issue) => issue.message) };
  },
  async healthcheck(ctx) { /* Verbindung, Rechte, Version prüfen */ },
  async *discover(ctx) { /* Shares/Unterpfade liefern */ },
  async *sync(ctx, cursor) { /* ChangeEvents seit Cursor liefern */ },
  async fetch(ctx, ref) { /* Rohdokument + Metadaten abrufen */ },
  async fetchAcl(ctx, ref) { /* AclSnapshot liefern (fail-closed) */ },
};
```

### 2.1 Lebenszyklus-Methoden

| Methode | Aufgabe | Pflicht? |
| --- | --- | --- |
| `validate_config` | Schema-/Semantikprüfung der Konfiguration ohne Seiteneffekte | Ja |
| `healthcheck` | Erreichbarkeit, Rechte, Rate-Limit-Status, Version prüfen | Ja |
| `discover` | Container/Unterbereiche und deren ACL-Struktur liefern (für Auswahl und Vorschau) | Ja |
| `sync` | Änderungen seit Cursor als `ChangeEvent` liefern (Neu, Geändert, Gelöscht, ACL-Geändert) | Ja |
| `fetch` | Rohinhalt und Metadaten eines Dokuments abrufen | Ja |
| `fetch_acl` | Effektive ACL eines Dokuments liefern (oder `partial`/`missing` melden) | Ja |
| `sync_principals` | Benutzer/Gruppen und Mitgliedschaften aktualisieren | Nein (nur wenn Quelle Principals liefert) |

### 2.2 Config-Schema und Validierung

- Jeder Konnektor definiert ein Zod-Schema; die Studio-UI generiert daraus das Formular
  und zeigt eine YAML-Vorschau.
- Secrets werden **nie** im Config-Objekt gespeichert, sondern als `secret_ref` referenziert
  und vom Secret-Provider zur Laufzeit aufgelöst.
- `validate_config` prüft Pflichtfelder, Pfadnormalisierung (kein `..`-Ausbruch), erlaubte
  URL-Schemata und Größen-/Zeitgrenzen.

### 2.3 Plugin-Paketierung und Contract-Tests

- Konnektoren liegen als eigene TypeScript-Pakete (`@map/connector-<type>`) mit SemVer und
  Kompatibilitätsangabe zur SDK-Version vor; die Registry, das Contract-Test-Kit
  (`runConnectorContract`) und der SDK-Vertrag liegen in `packages/connector-sdk`.
- **H5.2-Umsetzung:** `connectors/smb`, `connectors/web`, `connectors/s3` und `connectors/m365`
  implementieren den Vertrag; `sync` liefert als letztes Ereignis ein `checkpoint`-Event mit dem
  persistierbaren Cursor. Das Contract-Kit prüft Config-Validierung, Healthcheck, Discovery,
  Voll-Sync, Fetch, ACL-Snapshot, unveränderten Delta-Lauf, Änderungs-Upsert und Löschpropagation.
- **H5.3-Umsetzung:** Die Control API persistiert den Sync-Report und enqueuet pro `upsert`/
  `acl_changed`/`deleted` einen durable Job (`jobs`, Dedupe-Key je Sync-Run). Der Worker beansprucht
  Jobs per `FOR UPDATE SKIP LOCKED`, führt Fetch/ACL/Pipeline/Index-Writer aus und schreibt
  Dokumente, Versionen, Chunks/Vektoren, ACL-Metadaten und Outbox-Events transaktional; Parser-
  Fehler landen mit Fehlerklasse in `pipeline_runs` und im Dead-Letter, ohne andere Jobs zu stoppen.
- **H6.1-Umsetzung:** `connectors/docuware` (Enterprise) und `connectors/exchange` (Enterprise)
  sind separate Pakete und über das Editions-Gate `MAP_EDITION` (Community/Enterprise) registriert;
  `connectors/webdav` und `connectors/nfs` ergänzen den Kern. Katalog/API/SDK führen `edition`,
  `maturity` und `documentationUrl`. DATEV/SAP sind als Partner-Spikes bewertet
  (`docs/validierung/05-datev-sap-spikes.md`).
- Enterprise-Konnektoren können als separate Container/Images ausgeliefert werden, um die
  Apache-2.0-Kernlizenz nicht zu vermischen (ADR-014).
- Jeder Konnektor muss eine gemeinsame Contract-Test-Suite bestehen: Config-Validierung,
  Discovery, voller Sync, Delta-Sync, Löschung, ACL-Snapshot, Fehler-/Retry-Verhalten und
  Idempotenz bei doppeltem Lauf.
- Neue Konnektoren werden im Katalog mit `connector_type`, Fähigkeiten (ACL, Delta, Principals)
  und Reifegrad (`experimental`, `beta`, `stable`) registriert.

## 3. Sync-Ablauf

```mermaid
sequenceDiagram
    autonumber
    participant API as control-api
    participant DB as postgres (Jobs, SyncRuns)
    participant W as worker
    participant C as Connector
    participant Src as Quellsystem
    participant S3 as object-store
    participant P as Parser/Chunker
    participant GW as ai-gateway
    participant Idx as IndexAdapter
    API->>DB: SyncRun + Job anlegen
    W->>DB: Job beanspruchen, SyncRun = running
    W->>C: sync(cursor)
    loop je ChangeEvent
        alt Deleted
            W->>DB: Tombstone + Chunks deaktivieren
            W->>Idx: delete(chunk_ids)
        else Upsert / AclChanged
            C-->>W: DocumentRef + Metadaten
            W->>C: fetch(ref) → FetchedDocument
            W->>S3: Rohdokument + SHA-256 speichern
            W->>C: fetch_acl(ref) → AclSnapshot
            W->>W: Hash-/Versionsvergleich (Idempotenz)
            W->>P: parse → normalize → chunk → enrich
            W->>GW: embeddings (Batch, Cache)
            W->>DB: Document/Version/Chunks/ACL/Outbox (Transaktion)
            W->>Idx: idempotenter Upsert (nach Commit/Outbox)
        end
        W->>DB: Cursor/Checkpoint aktualisieren
    end
    W->>DB: SyncRun = completed, Statistiken, AuditEvent
```

### 3.1 Checkpoints und Wiederaufnahme

- Jeder Sync-Lauf speichert einen **Checkpoint** (Cursor, letzter Zeitstempel, Seiten-/Pfadposition)
  pro Quelle und Modus (`full`, `delta`).
- Bei Abbruch wird der Lauf mit dem letzten konsistenten Checkpoint fortgesetzt; bereits
  verarbeitete Dokumente werden über `content_hash` und `document_version` erkannt und
  übersprungen (Idempotenz).
- Quellen ohne zuverlässiges Delta (z. B. reine SMB-Freigaben) nutzen einen periodischen
  **Reconciliation-Scan** (Pfadliste + mtime/Größe/Hash), der fehlende oder gelöschte Objekte
  erkennt. Der Scan ist gedrosselt und läuft außerhalb der Spitzenzeiten.

### 3.2 Änderungserkennung je Konnektor

| Konnektor | Primärer Delta-Mechanismus | Fallback |
| --- | --- | --- |
| SMB/CIFS | Change Notify + mtime/Größe | Periodischer Reconciliation-Scan |
| Microsoft 365 | Graph Delta Queries, Change Notifications (optional) | Vollständiger Delta-Abgleich |
| S3 | Last-Modified/ETag + Event Notifications (optional) | Listing + Hash-Vergleich |
| Web | ETag/Last-Modified/Content-Hash, Sitemap | Re-Crawl nach Intervall |
| DocuWare | Zeitstempel-/ID-basierte Abfrage, Webhooks falls verfügbar | Vollständiger Kabinettsabgleich |
| WebDAV/NFS | ETag/mtime, Change Notify (NFSv4) | Periodischer Scan |

## 4. Kanonisches Dokument- und ACL-Modell

### 4.1 Dokumentmodell

| Feld | Beschreibung |
| --- | --- |
| `external_id` | Stabile ID im Quellsystem (z. B. Graph-Item-ID, SMB-Pfad + Volume-ID, DocuWare-Dokument-ID) |
| `canonical_uri` | Normalisierte Quell-URI (ohne Secrets, z. B. `smb://fileserver/share/path/doc.pdf`) |
| `title`, `mime_type`, `language`, `size_bytes`, `content_hash` | Basismetadaten; Sprache wird beim Parsen/Enrichment erkannt |
| `source_modified_at`, `source_created_at` | Zeitstempel aus der Quelle (für Filter und Freshness) |
| `metadata` | Quellspezifische Zusatzfelder (z. B. DocuWare-Indexfelder, SharePoint-Spalten) |
| `raw_object_key`, `normalized_object_key` | Referenzen in den Objektspeicher |
| `acl_status` (`valid`, `partial`, `missing`, `stale`) | Steuert Abfragbarkeit (Fail-Closed) |

### 4.2 Normalisiertes Dokument (Parser-Ausgabe)

```json
{
  "document_id": "doc_01J...",
  "language": "de",
  "pages": [
    {
      "number": 3,
      "blocks": [
        {"type": "heading", "text": "2.1 Haftung", "level": 2},
        {"type": "paragraph", "text": "..."},
        {"type": "table", "rows": [["Frist", "Betrag"], ["30 Tage", "5.000 EUR"]]}
      ]
    }
  ],
  "metadata": {"title": "Rahmenvertrag 2026", "doc_type": "contract"}
}
```

- **Seiten- und Abschnittsbezug** bleibt erhalten, damit Chunks und Zitate auf Seite/Abschnitt
  verweisen können.
- **Tabellen** werden als strukturierte Blöcke gespeichert und für die Suche sowohl als Text
  als auch optional als Tabellen-JSON vorgehalten.
- **OCR** wird nur bei Bedarf (Scan/kein Textlayer) oder per Konfiguration aktiviert; das
  Ergebnis wird mit Konfidenzwerten und Parser-Version gespeichert.

### 4.3 ACL- und Principal-Sync

- `fetch_acl` liefert pro Dokument:
  - `status`: `valid` (vollständig), `partial` (teilweise/nicht auflösbar), `missing`, `stale`,
  - `entries`: Liste aus `(principal_ref, effect=allow|deny, inherited_from)`,
  - `source_acl_version` / `acl_synced_at`.
- **Principals:** Interne Entität `Principal` mit `source_system`, `external_id` (z. B. SID,
  Entra-Object-ID), `type` (`user`, `group`, `service`, `everyone`), `status`.
  Gruppenmitgliedschaften werden mit Gültigkeitszeitraum gespeichert.
- **Auflösung:** Wenn ein Konnektor Gruppen-ACLs liefert, werden diese referenziert; die
  Expansion auf den Nutzer erfolgt zur Query-Zeit über die Gruppenmitgliedschaften (H4.4).
  Unbekannte Gruppen → `partial` → Dokument nicht abfragbar, bis Admin auflöst.
- **ACL-Änderungen ohne Inhaltsänderung** müssen als `ChangeEvent(type=AclChanged)` erkannt
  und als neue `acl_version` indexiert werden.
- **Löschung:** Erzeugt Tombstone + entfernt Chunks/Vektoren aus allen Indexzielen; die
  Löschung wird im Audit protokolliert.

## 5. Parser- und Normalisierungskette

```mermaid
flowchart LR
    A["Rohdokument<br/>(Object Store)"] --> B{"MIME-Typ /<br/>Format"}
    B -->|PDF, DOCX, PPTX, XLSX, HTML| C["Docling-Adapter<br/>Layout, Tabellen"]
    B -->|weitere Formate| D["Tika-Adapter<br/>Formatbreite"]
    B -->|Scan / Bild| E["OCR: Tesseract<br/>(optional)"]
    C --> F["Normalisiertes Dokument<br/>Seiten · Blöcke · Tabellen"]
    D --> F
    E --> F
    F --> G["Enrichment<br/>Sprache, Metadaten, Entitäten"]
    G --> H["Chunker<br/>(H4.3)"]
```

**Regeln:**

1. **Adapter statt Monolith:** Parser implementieren eine gemeinsame Schnittstelle und liefern
   dasselbe normalisierte Modell inklusive `parser_name`, `parser_version`, `ocr_used`.
2. **Sicherheit:** Parser laufen in isolierten Worker-Prozessen mit Ressourcenlimits
   (CPU, RAM, Zeit, temporäres Verzeichnis); keine Netzwerkzugriffe während des Parsens;
   Makros/aktive Inhalte in Office-Dateien werden nicht ausgeführt.
3. **Determinismus:** Gleiche Eingabe + gleiche Parser-Version = gleiches Ergebnis; die
   Parser-Version geht in die Normalisierungs-Metadaten ein.
4. **Fehlerverhalten:** Nicht parsebare Dateien werden als `Document(status=parse_failed)` mit
   Fehlercode gespeichert und im Sync-Report ausgewiesen; der Rest des Laufs geht weiter.
5. **Größenlimits:** Konfigurierbare Maximalgröße pro Dokument (z. B. 100 MB) und Seitenzahl;
   Überschreitung → `skipped` mit Begründung.

## 6. Secrets, Rate-Limits und Backpressure

- **Secrets:** Werden über den Secret-Provider (Datei/Env im Compose-Betrieb, externe
  Secret-Manager im Enterprise-Betrieb) aufgelöst; sie erscheinen nie in Logs, Traces,
  Pipeline-Specs oder API-Antworten.
- **Rate-Limits:** Jeder Konnektor erhält ein Token-Bucket-Limit pro Quelle und global;
  429/Retry-After-Antworten werden respektiert. Das Gateway limitiert zusätzlich Modellaufrufe.
- **Backpressure:** Worker begrenzen parallele Fetches/Parse-Jobs und Batch-Größen; die
  Job-Queue priorisiert interaktive Aufgaben nicht gegen Ingestion (getrennte Queues/Pools).
- **Idempotenz:** Dokumente werden über `(tenant_id, source_id, external_id, content_hash)`
  dedupliziert; doppelte Events erzeugen keine neuen Versionen oder Vektoren.

## 7. Fehlertaxonomie und Retry-Verhalten

| Fehlerklasse | Beispiele | Verhalten |
| --- | --- | --- |
| **Transient** | Timeout, 5xx, kurzzeitige Netzwerkstörung | Exponentielles Backoff mit Jitter, max. 5 Versuche, danach `failed` + Alert |
| **Rate limit** | HTTP 429, SMB-Throttling | Retry nach `Retry-After`/Backoff; Lauf bleibt `running` |
| **Auth** | abgelaufenes Secret, 401/403 | Kein automatischer Endlos-Retry; SyncRun `failed_auth`, Admin-Benachrichtigung |
| **Permanent (Dokument)** | defekte Datei, Passwortschutz, Größenlimit | Dokument `skipped`/`parse_failed`, Lauf läuft weiter |
| **Permanent (Konfiguration)** | ungültiger Pfad, fehlende Berechtigung | Validierung schlägt fehl, Lauf startet nicht |
| **ACL-Problem** | nicht auflösbare SIDs, `partial` | Dokument `acl_status=partial` (nicht abfragbar), Warnung im Sync-Report |
| **Policy-Block** | Egress-Ziel nicht erlaubt, SSRF-Verdacht | Request blockiert, Security-Audit-Event, Lauf ggf. abbrechen |

Jeder Fehler wird mit Code, Kurzbeschreibung, Quelle, Dokument-ID (falls vorhanden) und
`trace_id` protokolliert; die API liefert eine verständliche Meldung mit Handlungsempfehlung.

## 8. Sicherheitsregeln für Konnektoren

- **Least Privilege:** Lesezugriff, keine Schreibrechte in Quellen; separate Service-Accounts
  pro Quelle, wo möglich.
- **Web-Crawler-Sandbox:** Egress-Proxy mit Allowlist; DNS-Auflösung und IP-Prüfung gegen
  private/link-local/Metadaten-Adressen (SSRF-Schutz); Redirect-Prüfung pro Hop;
  `robots.txt`-Beachtung (konfigurierbar, aber standardmäßig aktiv); Größen- und Tiefenlimits;
  kein Zugriff auf `file://`, `gopher://` oder interne Hostnamen.
- **SMB/NFS:** Keine Mounts mit `root`-Rechten im Container; Path-Traversal-Schutz; Trennung
  von Quell-Hosts über Allowlist.
- **M365/DocuWare:** OAuth-App mit minimalen Application Permissions, Token-Rotation,
  Tenant-Bindung; keine Nutzer-Delegation im Hintergrund ohne explizite Konfiguration.
- **Datei-Uploads (später):** Virenscan (ClamAV optional) vor Parsing; Quarantäne bei Fund.

## 9. Telemetrie und Betrieb

| Metrik / Span | Beschreibung |
| --- | --- |
| `ingest_sync_duration_seconds` | Dauer eines Sync-Laufs pro Quelle/Modus |
| `ingest_documents_total{result}` | Verarbeitete/übersprungene/fehlgeschlagene Dokumente |
| `ingest_pages_total` | Verarbeitete Seiten (für Durchsatz/Kosten) |
| `ingest_acl_status_total{status}` | Verteilung der ACL-Status |
| `ingest_freshness_lag_seconds` | Verzögerung zwischen Quelländerung und Indexaktualisierung |
| `parser_duration_seconds{parser,version}` | Parsing-Dauer und Fehlerquote |
| Span `sync.run → document.process → parse → embed → index` | Korrelierte Trace-Kette mit `trace_id` |

## 10. Umsetzungsreihenfolge

| Phase | Konnektoren / Umfang |
| --- | --- |
| **H5.2 (MVP)** | SMB, Web, S3, M365 (read-only); ACL-Snapshot-Grundlogik; Docling/Tika-Basis; Contract-Tests |
| **H6.1/H6.2 (Enterprise)** | DocuWare, WebDAV, NFS, Exchange Online; AD-/Entra-Prinzipal-Sync; erweiterte ACL-Auflösung |
| **Später** | DATEV, SAP, Confluence/Jira/Teams, relationale DBs |

## 11. Verwandte Dokumente

- [Systemübersicht](./01-systemuebersicht.md)
- [Pipeline-Engine](./03-pipeline-engine.md)
- [Indexierung & Retrieval](./04-indexierung-und-retrieval.md)
- [Datenmodell & APIs](./06-datenmodell-und-apis.md)
- [Architekturentscheidungen](./10-architekturentscheidungen.md)
- [Konnektor-Matrix](../validierung/02-konnektor-matrix.md)
- [H4 – Technische Architektur & ADRs](../roadmap/05-h4-technische-architektur.md)
