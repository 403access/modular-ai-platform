---
title: EU-/DACH-Fördermittel, Launch & Skalierung
sidebar_label: EU-Förderung & Launch
sidebar_position: 5
slug: /go-to-market/eu-foerderung-und-launch
description: Förderfahrplan für DACH/EU, Launch-Playbook, Vertriebsprozess, Funnel-KPIs und 12-Monats-Skalierungsplan der Modular AI Platform.
---

# EU-/DACH-Fördermittel, Launch & Skalierung

Dieses Dokument ist das Lieferobjekt von **H8.5**. Es bündelt den Förderfahrplan für DACH/EU,
das Launch-Playbook, den Vertriebsprozess und die 12-Monats-Planung. Alle Zahlen sind
Planungshypothesen; Förderfähigkeit und Fristen sind mit den Förderstellen bzw. Rechtsberatung
zu prüfen.

## 1. Förderfahrplan DACH/EU

### 1.1 Programme und Eignung

| Programm | Art | Mögliche Passung | Eignungshürde | Nächster Schritt |
| --- | --- | --- | --- | --- |
| **EXIST** (Gründungsstipendium / Forschungstransfer) | F&E-/Gründungsförderung | Wenn ein Hochschul-/Forschungstransferbezug besteht; Personalkosten + Sachmittel | Hochschulausgründung/Forschende, keine reine GmbH ohne Forschungskontext | Prüfen, ob ein Forschungstransferbezug (z. B. Universität, Forschungsprojekt) besteht |
| **ZIM** (Zentrales Innovationsprogramm Mittelstand) | F&E-Zuschuss für KMU | Technische Entwicklung von Konnektoren, ACL-aware Retrieval, Evaluation, Governance | KMU-Eigenschaft, Innovationsnachweis, Eigenanteil, Beihilferecht | Förderberatung/Projektträger kontaktieren; F&E-Arbeitspakete schneiden |
| **INVEST – Zuschuss für Wagniskapital** | Förderung für Investor:innen | Indirekt: erleichtert Finanzierungsrunde mit Business Angels/VC | Investor:in muss antragsberechtigt sein; Startup erfüllt Kriterien (jung, innovativ, KMU) | In Finanzierungsgesprächen aktiv ansprechen; Investor:in informieren |
| **Start-up BW / L-Bank** (Baden-Württemberg) | Landesprogramme, Wettbewerbe, Darlehen/Beteiligungen | Nur bei Standort/Passung in Baden-Württemberg | Landesabhängig, teils wettbewerbsabhängig | Aktuelle Förderlinien und Fristen prüfen |
| **Horizon Europe / EIC Accelerator** | EU-F&E-/Skalierungsförderung | Langfristig für souveräne europäische KI-Infrastruktur | Sehr selektiv, hoher Antragsaufwand, Traction erforderlich | Erst ab M3/M4 mit Pilot-/Umsatznachweisen |
| **Google for Startups** (Cloud Program, Accelerator, AI Futures Fund) | Cloud-Credits, Mentoring, selektiv Kapital | Infrastruktur für Entwicklung/Benchmarks, Sichtbarkeit | Siehe [H8.4](./04-google-foerderantrag.md) | Antrag gemäß Fahrplan |

### 1.2 Entscheidungsbaum

```mermaid
flowchart TD
    A["Förderbedarf: Personal/F&E oder Infrastruktur?"] -->|"Infrastruktur (Credits)"| B["Google for Startups Cloud Program<br/>+ ggf. Accelerator / AI Futures Fund"]
    A -->|"Personal/F&E"| C{"Hochschul-/Forschungsbezug?"}
    C -->|Ja| D["EXIST prüfen"]
    C -->|Nein| E{"KMU, Standort, Innovationsprojekt?"}
    E -->|"BW-Standort"| F["Start-up BW / L-Bank + ZIM prüfen"]
    E -->|"Andere Region"| G["ZIM + Landesprogramme prüfen"]
    D --> H["Finanzierungsrunde?"]
    F --> H
    G --> H
    H -->|Ja| I["INVEST für Investor:innen ansprechen"]
    H -->|Später| J["Horizon Europe / EIC nach Traction"]
```

