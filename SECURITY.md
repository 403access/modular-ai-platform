# Security Policy

## Unterstützte Versionen

Die Plattform befindet sich in der H5.1-Engineering-Baseline. Sicherheitsupdates werden für
den jeweils aktuellen `main`-Stand bereitgestellt; Release-Zweige folgen mit `v0.1.0`.

| Version | Unterstützt |
| --- | --- |
| `main` (H5.1 Baseline) | Ja (Entwicklung) |
| Ältere Stände | Nein |

## Schwachstelle melden

Bitte melde Sicherheitslücken **vertraulich** über die GitHub-Funktion
„Report a vulnerability“ (Security Advisories) im Repository
`https://github.com/403access/modular-ai-platform/security/advisories/new` oder per E-Mail an
die in der Unternehmenswebsite genannten Sicherheitskontakte – nicht über öffentliche Issues
oder Pull Requests.

Bitte gib nach Möglichkeit an:

- betroffene Komponente/Version und Umgebung (Compose, Kubernetes, lokal),
- Reproduktionsschritte oder Proof of Concept (ohne echte personenbezogene Daten),
- Auswirkung (z. B. ACL-Umgehung, Cross-Tenant-Zugriff, Prompt Injection, Secret-Exposition),
- vorgeschlagene Maßnahme, falls bekannt.

## Unser Prozess

- Eingangsbestätigung innerhalb von 1 Arbeitstag (Ziel).
- Triage und Schweregradbewertung innerhalb von 3 Arbeitstagen.
- Koordinierte Offenlegung mit einem Ziel von 90 Tagen; frühere Offenlegung nach gemeinsamer
  Absprache, wenn ein Fix verfügbar ist.
- Wir halten dich über den Status auf dem Laufenden und nennen dich auf Wunsch im Advisory.

Bitte teste keine Produktivsysteme Dritter und führe keine Denial-of-Service-, Social-
Engineering- oder Phishing-Angriffe durch. Für unsere eigenen Dev-/Testumgebungen gelten die
Regeln aus dem Pen-Test-Prozess in `docs/betrieb/04-security-hardening.md`.

## Sicherheitsrelevante Bereiche

Besonders sensible Bereiche sind:

- Authentifizierung/Autorisierung, ACL- und Mandantenfilterung (Fail-Closed),
- PII-Schutz und Re-Hydration im KI-Gateway,
- Egress-/Crawler-Sandbox (SSRF),
- Umgang mit Secrets und Telemetrie-Redaktion,
- Prompt-Injection- und Zitationsvalidierung,
- SQL-Validierung (Text-to-SQL).

Änderungen in diesen Bereichen benötigen zwei Reviews und geeignete Negativtests.

## Keine Secrets im Repository

Bitte committe niemals echte Zugangsdaten, Tokens oder Schlüssel. `bun run security:secret-scan`
prüft das Repository auf bekannte Muster; Dev-Defaults in `.env.example` und Compose sind
ausschließlich für die lokale Entwicklung bestimmt.
