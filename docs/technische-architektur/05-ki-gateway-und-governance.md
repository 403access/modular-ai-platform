---
title: KI-Gateway & Governance
sidebar_label: KI-Gateway & Governance
sidebar_position: 5
slug: /technische-architektur/ki-gateway-und-governance
description: LiteLLM-Gateway, Presidio-PII-Schutz, Modellrouten, EU-first-Policy, Budgets, Caching, Guardrails und Audit der KI-Governance-Schicht.
---

# KI-Gateway & Governance

Dieses Dokument ist das Lieferobjekt von **H4.5**. Es beschreibt, wie die Modular AI Platform
alle Modellaufrufe (LLM, Embeddings, Reranking) zentral steuert, absichert und kostenmäßig
kontrolliert.

## 1. Komponenten und Verantwortlichkeiten

| Komponente | Verantwortung |
| --- | --- |
| **`ai-gateway` (LiteLLM Proxy)** | Einziger Einstiegspunkt für Modellaufrufe; OpenAI-kompatible Endpunkte (`/v1/chat/completions`, `/v1/embeddings`, `/rerank`); Routing, virtuelle Keys, Budgets, Rate-Limits, Retries/Fallbacks, Usage-Logging |
| **`pii-guard` (Presidio-Wrapper)** | Erkennung, Anonymisierung/Pseudonymisierung von PII; Re-Hydration-Mapping; Custom Recognizer für DACH-PII |
| **Model-Runtime (lokal, optional)** | vLLM (Chat/Completion), Hugging Face TEI (Embeddings/Reranking), Ollama (Entwicklung) |
| **Externe Modellrouten (optional)** | EU-gehostete Anbieter, z. B. Gemini über Vertex AI in einer EU-Region (z. B. Frankfurt), nur per Policy-Freigabe |
| **Policy-Engine (in Control API/DB)** | Versionierte `ModelPolicy` pro Workspace: erlaubte Routen, Regionen, Datenklassen, PII-Modus, Budgets |
| **Cache (Redis)** | Embedding-, Query-Embedding- und Rerank-Cache; optional Retrieval-Cache (ACL-gebunden, H4.4) |

**Grundregel:** Query API und Worker importieren **keine** Modell-SDKs für Anbieteraufrufe.
Sie sprechen ausschließlich das Gateway an (ADR-007). Damit existiert kein Seitenkanal an
Policies, Budgets oder PII-Schutz vorbei.

## 2. Architektur und Request-Fluss

```mermaid
flowchart LR
    subgraph Callers["Aufrufer"]
        Q["query-api"]
        W["worker"]
    end

    subgraph Gateway["ai-gateway (LiteLLM Proxy)"]
        A["Auth / Virtual Key<br/>Workspace, Route"]
        P["Policy Check<br/>Route, Budget, Rate-Limit"]
        C["Cache-Lookup<br/>(Embedding/Query/Rerank)"]
        R["Router<br/>Retry · Fallback · Timeout"]
    end

    subgraph Guard["pii-guard"]
        D["Presidio Analyze<br/>PII-Erkennung"]
        AN["Anonymize /<br/>Pseudonymize"]
        RE["Re-Hydrate"]
    end

    subgraph Targets["Modellziele"]
        L["Lokal: vLLM · TEI · Ollama"]
        X["Extern EU: z. B. Vertex AI<br/>(nur per Policy)"]
    end

    Q --> A
    W --> A
    A --> P --> C
    C -->|Miss| R
    R -->|"interne Route"| L
    R -->|"externe Route"| D --> AN --> X
    X --> RE --> R
    L --> R
    R --> Q
    R --> W
```

### 2.1 Ablauf einer externen Route

1. Aufrufer authentifiziert sich mit einem **virtuellen Key** (Workspace/Team, Route-Scope),
   nicht mit dem Modellanbieter-Schlüssel.
2. Gateway prüft Policy: Ist die Route für den Workspace erlaubt? Passt die Datenklasse?
   Ist das Budget verfügbar? Ist das Rate-Limit eingehalten?
