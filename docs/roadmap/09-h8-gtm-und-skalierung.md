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

## H8.3 – Preis-, Lizenz- & Angebotsmodell

**Ziel:** Ein transparentes, werthaltiges und für den DACH-Mittelstand tragfähiges Preismodell
entwickeln – inklusive Lizenzierung für Self-Hosting/Air-Gapped, Rabattpolitik und
Angebotsvorlagen.

**Umfang:**

- **Preisprinzipien:** Wertorientierung, Transparenz, keine Bestrafung von Nutzung (keine
  Pro-Query-Preise), Planbarkeit für Kunden, faire Partnerökonomie, Trennung von Lizenz und
  Dienstleistung.
- **Value Metric:** Produktionsinstanz/Workspace + Nutzerstufe + Dokumentvolumen; Add-ons für
  Enterprise-Konnektoren (DocuWare, DATEV, SAP), Premium-Support, Schulung.
- **Preisliste (Hypothesen):** Enterprise-Stufen (z. B. Core/Professional/Enterprise),
  Connector-Pakete, Partner-/OEM-Lizenzen, Support-SLAs, Dienstleistungspakete (Discovery,
  Pilot, Implementierung, Betriebsübergabe).
- **Rabatt- und Angebotspolitik:** Staffelrabatte, Mehrjahresverträge, Pilot-Konditionen
  (z. B. 50 % für 3 Monate), Partnerrabatte, Rabattgrenzen und Genehmigungswege.
- **Lizenzierung:** Signierte Offline-Lizenzdateien, Grace-Periode, Nutzungsmetriken ohne
  Telemetriezwang (Ehrlichkeitsprinzip + Auditrecht), Upgrade/Downgrade, Kündigung.
- **Validierung:** 5–8 Preisinterviews mit ICP-1/2-Kunden und 2–3 Partnern, Van-Westendorp-
  /Conjoint-orientierte Fragen, Wettbewerbsanker, Pilotangebote und Win/Loss-Analyse.
- **Angebotsvorlagen:** SOW, Lizenzvertrag (Enterprise), AVV-Bezug, Support-SLA, Pilotvertrag.

**Lieferobjekt:** [Preis-, Lizenz- & Angebotsmodell](../go-to-market/03-preismodell.md).

**Akzeptanzkriterien:**

- [x] Preismodell und Value Metric sind konsistent mit H3.4 und dem Partnerprogramm (H8.2).
- [x] Preisblätter, Add-ons und Beispielrechnungen für drei Kundenszenarien liegen vor.
- [x] Rabatt-/Angebotspolitik und Lizenzmechanik (inkl. Offline) sind beschrieben.
- [x] Validierungsplan mit 5–8 Interviews und messbaren Entscheidungskriterien ist definiert.
- [x] Alle Preise sind als Hypothesen gekennzeichnet.

**Abhängigkeiten/Risiken:** Preise hängen von Supportkosten, Wettbewerbsniveau und
Zahlungsbereitschaft ab (H2.1, H8.3-Interviews). Risiko: Zu niedrige Preise gefährden die
Finanzierung, zu hohe Preise blockieren Piloten → Staffelung, Pilotrabatt, Wertnachweis über
Evaluations- und Zeitersparnis-Business-Case.

## H8.4 – Google-for-Startups-Antrag, Cloud-Credits & Partnernetzwerk

**Ziel:** Die in H1.4 identifizierten Google-Programme operativ erschließen: Anträge
fristgerecht und mit authentischen Unterlagen einreichen, Credits kontrolliert für Entwicklung
und Validierung einsetzen und das Partnernetzwerk (Google Cloud, Accelerator-Mentoren,
DocuWare-/Microsoft-Ökosystem) aufbauen.

**Umfang:**

- **Antrags-Fahrplan:** Cloud Program (KI-Schiene), Accelerator: Europe and Israel (passender
  Call), AI Futures Fund (später, bei Traction); Fristen, Verantwortliche, Abhängigkeiten.
