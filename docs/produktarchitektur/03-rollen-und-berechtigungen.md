---
title: Rollen, Mandanten & Berechtigungen
sidebar_label: Rollen & Berechtigungen
sidebar_position: 3
slug: /produktarchitektur/rollen-und-berechtigungen
description: RBAC-Rollen, Mandantenmodell, ACL-Erzwingung im Retrieval, Fail-Closed-Verhalten, Audit-Ereignisse und Break-Glass-Konzept.
---

# Rollen, Mandanten & Berechtigungen

Dieses Dokument ist das Lieferobjekt von **H3.2**. Es beschreibt, wer in der Modular AI Platform
welche Aktionen ausführen darf, wie Mandanten getrennt werden und wie Dokumentberechtigungen
aus Quellsystemen bis in die zitierte Antwort erzwungen werden.

## 1. Leitprinzipien

1. **Least Privilege:** Jede Rolle erhält nur die Rechte, die für ihre Aufgabe erforderlich sind.
2. **Deny by Default:** Nicht ausdrücklich erlaubte Aktionen und Dokumente sind verboten.
3. **Serverseitige Durchsetzung:** Berechtigungen werden im Backend/Query-Service geprüft;
   UI- oder Client-Filter sind ausschließlich Komfort, nie Sicherheitsgrenze.
4. **Fail-Closed bei ACLs:** Fehlt einem Chunk eine gültige ACL-Information oder ist der
   Principal nicht auflösbar, wird er nicht ausgeliefert.
5. **Funktionstrennung:** Wer Quellen und Pipelines konfiguriert, darf nicht automatisch
   Audit-Logs ändern oder alle Inhalte lesen.
6. **Mandanten sind Daten-, Policy- und Auditgrenzen:** Kein Query-Pfad, Cache-Key, Job oder
   Log-Eintrag vermischt Mandanten.
7. **Alles Relevante wird auditiert:** Konfigurationsänderungen, Datenzugriffe (Metadaten),
   Exports, Löschungen und Break-Glass-Nutzung sind nachvollziehbar.

## 2. Rollenmodell

| Rolle | Zweck | Typische Inhaber:innen |
| --- | --- | --- |
| **Platform Owner** | Bootstrap-Administration der Installation, Workspace-Erstellung, Edition/Upgrades | IT-Leitung, Plattformverantwortliche |
| **Workspace Admin** | Verwaltung eines Workspaces: Nutzer, Rollen, Quellen, Policies, Budgets | IT-Administration, Fachbereichs-IT |
| **Pipeline Builder** | Quellen anbinden, Pipelines entwerfen, testen, veröffentlichen (ggf. mit Freigabe) | Data/AI Engineers, Consultants |
| **Data Steward** | fachliche Verantwortung für Quellen, Metadaten, Klassifizierung, Qualität | Fachbereich, Wissensmanagement |
| **Auditor** | Lesender Zugriff auf Audit-Logs, Policies, Evaluationen und Konfigurationshistorie | Datenschutz, Revision, Compliance |
| **End User** | Fragen stellen, Antworten mit Quellen lesen, Feedback geben | Mitarbeitende mit Quellenzugriff |
| **API Client / Service Account** | Programmgesteuerter Zugriff (Query-API, Ingestion-Trigger) mit eigenen Scopes | Integrationen, Anwendungen |
| **Support (Break-Glass)** | Zeitlich begrenzter, protokollierter Zugriff für Fehleranalyse – nur Enterprise | Support-Team des Anbieters/Partners |

### 2.1 Berechtigungsmatrix (Auszug)

Legende: **V** = Vollzugriff (Erstellen/Ändern/Löschen), **A** = Ändern/Veröffentlichen,
**L** = Lesen, **Q** = Abfragen (nur berechtigte Inhalte), **–** = kein Zugriff.

| Aktion / Ressource | Platform Owner | Workspace Admin | Pipeline Builder | Data Steward | Auditor | End User | API Client |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Workspace erstellen/löschen | V | – | – | – | – | – | – |
| Workspace-Einstellungen, Edition, Budgets | V | A | – | – | L | – | – |
| Benutzer & Rollen verwalten | V | V | – | – | L | – | – |
| Quellen anlegen/ändern/löschen | – | V | A | L | L | – | – |
| Credentials/Secrets setzen | – | V | – | – | – | – | – |
| Sync starten/abbrechen | – | V | A | – | L | – | A (Scope) |
| Pipelines entwerfen/testen | – | A | V | L | L | – | – |
| Pipelines veröffentlichen | – | V | A (Freigabe optional) | – | L | – | – |
| Index rebuild/löschen | – | V | A | – | L | – | – |
| Modell-Policies & PII-Regeln | – | V | L | L | L | – | – |
| Modell-Budgets & Rate-Limits | – | V | – | – | L | – | – |
| Query-Playground / Fragen | – | Q | Q | Q | L (Audit-Metadaten) | Q | Q (Scope) |
| Evaluationsläufe starten | – | A | V | L | L | – | A (Scope) |
| Audit-Logs lesen/exportieren | V | L (eigener Workspace) | – | – | V | – | – |
| Löschungen/Retention-Regeln | V | A | – | L | L | – | – |

