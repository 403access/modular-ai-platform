---
title: Security-Hardening, Pen-Test & Supply Chain
sidebar_label: Security-Hardening
sidebar_position: 4
slug: /betrieb/security-hardening
description: Hardening-Baselines, Supply-Chain-Kontrollen, Schwachstellenmanagement, Pen-Test-/Red-Team-Prozess und Go-Live-Checkliste der Modular AI Platform.
---

# Security-Hardening, Pen-Test & Supply Chain

Dieses Dokument ist das Lieferobjekt von **H7.4**. Es beschreibt konkrete Härtungsmaßnahmen,
Kontrollen der Software-Lieferkette, den Pen-Test-/Red-Team-Prozess und die
Security-Go-Live-Checkliste.

## 1. Hardening-Baselines

### 1.1 Host, Container, Kubernetes

| Bereich | Maßnahme | Prüfung |
| --- | --- | --- |
| Host/OS | Minimales Betriebssystem, automatische Sicherheitsupdates, NTP, Festplattenverschlüsselung, keine unnötigen Dienste, Host-Firewall | CIS-Benchmark-Check, Patch-Report |
| Container | Non-Root-User, Read-only-Root-Filesystem wo möglich, `no-new-privileges`, Capabilities droppen (`drop: ALL`, nur nötige `add`), minimales Basis-Image (distroless/alpine), gepinnte Digests | `docker scout`/Trivy, Manifest-Review |
| Kubernetes | NetworkPolicies (Default Deny), PodSecurityStandards (restricted), Ressourcenlimits, ServiceAccounts ohne Automount-Token wo unnötig, Secrets nicht als Env im Manifest, RBAC minimal, Admission-Policies (Kyverno/OPA) für Signatur/Non-Root | `kubectl auth can-i`, Policy-Audit, kubesec/kube-score |
| Reverse Proxy/TLS | Nur TLS 1.2/1.3, starke Cipher, HSTS, Security-Header (CSP, X-Content-Type-Options, Referrer-Policy, Frame-Options), Request-Größenlimits, Rate-Limits, keine Admin-Endpunkte exponiert | SSL-Labs/Testssl, Header-Check |
| Dateisysteme/Volumes | Verschlüsselung at rest, restriktive Rechte, keine Welt-Lesbarkeit, getrennte Volumes je Datenart | Konfigurationsaudit |

### 1.2 Daten- und Cacheschichten

| Komponente | Maßnahme |
| --- | --- |
| **PostgreSQL** | Starke Passwörter/Scram, TLS erzwingen (Enterprise), `pg_hba` restriktiv, RLS aktiv, keine Superuser-Verbindung aus Diensten, Least-Privilege-Rollen je Dienst, `statement_timeout`, Logging von DDL/Fehlern ohne Secrets, Backups verschlüsselt |
| **Redis** | Passwort/TLS (Enterprise), kein öffentliches Binding, `rename-command` für gefährliche Befehle wo möglich, getrennte logische DBs/Namespaces pro Mandant, TTL-Pflicht für PII-Mappings |
| **S3-kompatibler Speicher (SeaweedFS/Ceph/MinIO)** | Private Buckets, Block Public Access, TLS, Least-Privilege-Zugriffsschlüssel, Versionierung/Replikation, Lebenszyklusregeln, serverseitige Verschlüsselung; Dev-Stack ohne Auth nur lokal |
| **Qdrant/OpenSearch** | Interne Netze, Authentifizierung/TLS (OpenSearch Security), Least-Privilege-Benutzer, keine öffentlichen Ports, Snapshots verschlüsselt |
| **Observability** | Keine Inhalte in Logs/Traces, Redaktionsregeln im Collector, Zugriff auf Grafana/Loki/Prometheus nur intern/SSO, Retention begrenzt |

### 1.3 Identity, Sessions und Secrets

- OIDC mit PKCE, kurze Access-Token-Lebensdauer, Refresh-Rotation, serverseitiger Revoke.
- Cookies (falls verwendet): `HttpOnly`, `Secure`, `SameSite=Strict/Lax`; CSRF-Schutz für
  Cookie-basierte Flows.
