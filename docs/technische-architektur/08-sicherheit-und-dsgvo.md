---
title: Sicherheit & DSGVO
sidebar_label: Sicherheit & DSGVO
sidebar_position: 8
slug: /technische-architektur/sicherheit-und-dsgvo
description: Bedrohungsmodell, Sicherheitskontrollen, DSGVO-Rollen, AVV/TOMs, Datenlokalität, EU AI Act und Shared-Responsibility-Modell der Modular AI Platform.
---

# Sicherheit & DSGVO

Dieses Dokument ist Bestandteil von **H4.7**. Es beschreibt das Sicherheits- und
Datenschutzkonzept der Modular AI Platform. Es ist **keine Rechtsberatung**; die
datenschutzrechtliche Bewertung erfolgt kundenspezifisch und wird in H7.3 mit
Rechtsprüfung vertieft.

## 1. Sicherheitsprinzipien

1. **Security by Design & Default:** sichere Standardwerte (externe Routen aus, Telemetrie aus,
   Fail-Closed bei ACLs, minimale Rechte).
2. **Least Privilege:** Rollen, Service-Accounts, Datenbankrechte und Container-Rechte werden
   minimal gehalten; Parser laufen ohne Netzwerkzugriff.
3. **Defense in Depth:** Netzwerkzonen, Authentifizierung, RBAC, ACL-Filter, Nachprüfung,
   Verschlüsselung, Monitoring und Audit greifen ineinander.
4. **Keine Geheimnisse im Klartext:** Secrets im Secret-Store, nie in Logs, Traces, Specs oder
   Backups ohne Verschlüsselung.
5. **Nachvollziehbarkeit:** sicherheitsrelevante Aktionen und Datenzugriffe werden auditierbar
   protokolliert, ohne Inhalte unnötig zu duplizieren.
6. **Souveräne Datenflüsse:** Standardrouten bleiben in der kontrollierten Umgebung/EU;
   externe Verarbeitung ist explizit, dokumentiert und PII-geschützt.

## 2. Schutzobjekte und Bedrohungsmodell

### 2.1 Schutzobjekte (Assets)

- Dokumentinhalte, Chunks, Embeddings und Metadaten der Kunden,
- Berechtigungsdaten (ACLs, Gruppenmitgliedschaften, Principals),
- Credentials/Secrets für Quellen und Modellrouten,
- Pipeline-, Policy- und Audit-Daten,
- Modell-Prompts/Antworten und Re-Hydrations-Mappings,
- Verfügbarkeit der Query- und Ingestion-Pfade.

### 2.2 Bedrohungen und Maßnahmen (Auszug)

| Bedrohung | Beispiel | Maßnahmen |
| --- | --- | --- |
| **Berechtigungsleck** | Nutzer erhält Chunk ohne Recht | Serverseitige ACL-Filter, Nachprüfung, Fail-Closed, G4-Tests, Pen-Test |
| **Cross-Tenant-Zugriff** | Fremde `tenant_id` in API/Query | Token-/Kontextbindung, RLS, Pflichtfilter, Cross-Tenant-Tests |
| **Prompt Injection** | Dokument enthält „Ignoriere Regeln“ | Rollen-Trennung, keine Tool-Ausführung aus Retrieval, Zitationsprüfung, G5-Tests |
| **Datenabfluss externe Route** | PII in Prompt an US-Modell | Default Deny, Policy-Freigabe, Presidio-Pseudonymisierung, Egress-Allowlist, ZDR-Verträge |
| **Credential-Diebstahl** | Secret in Log/Config/Git | Secret-Store, Redaktion, Secret-Scanning, Rotation, keine Secrets in API-Antworten |
| **SSRF über Crawler** | Zugriff auf Cloud-Metadaten/interne Dienste | Egress-Proxy, IP-/DNS-Prüfung, Redirect-Kontrolle, Allowlist, Sandbox |
| **Schädliche Dokumente** | Makros, Parser-Exploits, Zip-Bomben | isolierte Parser-Prozesse ohne Netz, Ressourcenlimits, Formatvalidierung, Virenscan optional |
| **Verfügbarkeitsangriff** | Token-Flooding, Massen-Crawling | Rate-Limits, Budgets, Queue-Backpressure, Eingabelimits, Größenlimits |
| **Supply-Chain-Angriff** | kompromittiertes Image/Paket | Pinning, SBOM, Scans, Signierung, minimales Basis-Image, Dependency-Review |
| **Audit-Manipulation** | Löschen/Ändern von Logs | Append-only, Hash-Kette, eingeschränkte Rechte, WORM-Export (Enterprise) |
| **Session-Diebstahl** | gestohlenes Token | kurzlebige Tokens, Rotation, Revoke, MFA über IdP, TLS |

