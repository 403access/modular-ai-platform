---
title: Zielkunden & Nutzenversprechen
sidebar_label: Zielkunden & Nutzen
sidebar_position: 2
slug: /projektueberblick/zielkunden-und-nutzenversprechen
description: Ideal Customer Profiles, Personas, Jobs-to-be-done und Nutzenversprechen der Modular AI Platform.
---

# Zielkunden & Nutzenversprechen

## Ideal Customer Profiles (ICP)

### ICP 1: DACH-Mittelstand mit gewachsener IT-Landschaft

- **Größe:** 50–2.000 Mitarbeitende, IT-Abteilung mit 2–20 Personen.
- **Merkmale:** Microsoft 365 im Einsatz, zusätzlich historisch gewachsene SMB-/NFS-Laufwerke,
  teils DocuWare oder vergleichbares DMS; erste Erfahrungen mit Copilot oder ChatGPT, aber keine
  belastbare interne Wissenssuche.
- **Treiber:** Effizienz in Verwaltung, Vertrieb, Service und Projektabwicklung; Wunsch nach
  schnellerer Recherche in Angeboten, Verträgen, Belegen und technischen Unterlagen.
- **Kaufmotiv:** Souveräne, bezahlbare Lösung, die ohne US-Datenhaltung und ohne monatelanges
  Integrationsprojekt nutzbar wird.

### ICP 2: Reguliertes Enterprise und öffentliche Auftraggeber

- **Branchen:** Finanzdienstleister, Versicherungen, Gesundheitswesen, Recht, Energie,
  öffentliche Verwaltung und deren IT-Dienstleister.
- **Merkmale:** Strenge Anforderungen an Datenlokation, Auftragsverarbeitung, Löschung,
  Nachvollziehbarkeit und Berechtigungen; häufig On-Premises- oder Private-Cloud-Vorgaben,
  teils Air-Gapped-Umgebungen.
- **Kaufmotiv:** Nachweisbare Kontrolle über Datenflüsse, Modelle und Berechtigungen sowie
  Betrieb in eigener Infrastruktur.

### ICP 3: Berater, Systemintegratoren und IT-Dienstleister

- **Merkmale:** Wollen KI-Projekte für mehrere Kunden wiederholbar anbieten, ohne jede Pipeline
  neu zu bauen. Benötigen Mandantenfähigkeit, versionierbare Spezifikationen, Schulungsmaterial
  und ein Partnermodell.
- **Kaufmotiv:** Wiederverwendbare Bausteine, schnellere Projektzyklen, eigene Wertschöpfung
  durch Betrieb, Beratung und individuelle Konnektoren.

## Personas

| Persona | Rolle im Kauf- und Betriebsprozess | Wichtigste Bedürfnisse | Typische Einwände |
| --- | --- | --- | --- |
| **IT-Leiter:in / Plattform-Admin** |wirtschaftlicher Entscheider, technischer Owner | Kontrolle, einfache Integration, Betriebssicherheit, Kosten | „Wer supportet das? Funktioniert es mit unseren Alt-Systemen?“ |
| **Datenschutz- & Compliance-Beauftragte:r** | Gatekeeper | AVV, TOMs, Datenlokation, Löschung, Auditierbarkeit, keine PII-Abflüsse | „Wo landen die Daten? Wer kann sie sehen?“ |
| **Fachbereichsnutzer:in** | Anwender:in | schnelle, korrekte, zitierte Antworten in verständlicher Sprache | „Warum sollte ich dem Ergebnis trauen?“ |
| **KI-Entwickler:in / Consultant** | Builder und Integrator | deklarative Pipelines, APIs, Erweiterbarkeit, Testbarkeit, Doku | „Bin ich an einen Anbieter gefesselt?“ |
| **Platform SRE / Betrieb** | Betrieb | Observability, Backups, Upgrades, Ressourcenlimits, Air-Gap-Support | „Wie bekommen wir das ohne Ausfall aktualisiert?“ |

## Jobs-to-be-done

1. **Wissen finden, das nicht im Suchindex liegt:** „Finde alle Stellen in unseren Verträgen,
   an denen Haftungsgrenzen oder Kündigungsfristen geregelt sind, und nenne die Quellen.“
2. **Strukturierte und unstrukturierte Fragen verbinden:** „Welche Rechnungen von Lieferant X
   über 5.000 € liegen in DocuWare, und welche Zahlungsbedingungen stehen im zugehörigen
   Rahmenvertrag?“