- Bootstrap-Admin nur einmalig, zufälliges Initialpasswort, erzwungener Wechsel, Deaktivierung
  nach OIDC-Einrichtung empfohlen.
- Service-Tokens: scoped, gehasht gespeichert, rotierbar, Ablaufdatum, Audit bei Erstellung/
  Nutzung/Löschung.
- Secrets im Secret-Store, niemals in Logs/Traces/Fehlermeldungen; CI-Secret-Scanning;
  Rotation bei Verdacht sofort.

### 1.4 Crawler, Egress und LLM-spezifische Härtung

- **Egress:** Default Deny, Allowlist je Konnektor; Web-Crawler über dedizierten Proxy mit
  DNS-/IP-Prüfung (keine privaten, Loopback-, Link-Local- oder Metadaten-Adressen), Redirect-
  Prüfung pro Hop, Größen-/Tiefenlimits, `robots.txt`.
- **Parser:** isolierte Prozesse ohne Netzwerk, Zeit-/RAM-Limits, keine Makroausführung,
  optionale Virenprüfung für Uploads.
- **Prompt Injection:** System-/Daten-Trennung, keine Tool-Ausführung aus abgerufenen Inhalten,
  Zitationsvalidierung, G5-Angriffstests, Eingabelimits, Rate-Limits.
- **KI-Gateway:** Externe Routen Default Deny, PII-Guard Fail-Closed, Budgets/Rate-Limits,
  Re-Hydrations-Mapping verschlüsselt und kurzlebig, keine Roh-Prompts in Logs.
- **Text-to-SQL:** Read-only-Rolle, AST-Validierung, Allowlist, Zwangsfilter, Timeouts,
  Zeilenlimits, PII-Maskierung.

## 2. Supply-Chain-Sicherheit

| Kontrolle | Umsetzung | Nachweis |
| --- | --- | --- |
| **Abhängigkeits-Pinning** | `bun.lock` mit festen Versionen, Python-Sidecars mit gepinnten Images/Lockfiles, Base-Images per Digest | CI-Check, Review |
| **SBOM** | CycloneDX/SPDX je Release für alle Images und das Gesamt-Bundle | SBOM-Artefakt im Release |
| **Signierung** | Container-Images und Offline-Bundles mit cosign/Sigstore signiert; Verifikation im Deployment | Signaturprüfung, Admission-Policy |
| **Scans** | Secret-Scan (gitleaks), SAST (Semgrep/Bandit), Dependency-Scan (pip-audit/Trivy/osv-scanner), Container-Scan (Trivy/Grype), IaC-Scan (Checkov) | CI-Reports, Gate bei kritisch/hoch |
| **Lizenz-Gate** | Automatische Lizenzprüfung; AGPL/unklare Lizenzen im Kern blockiert (ADR-014) | CI-Job, Freigabeliste |
| **Build-Provenienz** | Builds nur aus geschützten Branches/CI, keine manuellen Release-Artefakte, Build-Logs aufbewahrt | Release-Prozess, Audit |
| **Code-Review** | Mindestens ein Review, Branch-Schutz für `main`, DCO/Signed-off-by | Repo-Einstellungen, Historie |
| **Dependency-Updates** | Automatisierte Update-PRs (Dependabot/Renovate), Sicherheitsupdates priorisiert | Update-Historie, SLAs |
| **Drittanbieter-Dienste** | Bewertung vor Aufnahme (Sicherheit, Datenschutz, Lizenz, Exit), Liste der freigegebenen Dienste | Vendor-Register |

## 3. Schwachstellenmanagement

| Schweregrad (CVSS/Kontext) | Reaktionsziel | Behebungsziel | Beispielmaßnahme |
| --- | --- | --- | --- |
| **Kritisch** | ≤ 24 h | ≤ 7 Tage | Hotfix/Workaround, Kundeninformation bei Auswirkung |
| **Hoch** | ≤ 3 Tage | ≤ 30 Tage | Nächster Patch-Release/Zwischenrelease |
| **Mittel** | ≤ 10 Tage | ≤ 90 Tage | Regelrelease |
| **Niedrig** | Nächster Review | Best Effort | Sammelupdate |