## 3. Sicherheitskontrollen

### 3.1 Identität und Zugriff

- OIDC Authorization Code + PKCE für Studio; Service-Tokens mit Scopes für APIs.
- RBAC gemäß H3.2; Bootstrap-Admin nur für Erstinstallation, Passwortwechsel erzwungen.
- MFA über den Identity Provider möglichst erzwingen (Enterprise-Empfehlung).
- Break-Glass nur mit Begründung, Freigabe, Zeitlimit und Audit.

### 3.2 Kryptografie

- **Transport:** TLS 1.2+ (bevorzugt 1.3) für alle externen und internen Verbindungen, wo
  möglich; HSTS am Proxy.
- **At Rest:** Verschlüsselung über Storage-/DB-/Backup-Verschlüsselung; Enterprise optional
  KMS/CMK. Re-Hydrations-Mappings und Secrets verschlüsselt.
- **Schlüssel:** Keine hartkodierten Schlüssel; Rotation über Secret-Store/KMS; getrennte
  Schlüssel pro Umgebung.

### 3.3 Netzwerk und Container

- Zonenmodell (Edge, Application, Data, Model, Observability) mit NetworkPolicies/Firewalls.
- Nur der Reverse Proxy ist von außen erreichbar; Datenbank-/Indexports nie öffentlich.
- Container laufen als Non-Root, mit Read-only-Dateisystem wo möglich, Ressourcenlimits und
  minimalen Basis-Images; Parser ohne Egress.
- Egress-Allowlist inkl. DNS-/IP-Prüfung für Web-Crawler (SSRF-Schutz).

### 3.4 Anwendungssicherheit

- **Orientierung:** OWASP ASVS Level 2 (Ziel), OWASP Top 10 und LLM Top 10 als Prüfraster.
- Eingabevalidierung über Zod-Schemas; Output-Encoding im Studio; CSP/Security-Header.
- Keine SQL-String-Konkatenation; parametrisierte Queries; Text-to-SQL mit AST-Validierung
  und Read-only-Rolle (H4.4).
- Fehlermeldungen ohne Stacktraces/Secrets; Problem Details mit `trace_id`.
- Dependency-Scans und statische Analyse in CI; Dependency-Updates mit Review.

### 3.5 Supply Chain und Secure SDLC

- Gepinnte Abhängigkeiten (`bun.lock` mit festen Versionen; Python-Sidecars mit gepinnten Images und Lockfiles).
- SBOM (CycloneDX/SPDX) pro Release; Container-Image-Scanning; Images signiert (cosign) und
  mit Digests referenziert.
- Code-Review verpflichtend; Security-Checks in CI (Secret-Scan, SAST, Dependency-Scan,
  Lizenz-Gate).
- Vulnerability-Management nach NFR SEC-06; Security-Advisories an Kunden bei kritischen
  Findings.

### 3.6 Backup-Sicherheit

- Backups verschlüsselt, separat vom Produktivsystem gespeichert (anderes Konto/Region/Medium),
  Zugriff nur für Backup-Prozess/Admins; Restore-Tests protokolliert.
- Löschung von Backups gemäß Retention; bei Kundenlöschung werden auch Backups nach Frist
  bereinigt (Nachweis).

## 4. DSGVO-Konzept

### 4.1 Rollen und Datenkategorien

| Konstellation | Verantwortlicher | Auftragsverarbeiter | Hinweise |
| --- | --- | --- | --- |
| **Kunde betreibt on-premises/ eigene Cloud** | Kunde | i. d. R. kein Auftragsverarbeiter (ggf. Wartungsvertrag mit Zugriff → AVV nötig) | Plattform verarbeitet Daten ausschließlich in der Kundenumgebung; Support-Zugriff regeln |
| **Anbieter/Partner betreibt Managed Service in EU-Cloud** | Kunde | Betreiber | AVV nach Art. 28 DSGVO, TOMs, Subprozessoren-Liste |
| **Nutzung externer Modellrouten** | Kunde | Modellanbieter ggf. eigener Verantwortlicher/Auftragsverarbeiter | Nur mit Policy-Freigabe; AVV/DPA und Drittlandprüfung je Anbieter |