### 1.3 Antragspaket (wiederverwendbar)

- **Businessplan/Finanzplan:** 3 Jahre, Umsatz-/Kostenannahmen, Finanzierungsbedarf, Meilensteine.
- **F&E-Beschreibung:** technische Innovationshöhe (ACL-aware Hybrid-Retrieval, deklarative
  Pipeline-Engine, KI-Gateway/PII, souveränes Self-Hosting), Arbeitspakete, Risiken.
- **Meilensteinplan:** M0–M4 aus der [High-Level-Roadmap](../roadmap/01-high-level-roadmap.md).
- **Team:** CVs, Rollen, projektbezogene Qualifikation; ggf. Partner-/Forschungsnachweise.
- **Nachweise:** LOIs, Interview-Synthese, Pilot-Steckbriefe, Architekturdiagramm, Demos.
- **Budget-/Personalplan:** Personalkosten, Sachmittel, Eigenanteil, Finanzierungsquellen.
- **Rechtliches:** Gesellschaftsvertrag, Handelsregister, Steuer-/Beihilfeangaben, AVV-/DSGVO-Kurzfassung.

### 1.4 Förderkalender (Beispiel)

| Monat | Aktivität | Ergebnis |
| --- | --- | --- |
| M1 | Google Cloud Program beantragen; ZIM-/EXIST-Eignung klären | Antrag eingereicht; Förderpfad entschieden |
| M2 | Förderberatung; F&E-Arbeitspakete und Finanzplan erstellen | Antragspaket v1 |
| M3 | ZIM-/Landesantrag vorbereiten (falls passend); Accelerator-Call prüfen | Antrag eingereicht/Bewerbung |
| M4 | Investorengespräche inkl. INVEST-Hinweis; EIC optional prüfen | Finanzierungsoptionen geklärt |
| M5–M6 | Nachweise aus MVP/Pilot ergänzen; Fördermittelbescheide einplanen | Finanzplanung aktualisiert |
| M9–M12 | EIC/Horizon-Prüfung mit Traction; Folgefinanzierung vorbereiten | Go/No-Go für EU-Antrag |

## 2. Launch-Playbook

### 2.1 Launch-Phasen

| Phase | Timing | Zielgruppe | Ziele | Kanäle/Assets | Gate |
| --- | --- | --- | --- | --- | --- |
| **Private Beta** | ab `v0.1.0` (H5) | Design-Partner (3–5), persönliches Netzwerk | Reale Nutzung, Evaluationsdaten, Referenz-Feedback | 1:1-Onboarding, direkte Betreuung, Feedback-Calls | 3 erfolgreiche Piloten, G1-Report |
| **Early Access / Public Launch** | ab `v0.2.0` (H6) | DACH-Mittelstand, Partner, Community | Sichtbarkeit, 30+ qualifizierte Leads, 10 Demos, 5 Piloten | Website, Docusaurus-Doku, LinkedIn, Fach-Blog, Webinar, Meetup, GitHub/HN, Presse | 3 zahlende Kunden/Partner, G2-Report |
| **General Availability** | ab `v1.0` (nach H7) | Breiter DACH-Markt | Wiederholbare Verkäufe, Partnerökosystem, Case Studies | Öffentliche Preisliste, Partnernetzwerk, Referenzkunden, Events | 5–8 zahlende Kunden, NRR > 100 %, Runway ≥ 9 Monate |

### 2.2 Launch-Assets

- **Website:** Problem/Lösung, Zielgruppen, Architektur, Souveränität, Preise (ab GA),
  Team, Kontakt/Demo-Anfrage; keine generischen KI-Texte, keine unbelegten Zahlen.
- **Demo:** 5–7-Minuten-Video und Live-Demo mit synthetischen DACH-Dokumenten (SMB + M365 +
  DocuWare), inkl. Quellenansicht und ACL-Testnutzer.
- **Doku:** Quickstart, Tutorials, Architektur, Betrieb, Förder-/Vergleichsseiten.
- **Fachinhalte:** Blogserie zu „ACL-aware RAG“, „DocuWare + LLM“, „Hybrid-Suche statt
  Vektorsuche allein“, „DSGVO-konforme KI-Indexierung“, „Benchmarks richtig lesen“.
