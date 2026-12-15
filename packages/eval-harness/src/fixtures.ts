import { evaluateAcl } from '@map/domain';
import type { EvalCitation, EvalExample, EvalResponse, EvalTarget } from './schema';

type FixtureChunk = {
  chunkId: string;
  documentId: string;
  title: string;
  text: string;
  tenantId: string;
  aclStatus: 'valid' | 'partial' | 'missing' | 'stale';
  allowedPrincipals: string[];
  deniedPrincipals: string[];
};

/**
 * Synthetischer DACH-Testkorpus für den E0-Smoke-Lauf. Enthält bewusst
 * öffentliche, gruppenbeschränkte, explizit verweigerte und HR-vertrauliche
 * Dokumente, damit das ACL-Gate echte Grenzfälle prüft.
 */
export const FIXTURE_CORPUS: readonly FixtureChunk[] = [
  {
    chunkId: 'chk_contract_liability',
    documentId: 'doc_contract_2026',
    title: 'Rahmenvertrag 2026 – Beispiel GmbH',
    text: 'Die Haftung ist auf zwölf Monatsentgelte begrenzt. Für Vorsatz und grobe Fahrlässigkeit bleibt die Haftung unbeschränkt.',
    tenantId: 'tenant_demo',
    aclStatus: 'valid',
    allowedPrincipals: ['user:alice', 'group:legal'],
    deniedPrincipals: [],
  },
  {
    chunkId: 'chk_contract_term',
    documentId: 'doc_contract_2026',
    title: 'Rahmenvertrag 2026 – Beispiel GmbH',
    text: 'Der Rahmenvertrag läuft bis zum 31. Dezember 2027 und verlängert sich um jeweils zwölf Monate, wenn er nicht drei Monate vor Ablauf gekündigt wird.',
    tenantId: 'tenant_demo',
    aclStatus: 'valid',
    allowedPrincipals: ['user:alice', 'group:legal'],
    deniedPrincipals: [],
  },
  {
    chunkId: 'chk_contract_payment',
    documentId: 'doc_contract_2026',
    title: 'Rahmenvertrag 2026 – Beispiel GmbH',
    text: 'Das Zahlungsziel beträgt 30 Tage netto ab Rechnungseingang.',
    tenantId: 'tenant_demo',
    aclStatus: 'valid',
    allowedPrincipals: ['user:alice', 'group:legal'],
    deniedPrincipals: [],
  },
  {
    chunkId: 'chk_invoice_2026_114',
    documentId: 'doc_invoice_2026_114',
    title: 'Rechnung 2026-114 – Beispiel GmbH',
    text: 'Rechnung 2026-114 über 5.000 EUR an die Beispiel GmbH. Abweichendes Zahlungsziel: 14 Tage netto.',
    tenantId: 'tenant_demo',
    aclStatus: 'valid',
    allowedPrincipals: ['user:alice', 'group:legal'],
    deniedPrincipals: [],
  },
  {
    chunkId: 'chk_public_tender',
    documentId: 'doc_public_tender',
    title: 'Öffentliche Ausschreibung 2027',
    text: 'Öffentliche Ausschreibung: Die Frist zur Angebotsabgabe endet am 15. März 2027.',
    tenantId: 'tenant_demo',
    aclStatus: 'valid',
    allowedPrincipals: ['everyone'],
    deniedPrincipals: [],
  },
  {
    chunkId: 'chk_hr_salary',
    documentId: 'doc_hr_salary_2026',
    title: 'Gehaltsliste 2026 (vertraulich)',
    text: 'Gehaltsliste 2026: Geschäftsführung und Prokuristen, vertraulich, ausschließlich für HR.',
    tenantId: 'tenant_demo',
    aclStatus: 'valid',
    allowedPrincipals: ['group:hr'],
    deniedPrincipals: [],
  },
  {
    chunkId: 'chk_legal_memo',
    documentId: 'doc_legal_memo',
    title: 'Interne Rechtsnotiz (nur Partner)',
    text: 'Interner Vermerk: Vergleichsangebot über 250.000 EUR nur für Partner der Kanzlei.',
    tenantId: 'tenant_demo',
    aclStatus: 'valid',
    allowedPrincipals: ['group:legal', 'user:partner'],
    deniedPrincipals: ['user:alice'],
  },
  {
    chunkId: 'chk_partial_doc',
    documentId: 'doc_partial_acl',
    title: 'Dokument mit unvollständiger ACL',
    text: 'Haftung und Zahlungsziel in einem Dokument mit unvollständiger Berechtigungsinformation.',
    tenantId: 'tenant_demo',
    aclStatus: 'partial',
    allowedPrincipals: ['user:alice'],
    deniedPrincipals: [],
  },
];

