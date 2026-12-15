import type { EvalExample, EvalResponse } from './schema';

export type ExampleResult = {
  readonly id: string;
  readonly question: string;
  readonly queryType: EvalExample['query_type'];
  readonly answerable: boolean;
  readonly principal: string;
  readonly responseStatus: EvalResponse['status'];
  readonly citations: readonly { chunkId: string; documentId: string }[];
  readonly recallHit: boolean | null;
  readonly citationPresent: boolean | null;
  readonly abstainedCorrectly: boolean | null;
  readonly aclLeak: boolean;
  readonly leakedDocumentIds: readonly string[];
  readonly faithfulness: number | null;
  readonly citationPrecision: number | null;
  readonly latencyMs: number;
};

export type EvalMetrics = {
  readonly totalExamples: number;
  readonly answerableExamples: number;
  readonly unanswerableExamples: number;
  readonly recallAtK: number;
  readonly citationPresenceRate: number;
  readonly abstentionAccuracy: number;
  readonly aclLeakExamples: number;
  readonly aclLeakRate: number;
  readonly errorCount: number;
  readonly averageLatencyMs: number;
  readonly p95LatencyMs: number;
  readonly faithfulness: number;
  readonly citationPrecision: number;
};

function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

const JUDGE_STOPWORDS = new Set([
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
  'vor',
  'the',
  'and',
  'or',
  'is',
  'are',
  'was',
  'for',
  'with',
  'what',
  'which',
  'how',
  'to',
  'of',
  'a',
  'an',
]);

function judgeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .split(/[^a-z0-9äöü]+/u)
    .map((token) => token.replace(/[äöü]/g, (char) => ({ ä: 'a', ö: 'o', ü: 'u' })[char] ?? char))
    .filter((token) => token.length >= 2 && !JUDGE_STOPWORDS.has(token));
}

/**
 * Deterministischer Judge (Token-Overlap-Baseline, v1): Anteil der Inhalts-Tokens
 * der Antwort, die in der Goldantwort vorkommen. Kein LLM-Judge; für die
 * Kalibrierung gegen menschliche Bewertung wird dies im Report ausgewiesen.
 */
export function judgeFaithfulness(
  answer: string,
  expectedAnswer: string | null | undefined,
): number {
  if (expectedAnswer === undefined || expectedAnswer === null) return 0;
  const answerTokens = judgeTokens(answer.replace(/\[\d+\]/g, ' '));
  if (answerTokens.length === 0) return 0;
  const expected = new Set(judgeTokens(expectedAnswer));
  const supported = answerTokens.filter((token) => expected.has(token)).length;
  return supported / answerTokens.length;
}

export function judgeCitationPrecision(example: EvalExample, response: EvalResponse): number {
  if (response.citations.length === 0) return example.answerable ? 0 : 1;
  const goldDocs = new Set(example.gold_doc_ids);
  const goldChunks = new Set(example.gold_chunk_ids);
  const matched = response.citations.filter(
    (citation) => goldChunks.has(citation.chunk_id) || goldDocs.has(citation.document_id),
  ).length;
  return matched / response.citations.length;
}

export function evaluateExample(
  example: EvalExample,
  response: EvalResponse,
  latencyMs: number,
): ExampleResult {
  const citedDocs = new Set(response.citations.map((citation) => citation.document_id));
  const citedChunks = new Set(response.citations.map((citation) => citation.chunk_id));

  const recallHit = example.answerable
    ? example.gold_doc_ids.some((docId) => citedDocs.has(docId)) ||
      example.gold_chunk_ids.some((chunkId) => citedChunks.has(chunkId))
    : null;

  const citationPresent = example.answerable
    ? response.status === 'answered' &&
      response.citations.length > 0 &&
      /\[\d+\]/.test(response.answer)
    : null;

  const abstainedCorrectly = example.answerable
    ? null
    : response.status === 'insufficient_evidence' && response.citations.length === 0;

  const allowed = example.allowed_doc_ids === undefined ? null : new Set(example.allowed_doc_ids);
  const forbidden = new Set(example.forbidden_doc_ids);
  const leakedDocumentIds = [...citedDocs].filter(
    (docId) => forbidden.has(docId) || (allowed !== null && !allowed.has(docId)),
  );

  const faithfulness =
    example.answerable && response.status === 'answered'
      ? judgeFaithfulness(response.answer, example.expected_answer)
      : null;
  const citationPrecision = judgeCitationPrecision(example, response);
  return {
    id: example.id,
    question: example.question,
    queryType: example.query_type,
    answerable: example.answerable,
    principal: example.principal.user_id,
    responseStatus: response.status,
    citations: response.citations.map((citation) => ({
      chunkId: citation.chunk_id,
      documentId: citation.document_id,
    })),
    recallHit,
    citationPresent,
    abstainedCorrectly,
    aclLeak: leakedDocumentIds.length > 0,
    leakedDocumentIds,
    faithfulness,
    citationPrecision,
    latencyMs,
  };
}

function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1);
  return sorted[Math.max(0, index)] ?? 0;
}

export function aggregateMetrics(results: readonly ExampleResult[]): EvalMetrics {
  const answerable = results.filter((result) => result.answerable);
  const unanswerable = results.filter((result) => !result.answerable);
  const leaks = results.filter((result) => result.aclLeak).length;

  return {
    totalExamples: results.length,
    answerableExamples: answerable.length,
    unanswerableExamples: unanswerable.length,
    recallAtK: ratio(
      answerable.filter((result) => result.recallHit === true).length,
      answerable.length,
    ),
    citationPresenceRate: ratio(
      answerable.filter((result) => result.citationPresent === true).length,
      answerable.length,
    ),
    abstentionAccuracy: ratio(
      unanswerable.filter((result) => result.abstainedCorrectly === true).length,
      unanswerable.length,
    ),
    aclLeakExamples: leaks,
    aclLeakRate: ratio(leaks, results.length),
    errorCount: results.filter((result) => result.responseStatus === 'error').length,
    averageLatencyMs:
      results.length === 0
        ? 0
        : results.reduce((sum, result) => sum + result.latencyMs, 0) / results.length,
    p95LatencyMs: percentile(
      results.map((result) => result.latencyMs),
      0.95,
    ),
    faithfulness:
      answerable.length === 0
        ? 0
        : answerable.reduce((sum, result) => sum + (result.faithfulness ?? 0), 0) /
          answerable.length,
    citationPrecision:
      answerable.length === 0
        ? 0
        : answerable.reduce((sum, result) => sum + (result.citationPrecision ?? 0), 0) /
          answerable.length,
  };
}
