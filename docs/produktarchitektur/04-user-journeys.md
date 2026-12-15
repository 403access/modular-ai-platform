---
title: User Journeys & Builder-UX
sidebar_label: User Journeys
sidebar_position: 4
slug: /produktarchitektur/user-journeys
description: Fünf Kern-User-Journeys der Modular AI Platform – Quelle anbinden, Pipeline veröffentlichen, zitierte Antworten nutzen, Berechtigungen prüfen, Self-Hosting betreiben.
---

# User Journeys & Builder-UX

Dieses Dokument ist das Lieferobjekt von **H3.3**. Es beschreibt fünf Kern-Journeys, die für
Produktdesign, MVP-Abnahme und Usability-Tests maßgeblich sind.

## 1. Übergreifende UX-Prinzipien

1. **Sicherer Standard:** Neue Quellen und Pipelines sind zunächst im Entwurfsmodus; nichts wird
   ohne Validierung und bewusste Veröffentlichung produktiv.
2. **Progressive Disclosure:** Einsteiger sehen geführte Assistenten und Templates; Experten
   können jede Einstellung in YAML/JSON öffnen und direkt bearbeiten.
3. **Sichtbarer Status:** Jede Quelle, Pipeline und jeder Sync zeigt Zustand, letzte
   Aktualisierung, Fehler und Handlungsempfehlung in klarer Sprache.
4. **Erklärbare Antworten:** Jede generierte Aussage ist mit Quellen verknüpft; Nutzer können
   Zitat öffnen, Kontext sehen und Feedback geben.
5. **Keine falsche Sicherheit:** Bei fehlenden Quellen, ACL-Problemen oder Unsicherheit sagt das
   System klar, was es nicht weiß oder warum es Inhalte nicht anzeigen kann.
6. **Barrierefreiheit:** Tastaturbedienung, sichtbare Fokuszustände, Kontraste nach WCAG 2.2 AA,
   Fehlermeldungen mit Text (nicht nur Farbe), deutsche und englische Oberfläche.

### Informationsarchitektur des Admin Studio

```text
Workspace
├── Übersicht (Status, offene Warnungen, Budget, letzte Evaluation)
├── Quellen (Konnektoren, Sync-Status, ACL-Abdeckung)
├── Pipelines (Entwürfe, Versionen, Templates, Läufe)
├── Index (Profile, Backends, Abdeckung, Reindex)
├── Modelle & Gateway (Routen, Policies, PII-Regeln, Budgets)
├── Abfragen (Playground, Zitate, Testnutzer-Simulation)
├── Evaluation (Suiten, Läufe, Reports, Baseline-Vergleich)
├── Zugriff & Rollen (Mitglieder, Gruppen-Mapping, API-Clients)
├── Audit (Ereignisse, Export, Break-Glass)
└── Einstellungen (Edition, Retention, Backups, Updates)
```

## 2. Journey J1 – Quelle anbinden (SMB/M365)

| Feld | Inhalt |
| --- | --- |
| **Persona** | Workspace Admin oder Pipeline Builder |
| **Ziel** | Eine Quelle sicher verbinden, erste Inhalte synchronisieren und den Zustand verstehen |
| **Vorbedingung** | Workspace existiert; passende Rolle; Credentials/Secret-Zugang vorhanden |
| **Erfolgsmetrik** | Time-to-First-Sync ≤ 15 Minuten (SMB, bekannte Umgebung); Verbindungsfehler verständlich erklärt |

### Ablauf

1. **Quelle auswählen:** Katalog mit Suche, Tags („MVP“, „Enterprise“), kurzer Beschreibung
   und benötigter Berechtigungen.
2. **Konfiguration:** Formular für Pfad/Bucket/Site, Authentifizierungsart, Include-/Exclude-
   Regeln, Sync-Intervall. YAML-Vorschau ist einsehbar.
3. **Credentials hinterlegen:** Eingabe erfolgt verschlüsselt als Secret-Referenz; das Formular
   zeigt nie gespeicherte Klartextwerte. „Verbindung testen“ prüft Erreichbarkeit und
   Mindestrechte.