**Hinweise:**

- **Pipeline-Freigabe (Vier-Augen-Prinzip):** In der Enterprise-Edition kann ein Workspace so
  konfiguriert werden, dass Pipeline-Veröffentlichungen durch Workspace Admin oder Data Steward
  bestätigt werden müssen.
- **API-Clients** erhalten explizite Scopes (`query:read`, `sources:sync`, `evaluations:run`)
  und sind immer an einen Workspace gebunden; Wildcard-Scopes sind nicht erlaubt.
- **Support/Break-Glass** ist keine dauerhafte Rolle, sondern eine zeitlich begrenzte,
  begründungspflichtige Erweiterung (siehe Abschnitt 7).

## 3. Mandantenmodell

### 3.1 Betriebsformen

| Form | Beschreibung | Einsatz |
| --- | --- | --- |
| **Single-Tenant (MVP)** | Eine Installation/ein Workspace pro Kunde; `tenant_id` ist im Datenmodell dennoch Pflicht. | On-Premises, Pilot, dedizierte EU-Cloud-Instanz |
| **Multi-Tenant (Enterprise)** | Mehrere Workspaces in einer Installation mit gemeinsamer Laufzeit, getrennten Datenräumen und Policies. | SaaS-nahe Private Cloud, Partnerbetrieb |
| **Partner-Fleet (Optional)** | Mehrere Instanzen/Workspaces unter einer Partnerorganisation mit föderierter Übersicht. | Systemintegratoren, OEM |

### 3.2 Isolationsregeln

1. **Datenebene:** Jede Tabelle mit mandantenbezogenen Daten enthält `tenant_id`;
   Datenbank-Row-Level-Security oder äquivalente harte Filter im Repository-Layer erzwingen
   die Trennung. Objektspeicher nutzt getrennte Prefixe/Buckets pro Mandant.
2. **Indexebene:** Vektoren, Volltextdokumente und Metadaten tragen `tenant_id`; jeder
   Retrieval-Aufruf filtert zwingend darauf. Bei Qdrant/OpenSearch werden getrennte Collections/
   Indizes pro Mandant oder Isolationsfilter mit serverseitiger Durchsetzung verwendet.
3. **Policy-Ebene:** Modell-Policies, Budgets, Rate-Limits, Retention-Regeln und erlaubte
   Konnektoren werden pro Workspace gespeichert.
4. **Laufzeit-Ebene:** Jobs, Queues, Caches und Worker-Dateisysteme trennen Mandanten; Cache-Keys
   enthalten `tenant_id`. Ein Worker verarbeitet Jobs verschiedener Mandanten nur mit
   mandantengebundenem Kontext.
5. **Audit-Ebene:** Audit-Events sind unveränderlich und pro Mandant lesbar; ein Workspace-Admin
   sieht keine Audit-Daten anderer Mandanten.
6. **Secrets:** Credentials werden pro Quelle/Mandant getrennt gespeichert; kein gemeinsamer
   globaler Secret-Namespace für Kundencredentials.

**Testanforderung:** Automatisierte Cross-Tenant-Tests müssen für jede Query- und Admin-API
nachweisen, dass Zugriffe auf fremde `tenant_id` mit 403/404 scheitern (Ziel: 0 Lecks).

## 4. ACL-Modell und Berechtigungsfluss

### 4.1 Principals und ACL-Einträge

- **Principal:** Benutzer, Gruppe, Service Account oder „Everyone“ (nur für explizit öffentliche
  Quellen). Interne ID + Mapping zur Quelle (z. B. AD-SID, Entra-Object-ID, DocuWare-Rolle).
- **ACL-Eintrag:** `(resource_id, principal_id, effect=allow|deny, inherited_from, source_acl_version)`.
- **Gruppenauflösung:** Gruppenmitgliedschaften werden aus AD/Entra ID (H6.2) oder dem
  Quellsystem importiert; verschachtelte Gruppen werden expandiert. Bei unbekannten Gruppen
  wird der Eintrag nicht stillschweigend ignoriert, sondern als „nicht auflösbar“ markiert und
  fail-closed behandelt.
- **Vererbung:** Quell-Berechtigungen (z. B. SharePoint-Vererbung, NTFS-Vererbung) werden beim
  Sync in effektive oder explizite Einträge überführt; die Herkunft bleibt nachvollziehbar.

