---
title: Editions, Open-Core & Packaging
sidebar_label: Editions & Packaging
sidebar_position: 5
slug: /produktarchitektur/editions-und-packaging
description: Open-Core-Modell, Editionen (Community, Enterprise, Partner/OEM), Lizenzstrategie, Preishypothesen und Packaging-Guardrails.
---

# Editions, Open-Core & Packaging

Dieses Dokument ist das Lieferobjekt von **H3.4**. Es definiert, was offen bleibt, womit Geld
verdient wird und welche Regeln verhindern, dass das Open-Core-Modell Vertrauen verliert.

## 1. Open-Core-Philosophie

Die Modular AI Platform folgt einem **Open-Core-Modell mit klarer Faire-Grenze**:

- **Der Kern ist wirklich nutzbar:** Eine Organisation kann mit der Community-Edition eine
  vollständige, souveräne RAG-Pipeline für Baseline-Quellen betreiben – ohne künstliche
  Dokumenten-, Nutzer- oder Query-Limits.
- **Geld wird mit Organisations- und Betriebswert verdient:** Enterprise-Konnektoren für
  DACH-Systeme, ACL-Synchronisation, Mandantenfähigkeit, Audit/Compliance, HA-/Air-Gap-Betrieb
  und Support sind Funktionen, die größere Organisationen und Partner benötigen.
- **Keine Enteignung der Community:** Funktionen, die einmal im offenen Kern sind, werden nicht
  nachträglich in die kommerzielle Edition verschoben.
- **Offenheit ist Prüfstein für Souveränität:** Kunden und Partner können den Kern auditieren,
  forken und erweitern; Daten und Pipelines bleiben portabel.

## 2. Lizenzstrategie (Vorschlag, ADR-014)

| Bestandteil | Lizenz (Vorschlag) | Begründung |
| --- | --- | --- |
| Kernplattform (Pipeline-Runner, Basis-Konnektoren, Query-Service, Studio-Basis, SDK) | **Apache License 2.0** | Breite Akzeptanz, Patentklausel, klare kommerzielle Nutzung; fördert Partner- und Enterprise-Adoption. |
| Connector-SDK & Plugin-API | Apache-2.0 | Erweiterungen Dritter ohne Lizenzreibung. |
| Enterprise-Module (DocuWare-/DATEV-/SAP-Konnektoren, AD-/Entra-ACL-Sync, Multi-Tenant-Fleet, Audit-Export, HA/Air-Gap-Tooling) | Kommerzielle Lizenz (separates Verzeichnis/Container, Quellcode einsehbar möglich) | Schützt Investitionen in DACH-Integrationen und Support; getrennte Prozesse vermeiden Lizenzkonflikte. |
| Dokumentation | CC BY 4.0 (Vorschlag) | Teilen und Anpassen mit Namensnennung. |
| Marken/Logos | Markenrichtlinie (nicht Teil der OSS-Lizenz) | Kein Missbrauch des Namens für irreführende Forks. |
| Optionale Drittwerkzeuge (z. B. AGPL-Crawler) | Nur als getrennter, optionaler Dienst, nicht im Kern gebündelt | Vermeidet Copyleft-Auswirkungen auf den offenen Kern (siehe ADR-014). |

**Contributor-Modell:** Developer Certificate of Origin (DCO) per Signed-off-by; kein
vollständiges Copyright-Assignment (CLA), um Beiträge attraktiv zu halten. Ausnahmen (z. B.
größere Partnerbeiträge) können separat geregelt werden.

**Security-Disclosure:** `security@`-Postfach, koordinierte Offenlegung mit 90-Tage-Ziel,
Anerkennung im Advisory; keine Bug-Bounty-Zusage vor Budgetfreigabe.

## 3. Editionen im Vergleich

