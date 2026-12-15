---
title: Open-Core-Community & Developer Experience
sidebar_label: Open-Core-Community & DX
sidebar_position: 1
slug: /go-to-market/open-core-community
description: Community-Strategie, Contributor-Prozess, Developer-Erlebnis, Metriken und Launch-Sequenz für den offenen Kern der Modular AI Platform.
---

# Open-Core-Community & Developer Experience

Dieses Dokument ist das Lieferobjekt von **H8.1**. Es beschreibt, wie der offene Kern der
Modular AI Platform sichtbar, nutzbar und mitgestaltbar wird – als Vertrauensbasis für Kunden,
Partner und Fördergeber.

## 1. Ziele und Zielgruppen

| Ziel | Messgröße (Beispiel) |
| --- | --- |
| Entwickler:innen befähigen, die Plattform selbst zu starten | Time-to-First-Answer ≤ 30 min (Ziel), 70 % der Testnutzer:innen ohne Hilfe |
| Vertrauen durch Prüfbarkeit schaffen | Öffentliche Repos, SBOM, Sicherheitsprozess, ehrliche Roadmap |
| Beitragende gewinnen | 5 externe Contributor:innen im ersten Jahr, 2 aktive Maintainer aus der Community |
| Enterprise-Interesse erzeugen | 20 qualifizierte Demo-/Pilotanfragen pro Quartal ab Public Launch |
| Supportlast begrenzen | ≥ 80 % der Fragen werden durch Doku/Discussions/Community beantwortet |

**Zielgruppen:**

1. **Entwickler:innen / Data & AI Engineers:** wollen lokale RAG-Pipeline ausprobieren und
   erweitern.
2. **IT-Architekt:innen / Plattformteams in DACH-Unternehmen:** prüfen Betrieb, Sicherheit,
   Datenlokalität und Integrationsfähigkeit.
3. **Consultants / Systemintegratoren:** suchen wiederverwendbare Bausteine für Kundenprojekte.
4. **Datenschutz / Compliance / Security:** prüfen Architektur, Audit, ACL-Konzept und Lizenz.
5. **Fördergeber / Presse / Investoren:** prüfen Substanz, Traktion und Offenheit.

## 2. Kanäle und Content-Strategie

| Kanal | Format | Frequenz | Verantwortlich |
| --- | --- | --- | --- |
| **GitHub** | Code, Releases, Issues, Discussions, Roadmap-Projekt | laufend; Releases monatlich | Maintainer |
| **Docusaurus-Doku** | Quickstart, Tutorials, Architektur, API-Referenz, Betrieb, Förder-/Marktanalyse | kontinuierlich mit jedem PR | Technik + Redaktion |
| **Technischer Blog** | Architektur-Details, ACL-aware RAG, Evaluationen, DACH-Konnektoren, DSGVO-Praxis | 2 Beiträge/Monat ab Public Launch | Technik/DevRel |
| **LinkedIn / Newsletter** | Produkt-Updates, Pilot-Learnings, Veranstaltungen | 2–4×/Monat | GTM |
| **Community-Calls / Office Hours** | Offene Fragerunde, Architektur-Deep-Dives, Roadmap-Reviews | monatlich | DevRel/Produkt |
| **Meetups / Konferenzen (DACH)** | Vorträge zu souveräner KI, DocuWare/M365-Integration, RAG-Qualität | 1–2 pro Quartal | Gründungsteam |
| **Vergleichs-/Benchmark-Berichte** | Reproduzierbare Eval-Ergebnisse auf offenen Testsets | quartalsweise | Technik |

**Content-Prinzipien:** Substanz vor Reichweite, konkrete Zahlen mit Methodik, keine
unbelegten Vergleiche, ehrliche Grenzen (z. B. „lokale Modelle vs. externe Qualität“),
deutschsprachige Inhalte mit englischen Code-/API-Anteilen.

## 3. Repository- und Beitragsprozess

### 3.1 Öffentliche Dateien im Code-Repository

| Datei | Inhalt |
| --- | --- |
| `README.md` | Problem, Architekturüberblick, 5-Minuten-Quickstart, Links zu Doku/Community, Lizenz |
| `CONTRIBUTING.md` | Setup, Coding-Standards, Commit-/PR-Konventionen, DCO, Review-Prozess |
| `CODE_OF_CONDUCT.md` | Verhaltenskodex (Contributor Covenant), Kontaktweg |
| `SECURITY.md` | Meldeweg für Schwachstellen, koordinierte Offenlegung (90 Tage Ziel), Scope |
| `GOVERNANCE.md` | Maintainer-Rollen, Entscheidungswege, RFC-/ADR-Prozess |
| `CHANGELOG.md` | Releases, Breaking Changes, Migrationen |
| `.github/ISSUE_TEMPLATE/` | Bug, Feature, Connector-Vorschlag, Security-Hinweis (auf SECURITY.md verweisen) |
| `.github/pull_request_template.md` | Zusammenfassung, Tests, Doku, Lizenz-/DCO-Check |

### 3.2 Beitragsregeln

- **DCO statt CLA:** Beiträge mit `Signed-off-by` (Developer Certificate of Origin); keine
  vollständige Copyright-Abtretung.
- **Review:** Mindestens ein Maintainer-Review; sicherheitsrelevante Änderungen (Auth, ACL,
  Gateway, Crawler, SQL) benötigen zwei Reviews inkl. Security-Checkliste.
- **Triage-SLA:** neue Issues innerhalb von 3 Werktagen labeln/beantworten; Security-Meldungen
  innerhalb von 1 Werktag bestätigen.