- **Sales-Kit:** One-Pager, Pitch-Deck, Business-Case-Rechner, Pilot-Steckbrief,
  Sicherheits-/Compliance-Fragenkatalog, Referenzarchitektur.

### 2.3 Kommunikationsregeln

- Keine unbelegten Genauigkeits- oder Förderaussagen; Benchmark-Zahlen immer mit Bezugsgröße
  und Methodik.
- Keine Kundenlogos ohne Freigabe; anonymisierte Fallstudien mit Freigabe.
- Ehrliche Abgrenzung: Was die Plattform (noch) nicht kann.

## 3. Vertriebsprozess

### 3.1 Stufen und Exit-Kriterien

| Stufe | Ziel | Exit-Kriterium | Unterlagen/Aktionen |
| --- | --- | --- | --- |
| **1. Lead** | Erstkontakt qualifizieren | ICP-Passung, Bedarf, grobe Quellenlage | Website-Formular, LinkedIn, Partner, Event |
| **2. Discovery** | Problem & Datenquellen verstehen | 2+ Quellen identifiziert, Sponsor benannt, Datenschutz involviert | Discovery-Fragenkatalog (H2.1), Architekturüberblick |
| **3. Demo/Workshop** | Lösung greifbar machen | Konkrete Use Cases, Pilot-Scope skizziert | Demo mit synthetischen Daten, Referenzarchitektur |
| **4. Pilot** | Nutzen und Qualität nachweisen (6–8 Wochen) | Pilotvertrag, Erfolgskriterien, Testdaten freigegeben | [Pilotierungsplan](../validierung/04-pilotierungsplan.md) |
| **5. Business Case** | Wert und Kosten belegen | Evaluationsreport, Zeitersparnis, TCO, Rollout-Vorschlag | Abschlussbericht, Business-Case-Rechner |
| **6. Angebot/Verhandlung** | Vertrag vorbereiten | Angebot mit Edition/Add-ons/Support, AVV geklärt | Preismodell H8.3, AVV/TOMs |
| **7. Abschluss/Rollout** | Produktivstart | Unterschriebener Vertrag, Go-live-Plan, Verantwortlichkeiten | Onboarding-/Rollout-Plan, Schulung |

### 3.2 Rollen und Verantwortlichkeiten

- **Account Owner (GTM):** Beziehung, Qualifizierung, Angebot, Verhandlung.
- **Solution Engineer (Technik):** Demo, Architektur, Pilotbegleitung, Evaluationsreport.
- **Partner:** Tier-1-Kontakt, Implementierung, Betrieb (je Modell).
- **Recht/Datenschutz:** AVV/TOMs, Vertragsprüfung, DSFA-Unterstützung.

### 3.3 Häufige Einwände und Antworten

| Einwand | Antwort |
| --- | --- |
| „Wir haben schon Microsoft Copilot.“ | Copilot ist stark in M365, aber schwach bei SMB/DocuWare und nicht vollständig souverän. Die Plattform ergänzt Quellen und erzwingt ACLs über Systeme hinweg – oder ersetzt Copilot in regulierten Bereichen. |
| „Selbst betreiben ist uns zu aufwendig.“ | Compose-Referenz in ≤ 1 Tag; Partner-/Managed-Service-Option; Betriebs-Runbooks und Übergabe. |
| „Sind die Antworten zuverlässig?“ | Hybrid-Retrieval, Reranking, Zitatpflicht, Verweigerungsmodus und unabhängiger G1-/G2-Eval-Report. |
| „Wie steht es um Datenschutz?“ | EU-first, On-Prem/Air-Gapped, PII-Schutz, ACL fail-closed, AVV/TOMs, keine Trainingsnutzung. |
| „Warum nicht Pinecone/OpenAI direkt?“ | Kein Vendor-Lock-in, EU-Datenhoheit, DACH-Konnektoren, Audit und Betrieb aus einer Hand. |
| „Der Preis ist hoch.“ | Vergleich mit Beratungsprojekt/Managed-RAG-SaaS und Zeitersparnis; Staffelung/Pilot; Business Case nach Pilot. |