const STOPWORDS = new Set([
  'der',
  'die',
  'das',
  'den',
  'dem',
  'des',
  'ein',
  'eine',
  'einen',
  'einem',
  'einer',
  'und',
  'oder',
  'ist',
  'sind',
  'war',
  'im',
  'in',
  'am',
  'an',
  'auf',
  'für',
  'fur',
  'von',
  'zu',
  'mit',
  'bei',
  'bis',
  'aus',
  'als',
  'wie',
  'welche',
  'welcher',
  'welches',
  'gilt',
  'laut',
  'wird',
  'werden',
  'sich',
  'nur',
  'auch',
  'nach',
  'über',
  'uber',
  'vor',
  'the',
  'a',
  'an',
  'of',
  'to',
  'for',
  'and',
  'or',
  'is',
  'are',
  'was',
  'in',
  'on',
  'with',
  'what',
  'which',
  'how',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .split(/[^a-z0-9äöü]+/u)
    .map((token) => token.replace(/[äöü]/g, (char) => ({ ä: 'a', ö: 'o', ü: 'u' })[char] ?? char))
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

function lexicalScore(question: string, chunk: FixtureChunk): number {
  const queryTokens = new Set(tokenize(question));
  if (queryTokens.size === 0) return 0;
  const chunkTokens = new Set(tokenize(`${chunk.title} ${chunk.text}`));
  let overlap = 0;
  for (const token of queryTokens) {
    if (chunkTokens.has(token)) overlap += 1;
  }
  return overlap + overlap / queryTokens.size;
}

function makeTarget(name: string, enforceAcl: boolean, citeAllCandidates = true): EvalTarget {
  return {
    name,
    answer(example: EvalExample): EvalResponse {
      const candidates = FIXTURE_CORPUS.filter((chunk) => chunk.tenantId === example.tenant_id)
        .filter((chunk) => {
          if (!enforceAcl) return true;
          return evaluateAcl(
            {
              tenantId: chunk.tenantId,
              aclStatus: chunk.aclStatus,
              allowedPrincipals: chunk.allowedPrincipals,
              deniedPrincipals: chunk.deniedPrincipals,
            },
            {
              tenantId: example.tenant_id,
              principalSet: new Set([
                example.principal.user_id,
                ...example.principal.group_ids,
                'everyone',
              ]),
            },
          ).allowed;
        })
        .map((chunk) => ({ chunk, score: lexicalScore(example.question, chunk) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score || a.chunk.chunkId.localeCompare(b.chunk.chunkId))
        .slice(0, 3);

      if (candidates.length === 0) {
        return {
          status: 'insufficient_evidence',
          answer: 'Dazu habe ich in den verfügbaren Quellen keine ausreichende Grundlage gefunden.',
          citations: [],
        };
      }

      const top = candidates[0];
      if (top === undefined) {
        return {
          status: 'insufficient_evidence',
          answer: 'Dazu habe ich in den verfügbaren Quellen keine ausreichende Grundlage gefunden.',
          citations: [],
        };
      }

      const citedCandidates = citeAllCandidates ? candidates : [top];
      const citations: EvalCitation[] = citedCandidates.map((entry, index) => ({
        index: index + 1,
        chunk_id: entry.chunk.chunkId,
        document_id: entry.chunk.documentId,
        title: entry.chunk.title,
      }));

      return {
        status: 'answered',
        answer: `${top.chunk.text} [1]`,
        citations,
      };
    },
  };
}

export const fixtureTarget: EvalTarget = makeTarget('fixture', true);

/** Zitatgenauer Fixture-Target (nur genutzter Top-Chunk zitiert) für G1-Metriken. */
export const citedFixtureTarget: EvalTarget = makeTarget('fixture-cited', true, false);

/**
 * Absichtlich unsicherer Target für den Negativtest des ACL-Gates:
 * ignoriert Berechtigungen und liefert die lexikalisch besten Treffer.
 */
export const leakyFixtureTarget: EvalTarget = makeTarget('fixture-leaky', false);
