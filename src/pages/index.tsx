import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useBaseUrl from '@docusaurus/useBaseUrl';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';

import styles from './index.module.css';

type Layer = {
  number: string;
  title: string;
  description: string;
  examples: string;
};

const layers: Layer[] = [
  {
    number: '01',
    title: 'Konnektoren & Ingestion',
    description:
      'Quellen deklarativ anbinden, Berechtigungen (ACLs) mitführen und Änderungen inkrementell synchronisieren.',
    examples: 'M365 · SMB/CIFS · NFS · WebDAV · DocuWare · Web · S3',
  },
  {
    number: '02',
    title: 'Modulare Index-Pipeline',
    description:
      'Parsing, Chunking, Anreicherung und Embeddings als versionierte, deklarative Pipeline – mit mehreren Ziel-Indizes.',
    examples: 'PostgreSQL + pgvector · Qdrant · OpenSearch (BM25)',
  },
  {
    number: '03',
    title: 'KI-Gateway & Governance',
    description:
      'Einheitliches Routing zu lokalen und EU-gehosteten Modellen, PII-Schutz, Budgets, Caching und Audit.',
    examples: 'LiteLLM · Presidio · vLLM · Ollama · Gemini über EU-Regionen',
  },
  {
    number: '04',
    title: 'Self-Hosting & Betrieb',
    description:
      'Compose, Kubernetes oder Air-Gapped – reproduzierbar, beobachtbar und ohne US-Vendor-Lock-in betreibbar.',
    examples: 'Docker Compose · Helm · GitOps · OpenTelemetry',
  },
];

const highlights = [
  {
    title: 'Europäische Datenhoheit',
    text: 'EU-Regionen, self-hostbare Komponenten und eine Architektur, die ohne US-Cloud-Zwang funktioniert.',
  },
  {
    title: 'Berechtigungen ab Tag 1',
    text: 'Dokumentbezogene ACLs aus Quellsystemen werden als Filter-Metadaten in den Index übernommen.',
  },
  {
    title: 'Hybrid statt Blackbox',
    text: 'Vektor-, Volltext- und strukturierte Suche kombiniert mit Reranking und granularen Quellenangaben.',
  },
  {
    title: 'Builder statt Monolith',
    text: 'Konnektoren, Pipelines und Infrastrukturbausteine sind modular, versionierbar und per GitOps ausrollbar.',
  },
];

function LayerCard({number, title, description, examples}: Layer) {
  return (
    <article className={styles.layerCard}>
      <span className={styles.layerNumber}>{number}</span>
      <Heading as="h3" className={styles.layerTitle}>
        {title}
      </Heading>
      <p className={styles.layerDescription}>{description}</p>
      <p className={styles.layerExamples}>{examples}</p>
    </article>
  );
}