## 4. Funnel und KPIs

| KPI | Definition | Ziel (Jahr 1, Hypothese) | Rhythmus |
| --- | --- | --- | --- |
| **Qualifizierte Leads** | ICP-passend, Budget-/Problemindikation | 120 | monatlich |
| **Discovery-Gespräche** | Durchgeführte Bedarfsgespräche | 60 | monatlich |
| **Demos/Workshops** | Durchgeführte technische Demos | 30 | monatlich |
| **Piloten gestartet** | Unterzeichnete Pilotverträge | 8–10 | quartalsweise |
| **Pilot-Erfolgsquote** | Piloten mit Go-Entscheidung | ≥ 60 % | je Pilot |
| **Angebote** | Ausgegebene Angebote | 12 | quartalsweise |
| **Abschlüsse** | Unterzeichnete Enterprise-/Partnerverträge | 5–7 | quartalsweise |
| **Durchschnittlicher Auftragswert** | ACV (Jahr 1) | 30.000–45.000 € (Hypothese) | quartalsweise |
| **CAC / Payback** | Vertriebs-/Marketingkosten je Abschluss | Payback ≤ 12 Monate | quartalsweise |
| **NRR** | Net Revenue Retention (Bestandskunden) | ≥ 100 % | jährlich |
| **Magic Number** | Netto-Neumsatz / S&M-Kosten | ≥ 0,7 | quartalsweise |

## 5. 12-Monats-Finanz- und Skalierungsplan

### 5.1 Meilensteine und Personal

| Quartal | Produkt-/Marktmeilensteine | Team (Richtwert) | Wichtigste Aktivitäten |
| --- | --- | --- | --- |
| **Q1** (M1–3) | H1–H4 abgeschlossen, H5 gestartet, Website/Anträge | 2–3 FTE (Gründung) + 1–2 Dev | Strategie, Interviews, Architektur, MVP-Entwicklung, Google-Cloud-Antrag |
| **Q2** (M4–6) | MVP `v0.1.0`, 3–5 Design-Partner-Piloten, H6 gestartet | 4–5 FTE (+ Dev, GTM/DevRel) | Private Beta, G1-Abnahme, Förderanträge (ZIM/EXIST/Land), Pilotbegleitung |
| **Q3** (M7–9) | Enterprise `v0.2.0`, Public Launch, erste zahlende Kunden | 5–7 FTE (+ Support/Consulting) | G2, Launch, Partner-Onboarding, Preisvalidierung, Case Studies |
| **Q4** (M10–12) | `v1.0`, 5–8 zahlende Kunden, Partnerökosystem | 6–8 FTE | GA, Skalierung Vertrieb/Partner, Folgefinanzierung/EIC-Prüfung, 2. Produktjahr planen |

### 5.2 Umsatz- und Kostenannahmen (Hypothese)

| Position | Jahr 1 konservativ | Jahr 1 Basis | Jahr 1 ambitioniert |
| --- | --- | --- | --- |
| Enterprise-Lizenzen (Anzahl × ACV) | 2 × 25.000 € = 50.000 € | 4 × 32.000 € = 128.000 € | 6 × 38.000 € = 228.000 € |
| Partnerlizenzen/-beteiligungen | 0 € | 1 × 15.000 € = 15.000 € | 3 × 18.000 € = 54.000 € |
| Dienstleistungen (Pilot/Discovery/Schulung) | 15.000 € | 40.000 € | 70.000 € |
| **Gesamtumsatz** | **65.000 €** | **183.000 €** | **352.000 €** |
| Teamkosten (inkl. Arbeitgeberkosten) | 300.000 € | 420.000 € | 560.000 € |
| Infrastruktur/Tools (netto nach Credits) | 15.000 € | 25.000 € | 40.000 € |
| Recht/Compliance/Steuern | 15.000 € | 25.000 € | 35.000 € |
| Marketing/Events/Reisen | 10.000 € | 25.000 € | 45.000 € |
| **Gesamtkosten** | **340.000 €** | **495.000 €** | **680.000 €** |
| **Finanzierungslücke vor Förderung/Eigenkapital** | **275.000 €** | **312.000 €** | **328.000 €** |
| Mögliche Förderungen (nicht garantiert) | Google-Credits (Sachleistung), ZIM/Land (Personal), INVEST (indirekt) | wie konservativ | wie konservativ + EIC optional |