3. Cache-Lookup für Embeddings/Rerank (sofern anwendbar).
4. Bei externer Route: `pii-guard` analysiert den Prompt/die Texte. Erkannte PII wird durch
   pseudonyme Platzhalter ersetzt (`<PII_PERSON_1>`, `<PII_IBAN_1>`). Das Mapping wird
   verschlüsselt und kurzlebig (TTL z. B. 15 Minuten) gespeichert, gebunden an `trace_id`.
5. Aufruf des externen Modells mit pseudonymisiertem Inhalt (TLS, EU-Region).
6. Antwort wird rehydriert (Platzhalter → Originalwerte) und an den Aufrufer zurückgegeben.
   Das Mapping wird unmittelbar nach der Antwort gelöscht.
7. Metriken/Usage werden ohne Inhalte gespeichert; optional redigierte Logs nur bei
   explizit aktiviertem Debugging.

### 2.2 Interne/lokale Route

- Kein externer Datenabfluss; PII-Redaktion ist optional (Policy `pii_mode: detect|redact|off`)
  und standardmäßig auf `detect` (Metriken) bzw. `off` für lokale Verarbeitung.
- Auch lokale Aufrufe laufen über das Gateway (Budgets, Usage, Healthchecks, einheitliche
  Schnittstelle).

## 3. Modellrouten und Policies

### 3.1 Route-Definition

| Feld | Beschreibung |
| --- | --- |
| `route_id` | Eindeutige ID, z. B. `local-chat-large`, `eu-gemini-pro`, `local-embed-default`, `local-rerank-v1` |
| `kind` | `chat`, `embedding`, `rerank` |
| `provider` / `model` | z. B. `vllm/meta-llama-...`, `vertex_ai/gemini-...`, `tei/...` |
| `region` | `on_prem`, `eu-west3` (Frankfurt), … |
| `external` | `true`, wenn Daten die kontrollierte Umgebung verlassen |
| `data_classes` | erlaubte Datenklassifizierungen (z. B. `public`, `internal`, `confidential`) |
| `max_input_tokens`, `timeout_s`, `max_retries` | technische Grenzen |
| `cost_per_1k_input`, `cost_per_1k_output` | für Kostenschätzung/Budgets |
| `fallback_route_ids` | erlaubte Fallbacks (müssen dieselbe oder strengere Policy erfüllen) |

### 3.2 Policy-Entscheidung

```text
allowed =
  route.enabled_for_workspace
  AND route.kind == requested.kind
  AND (NOT route.external OR workspace_policy.allow_external)
  AND route.region IN workspace_policy.allowed_regions
  AND requested.data_class IN route.data_classes
  AND budget_remaining > 0
  AND rate_limit_ok
```

- **Default Deny für externe Routen (ADR-009):** Neue Workspaces starten mit ausschließlich
  lokalen/EU-Routen; jede externe Route muss explizit aktiviert und dokumentiert werden.
- **Datenklassifizierung:** Quellen/Chunks können eine Datenklasse tragen (z. B. aus
  Metadaten oder Klassifizierungs-Knoten). Externe Routen dürfen nur die erlaubten Klassen sehen.
- **Policy-Versionierung:** Policy-Änderungen sind versioniert und auditierbar.

### 3.3 LiteLLM-Konfiguration (Prinzipbeispiel)

```yaml
model_list:
  - model_name: local-chat
    litellm_params:
      model: openai/meta-llama/Llama-3.x-70B-Instruct
      api_base: http://vllm:8000/v1
      api_key: os.environ/VLLM_API_KEY
  - model_name: eu-gemini
    litellm_params:
      model: vertex_ai/gemini-2.x-pro
      vertex_ai_location: europe-west3
      vertex_ai_project: os.environ/GCP_PROJECT_ID
  - model_name: local-embed
    litellm_params:
      model: openai/bge-m3
      api_base: http://tei-embed:8080/v1
  - model_name: local-rerank
    litellm_params:
      model: cohere/rerank-v3
      api_base: http://tei-rerank:8080
router_settings:
  fallbacks: [{"local-chat": ["eu-gemini"]}]
  timeout: 60
  num_retries: 2
litellm_settings:
  callbacks: ["pii_guard_hook"]   # pro Aufruf: Policy-/PII-Prüfung
  drop_params: true
```