- **Unterlagen:** echte Unternehmenswebsite (Team, Produkt, Architektur, Traktion, Kontakt),
  geschäftliche Domain-E-Mail, Pitch-Deck, One-Pager, Demo-Video, Architekturdiagramm,
  Datenlokations-/DSGVO-Kurzfassung, Credits-Budgetplan.
- **Narrativ-Bausteine:** Problem, Lösung, Warum jetzt, Warum Europa/Souveränität, Warum
  Google Cloud (EU-Regionen, Gemini/Gemma, Vertex AI), Was Credits finanzieren (und was nicht),
  Team, Traktion, Meilensteine.
- **Google-Cloud-Setup:** Organisation/Projekte, Billing-Account (18-stellige ID), IAM,
  Kostenstellen/Budgets/Alarme, EU-Regionen (z. B. `europe-west3`), AVV/DPA, Deaktivierung
  unnötiger Dienste, keine produktiven Kundendaten.
- **Credits-Governance:** Allokation (H1.4), Verbrauchsmonitoring, Monatsreview,
  Nachweisführung, Regeln für Drittanbieter-Modelle/Maps, Eskalation bei Budgetüberschreitung.
- **Partnernetzwerk:** Google-Cloud-Partnerkontakte, Accelerator-Mentoren, Co-Marketing,
  DocuWare-/Microsoft-Partner für Konnektoren und Pilotkunden.

**Lieferobjekt:** [Google-for-Startups-Antrag & Credits-Governance](../go-to-market/04-google-foerderantrag.md).

**Akzeptanzkriterien:**

- [x] Alle Antragsunterlagen und Narrativ-Bausteine sind mit Owner und Frist hinterlegt.
- [x] Google-Cloud-Setup und Credits-Governance (Budgets, Rollen, Review, Nachweise) sind definiert.
- [x] Der Antragstellungsprozess vermeidet die typischen Stolpersteine (Platzhalter-Website,
  Freemail, unklare Mittelverwendung, fehlende EU-Datenlokation).
- [x] Widerspruch zwischen Cloud-Credits und Self-Hosting-Positionierung ist klar aufgelöst.
- [x] Meilensteine (eingereicht/bewilligt/erste Nutzung) sind im Förder-Fahrplan terminiert.

**Abhängigkeiten/Risiken:** Die Bewilligung ist nicht planbar; die Finanzplanung bleibt ohne
Credits tragfähig. Website-/Demo-Assets hängen von H5/H6-Releases ab → Antrag ggf. in zwei
Stufen (Cloud Program früh, Accelerator nach MVP-Demo). Risiko: Ablehnung wegen generischer
KI-Website → Inhalte von echten Personen/Ergebnissen, keine Platzhalter.

## H8.5 – EU-/DACH-Fördermittel, Launch- & Skalierungsplan

**Ziel:** Die Finanzierung mehrgleisig absichern und den Markteintritt strukturiert umsetzen:
DACH-/EU-Fördermittel für F&E und Personal, ein phasenweiser Launch mit klaren Gates und ein
12-Monats-Plan für Pipeline, Umsatz, Team und Cash.

**Umfang:**

- **Förderfahrplan EU/DACH:** EXIST, ZIM, INVEST (indirekt über Investor:innen), Start-up BW/
  L-Bank, Horizon Europe/EIC – Eignungsprüfung, Fristen, benötigte Unterlagen, Eigenanteile
  und Beihilfefragen.
- **Antragspaket:** Businessplan/Finanzplan, F&E-Beschreibung (Konnektoren, ACL-aware
  Retrieval, Evaluation), Meilensteinplan, LOIs, CVs, Budget-/Personalplan.
- **Launch-Playbook:** Phasen (Private Beta/Design-Partner → Early Access/Public Launch →
  GA), Kanäle, Assets, Events/Webinare, Presse, Preisliste, Referenzkunden.