3. **Sicher teilen, was geteilt werden darf:** „Gib mir eine Antwort mit den Dokumenten, auf
   die ich laut AD/Entra ID Zugriff habe – und keine anderen.“
4. **Betreiben, ohne auszulagern:** „Betreibt die Suche im eigenen Rechenzentrum, ohne Daten an
   US-Anbieter zu senden.“
5. **Wiederholbar ausrollen:** „Definiert den Stack für Kunde A als YAML und rollt ihn bei
   Kunde B mit anderen Quellen und Modellen aus.“

## Nutzenversprechen nach Rolle

- **Für die Geschäftsführung:** Schnellere Wissensarbeit und ein kontrollierbarer KI-Baukasten,
  der nicht von einem US-Anbieter abhängig macht.
- **Für die IT:** Ein integrierter Stack statt sieben Einzelwerkzeuge; Konnektoren, Index und
  Gateway mit klar dokumentierten Schnittstellen.
- **Für Datenschutz und Compliance:** ACL-aware Retrieval, EU-first-Routing, PII-Schutz,
  Auditierbarkeit und optional vollständiger On-Premises-Betrieb.
- **Für Fachbereiche:** Antworten mit Quellenangaben statt langer Dokumentensuche.
- **Für Partner:** Wiederkehrende Einnahmen durch Betrieb, Beratung und Erweiterungen auf einem
  offenen Kern.

## Qualifizierungskriterien für Pilotkunden

Ein Kunde ist ein guter Pilotkandidat, wenn mindestens vier der folgenden Kriterien erfüllt sind:

- [ ] Konkreter Fachbereich mit schmerzhaftem, wiederkehrendem Rechercheaufwand benannt.
- [ ] Mindestens zwei relevante Quellsysteme vorhanden (z. B. SMB + M365 oder DocuWare + M365).
- [ ] IT kann eine Testumgebung (VM, Kubernetes oder EU-Cloud-Projekt) bereitstellen.
- [ ] Datenschutz ist frühzeitig eingebunden und akzeptiert einen klar abgegrenzten Pilotumfang.
- [ ] Eine verantwortliche Projektleitung auf Kundenseite ist benannt.
- [ ] Erfolgskriterien und ein realistischer Zeitrahmen (6–8 Wochen) sind vereinbar.

## Anti-Personas und Nicht-Ziele

- **Einzelpersonen oder Selbstzahler:** Der Betriebs- und Integrationsaufwand passt nicht zum
  Self-Hosting-Produkt; hierfür gibt es einfachere SaaS-Angebote.
- **Teams, die ausschließlich Web-Recherche ohne eigene Datenquellen benötigen:** Dafür sind
  spezialisierte Such-APIs geeigneter.
- **Kunden, die eine fertige SaaS-Anwendung ohne Betriebsverantwortung suchen:** Die Plattform
  ist ein Builder mit Self-Hosting-Fokus, kein schlüsselfertiger Consumer-Chat.
- **Projekte ohne Bereitschaft, Berechtigungskonzepte mitzudenken:** Ohne ACL-Sync sollte kein
  sensibler Bestand indexiert werden.

## Erlösmodelle (Hypothesen)

| Modell | Zielgruppe | Preisansatz (Hypothese) |
| --- | --- | --- |
| Open-Core Community | Entwickler, kleine Teams | kostenlos, Selbstsupport |
| Enterprise-Abonnement | regulierte Unternehmen, Mittelstand | pro Instanz/Mandant und Jahr, inkl. Enterprise-Konnektoren, Support, Updates |
| Partner-/OEM-Lizenz | Berater, IT-Dienstleister, Cloud-Anbieter | jährliche Partnerlizenz plus Umsatzbeteiligung |
| Managed Service (optional) | Kunden ohne eigene Betriebsmannschaft | Betrieb in EU-Cloud, nutzungsabhängig |

Die Preishypothesen werden in [H8.3](../roadmap/09-h8-gtm-und-skalierung.md) validiert und
konkretisiert.

## Verwandte Dokumente

- [Problem, Vision & Leitprinzipien](./01-problem-und-vision.md)
- [Markt- & Wettbewerbsanalyse](./03-markt-und-wettbewerb.md)
- [Go-to-Market & Skalierung (H8)](../roadmap/09-h8-gtm-und-skalierung.md)