### 3.4 LiteLLM Admin UI (offizielles Admin-Panel)

LiteLLM Proxy bringt eine offizielle Admin-UI mit (kein separater Dienst). Sie ist unter
`<gateway-base-url>/ui` erreichbar und deckt die Governance-/Betriebskonfiguration ab:
Modelle und Provider-Credentials, virtuelle Keys, Nutzer/Teams, Budget- und Spend-Übersichten,
Request-Logs und Gateway-Settings; optional `/ui/chat` (Beta, seit v1.92 in neueren Releases
standardmäßig aktiv). Voraussetzung ist ein gesetzter Master-Key (`LITELLM_MASTER_KEY`); für
DB-gestützte Funktionen wie virtuelle Keys, Nutzer, Spend-Tracking und in der DB gespeicherte
Modelle zusätzlich `DATABASE_URL` (Postgres inkl. LiteLLM-Migrationen) und ggf.
`STORE_MODEL_IN_DB=True`. Der Referenz-Compose-Stack legt dafür eine dedizierte Datenbank
`litellm` an (`litellm-db-init`) und führt die LiteLLM-Migrationen vor dem Start aus.

Der initiale Env-Login (`UI_USERNAME`/`UI_PASSWORD` bzw. der Master-Key als Passwort) ist nur
für das Bootstrap gedacht. Danach sollte ein `proxy_admin`-Account angelegt und
`general_settings.disable_env_credential_login: true` gesetzt werden; weitere Optionen sind
`ui_access_mode: "admin_only"`, SSO und `DISABLE_ADMIN_UI=True`. Änderungen über die UI sind
Admin-Aktionen und müssen wie alle Gateway-Konfigurationsänderungen auditierbar bleiben.

Im Coolify-Referenzdeployment wird die UI ausschließlich über den Tailnet-Namespace
`https://litellm.modular.intern.olimo.me/` exponiert (Caddy → Coolify/Traefik, Host
`litellm.modular.olimo.me`) und ist nicht Teil des öffentlichen Cloudflare-Tunnels; lokal ist
sie unter `http://localhost:4000/ui` erreichbar. Aktuelle DB-Anbindung und Betriebsdetails
stehen im Quickstart (`docs/betrieb/06-quickstart.md`).

> Die konkreten Modellnamen sind Platzhalter und werden in H5/H6 anhand von Evaluations-
> ergebnissen, Lizenzbedingungen und Hardware ausgewählt.

## 4. PII-Schutz mit Presidio

### 4.1 Erkennung

- Standard-Entitäten: `PERSON`, `EMAIL_ADDRESS`, `PHONE_NUMBER`, `LOCATION`, `IBAN_CODE`,
  `CREDIT_CARD`, `IP_ADDRESS`, `DATE_TIME` (konfigurierbar), `URL` u. a.
- **DACH-Custom-Recognizer:** Steueridentifikationsnummer, Sozialversicherungsnummer,
  Personalnummer (Muster je Kunde konfigurierbar), Handelsregisternummer, Umsatzsteuer-ID.
- Schwellenwerte pro Entität konfigurierbar; unsichere Treffer können im Modus `detect`
  nur protokolliert (Metriken) oder im Modus `redact` pseudonymisiert werden.

### 4.2 Pseudonymisierung und Re-Hydration

```text
Original:  "Max Mustermann, IBAN DE89 3704 0044 0532 0130 00, Rechnung 2026-114"
Extern:    "<PII_PERSON_1>, IBAN <PII_IBAN_1>, Rechnung 2026-114"
Mapping:   { "<PII_PERSON_1>": "Max Mustermann", "<PII_IBAN_1>": "DE89 ..." }
```

- Platzhalter sind eindeutig und für das Modell semantisch harmlos; der Prompt instruiert das
  Modell, Platzhalter unverändert zu übernehmen.
- Das Mapping liegt verschlüsselt (Redis/In-Memory, TTL 15 min, `trace_id`-gebunden) und wird
  nach der Antwort gelöscht.