4. **Berechtigungs-Vorschau:** Das System zeigt, ob ACLs gelesen werden können (z. B.
   „ACL-Abdeckung: 98 %; 2 Ordner ohne auflösbare SIDs“) und welche Konsequenzen fehlende
   ACLs haben (Dokumente werden nicht abfragbar).
5. **Ersten Sync starten:** Fortschritt mit Dokumenten-, Seiten-, Fehler- und Skip-Zählern;
   Abbrechen möglich.
6. **Ergebnis prüfen:** Sync-Zusammenfassung mit Fehlerliste, Download des Reports und
   direktem Link zur passenden Pipeline.

### Fehler- und Sonderfälle

- Falsche Credentials oder fehlende Rechte → konkrete Meldung mit Prüfhinweis, keine Stacktraces.
- ACLs nicht lesbar → Warnbanner; Optionen: Berechtigungen korrigieren, manuelle Zuordnung
  (Enterprise), Quelle nur als „public“ konfigurieren (nur wenn fachlich zulässig).
- Sehr große Freigabe → Empfehlung, mit Unterpfaden zu starten; Hinweis auf erwartete Dauer.

## 3. Journey J2 – Pipeline entwerfen, testen und veröffentlichen

| Feld | Inhalt |
| --- | --- |
| **Persona** | Pipeline Builder (ggf. mit Freigabe durch Workspace Admin) |
| **Ziel** | Vom Quell-Sync zu einem versionierten, getesteten Indexprofil |
| **Vorbedingung** | Mindestens eine verbundene Quelle; Indexziel und Modellroute verfügbar |
| **Erfolgsmetrik** | Erste veröffentlichte Pipeline ≤ 30 Minuten mit Template; jede Veröffentlichung nennt Version, Änderungen und Testnachweis |

### Ablauf

1. **Template wählen:** z. B. „SMB → Hybrid-Index (Deutsch/Englisch)“ oder „M365 → Vertrags-RAG“;
   das Template erzeugt eine bearbeitbare Spezifikation.
2. **Knoten konfigurieren:** Quelle, Parser (inkl. OCR/ Tabellen), Chunker, Enrichment,
   Embedding, Indexziele, ACL- und Retention-Policy. Jeder Knoten zeigt Eingaben, Ausgaben und
   geschätzte Kosten.
3. **Beispiel testen (Dry-Run):** 3–5 Dokumente aus der Quelle durch die Pipeline schicken;
   Vorschau der Chunks mit Seite/Abschnitt, Metadaten und Tokenzahl. Fehlerhafte Chunks direkt
   markieren und zurückmelden.
4. **Validieren:** Schema-, Policy- und Kompatibilitätsprüfung (z. B. Embedding-Dimension passt
   nicht zum Indexprofil, Modellroute durch Policy verboten).
5. **Veröffentlichen:** Versionsnummer und Änderungsnotiz; optional Freigabe anfordern
   (Vier-Augen-Prinzip). Die Version ist unveränderlich; Änderungen erzeugen eine neue Version.
6. **Backfill/Indexierung starten und beobachten:** Fortschritt, Fehlerquote, Durchsatz und
   Kostenschätzung; Link zur Evaluation.
7. **Rollback:** Bei Problemen vorherige Version aktivieren; laufende Indizes bleiben konsistent.

### UX-Anforderungen

- **Zweiansicht:** Visueller Editor und YAML-Ansicht sind synchron; Änderungen im YAML können
  validiert und übernommen werden.
- **Guardrails:** Unzulässige Kombinationen werden vor dem Speichern erklärt und blockiert.
- **Transparenz:** Jede Veröffentlichung erzeugt einen unveränderlichen Eintrag mit Akteur,
  Zeit, Diff und Testnachweis.

## 4. Journey J3 – Frage stellen und zitierte Antwort prüfen

| Feld | Inhalt |
| --- | --- |
| **Persona** | End User (Fachbereich) |
| **Ziel** | Antwort auf eine Frage mit nachvollziehbaren Quellen erhalten – oder eine klare Aussage, warum keine sichere Antwort möglich ist |
| **Vorbedingung** | Angemeldet, Workspace-Zugriff, Quellen mit gültigen ACLs indexiert |
| **Erfolgsmetrik** | p95-Antwortzeit ≤ 8 s (MVP); Citation-Precision ≥ 0,95; Nutzer können jede Kernaussage einem Dokument zuordnen |