| Merkmal | **Community** | **Enterprise** | **Partner / OEM** |
| --- | --- | --- | --- |
| **Zielgruppe** | Entwickler, kleine Teams, Evaluatoren, Bildung | Mittelstand, regulierte Unternehmen, öffentliche Hand | Berater, Systemintegratoren, Cloud-Anbieter |
| **Preis (Hypothese)** | kostenlos | Jahreslizenz pro Produktionsinstanz/Workspace, Staffelung nach Nutzern/Dokumentvolumen | Jährliche Partnerlizenz + Umsatzbeteiligung/Endkundenlizenz |
| **Kernmodule (M2–M6, M8-Basis, M9-Basis)** | Ja | Ja | Ja |
| **Baseline-Konnektoren (SMB, Web, S3, M365 read-only)** | Ja | Ja | Ja |
| **DACH-Konnektoren (DocuWare, WebDAV, NFS, Exchange)** | Nein | Ja | Ja |
| **AD-/Entra-ACL-Sync & Gruppenauflösung** | Nein | Ja | Ja |
| **Mandantenfähigkeit, Audit-Export, Break-Glass** | Nein | Ja | Ja |
| **HA-Helm-Chart, Air-Gapped-Bundle, Backup-/Restore-Tooling** | Compose-Basis | Ja | Ja |
| **Evaluation Enterprise-Suiten (G2/G3/G5), Red-Team-Reports** | Community-Suiten | Ja | Ja |
| **Support** | Community (GitHub Issues/Discussions) | SLA-Support (z. B. 8×5, Reaktionszeiten nach Schweregrad) | Partner-Support Tier 1, Hersteller Tier 2/3 |
| **Updates** | öffentliche Releases | Enterprise-Releases inkl. Sicherheitsupdates, Migrationshilfen | wie Enterprise + Schulungen/Zertifizierung |
| **White-Label / OEM-Rechte** | Nein | Nein | Ja (optional) |
| **DATEV-/SAP-Konnektoren** | Nein | Optional / Partner | Ja (Partner-getrieben) |
| **Managed Service (EU-Cloud)** | Nein | Optional durch Hersteller/Partner | Ja (Partner betreibt) |

### 3.1 Premium-Funktionen: Warum sie kommerziell sind

- **DACH-Konnektoren:** Hoher Integrations- und Wartungsaufwand, Testinstanzen und ggf.
  Partnerzertifizierungen (DocuWare, DATEV, SAP).
- **AD-/Entra-ACL-Sync & Multi-Tenancy:** Organisatorische Komplexität, Sicherheits- und
  Skalierungsanforderungen großer Kunden.
- **Audit-Export, Break-Glass, Retention-Policies:** Compliance-Funktionen, die typischerweise
  nur in regulierten Enterprise-Deployments gebraucht werden.
- **HA/Air-Gap/Fleet-Tooling:** Betriebsaufwand und Supportverpflichtungen.
- **Enterprise-Evaluationen und Red-Team-Nachweise:** Kontinuierliche Qualitätssicherung für
  anspruchsvolle Kunden.

## 4. Preishypothesen (zu validieren in H8.3)

### 4.1 Value Metric

Für Self-Hosting eignet sich am besten eine **kombinierte Value Metric**:

- **Basis:** Produktionsinstanz bzw. Workspace und Jahr.
- **Volumenkomponente:** Anzahl aktiver Nutzer:innen oder indexierter Dokumente in Stufen
  (nicht pro Query, um Nutzung und Experimentieren nicht zu bestrafen).
- **Add-ons:** Enterprise-Konnektor-Pakete (DocuWare, DATEV, SAP), Premium-Support,
  Schulungen, Partnerzertifizierung.

### 4.2 Preishypothesen

| Edition | Preismodell (Hypothese) | Beispielrechnung (Hypothese) |
| --- | --- | --- |
| Community | 0 € | unbegrenzt, Selbstsupport |
| Enterprise | z. B. 18.000–36.000 € pro Instanz/Jahr je nach Nutzerstufe (bis 50 / bis 250 / darüber) | Mittelstand 150 Nutzer: mittlere Stufe + DocuWare-Paket |
| Partner/OEM | z. B. 12.000–25.000 € Partnerlizenz/Jahr + 20–30 % Umsatzbeteiligung oder gestaffelte Endkundenlizenz | Beratung betreut 5 Kunden |
| Managed Service | Betriebspauschale + Verbrauch (Tokens, Speicher) | optional, nur mit belastbarem Betriebsteam |