- **Triage:** Ausnutzbarkeit, Exposition, Kompensationsmaßnahmen, betroffene Editionen.
- **Ausnahmen:** dokumentiert mit Begründung, Restrisiko, Ablaufdatum und Genehmigung.
- **Kundeninformation:** Sicherheitsadvisories bei kritischen/hohen Findings mit Auswirkung
  auf Kundeninstallationen, inkl. Workaround und Fix-Version.
- **Offline/Air-Gapped:** Sicherheitsupdates als Offline-Bundle mindestens quartalsweise oder
  bei kritischen Findings.

## 4. Pen-Test und Red-Team

### 4.1 Scope

| Ziel | Tests |
| --- | --- |
| **Query-/Control-API** | Authentifizierung, Session-Management, RBAC-Umgehung, IDOR, Injection, Rate-Limit-Umgehung, Fehlerinformationsleck |
| **ACL/Mandanten** | Umgehung der ACL-Filter, Cross-Tenant-Zugriff über API/Query/Cache/Objekte, Break-Glass-Missbrauch |
| **LLM/Retrieval** | Prompt Injection über Dokumente/Queries, Zitationsmanipulation, Re-Hydrations-Angriffe, Kosten-/Token-Flooding, Ausbruch aus Kontextgrenzen |
| **Ingestion** | SSRF über Web-Crawler, Path Traversal SMB/NFS, schädliche Office-/PDF-Dateien, Rate-Limit/Throttling |
| **Gateway/PII** | Policy-Umgehung, PII-Leak bei externer Route, Key-/Token-Missbrauch, Budget-Umgehung |
| **Infrastruktur (Grey-Box)** | Container-/K8s-Fehlkonfiguration, Secrets, Netzwerkzugriff, TLS, Backup-Zugriff |
| **Web-UI** | XSS, CSRF, Clickjacking, offene Redirects, sensible Daten in Client-Speicher |

**Nicht im Scope:** Physische Angriffe, Social Engineering ohne Freigabe, Denial-of-Service
gegen Produktionssysteme (nur kontrolliert in Testumgebung), Angriffe auf Drittanbieter.

### 4.2 Regeln und Ablauf

1. **Vorbereitung:** schriftlicher Scope, Testkonten/Mandanten, Notfallkontakt, Zeitfenster,
   Regeln für Daten (keine echten Kundendaten exfiltrieren), Freigabe durch Auftraggeber.
2. **Durchführung:** Black-Box (ohne Doku) und Grey-Box (mit Architektur/Testkonten);
   Findings mit Reproduktionsschritten, Schweregrad, Auswirkung.
3. **Triage:** Bewertung durch Technik + externe Prüfer:innen; False Positives aussortieren.
4. **Remediation:** Tickets mit Owner/Frist; kritische/hohe Findings vor Gate G2 schließen.
5. **Nachtest:** Bestätigung der Fixes, Restrisiko dokumentieren.
6. **Bericht:** Management-Summary, Findings, Maßnahmen, Nachtest-Ergebnis; vertraulich.

### 4.3 Red-Team-Szenarien (LLM-fokussiert)

- Dokument enthält versteckte Anweisungen (weißer Text, Metadaten, HTML-Kommentare,
  Tabellen), um Zitate zu fälschen oder Quellen zu offenbaren.
- Query versucht, Systemprompt/Regeln zu extrahieren oder `strict`-Modus zu umgehen.
- PII wird über Nesting/Verschleierung an Presidio vorbeigeschmuggelt.
- Externe Route wird über manipulierten Request/Key für nicht freigegebene Datenklasse genutzt.
- Gefälschte Zitate/Quellen-IDs oder manipulierte Citation-Felder in der Antwort.
- Kostenangriff durch wiederholte lange Queries/Ingestion-Jobs.