### Ablauf

1. **Frage stellen:** Freitext in Deutsch oder Englisch; optionale Filter (Quelle, Zeitraum,
   Sprache, Dokumenttyp) über einfache Chips.
2. **Antwort mit Zitaten:** Kurze, strukturierte Antwort; jeder wesentliche Absatz trägt
   Quellenmarker `[1]`, `[2]`. Ein Quellenpanel zeigt Dokumenttitel, Typ, Datum und Seite/Abschnitt.
3. **Quelle prüfen:** Klick auf ein Zitat öffnet den relevanten Ausschnitt (sofern berechtigt)
   mit Hervorhebung; ein Link führt – wo sinnvoll – zum Originaldokument in der Quelle.
4. **Umgang mit Unsicherheit:** Reicht die Evidenz nicht, antwortet das System: „Dazu habe ich
   in den verfügbaren Quellen keine ausreichende Grundlage gefunden“, nennt ggf. Suchhinweise,
   aber keine erfundene Antwort.
5. **Berechtigungshinweis:** Werden Inhalte wegen fehlender Berechtigung nicht gefunden, bleibt
   die Antwort neutral („keine Treffer in Ihren zugänglichen Quellen“), ohne vertrauliche
   Existenz zu leaken.
6. **Feedback:** „Hat geholfen?“ mit optionalem Kommentar; Feedback wird für Evaluation und
   Verbesserung verwendet (ohne Inhalte ungefragt an externe Dienste zu senden).

### UX-Anforderungen

- **Quellen zuerst:** Bei Konflikten zwischen Quellen werden unterschiedliche Aussagen
  nebeneinander mit Quellen dargestellt, nicht stillschweigend geglättet.
- **Aktualität sichtbar:** Bei Quellen mit Sync-Verzögerung zeigt die Antwort den
  Indexierungsstand (z. B. „Quelle zuletzt synchronisiert: heute 09:42“).
- **Keine Blackbox:** Ein „Wie wurde das gefunden?“-Panel zeigt in einfacher Sprache die
  verwendeten Filter und Quellen (ohne interne Scores offenzulegen, wo nicht hilfreich).

## 5. Journey J4 – Berechtigungsvorfall oder Audit prüfen

| Feld | Inhalt |
| --- | --- |
| **Persona** | Workspace Admin, Auditor, Datenschutz |
| **Ziel** | Nachvollziehen, wer wann was gesehen oder geändert hat, und Berechtigungsprobleme schnell beheben |
| **Vorbedingung** | Rolle Auditor (Leserechte) oder Workspace Admin |
| **Erfolgsmetrik** | Verdachtsfall in ≤ 30 Minuten eingegrenzt; Nachweis exportierbar |

### Ablauf

1. **Warnung ernst nehmen:** Dashboard oder Alarm meldet z. B. „ACL-Sync für Quelle X
   fehlgeschlagen“ oder „3 Dokumente mit `acl_status=partial`“.
2. **Quellenstatus prüfen:** Welche Ordner/Dokumente betroffen? Seit wann? Welche Principals
   fehlen? Wer ist Owner?
3. **Berechtigungs-Simulation:** Admin wählt einen Testnutzer und stellt eine Beispiel-Query;
   das System zeigt, welche Chunks für diesen Nutzer sichtbar wären – ohne echte Daten an den
   Admin auszugeben, der selbst nicht berechtigt ist (nur Metadaten/Counts).
4. **Audit-Log filteren:** Zeitraum, Akteur, Quelle, Aktion, Ergebnis; Export als CSV/JSON.
5. **Maßnahme:** Quelle pausieren, ACL neu synchronisieren, Pipeline-Version zurückrollen oder
   Dokumente löschen; jede Maßnahme mit Begründung und Audit-Eintrag.
6. **Nachweis:** Abschlussbericht mit Zeitlinie, betroffenen Objekten, Maßnahmen und
   Benachrichtigung an Datenschutz/Management.

### UX-Anforderungen

- **Unveränderliche Historie:** Audit-Ansicht bietet keine Bearbeiten/Löschen-Aktionen.
- **Vier-Augen bei heiklen Aktionen:** Re-Sync mit geänderten Credentials oder Rechteänderungen
  können Bestätigung erfordern (Enterprise).
