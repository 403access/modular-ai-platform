import {themes as prismThemes} from 'prism-react-renderer';
import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const config: Config = {
  title: 'Modular AI Platform',
  tagline:
    'Souveräne Datenaggregation, semantische Indexierung und LLM-gestützte Abfrage für Europa.',
  favicon: 'img/favicon.svg',

  future: {
    v4: true,
  },

  url: 'https://403access.github.io',
  baseUrl: '/modular-ai-platform/',

  organizationName: '403access',
  projectName: 'modular-ai-platform',

  onBrokenLinks: 'throw',

  i18n: {
    defaultLocale: 'de',
    locales: ['de'],
  },

  markdown: {
    mermaid: true,
    format: 'detect',
  },

  themes: ['@docusaurus/theme-mermaid'],

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/403access/modular-ai-platform/tree/main/',
          routeBasePath: 'docs',
          showLastUpdateAuthor: false,
          showLastUpdateTime: false,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: 'img/social-card.png',
    colorMode: {
      defaultMode: 'light',
      respectPrefersColorScheme: true,
    },
    docs: {
      sidebar: {
        hideable: true,
      },
    },
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
    },
    navbar: {
      title: 'Modular AI Platform',
      logo: {
        alt: 'Modular AI Platform Logo',
        src: 'img/logo.svg',
      },
      items: [
        {
          type: 'docSidebar',
          sidebarId: 'docs',
          position: 'left',
          label: 'Dokumentation',
        },
        {
          href: 'https://github.com/403access/modular-ai-platform',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Dokumentation',
          items: [
            {
              label: 'Projektübersicht',
              to: '/docs/',
            },
            {
              label: 'High-Level-Roadmap',
              to: '/docs/roadmap/high-level-roadmap',
            },
          ],
        },
        {
          title: 'Projekt',
          items: [
            {
              label: 'GitHub-Repository',
              href: 'https://github.com/403access/modular-ai-platform',
            },
            {
              label: 'Issues & Feedback',
              href: 'https://github.com/403access/modular-ai-platform/issues',
            },
          ],
        },
        {
          title: 'Hinweis',
          items: [
            {
              label: 'Planungsstand · Dezember 2026',
              href: 'https://github.com/403access/modular-ai-platform',
            },
          ],
        },
      ],
      copyright: `© ${new Date().getFullYear()} Modular AI Platform · Dokumentation für ein geplantes Open-Core-Vorhaben. Kein Rechts- oder Förderberatung.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash', 'yaml', 'json', 'sql', 'python'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
