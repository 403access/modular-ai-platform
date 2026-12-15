---
title: "H8 – Go-to-Market, Förderung & Skalierung"
sidebar_label: "H8 · GTM & Skalierung"
sidebar_position: 9
slug: /roadmap/h8-gtm-und-skalierung
description: Sub-Level-Roadmap für H8 – Open-Core-Community, Partnerprogramm, Pricing, Google-/EU-Förderung und Launch.
---

# H8 – Go-to-Market, Förderung & Skalierung

| Merkmal | Ausprägung |
| --- | --- |
| **Phase** | 3 – Markt & Skalierung |
| **Zeitfenster** | Wochen 13–48 (begleitend zu H5/H6/H7, Fokus nach Gate G1/G2) |
| **Abhängigkeiten** | H2 (Validierung), H5 (MVP), H6 (Enterprise), H7 (Betrieb/Compliance) |
| **Status** | Abgeschlossen (Dokumentations-PR H8) |
| **PR-Titel** | `docs(h8): Go-to-Market, Förderung und Skalierung` |

## Ziel

H8 übersetzt das Produkt in Marktpräsenz und tragfähiges Geschäft: eine glaubwürdige
Open-Core-Community, ein attraktives Partnerprogramm für DACH-Integratoren, ein validiertes
Preis- und Lizenzmodell, erfolgreiche Google-for-Startups- und EU-/DACH-Förderanträge sowie
ein strukturierter Launch- und Skalierungsplan.

## Exit-Kriterien

- [x] Open-Core-Community-Strategie, Contributor-Prozess und Developer-Erlebnis sind definiert.
- [x] Partnerprogramm mit Partnertypen, Leistungen, Anforderungen und Ökonomie liegt vor.
- [x] Preis-, Lizenz- und Angebotsmodell ist mit Hypothesen und Validierungsplan beschrieben.
- [x] Operativer Google-for-Startups-Antragsplan (Cloud Program, Accelerator, AI Futures Fund)
      inkl. Unterlagen, Budgetsteuerung und Narrativ ist erstellt.
- [x] EU-/DACH-Fördermittelplan, Launch-Plan und 12-Monats-Skalierungsplan liegen vor.

## Sub-Level-Roadmap

| ID | Sub-Task | Lieferobjekt | Akzeptanzkriterien | Aufwand | Status |
| --- | --- | --- | --- | --- | --- |
| **H8.1** | Open-Core-Community, Dokumentation & Entwickler-Erlebnis | Community-Strategie, Repo-/Contributor-Prozess, DX-Metriken, Launch-Sequenz | Ein externer Entwickler kann die Plattform in ≤ 30 min lokal starten; Beitragsprozess ist dokumentiert. | 4 PT | Abgeschlossen |
| **H8.2** | Partner-, Berater- & Integratoren-Programm | Partnerprogramm, Tier-Modell, Enablement, Ökonomie, Zielpartnerliste DACH | Ein Partner kann Leistungen, Margen und Zertifizierung nachvollziehen; 5 Zielpartner sind identifiziert. | 4 PT | Abgeschlossen |
| **H8.3** | Preis-, Lizenz- & Angebotsmodell | Preismodell, Preisblätter, Rabatt-/Lizenzpolitik, Validierungsplan | Preise und Value Metric sind konsistent mit H3.4; 5–8 Preisinterviews und Angebotsvorlagen sind geplant. | 4 PT | Abgeschlossen |
| **H8.4** | Google-for-Startups-Antrag, Cloud-Credits & Partnernetzwerk | Antrags-Fahrplan, Unterlagen-Checkliste, Narrativ-Bausteine, Credits-Governance | Alle Anträge können fristgerecht mit authentischen Inhalten eingereicht werden; Credits-Kontrolle ist definiert. | 4 PT | Abgeschlossen |
| **H8.5** | EU-/DACH-Fördermittel, Launch- & Skalierungsplan | Förderfahrplan, Launch-Playbook, Funnel/KPIs, 12-Monats-Finanz- und Skalierungsplan | Launch-Phasen, Kanäle, Budgets, KPIs und Förderfristen sind auf die Roadmap abgestimmt. | 5 PT | Abgeschlossen |