### 4.2 Indexfelder für ACLs (konzeptionell)

| Feld | Zweck |
| --- | --- |
| `tenant_id` | harte Mandantengrenze |
| `allowed_principals[]` | Liste der berechtigten Principal-IDs (aus Quell-ACLs, Gruppen expandiert oder zur Laufzeit aufgelöst) |
| `denied_principals[]` | explizite Deny-Einträge (haben Vorrang) |
| `acl_version` / `acl_synced_at` | Nachweis, wann die Berechtigung zuletzt synchronisiert wurde |
| `acl_status` | `valid`, `partial`, `missing`, `stale` – nur `valid` ist standardmäßig abfragbar |
| `source_acl_ref` | Referenz auf Quell-ACL zur Nachprüfung |

> Die konkrete Speicherung (expandierte Principal-Listen vs. Gruppen-Join zur Laufzeit) wird in
> H4.4/H6.2 als ADR festgelegt. Leitlinie: Gruppen werden zur Query-Zeit in die effektive
> Principal-Menge des Nutzers aufgelöst; die Indexfilterung erfolgt serverseitig.

### 4.3 Ablauf einer berechtigungskonformen Abfrage

```mermaid
sequenceDiagram
    autonumber
    participant U as Nutzer:in (OIDC)
    participant API as Query-API / Policy
    participant ID as Identitäts- & Gruppenauflösung
    participant Q as Hybrid-Retrieval
    participant LLM as Antwortgenerierung (Gateway)
    U->>API: Frage + Session-Token
    API->>API: Authentifizierung, tenant_id, Rollenprüfung (query:read)
    API->>ID: Effektive Principals des Nutzers (inkl. Gruppen)
    ID-->>API: principal_set + acl_snapshot_version
    API->>Q: Suche mit Pflichtfiltern: tenant_id, acl_status=valid, principal ∈ allowed, principal ∉ denied
    Q-->>API: Kandidaten-Chunks + Quellen + acl_version
    API->>API: Nachprüfung (Fail-Closed): ACL-Version aktuell? Principal erlaubt? Tenant korrekt?
    API->>LLM: Kontext + Zitationsauftrag (nur geprüfte Chunks)
    LLM-->>API: Antwort mit Quellen-IDs
    API->>API: Zitationsvalidierung gegen geprüfte Chunks
    API-->>U: Antwort mit Quellenangaben (oder Verweigerung)
```

**Fail-Closed-Regeln:**

- Fehlt `allowed_principals` oder ist `acl_status != valid` → Chunk wird nie zurückgegeben.
- Ist die Gruppenauflösung für einen relevanten Principal nicht möglich (z. B. Verzeichnis nicht
  erreichbar) → betroffene Dokumente werden ausgeblendet, nicht „vorsichtshalber“ freigegeben.
- Ist die ACL-Synchronisation älter als die konfigurierte Schwelle (z. B. 24 h) → Quelle wird
  als „stale“ markiert; Admin wird alarmiert; optional Retrieval-Sperre für diese Quelle.
- Löschungen in der Quelle entfernen Chunks (und Embeddings) innerhalb des Freshness-Ziels;
  Tombstones verhindern Wiederauferstehen bei Re-Indexierung.
- **Nie** werden Berechtigungen per LLM-Prompt „geprüft“ oder durch das Modell interpretiert.

### 4.4 Sonderfälle

| Fall | Verhalten |
| --- | --- |
| Öffentliche Webquelle | ACL `public` (Prädikat `everyone`), nur wenn Quelle explizit als öffentlich konfiguriert ist. |
| Freigabe „per Link“ in M365 | Wird nur übernommen, wenn der Graph die Freigabe als Principal liefert; sonst `partial` und nicht abfragbar, bis Admin entscheidet. |
| Benutzer ohne Gruppen-Sync | Nur direkte Benutzer-ACLs greifen; keine Rechteausweitung. |
| Gelöschter Benutzer | Tokens ungültig; neue Sessions nicht möglich; Audit bleibt erhalten. |
| Dokument mit widersprüchlichen Allow/Deny-Einträgen | Deny gewinnt (Fail-Closed); Konflikt wird im Sync-Report gemeldet. |

## 5. Externe Identität und Rollenmapping

- **OIDC-Provider:** Keycloak (referenziert), Entra ID, Authentik oder kompatible Provider.
- **Gruppen-Mapping:** OIDC-Claims (z. B. `groups`) werden auf Plattformrollen abgebildet
  (Konfiguration pro Workspace, z. B. `MAP-ADMINS` → Workspace Admin, `MAP-QUERY-USERS` →
  End User). Standard: kein automatisches Admin-Recht aus beliebigen Gruppen.
- **Session-Management:** Kurzlebige Access-Tokens, Refresh mit Rotation, serverseitiger
  Logout/Revoke, MFA über den Identity Provider empfohlen/erzwungen.