- **Good First Issues:** mindestens 10 offene, klar beschriebene Einstiegsaufgaben pflegen.
- **RFC-Prozess:** größere Änderungen (neue Knotentypen, API-Breaking-Changes, neue
  Kernkonnektoren) starten als Diskussion/RFC mit ADR-Bezug.
- **Release-Prozess:** monatlicher Minor-Release, Patch-Releases bei Sicherheits-/kritischen
  Fehlern; Changelog und SBOM pro Release.

## 4. Developer Experience (DX)

### 4.1 „Golden Path“ für neue Entwickler:innen

1. **Doku-Einstieg:** Was ist die Plattform, was kann sie (Projektüberblick, 2 Minuten).
2. **Quickstart:** `git clone` → `cp .env.example .env` → `make dev` → Demo-Quelle/Synthetikdaten
   → erste Frage mit Zitat in ≤ 30 Minuten.
3. **Tutorials:** (a) SMB-Ordner indexieren, (b) Web-Quelle crawlen, (c) Pipeline-Spec anpassen,
   (d) eigenen Connector schreiben (Contract-Tests), (e) Betrieb/Backup.
4. **Referenzen:** API-Referenz (OpenAPI), Pipeline-Schema (`map/v1`), Connector-SDK,
   Konfigurationsreferenz, Beispiel-Pipelines/Templates.
5. **Hilfe:** Discussions, Troubleshooting-Guide, `doctor`-Befehl, Fehlercode-Katalog.

### 4.2 Qualitätsmaßstäbe

- Jede Doku-Seite hat einen klaren nächsten Schritt und funktionierende interne Links.
- Code-Beispiele werden in CI getestet (Docs-as-Code, Snippet-Tests, soweit praktikabel).
- Fehlermeldungen in CLI/API enthalten eine Fehler-ID und einen Doku-Link.
- Demo-Daten sind lizenzfrei/synthetisch und enthalten keine echten personenbezogenen Daten.
- Barrierefreie Doku (Kontraste, Alternativtexte, Überschriftenhierarchie).

## 5. Community-Metriken und Review

| Metrik | Definition | Ziel (erstes Jahr) | Review |
| --- | --- | --- | --- |
| **Time-to-First-Answer** | Zeit von Clone bis erste zitierte Antwort (Testpersonen) | Median ≤ 30 min | quartalsweise |
| **Aktive Contributor** | Personen mit ≥ 1 gemergtem PR in 90 Tagen (ohne Kernteam) | 5+ | quartalsweise |
| **Issue-Reaktionszeit** | Median Zeit bis erste Maintainer-Antwort | ≤ 3 Werktage | monatlich |
| **PR-Durchlaufzeit** | Median Zeit von PR-Öffnung bis Merge | ≤ 5 Werktage | monatlich |
| **Release-Pünktlichkeit** | Anteil Releases im geplanten Monat | ≥ 90 % | monatlich |
| **Doku-Zufriedenheit** | Feedback-Widget/Umfrage | ≥ 4/5 | halbjährlich |
| **Qualifizierte Anfragen** | Demo-/Pilotanfragen aus Community | 20/Quartal ab Public Launch | monatlich |

## 6. Launch-Sequenz

| Phase | Zeitpunkt | Maßnahmen | Erfolgskriterium |
| --- | --- | --- | --- |
| **Soft Launch** | mit H5-Release `v0.1.0` | Repo öffentlich, Doku, Quickstart, 10 Design-Partner/Interessenten, Feedback-Runde | 5 externe Installationen, 3 Feedback-Interviews |
| **Public Launch** | mit H6-Release `v0.2.0` | Blogserie (Architektur, ACL-aware RAG, DACH-Konnektoren), LinkedIn/HN/Community, Demo-Video, Webinar | 100+ Stars/Forks-Signal, 30+ qualifizierte Anfragen, 10 Demos |
| **GA-Launch** | mit `v1.0` und Referenzkunden | Case Study (anonymisiert), Preisliste öffentlich, Partnerprogramm-Launch, Presse | 3 zahlende Enterprise/Partner, 10 aktive Community-Contributor |

## 7. Ressourcen und Anti-Patterns

**Ressourcen:** 0,5–1 FTE Developer Relations/Community, technische Redaktion (0,2 FTE),
Maintainer-Zeit (10–15 % pro Release), Budget für Meetups/Reisen/Demo-Umgebung
(klein, erfolgsabhängig).

**Anti-Patterns (vermeiden):**

- Offener Kern mit versteckten Limits oder nachträglich verschobenen Funktionen.
- Marketing-Website mit generischen KI-Texten ohne echte Substanz (auch förderschädlich, H1.4).
- 1:1-Support für Community-Nutzer:innen ohne SLA; stattdessen Discussions und Doku.
- Unbelegte Benchmark-/Genauigkeitsclaims; stattdessen reproduzierbare Eval-Berichte.
- Überladene Issues/PRs mit persönlichen Daten oder Kundendetails.

## 8. Verwandte Dokumente

- [Editions & Packaging](../produktarchitektur/05-editions-und-packaging.md)
- [Partnerprogramm](./02-partnerprogramm.md)
- [Preismodell](./03-preismodell.md)
- [Google-Förderantrag](./04-google-foerderantrag.md)
- [Doku-Standards & Mitarbeitsleitfaden](../mitarbeit/01-doku-standards.md)
- [H8 – GTM & Skalierung](../roadmap/09-h8-gtm-und-skalierung.md)