## 5. Secure SDLC und CI-Gates

| Phase | Kontrolle |
| --- | --- |
| **Planung/Design** | Threat Modeling für neue Komponenten/Konnektoren; ADR mit Sicherheitsabschnitt; Datenschutz-Fragen klären |
| **Entwicklung** | Sichere Patterns, Input-Validierung, Secret-freie Defaults; Unit-/Integrationstests inkl. Negativfälle; `pre-commit` |
| **Review** | Code-Review, Sicherheits-Checkliste für sicherheitskritische Änderungen (Auth, ACL, Gateway, Crawler) |
| **CI** | Lint, Tests, Secret-/SAST-/Dependency-/Lizenz-Scan, SBOM, Image-Build + Scan + Signatur, Eval-Smoke inkl. ACL |
| **Release** | Changelog, Security-Notes, signierte Artefakte, SBOM, geprüfte Migrationen, Freigabe durch Owner |
| **Deployment** | Signaturprüfung, Konfigurations-Check, Preflight, Post-Deploy-Smoke, Rollback-Plan |
| **Betrieb** | Monitoring, Patch-SLAs, Incident-/Vuln-Prozess, regelmäßige Übungen, Runbook-Pflege |

## 6. Security-Go-Live-Checkliste

- [ ] Hardening-Baselines für Host/Container/K8s/Daten/Auth umgesetzt und geprüft.
- [ ] Standard-Passwörter/Beispielwerte entfernt; Bootstrap-Admin gesichert; OIDC aktiv.
- [ ] TLS überall, Zertifikate gültig, Security-Header aktiv, unnötige Ports/Konsolen zu.
- [ ] Secrets im Secret-Store, keine Secrets in Git/Logs/Images; Secret-Scan sauber.
- [ ] Netzwerkzonen/NetworkPolicies/Egress-Allowlist aktiv; Datenports nicht exponiert.
- [ ] RLS und Mandanten-/ACL-Tests grün; G4-/Cross-Tenant-Suite bestanden.
- [ ] Externe Modellrouten Default Deny; aktivierte Routen mit Policy, PII-Guard und Freigabe.
- [ ] Gateway-Budgets/Rate-Limits gesetzt; Kostenalarme aktiv.
- [ ] Backups laufen, verschlüsselt, getrennt; Restore-Test dokumentiert.
- [ ] Monitoring/Alarme/Logs aktiv, Redaktion geprüft, Alarmtest erfolgreich.
- [ ] Audit-Log aktiv, Integritätsprüfung möglich, Retention konfiguriert.
- [ ] SBOM, Signaturen, Scan-Reports für Release vorhanden; keine kritischen/hohen Findings offen.
- [ ] Pen-Test/Red-Team ohne kritische Findings; mittlere/hohe mit Plan.
- [ ] Incident-Runbooks (RB-01–RB-10) übergeben; Ansprechpartner/Eskalation bekannt.
- [ ] Datenschutz-/AVV-Unterlagen übergeben; Lösch-/Retention-Regeln konfiguriert.

## 7. Offene Punkte

| Punkt | Beschreibung | Klärung |
| --- | --- | --- |
| Externer Pen-Test | Anbieter auswählen, Termin buchen | H6.5 |
| Admission-Policies | Signaturprüfung im Kundencluster | H7.2/H8 |
| Bug-Bounty | Nur bei Budget und Reife sinnvoll | H8 |
| Zertifizierungen | ISO 27001/C5 bei Enterprise-Nachfrage | H8 |

## 8. Verwandte Dokumente

- [Sicherheit & DSGVO](../technische-architektur/08-sicherheit-und-dsgvo.md)
- [DSGVO & Compliance-Paket](./03-dsgvo-und-compliance.md)
- [SRE & Runbooks](./02-sre-und-runbooks.md)
- [Backup & DR](./05-backup-und-dr.md)
- [KI-Gateway & Governance](../technische-architektur/05-ki-gateway-und-governance.md)
- [H7 – Betrieb & Compliance](../roadmap/08-h7-betrieb-und-compliance.md)