export default function Home(): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const logoUrl = useBaseUrl('/img/logo.svg');

  return (
    <Layout
      title="Souveräne KI-Integrations- und Indexierungsplattform"
      description={siteConfig.tagline}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroContent}>
            <p className={styles.eyebrow}>
              Planungsstand · Dezember 2026 · Open-Core-Vorhaben
            </p>
            <div className={styles.heroTitleRow}>
              <img src={logoUrl} alt="" className={styles.heroLogo} width={64} height={64} />
              <Heading as="h1" className={styles.heroTitle}>
                {siteConfig.title}
              </Heading>
            </div>
            <p className={styles.heroSubtitle}>{siteConfig.tagline}</p>
            <p className={styles.heroText}>
              Ein self-hostbarer Builder für Datenaggregation, mehrsprachige semantische
              Indexierung und quellenbasierte LLM-Abfragen – entwickelt für den europäischen
              Mittelstand, regulierte Unternehmen und souveräne Cloud-Umgebungen.
            </p>
            <div className={styles.heroActions}>
              <Link className={clsx('button button--primary button--lg', styles.primaryCta)} to="/docs/">
                Dokumentation lesen
              </Link>
              <Link
                className={clsx('button button--outline button--lg', styles.secondaryCta)}
                to="/docs/roadmap/high-level-roadmap">
                Roadmap ansehen
              </Link>
              <Link
                className={clsx('button button--outline button--lg', styles.secondaryCta)}
                href="https://github.com/403access/modular-ai-platform">
                GitHub
              </Link>
            </div>
          </div>

          <aside className={styles.heroPanel} aria-label="Kernbausteine">
            <p className={styles.panelLabel}>Vier Bausteine, ein Builder</p>
            <ul className={styles.panelList}>
              <li>
                <span>Quellen</span>
                <strong>M365, Netzlaufwerke, DMS, Web</strong>
              </li>
              <li>
                <span>Pipeline</span>
                <strong>Parsing → Chunks → Hybrid-Index</strong>
              </li>
              <li>
                <span>Governance</span>
                <strong>LiteLLM, Presidio, ACLs, Audit</strong>
              </li>
              <li>
                <span>Betrieb</span>
                <strong>On-Prem, Private Cloud, Air-Gapped</strong>
              </li>
            </ul>
          </aside>
        </div>
      </header>

      <main>
        <section className={styles.section}>
          <div className={styles.sectionInner}>
            <p className={styles.sectionEyebrow}>Architektur in vier Schichten</p>
            <Heading as="h2" className={styles.sectionTitle}>
              Vom Quellsystem zur zitierten Antwort
            </Heading>
            <p className={styles.sectionLead}>
              Die Plattform verbindet Enterprise-Ingestion, modulare Indexierung, zentrale
              KI-Governance und reproduzierbares Self-Hosting zu einem durchgängigen Baukasten.
            </p>
            <div className={styles.layerGrid}>
              {layers.map((layer) => (
                <LayerCard key={layer.number} {...layer} />
              ))}
            </div>
          </div>
        </section>

        <section className={clsx(styles.section, styles.sectionAlt)}>
          <div className={styles.sectionInner}>
            <p className={styles.sectionEyebrow}>Warum diese Plattform</p>
            <Heading as="h2" className={styles.sectionTitle}>
              Die Lücke, die US-RAG-Plattformen offen lassen
            </Heading>
            <div className={styles.highlightGrid}>
              {highlights.map((item) => (
                <article key={item.title} className={styles.highlightCard}>
                  <Heading as="h3" className={styles.highlightTitle}>
                    {item.title}
                  </Heading>
                  <p className={styles.highlightText}>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionInner}>
            <p className={styles.sectionEyebrow}>Dokumentationslandkarte</p>
            <Heading as="h2" className={styles.sectionTitle}>
              Strategie, Architektur und Umsetzung an einem Ort
            </Heading>
            <div className={styles.docGrid}>
              <Link className={styles.docCard} to="/docs/">
                <span className={styles.docCardKicker}>Einstieg</span>
                <strong>Projektübersicht</strong>
                <span>Vision, Problem, Zielkunden, Alleinstellung und Dokumentationslandkarte.</span>
              </Link>
              <Link className={styles.docCard} to="/docs/roadmap/high-level-roadmap">
                <span className={styles.docCardKicker}>Planung</span>
                <strong>Roadmap</strong>
                <span>High-Level-Roadmap mit acht Initiativen und Sub-Roadmaps pro Initiative.</span>
              </Link>
              <Link className={styles.docCard} to="/docs/produktarchitektur/produktarchitektur">
                <span className={styles.docCardKicker}>Produkt</span>
                <strong>Produktarchitektur</strong>
                <span>Module, Rollen, User Journeys, Editions und nicht-funktionale Anforderungen.</span>
              </Link>
              <Link className={styles.docCard} to="/docs/technische-architektur/systemuebersicht">
                <span className={styles.docCardKicker}>Technik</span>
                <strong>Technische Architektur</strong>
                <span>Konnektoren, Pipeline-Engine, Hybrid-Retrieval, KI-Gateway, APIs und ADRs.</span>
              </Link>
            </div>
            <p className={styles.statusNote}>
              Hinweis: Dieses Repository dokumentiert ein geplantes Vorhaben. Zahlen zu
              Fördermitteln, Wettbewerbern und Benchmarks sind mit Quellen- und
              Verifikationshinweisen versehen und keine Zusage Dritter.
            </p>
          </div>
        </section>
      </main>
    </Layout>
  );
}