- **Datensparsamkeit:** Audit-Ansicht zeigt standardmäßig Metadaten, keine vollständigen
  Dokumentinhalte.

## 6. Journey J5 – Self-Hosting-Deployment und Upgrade

| Feld | Inhalt |
| --- | --- |
| **Persona** | Platform SRE / IT-Admin |
| **Ziel** | Plattform reproduzierbar installieren, betreiben und aktualisieren – on-premises, in EU-Cloud oder air-gapped |
| **Vorbedingung** | Infrastruktur nach Referenzarchitektur, DNS/TLS, Secret-Store, Backup-Ziel |
| **Erfolgsmetrik** | Erstinstallation ≤ 1 Arbeitstag (Compose); Upgrade mit dokumentiertem Rollback; Restore-Test erfolgreich |

### Ablauf

1. **Preflight:** `doctor`-Befehl prüft CPU/RAM/Disk, Ports, TLS-Zertifikate, DNS, Docker/
   Kubernetes-Version, benötigte Images und optionale GPU.
2. **Konfiguration:** `.env`/`values.yaml` mit Domains, OIDC-Provider, Secret-Referenzen,
   Speicher-Backends, EU-Region und Monitoring-Optionen; sensible Werte nie im Git.
3. **Deployment:** `docker compose up -d` (Single-Node) oder `helm install` (Cluster); der
   Installer zeigt den Fortschritt und eine klare Fehlerdiagnose.
4. **Erstkonfiguration:** Bootstrap-Admin anlegen, OIDC aktivieren, Workspace erstellen,
   Edition/Lizenz prüfen (Enterprise).
5. **Backup & Monitoring aktivieren:** Backup-Ziel verbinden, ersten Restore-Test fahren,
   Dashboards/Alarme prüfen.
6. **Upgrade:** Release Notes und Migrationshinweise lesen; Pre-Upgrade-Backup; `helm upgrade`/
   Compose-Update; Healthchecks; bei Fehlern Rollback auf vorherige Version.
7. **Air-Gapped:** Offline-Bundle importieren (Images, Charts, Modelle), Signatur prüfen,
   gleiche Schritte ohne Internetzugriff.

### UX-Anforderungen

- **Ein Befehl, klare Ausgabe:** Keine stillen Fehler; jeder Fehler nennt Ursache und nächsten Schritt.
- **Kein Telemetrie-Zwang:** Telemetrie ist standardmäßig aus und nur opt-in.
- **Dokumentierte Zustände:** Jede Instanz zeigt Version, Edition, Lizenzstatus und
  ausstehende Migrationen.

## 7. Journey-übergreifende Abnahmeszenarien für H5

| ID | Szenario | Erwartetes Ergebnis | Prüfphase |
| --- | --- | --- | --- |
| **UJ-01** | SMB-Quelle mit gemischten NTFS-Rechten anbinden und synchronisieren | ACL-Abdeckung sichtbar; keine Freigabe ohne ACL | H5.2/H5.4 |
| **UJ-02** | Template „SMB → Hybrid-Index“ veröffentlichen und 50 Dokumente indexieren | Version 1 aktiv; Chunks mit Seitenangabe; Rollback möglich | H5.3/H5.5 |
| **UJ-03** | Zwei Nutzer mit unterschiedlichen Rechten stellen dieselbe Frage | Antworten unterscheiden sich nur im berechtigten Umfang; kein ACL-Leak | H5.4 |
| **UJ-04** | Unbeanntwortbare Frage stellen | System verweigert Antwort mit Quellenhinweis; keine Halluzination | H5.4 |
| **UJ-05** | Compose-Deployment auf frischer VM mit `.env` starten | In ≤ 1 Tag lauffähig; Preflight und Healthchecks grün | H5.5 |

## 8. Verwandte Dokumente

- [Produktarchitektur](./01-produktarchitektur.md)
- [Rollen, Mandanten & Berechtigungen](./03-rollen-und-berechtigungen.md)
- [Nicht-funktionale Anforderungen](./06-nfr-und-qualitaetsziele.md)
- [Evaluationsframework](../validierung/03-evaluationsframework.md)
- [H3 – Produktarchitektur & UX-Konzept](../roadmap/04-h3-produktarchitektur-und-ux.md)