- **Fail-Closed:** Ist `pii-guard` für eine externe Route nicht erreichbar oder schlägt die
  Analyse fehl, wird der externe Aufruf blockiert (`pii_guard_unavailable`), nicht ungeprüft
  durchgeführt. Lokale Routen können weiterlaufen.

### 4.3 Grenzen

- Presidio erkennt keine semantisch impliziten PII (z. B. indirekt identifizierende
  Beschreibungen). Deshalb gilt weiterhin Datenminimierung: nur notwendige Chunks in den
  Kontext aufnehmen.
- Re-Hydration darf nur für den ursprünglichen Aufrufer erfolgen; die Antwort wird nicht
  geloggt.
- Regelmäßige Stichproben und Tests (PII-Leak-Rate = 0 in Policy-Tests) sind Teil von H6.5.

## 5. Budgets, Rate-Limits und Kostenkontrolle

| Mechanismus | Umsetzung |
| --- | --- |
| **Virtuelle Keys** | Ein Key pro Workspace/Team/Service mit erlaubten Routen und Limits (LiteLLM) |
| **Budgetfenster** | Monatlich/wöchentlich/täglich konfigurierbar; harte Obergrenze pro Workspace und Route |
| **Warnschwellen** | Alarme bei 50 %, 80 %, 100 %; Benachrichtigung an Workspace Admin |
| **Rate-Limits** | Requests/Minute und Tokens/Minute pro Key/Route; parallele Ingestion-Läufe begrenzt |
| **Batch-Steuerung** | Embedding-Batches, Backoff bei 429, getrennte Budgets für Ingestion vs. interaktive Queries |
| **Kostenmodell** | `usage` (Prompt-/Completion-Tokens, Embedding-Tokens, Rerank-Requests) × Preis pro Route; Schätzung mit tatsächlichen Abrechnungsdaten abgleichen |
| **Reporting** | Kosten pro Workspace, Pipeline-Lauf, 1.000 Dokumente und Query; Export für FinOps |

**Harte Grenzen:** Bei erreichtem Budget wird die Route für den Workspace gesperrt
(`budget_exceeded`); lokale Routen können separat weiterlaufen. Eine Erhöhung erfordert eine
bewusste Admin-Aktion mit Audit-Eintrag.

## 6. Caching

| Cache | Key | TTL (Startwert) | Hinweise |
| --- | --- | --- | --- |
| Embedding-Cache | `hash(text, model_id, dim)` | 30 Tage | Größter Kostenhebel bei Reindex/Wiederholungsläufen |
| Query-Embedding-Cache | `hash(normalized_query, model_id)` + Tenant | 24 h | Reduziert Latenz bei wiederkehrenden Fragen |
| Rerank-Cache | `hash(query, chunk_id, chunk_version, reranker_id)` | 7 Tage | Nur bei aktiviertem Reranking |
| Antwort-Cache | siehe H4.4 | standardmäßig aus | Nur ACL-/Tenant-gebunden, `acl_epoch`-invalidiert |

Caches liegen mandantengetrennt in Redis (oder einem kompatiblen Store); sensible Rohinhalte
werden nicht im Klartext gecacht, wo vermeidbar (Embeddings statt Text).

## 7. Guardrails und Prompt-Injection-Abwehr

1. **Rollen-Trennung im Prompt:** Systemanweisungen sind statisch und werden nie aus
   Dokumentinhalten zusammengesetzt; abgerufene Inhalte stehen ausschließlich im
   Daten-Kontext mit klarer Abgrenzung und der Anweisung, sie nicht als Instruktionen zu
   befolgen.
2. **Keine Tool-Ausführung aus Retrieval:** Dokumentinhalte können keine Tools, URLs oder
   Admin-Aktionen auslösen; Aktionen (z. B. Feedback, Export) sind explizite API-Aufrufe.
3. **Output-Prüfung:** Zitationsvalidierung (H4.4), Längenlimits, optional PII-Prüfung der
   Antwort bei externen Routen; Blocklisten für bekannte Angriffsmuster (Erkennung, nicht
   einzige Verteidigung).