**Datenkategorien:** Dokumentinhalte (können personenbezogene Daten, Geschäftsgeheimnisse,
besondere Kategorien nach Art. 9 enthalten), Metadaten, ACLs/Identitätsdaten (Name, E-Mail,
Gruppen), Nutzungs-/Telemetriedaten, Audit-Logs, Query-Logs.

### 4.2 Rechtsgrundlagen und Zweckbindung

- Die Plattform verarbeitet Daten nur für den vereinbarten Zweck (Suche, Indexierung,
  Beantwortung von Fragen) und weisungsgebunden.
- **Kein Training** von Modellen mit Kundendaten; keine Sekundärnutzung.
- Der Kunde bleibt für die Rechtsgrundlage der Verarbeitung (z. B. Art. 6 DSGVO) und die
  Zulässigkeit der indexierten Quellen verantwortlich.

### 4.3 AVV/DPA und TOMs

Das Compliance-Paket (H7.3) enthält mindestens:

- AVV-Muster nach Art. 28 DSGVO (Gegenstand, Dauer, Art/Zweck, Datenkategorien, betroffene
  Personen, Weisungen, Unterauftragsverhältnisse, Löschung/Rückgabe, Kontrollrechte),
- TOMs nach Art. 32 DSGVO (Zutritts-, Zugangs-, Zugriffs-, Weitergabe-, Eingabe-,
  Auftrags-, Verfügbarkeits- und Trennungskontrolle),
- Subprozessoren-Liste mit Änderungsbenachrichtigung,
- Lösch- und Aufbewahrungskonzept,
- Incident-/Meldekonzept (Art. 33/34 DSGVO: Meldung binnen 72 h unterstützen),
- Unterstützung bei Betroffenenrechten (Auskunft, Löschung, Berichtigung, Einschränkung,
  Datenportabilität) – technisch durch Export-/Löschfunktionen und Query-Logs.

### 4.4 Datenlokalität und Drittlandtransfers

- Standard: Betrieb in EU-Regionen (z. B. Frankfurt) oder On-Premises; keine US-Dienste im
  Kern.
- Externe Modellrouten: Region in Policy sichtbar; nur erlaubte Regionen; bei Drittlandbezug
  sind AVV/SCCs und ein Transfer Impact Assessment (TIA) durch den Kunden bzw. Betreiber
  erforderlich.
- CLOUD Act: US-Anbieter können auch bei EU-Datenhaltung US-Rechtspflichten unterliegen –
  deshalb ist die self-hostbare/lokale Route der Default und die Rechtsprüfung Teil der
  Kundenberatung.

### 4.5 DSFA und Risikobewertung

- Der Kunde prüft, ob eine Datenschutz-Folgenabschätzung (Art. 35 DSGVO) erforderlich ist,
  insbesondere bei sensiblen Datenkategorien, umfangreicher Überwachung oder öffentlichen
  Stellen.
- Die Plattform stellt Bausteine bereit: Datenflussbeschreibung, TOMs, Löschkonzept,
  Funktionsbeschreibung der KI-Antwortgenerierung, Protokollierungsmöglichkeiten.

### 4.6 Löschung und Aufbewahrung

| Datenart | Standard-Aufbewahrung | Löschung |
| --- | --- | --- |
| Rohdokumente/Chunks/Indexeinträge | solange Quelle aktiv/indexiert | bei Quelllöschung innerhalb Freshness-Ziel; bei Workspace-Löschung nach Frist |
| Query-Logs (Metadaten) | 90 Tage (konfigurierbar) | automatischer Retention-Job |
| Debug-Traces (opt-in, redigiert) | 7 Tage (konfigurierbar) | automatisch |
| Audit-Logs | 12 Monate (konfigurierbar; gesetzliche Pflichten gehen vor) | nach Frist, Nachweis |
| Backups | 14–30 Tage (rollierend) | automatisch; bei Löschung nach Frist |
| Re-Hydrations-Mapping | Minuten (TTL) | sofort nach Antwort |

### 4.7 Betroffenenrechte und Datenportabilität

- **Auskunft:** Export der zu einer Person gespeicherten Metadaten/Audit-Einträge (nach
  Berechtigung).
- **Löschung:** Dokument-/Quelllöschung mit Index- und Cache-Invalidierung; Nachweis.
- **Berichtigung:** Re-Sync aus der Quelle; ACL-/Metadatenkorrektur.
- **Portabilität:** Export von Quellen-/Pipeline-Specs, Dokument-Metadaten und (Enterprise)
  Chunks in offenen Formaten.