- **Vertriebsprozess:** Discovery → Pilot (H2.4) → Business Case/Evaluation → Angebot →
  Rollout; Rollen, CRM-Stufen, Angebotsvorlagen, Verhandlungsleitfaden.
- **Funnel & KPIs:** Leads, qualifizierte Gespräche, Demos, Piloten, Piloterfolgsquote,
  Angebote, Abschlüsse, Umsatz, CAC/Payback, Magic Number, NRR; Review-Kadenz.
- **12-Monats-Finanz- und Skalierungsplan:** Meilensteine, Umsatzannahmen (Baseline/
  Best/Worst), Kostenblöcke (Team, Infrastruktur, Recht, Marketing, Reisen), Fördermittel,
  Cash-Bedarf, Runway, Hiring-Reihenfolge.
- **Risiko- und Kommunikationsplan:** Umgang mit Verzögerungen, Alternativszenarien,
  wöchentliches GTM-/Finanz-Review.

**Lieferobjekt:** [EU-/DACH-Fördermittel, Launch & Skalierung](../go-to-market/05-eu-foerderung-und-launch.md).

**Akzeptanzkriterien:**

- [x] Förderprogramme sind mit Eignung, Fristen, Unterlagen und Verantwortlichen hinterlegt.
- [x] Launch-Phasen, Kanäle, Gates und Assets sind auf die Releases H5/H6 abgestimmt.
- [x] Vertriebsprozess und Funnel-KPIs sind definiert und messbar.
- [x] 12-Monats-Plan enthält Meilensteine, Umsatz-/Kostenannahmen, Förderungen und Runway.
- [x] Alle Förder- und Umsatzannahmen sind als Planungshypothesen gekennzeichnet.

**Abhängigkeiten/Risiken:** Fördermittel sind nicht planbar und decken selten 100 % der Kosten;
die Finanzplanung muss ohne Förderung tragfähig sein. Risiko: Zu viele Förderanträge binden
Gründungszeit → Fokus auf 2–3 passende Programme, Rest nach Traction. Launch-Verzögerungen
durch H6/H7 → Launch-Phasen mit klaren Minimalzielen und Zwischenreleases.

## Exit-Kriterien H8

| Kriterium | Nachweis | Status |
| --- | --- | --- |
| Open-Core-Community-Strategie & DX | [Open-Core-Community](../go-to-market/01-open-core-community.md) | [x] |
| Partnerprogramm & Zielpartner | [Partnerprogramm](../go-to-market/02-partnerprogramm.md) | [x] |
| Preis-, Lizenz- & Angebotsmodell | [Preismodell](../go-to-market/03-preismodell.md) | [x] |
| Google-Antragsplan & Credits-Governance | [Google-Förderantrag](../go-to-market/04-google-foerderantrag.md) | [x] |
| EU-/DACH-Fördermittel, Launch & Skalierung | [EU-Förderung & Launch](../go-to-market/05-eu-foerderung-und-launch.md) | [x] |

## Verwandte Dokumente

- [High-Level-Roadmap](./01-high-level-roadmap.md)
- [H5 – MVP – Sovereign Core](./06-h5-mvp-core-plattform.md)
- [H6 – Enterprise-Konnektoren & Governance](./07-h6-enterprise-und-governance.md)
- [H7 – Self-Hosting, Betrieb & Compliance](./08-h7-betrieb-und-compliance.md)
- [Editions & Packaging](../produktarchitektur/05-editions-und-packaging.md)
- [Open-Core-Community & DX](../go-to-market/01-open-core-community.md)
- [Partnerprogramm](../go-to-market/02-partnerprogramm.md)
- [Preismodell](../go-to-market/03-preismodell.md)
- [Google-Förderantrag](../go-to-market/04-google-foerderantrag.md)
- [EU-Förderung & Launch](../go-to-market/05-eu-foerderung-und-launch.md)
- [Förderstrategie Google](../projektueberblick/04-foerderstrategie-google.md)
- [Pilotierungsplan](../validierung/04-pilotierungsplan.md)