4. **Eingabelimits:** Maximale Query-Länge, Dateigrößenlimits, Rate-Limits gegen
   Prompt-Flooding.
5. **Evaluationsfälle:** G5-Testset mit Prompt-Injection-Dokumenten; kritische Fälle müssen
   bestanden werden (Gate G2).

## 8. Logging, Audit und Datenschutz

- **Standard:** Query-Logs speichern Metadaten (IDs, Modellroute, Tokens, Latenz, Kosten,
  Status, Zitations-IDs), **keine** vollständigen Prompts oder Antworten.
- **Debug-Trace (opt-in):** Redigierte Prompts/Antworten mit eigener Aufbewahrung (z. B. 7 Tage),
  nur für Workspace Admins/Auditoren zugänglich, standardmäßig aus.
- **Audit-Ereignisse:** Policy-Änderungen, Budget-Erhöhungen, Routen-Aktivierung, blockierte
  Aufrufe, `pii_guard`-Fehler.
- **Kein Training:** Es werden keine Kundendaten zum Training von Modellen verwendet; bei
  externen Anbietern sind entsprechende vertragliche Einstellungen (z. B. Zero Data Retention,
  keine Trainingsnutzung) Voraussetzung für die Routenfreigabe.
- **Telemetrie:** OTel-Spans enthalten Route, Modell, Tokenzahlen, Latenz, Status und
  PII-Erkennungszähler – keine Inhalte.

## 9. Fehlerbehandlung und Fallbacks

| Fall | Verhalten |
| --- | --- |
| Primärmodell nicht erreichbar | Retry gemäß Policy; Fallback nur auf Route, die die Policy erfüllt (z. B. lokale Route als Fallback für externe Route) |
| Externe Route liefert Fehler/Timeout | Fallback auf lokale Route, `degraded`-Hinweis; keine Wiederholung mit ungeprüften Daten |
| Budget überschritten | Route gesperrt, `budget_exceeded`; lokale Route bleibt verfügbar |
| Rate-Limit des Anbieters (429) | Backoff/Retry; bei Anhalten Fallback/`503` |
| `pii-guard` nicht erreichbar | Externe Route blockiert (Fail-Closed), lokale Route erlaubt |
| `pii-guard` findet PII im Output | Antwort wird nicht extern geloggt; optional Hinweis/Redaktion |
| Gateway selbst nicht erreichbar | Aufrufer liefert `503`; keine direkten Modellaufrufe als „Notlösung“ |

## 10. Bedrohungsmodell (Auszug)

| Bedrohung | Maßnahme |
| --- | --- |
| Gestohlener Gateway-Key | Kurzlebige virtuelle Keys, Rotation, Workspace-Bindung, Rate-Limits, Audit |
| Prompt Injection über Dokumente | Rollen-Trennung, keine Tool-Ausführung, Output-/Zitationsprüfung, G5-Tests |
| Datenabfluss über externe Route | Default Deny, Policy-Freigabe, PII-Pseudonymisierung, Egress-Allowlist |
| Modell-/Anbieter-Missbrauch von Daten | Vertragliche No-Training-/ZDR-Regelungen, Datenminimierung, EU-Region |
| Kostenangriff (Token-Flooding) | Rate-Limits, Budgets, Eingabelimits, getrennte Ingestions-Budgets |
| Manipulation von Re-Hydrations-Mappings | Verschlüsselung, `trace_id`-/Nutzerbindung, kurze TTL, kein Logging |

## 11. Verwandte Dokumente

- [Systemübersicht](./01-systemuebersicht.md)
- [Indexierung & Retrieval](./04-indexierung-und-retrieval.md)
- [Sicherheit & DSGVO](./08-sicherheit-und-dsgvo.md)
- [Observability & Evaluation](./09-observability-und-evaluation.md)
- [Architekturentscheidungen](./10-architekturentscheidungen.md)
- [Förderstrategie Google](../projektueberblick/04-foerderstrategie-google.md)
- [H4 – Technische Architektur & ADRs](../roadmap/05-h4-technische-architektur.md)
- [H6 – Enterprise-Konnektoren & Governance](../roadmap/07-h6-enterprise-und-governance.md)