- **Lokale Konten:** Nur Bootstrap-Admin für Erstinstallation und Notfallzugang; Passwort-Rotation
  und Audit sind verpflichtend.

## 6. Audit-Trail

### 6.1 Ereignisklassen

| Klasse | Beispiele | Gespeicherte Felder (Mindestumfang) |
| --- | --- | --- |
| **Authentifizierung** | Login, Logout, fehlgeschlagene Anmeldung, Token-Revoke | Zeit, Akteur (pseudonym), IP (optional), Ergebnis |
| **Konfiguration** | Quelle angelegt/geändert, Pipeline veröffentlicht, Policy geändert, Rolle geändert | Zeit, Akteur, Objekt-ID, Diff (ohne Secrets) |
| **Datenzugriff** | Query ausgeführt, Quelle zitiert, Export | Zeit, Akteur, Mandant, Query-Hash/ID, zitierte Dokument-IDs, Filter, Antwortstatus – **kein vollständiger Prompt/Inhalt standardmäßig** |
| **Berechtigungen** | ACL-Sync-Lauf, Konflikt, `stale`-Markierung, Break-Glass | Zeit, Quelle, Anzahl Principals/Objekte, Status |
| **Löschung/Retention** | Dokument gelöscht, Workspace gelöscht, Aufbewahrungsfrist abgelaufen | Zeit, Akteur/Job, Objekt-IDs, Nachweis |
| **Sicherheit** | Verdächtige Eingaben, Rate-Limit-Verletzung, Policy-Block, Admin-Änderung an Audit-Einstellungen | Zeit, Schwere, Details ohne sensible Inhalte |

### 6.2 Eigenschaften

- **Append-only:** Audit-Events werden nur angefügt; Löschen/Ändern ist nur über Retention-Regeln
  nach Ablauf zulässig (Enterprise: optional WORM-/Object-Lock-Speicher).
- **Integrität:** Hash-Verkettung pro Mandant oder signierte Batches erschweren nachträgliche
  Manipulation.
- **Aufbewahrung:** Konfigurierbar pro Workspace (Standardvorschlag: 12 Monate, Enterprise
  verlängerbar; gesetzliche Pflichten des Kunden gehen vor).
- **Zugriff:** Auditor (lesen/exportieren), Workspace Admin (eingeschränkte Sicht), keine
  Änderung durch Pipeline Builder oder End User.
- **Datenschutz:** Query-Inhalte werden standardmäßig nicht gespeichert; für Qualitäts- und
  Debugzwecke kann ein separater, redigierter Trace mit eigener Aufbewahrung aktiviert werden.

## 7. Break-Glass- und Support-Zugriff

- **Zweck:** Fehleranalyse in Kundenumgebungen, ohne dauerhafte Zugriffsrechte.
- **Ablauf:** Anfrage mit Begründung und Ticket-Referenz → Freigabe durch Workspace Admin
  (Vier-Augen, wenn möglich) → zeitlich begrenzte Rolle (z. B. 4 Stunden) → alle Aktionen
  laufen mit `support_session_id` im Audit-Log → automatische Deaktivierung.
- **Sichtbarkeit:** Kunde sieht jede Break-Glass-Sitzung in seinem Audit-Log und erhält
  Benachrichtigung bei Aktivierung.
- **Einschränkungen:** Kein Zugriff auf Klartext-Credentials; keine Änderung von Audit-Logs;
  in air-gapped Umgebungen nur über begleitete Sitzung vor Ort/Remote-Support des Kunden.

## 8. Offene Punkte und Tests

| Thema | Test / Nachweis | Phase |
| --- | --- | --- |
| ACL-Leak-Freiheit | G4-Testsuite mit überlappenden Benutzern/Gruppen/Deny-Regeln | H5.4, H6.5 |
| Cross-Tenant-Isolation | API-Tests für jede Route mit fremder `tenant_id` | H5.4, H6.3 |
| Gruppenauflösung | Verschachtelte Gruppen, gelöschte Gruppen, unbekannte SIDs | H6.2 |
| Break-Glass | Zeitablauf, Audit-Eintrag, Benachrichtigung, Rechteentzug | H6.3 |
| Audit-Integrität | Manipulationsversuch wird erkannt; Export ist vollständig | H6.3 |

## 9. Verwandte Dokumente

- [Produktarchitektur](./01-produktarchitektur.md)
- [Module & Fähigkeiten](./02-module-und-faehigkeiten.md)
- [User Journeys](./04-user-journeys.md)
- [Evaluationsframework](../validierung/03-evaluationsframework.md)
- [H3 – Produktarchitektur & UX-Konzept](../roadmap/04-h3-produktarchitektur-und-ux.md)