## H8.1 – Open-Core-Community, Dokumentation & Entwickler-Erlebnis

**Ziel:** Eine glaubwürdige Open-Source-Community aufbauen, die den Kern prüft, nutzt,
weiterentwickelt und als Vertrauensbeweis für den Enterprise-Vertrieb dient.

**Umfang:**

- **Zielgruppen:** Entwickler:innen und Data/AI-Engineers, IT-Architekt:innen in DACH-Unternehmen,
  Consultants/Systemintegratoren, Sicherheits-/Datenschutzverantwortliche als „Prüfer“,
  potenzielle Contributor:innen.
- **Kanäle:** GitHub (Code, Issues, Discussions, Releases, Roadmap), Docusaurus-Dokumentation
  mit Quickstart/Tutorials/API-Referenz, technischer Blog (Architektur, ACL-aware RAG,
  DSGVO-konforme Indexierung, Benchmarks), LinkedIn/Community-Calls/Office Hours, Meetups und
  Konferenzen im DACH-Raum.
- **Repository- und Beitragsprozess:**
  - `README.md` mit 5-Minuten-Überblick und Quickstart, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`,
    `SECURITY.md`, Issue-/PR-Templates, Labels (`good first issue`, `help wanted`),
    Diskussionskategorien.
  - DCO/Signed-off-by, Review-SLA, Maintainer-Rollen, RFC-/ADR-Prozess für größere Änderungen.
  - Öffentliche Roadmap (Meilensteine) mit ehrlichem Status; keine erfundenen Traktionszahlen.
- **Developer Experience (DX):**
  - Ein-Befehl-Start (`make dev`/Compose), Beispiel-Quellen und synthetische Demo-Daten,
    Postman-/OpenAPI-Sammlung, Python-SDK-Schnellstart, Template-Galerie (SMB → Hybrid-Index,
  Web → RAG, M365 → Vertrags-RAG).
  - Klare Fehlermeldungen und Dokumentation der ersten 15 Minuten („Time-to-First-Answer“).
- **Release-Kadence:** monatliche Minor-Releases (Community), Sicherheitsupdates nach Bedarf,
  Changelog, Migrationshinweise, Release-Notes mit Breaking Changes.
- **Metriken:** Time-to-First-Answer, Time-to-First-Query, Stars/Forks (nur als Signal),
  aktive Contributor, Issue-Reaktionszeit, PR-Durchlaufzeit, Doku-Suchanfragen/Feedback,
  NPS aus Community-Calls.
- **Launch-Sequenz:** Soft Launch (Community/Design-Partner, v0.1.0) → Public Launch
  (v0.2.0/Enterprise, begleitende Blogserie, Hacker News/LinkedIn/Community) → GA (v1.0).
- **Ressourcen:** 0,5–1 FTE Developer Relations/Community, technische Redaktion, Maintainer-
  Zeit; Budget für Meetups/Reisen/Demo-Umgebung.

**Lieferobjekt:** [Open-Core-Community & Developer Experience](../go-to-market/01-open-core-community.md).

**Akzeptanzkriterien:**

- [x] Ein externer Entwickler kann die Plattform mit der Doku in ≤ 30 Minuten lokal starten
      (Ziel; Verifikation mit 3 Testpersonen).
- [x] Beitrags-, Sicherheits- und Release-Prozess sind öffentlich dokumentiert.
- [x] Community-Metriken und Review-Kadenz sind festgelegt.
- [x] Launch-Sequenz ist mit den Releases aus H5/H6 verzahnt.
- [x] Keine Marken- oder Lizenzkonflikte mit Drittwerken (AGPL-Hinweis, ADR-014).

**Abhängigkeiten/Risiken:** Die Community braucht einen echten Mehrwert (nicht nur Marketing) –
der offene Kern muss ohne Enterprise-Lizenz nutzbar sein. Risiko: Geringe Beteiligung →
Fokus auf Nischen-Content (DACH-DMS, ACL-aware RAG, souveräne KI) und Partner-Community;
Supportlast durch Community → klare SLAs, Discussions statt 1:1-Support.

## H8.2 – Partner-, Berater- & Integratoren-Programm

**Ziel:** DACH-Systemhäuser, DocuWare-/Microsoft-/DATEV-/SAP-Integratoren und Beratungen als
Multiplikatoren gewinnen, die Kundenprojekte mit der Plattform planen, umsetzen und betreiben.

**Umfang:**

- **Partnertypen:** Referral-Partner, Implementation-/Consulting-Partner, Technology-/Connector-
  Partner, Managed-Service-/OEM-Partner.
- **Tier-Modell (Hypothese):** Registered → Certified → Premier; Anforderungen an
  Zertifizierungen, Projekte, Referenzen und Umsatz.
- **Leistungen:** Demo-/Entwicklungslizenzen, Schulungen/Zertifizierung, Enablement-Material,
  Lead-Sharing, Deal-Registrierung, technischer Tier-2/3-Support, Margen/Rabatte,
  Co-Marketing, Zugang zu Roadmap-/Beta-Programmen.
- **Ökonomie (Hypothesen):** Partnerlizenz + Umsatzbeteiligung bzw. Endkundenrabatte;
  Dienstleistungserlöse verbleiben beim Partner; OEM-Regeln.
- **Enablement:** 2-tägige technische Zertifizierung (Architektur, ACL, Pipelines, Betrieb),
  Vertriebs-Schulung, Sandbox mit Demo-Daten, Projektvorlagen/Blueprints, Angebots-Templates.
- **Zielpartnerliste DACH:** 5–8 konkrete Kandidaten (DocuWare-Integratoren,
  Microsoft-365-/Copilot-Partner, Systemhäuser mit KI-/Data-Praxis, Datenschutz-/Compliance-
  Beratungen); Ansprache über Netzwerk, Events und gezielte Outbound-Kampagne.
- **Governance:** Partnervertrag, jährlicher Partner-Review (QBR), Konfliktregeln für
  Direktgeschäft, Lead-Registrierung mit Schutzfrist, Qualitätsstandards für
  Kundenzufriedenheit.

**Lieferobjekt:** [Partner-, Berater- & Integratoren-Programm](../go-to-market/02-partnerprogramm.md).

**Akzeptanzkriterien:**

- [x] Partnertypen, Tiers, Leistungen und Pflichten sind eindeutig beschrieben.
- [x] Ökonomie-Hypothesen (Rabatte/Margen/Umsatzbeteiligung) sind mit Beispielrechnung belegt.
- [x] Enablement-Paket (Zertifizierung, Sandbox, Templates) ist definiert.
- [x] 5+ Zielpartner in DACH sind identifiziert; Anspracheplan und Partnervertragsentwurf liegen vor.
- [x] Support-Modell (Tier 1 Partner, Tier 2/3 Hersteller) und Eskalationswege sind geklärt.

**Abhängigkeiten/Risiken:** Partner brauchen eine stabile, dokumentierte Plattform (H5/H6) und
klare Lizenz-/Preisbedingungen (H8.3). Risiko: Partner verkaufen zu früh zu komplexe Projekte →
Zertifizierung und klare Projekt-Scope-Guides; Konflikt Direktvertrieb vs. Partner →
Regeln für Deal-Registrierung und Bestandskundenschutz.

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H5 – MVP – Sovereign Core](./06-h5-mvp-core-plattform.md)
- [H6 – Enterprise-Konnektoren & Governance](./07-h6-enterprise-und-governance.md)
- [Editions & Packaging](../produktarchitektur/05-editions-und-packaging.md)
- [Open-Core-Community & DX](../go-to-market/01-open-core-community.md)