## 5. EU AI Act – Einordnung

- Die Modular AI Platform ist eine Infrastruktur-/Integrationsplattform; die meisten
  Anwendungsfälle (interne Wissenssuche) dürften als **minimales Risiko** einzuordnen sein.
- **Transparenzpflichten (Art. 50):** Nutzer werden darauf hingewiesen, dass Antworten
  KI-generiert sind; Quellenangaben und Feedback-Kanal sind Standard.
- **Hochrisiko-Anwendungen:** Nutzt ein Kunde die Plattform für Zwecke in Anhang III (z. B.
  Bewerbung, Bildung, Kreditwürdigkeit, kritische Infrastruktur), können erweiterte Pflichten
  gelten. Die Plattform unterstützt durch Logging, menschliche Prüfung, Datenqualität und
  technische Dokumentation; die Einordnung und Konformitätsbewertung liegt beim Kunden.
- **GPAI-Modelle:** Werden externe General-Purpose-AI-Modelle genutzt, ist der Anbieter für
  dessen Modellpflichten verantwortlich; die Plattform dokumentiert die Route und stellt
  keine eigenen Basismodelle bereit.

## 6. Shared-Responsibility-Modell

| Bereich | Kunde | Plattform-Anbieter (Open-Core/Enterprise) | Cloud-/Infrastruktur-Anbieter |
| --- | --- | --- | --- |
| Physische/Infrastruktur-Sicherheit | bei On-Prem | – | bei Cloud |
| Patchmanagement OS/Cluster | Kunde | Anleitung | Cloud |
| Anwendungssicherheit Kern | Mitwirkung | **Verantwortlich** | – |
| Enterprise-Module | Konfiguration | **Verantwortlich** | – |
| Quellen, Inhalte, Berechtigungen | **Verantwortlich** | technische Unterstützung | – |
| Identität/SSO | **Verantwortlich** | Integration | IdP-Anbieter |
| Modellrouten/Policy | Freigabe | Defaults/Guardrails | Modellanbieter |
| Backup/Restore | Durchführung (Self-Hosting) | Tooling/Runbooks | Infrastruktur |
| Datenschutz/Rollen | Verantwortlicher | Auftragsverarbeiter (falls Managed Service) | ggf. Auftragsverarbeiter |

## 7. Incident Response (Kurzfassung)

1. **Erkennen:** Alarme (Sicherheitsereignisse, Auffälligkeiten, Kundenmeldung), Triage binnen
   1 Stunde (Ziel).
2. **Eindämmen:** betroffene Komponenten isolieren, Tokens/Keys rotieren, Quelle pausieren,
   Beweise sichern (Logs, Snapshots).
3. **Bewerten:** Ausmaß, betroffene Mandanten/Daten, Ursache; bei personenbezogenen Daten
   Bewertung des Risikos und Unterstützung der 72-Stunden-Meldepflicht des Kunden.
4. **Beheben & Wiederherstellen:** Patch/Workaround, Restore, Validierung mit ACL-/Smoke-Tests.
5. **Nachbereiten:** Root-Cause-Analyse, Maßnahmen, Kundeninformation, Update von Runbooks
   und Tests.

## 8. Offene Punkte (H7.3/H7.4)

- Rechtliche Prüfung von AVV/TOMs, TIA-Vorlage und AI-Act-Einordnung.
- Pen-Test und Red-Team (Scope: ACL, Mandanten, Prompt Injection, Crawler/SSRF, Auth).
- Zertifizierungsfahrplan (z. B. ISO 27001, C5) – erst mit Enterprise-Nachfrage entscheiden.
- Konkrete Subprozessoren-Liste für Managed-Service-Szenarien.

## 9. Verwandte Dokumente

- [Rollen, Mandanten & Berechtigungen](../produktarchitektur/03-rollen-und-berechtigungen.md)
- [KI-Gateway & Governance](./05-ki-gateway-und-governance.md)
- [Self-Hosting & Betrieb](./07-self-hosting-und-betrieb.md)
- [Observability & Evaluation](./09-observability-und-evaluation.md)
- [Nicht-funktionale Anforderungen](../produktarchitektur/06-nfr-und-qualitaetsziele.md)
- [H7 – Self-Hosting, Betrieb & Compliance](../roadmap/08-h7-betrieb-und-compliance.md)