> Alle Zahlen sind **Preishypothesen** zur Diskussion mit Pilotkunden, keine Angebotspreise.
> Sie werden in H8.3 anhand von Zahlungsbereitschaft, Wettbewerbsvergleichen und
> Supportkosten validiert.

### 4.3 Was nicht monetarisiert wird

- Keine Begrenzung der Dokumentenzahl in der Community-Edition.
- Keine Sperre von Standard-Konnektoren (SMB, Web, S3, M365 read-only).
- Keine Einschränkung der Zitatfunktion oder ACL-Filterung im Kern.
- Keine Pflicht zu Telemetrie oder Cloud-Anbindung.

## 5. Packaging-Guardrails

1. **Upgrade ohne Neuindexierung:** Der Wechsel Community → Enterprise erhält Daten, Indizes,
   Pipelines und ACLs; Lizenzen schalten Funktionen frei.
2. **Getrennte Artefakte:** Enterprise-Module liegen in separaten Paketen/Containern mit klarer
   Lizenzdatei; der Kern enthält keine versteckten Lizenzprüfungen für Community-Funktionen.
3. **Offline-fähige Lizenzen:** Signierte Lizenzdateien mit Ablauf/Gültigkeit und Notfall-Grace-
   Periode (z. B. 30 Tage), damit On-Prem-/Air-Gapped-Betrieb nicht bricht.
4. **Kompatibilitätszusage:** Öffentliche APIs und Pipeline-Schemata folgen SemVer; Breaking
   Changes nur in Major-Releases mit Migrationswerkzeug.
5. **Klare Dokumentation:** Jede Funktion ist in der Vergleichstabelle einer Edition zugeordnet;
   Änderungen werden im Changelog kommuniziert.
6. **Fairer Umgang mit Partnern:** Partner erhalten Entwicklerlizenzen, Schulungsmaterial und
   eine klar definierte Lead-/Support-Teilung.

## 6. Upgrade- und Kundenreise

```mermaid
flowchart LR
    A["Community<br/>Download & Selbstbetrieb"] --> B["Pilot / Evaluation"]
    B --> C{"Bedarf an<br/>DACH-Konnektoren,<br/>ACL-Sync, Audit, HA?"}
    C -- Nein --> D["Community bleibt<br/>produktiv"]
    C -- Ja --> E["Enterprise-Testlizenz<br/>(30–60 Tage)"]
    E --> F["Enterprise-Jahreslizenz<br/>+ Support"]
    F --> G["Partner/Managed Service<br/>(optional)"]
```

**Conversion-Trigger:** Die meisten Kunden werden Enterprise benötigen, sobald sie DocuWare,
AD-/Entra-ACL-Sync, Mandanten oder Audit-Export produktiv einsetzen wollen. Die Community-
Edition bleibt für Evaluierung, Entwicklung und kleine Teams dauerhaft wertvoll.

## 7. Offene Fragen und Validierung

| Frage | Validierung | Phase |
| --- | --- | --- |
| Ist Apache-2.0 die richtige Kernlizenz gegenüber alternativen Modellen? | Rechtsprüfung, Community-Feedback | H4.1 (ADR-014), H8.1 |
| Welche Preispunkte akzeptiert der DACH-Mittelstand? | 5–8 Preisinterviews, Pilotangebote | H8.3 |
| Welche Enterprise-Funktionen sind wirklich kaufentscheidend? | Kundeninterviews H2.1, Pilotfeedback | H2/H5/H8 |
| Wie verhindern wir Support-Missbrauch in der Community? | Support-Umfragen, Aufwandsmessung | H8.1 |
| Wie werden Partner fair entlohnt und gebunden? | 2–3 Partnerinterviews, Letter of Intent | H8.2 |

## 8. Verwandte Dokumente

- [Produktarchitektur](./01-produktarchitektur.md)
- [Module & Fähigkeiten](./02-module-und-faehigkeiten.md)
- [Rollen, Mandanten & Berechtigungen](./03-rollen-und-berechtigungen.md)
- [Risiken & Annahmen](../projektueberblick/05-risiken-und-annahmen.md)
- [H8 – Go-to-Market, Förderung & Skalierung](../roadmap/09-h8-gtm-und-skalierung.md)