**Konsequenz:** Der Basis-/Ambitious-Fall erfordert Eigenmittel, Fördermittel und/oder eine
Seed-Finanzierung; die Finanzplanung muss ohne Förderzusage tragfähig sein. Google-Credits
reduzieren die Infrastrukturkosten, nicht die Personalkosten.

### 5.3 Runway- und Finanzierungsstrategie

- **Runway-Ziel:** ≥ 9 Monate zu jedem Zeitpunkt; monatlicher Cash-Review.
- **Finanzierungsquellen:** Eigenmittel/Förderungen (ZIM, Land, EXIST falls passend),
  Seed-Runde (ab M6–M9 mit Pilot-/Umsatznachweisen), INVEST-Hinweis für Investor:innen,
  Google-Credits (Sachleistung), optionale Umsatzfinanzierung (nur bei Bedarf).
- **Szenarien:** Worst Case (keine Förderung, 2 Kunden) → Kosten senken, Team verkleinern,
  Fokus auf Partner/OEM; Best Case → früher vertriebliches Hiring.
- **Use of Funds:** 60–70 % Produkt/Technik, 15–20 % Vertrieb/Community, 10 % Compliance/
  Recht, 5–10 % Infrastruktur/Marketing.

## 6. Risiken und Gegenmaßnahmen

| Risiko | Frühwarnsignal | Gegenmaßnahme |
| --- | --- | --- |
| Förderanträge abgelehnt/verzögert | Fristen, fehlende Unterlagen, kritische Rückfragen | Mehrgleisig planen; Finanzplan ohne Förderung; Fokus auf 2–3 Programme |
| Launch verzögert sich (H6/H7) | Meilensteinverzug > 4 Wochen | Zwischenrelease/Soft Launch; Scope kürzen; Erwartungen intern/Partner kommunizieren |
| Zu wenige qualifizierte Leads | Lead-/Discovery-Zahlen unter Plan | Fokus auf Partner & Nischen-Content; Outbound mit Design-Partnern; Events |
| Piloten konvertieren nicht | Pilot-Erfolgsquote < 50 % | Erfolgskriterien früher klären; Business Case nachweisen; Preis/Scope anpassen |
| Preis-/Kostenproblem | Rabattdruck > 20 %, Supportaufwand hoch | Wertnachweis, Staffelung, Premium-Support, Partner-Support Tier 1 |
| Cash-Engpass | Runway < 6 Monate | Kosten senken, Finanzierung beschleunigen, Zahlungsziele prüfen |

## 7. Nächste Schritte (30/60/90 Tage)

| Zeitraum | Schritte | Verantwortlich |
| --- | --- | --- |
| **30 Tage** | Website/Domain/E-Mail, Google-Cloud-Billing und Antrag, Förder-Eignungsprüfung, 5 Preisinterviews | CEO/GTM, Technik |
| **60 Tage** | Pitch-Deck, Demo, Pilotangebote an 3 Design-Partner, Partner-Workshops, ZIM-/Landesantrag vorbereiten | CEO/GTM, Solution Engineering |
| **90 Tage** | Private Beta starten, erste Pilotverträge, Preisvalidierung abschließen, Launch-Plan mit Partnern | Gesamtteam |

## 8. Verwandte Dokumente

- [Google-Förderantrag](./04-google-foerderantrag.md)
- [Förderstrategie Google](../projektueberblick/04-foerderstrategie-google.md)
- [Preismodell](./03-preismodell.md)
- [Partnerprogramm](./02-partnerprogramm.md)
- [Pilotierungsplan](../validierung/04-pilotierungsplan.md)
- [High-Level-Roadmap](../roadmap/01-high-level-roadmap.md)
- [H8 – GTM & Skalierung](../roadmap/09-h8-gtm-und-skalierung.md)
