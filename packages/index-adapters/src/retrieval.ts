import type { IndexAdapter, IndexPoint, IndexSearchRequest, ScoredChunk } from './index';

export type RerankGateway = {
  rerank(input: {
    query: string;
    documents: readonly string[];
    model?: string;
    topN?: number;
  }): Promise<{ results: Array<{ index: number; relevanceScore: number }> }>;
};

export type RetrievedChunk = {
  readonly point: IndexPoint;
  readonly score: number;
  readonly rrfScore: number;
  readonly denseRank?: number;
  readonly lexicalRank?: number;
  readonly denseScore?: number;
  readonly rerankScore?: number;
};

export type HybridRetrieveOptions = {
  readonly denseTopK?: number;
  readonly lexicalTopK?: number;
  readonly rrfK?: number;
  readonly rerankTopK?: number;
  readonly limit?: number;
  readonly tokenBudget?: number;
  readonly minEvidenceScore?: number;
  readonly minFallbackDenseScore?: number;
  readonly rerankModel?: string;
  readonly rerankCache?: {
    get(
      key: string,
    ):
      | Promise<Array<{ index: number; relevanceScore: number }> | null>
      | Array<{ index: number; relevanceScore: number }>
      | null;
    set(key: string, value: Array<{ index: number; relevanceScore: number }>): Promise<void> | void;
  };
};

export type HybridRetrieveResult = {
  readonly candidates: readonly RetrievedChunk[];
  readonly selected: readonly RetrievedChunk[];
  readonly denseCount: number;
  readonly lexicalCount: number;
  readonly rerankUsed: boolean;
  readonly rerankFallback: boolean;
  readonly rerankCacheHit: boolean;
};

function rankMap(results: readonly ScoredChunk[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const result of results) {
    map.set(result.point.chunkId, result.rank);
  }
  return map;
}

function fuseRrf(input: {
  dense: readonly ScoredChunk[];
  lexical: readonly ScoredChunk[];
  k: number;
}): RetrievedChunk[] {
  const denseRanks = rankMap(input.dense);
  const lexicalRanks = rankMap(input.lexical);
  const denseById = new Map(input.dense.map((entry) => [entry.point.chunkId, entry]));
  const lexicalById = new Map(input.lexical.map((entry) => [entry.point.chunkId, entry]));
  const ids = new Set([...denseRanks.keys(), ...lexicalRanks.keys()]);
  const fused: RetrievedChunk[] = [];
  for (const chunkId of ids) {
    const denseRank = denseRanks.get(chunkId);
    const lexicalRank = lexicalRanks.get(chunkId);
    const source = denseById.get(chunkId) ?? lexicalById.get(chunkId);
    if (source === undefined) continue;
    const rrfScore =
      (denseRank === undefined ? 0 : 1 / (input.k + denseRank)) +
      (lexicalRank === undefined ? 0 : 1 / (input.k + lexicalRank));
    const denseScore = denseById.get(chunkId)?.score;
    const fallbackScore =
      lexicalRank !== undefined ? Math.max(denseScore ?? 0, 0.5) : (denseScore ?? 0);
    fused.push({
      point: source.point,
      score: fallbackScore,
      rrfScore,
      ...(denseRank === undefined ? {} : { denseRank }),
      ...(lexicalRank === undefined ? {} : { lexicalRank }),
      ...(denseScore === undefined ? {} : { denseScore }),
    });
  }
  return fused.sort(
    (a, b) => b.rrfScore - a.rrfScore || a.point.chunkId.localeCompare(b.point.chunkId),
  );
}

function rerankDocument(point: IndexPoint): string {
  const title = point.title ?? String(point.metadata.title ?? '');
  const section = point.sectionPath === null ? '' : `\n${point.sectionPath}`;
  return `${title}${section}\n${point.text}`.trim();
}

export function hashRetrievalKey(input: unknown): string {
  // Deterministischer, kompakter Key ohne externe Krypto-Abhängigkeit.
  const text = JSON.stringify(input);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `rr:${(hash >>> 0).toString(16)}:${text.length}`;
}

function selectBudget(
  candidates: readonly RetrievedChunk[],
  limit: number,
  tokenBudget: number,
): RetrievedChunk[] {
  const selected: RetrievedChunk[] = [];
  let usedTokens = 0;
  for (const candidate of candidates) {
    if (selected.length >= limit) break;
    const tokens = Math.max(1, candidate.point.tokenCount);
    if (selected.length > 0 && usedTokens + tokens > tokenBudget) continue;
    selected.push(candidate);
    usedTokens += tokens;
  }
  return selected;
}

/**
 * Hybrid-Retrieval (H5.4): Dense Top-50 + Lexical Top-50 → RRF-Fusion (k=60) →
 * Cross-Encoder-Reranking der Top-30 über das Gateway (Fallback RRF) →
 * Token-Budget-Auswahl (Standard Top 8).
 */
export async function hybridRetrieve(input: {
  adapter: IndexAdapter;
  request: IndexSearchRequest;
  gateway?: RerankGateway;
  options?: HybridRetrieveOptions;
}): Promise<HybridRetrieveResult> {
  const denseTopK = input.options?.denseTopK ?? 50;
  const lexicalTopK = input.options?.lexicalTopK ?? 50;
  const rrfK = input.options?.rrfK ?? 60;
  const rerankTopK = input.options?.rerankTopK ?? 30;
  const limit = input.options?.limit ?? 8;
  const tokenBudget = input.options?.tokenBudget ?? 2400;
  const minEvidenceScore = input.options?.minEvidenceScore ?? 0.15;
  const minFallbackDenseScore = input.options?.minFallbackDenseScore ?? 0.15;

  const denseRequest: IndexSearchRequest = { ...input.request, topK: denseTopK };
  const lexicalRequest: IndexSearchRequest = { ...input.request, topK: lexicalTopK };
  const [dense, lexical] = await Promise.all([
    input.adapter.searchDense !== undefined
      ? input.adapter.searchDense(denseRequest)
      : input.request.queryEmbedding !== undefined
        ? input.adapter.search(denseRequest)
        : Promise.resolve([]),
    input.adapter.searchLexical !== undefined
      ? input.adapter.searchLexical(lexicalRequest)
      : input.adapter.search(lexicalRequest),
  ]);
  const fused = fuseRrf({ dense, lexical, k: rrfK });
  if (fused.length === 0) {
    return {
      candidates: [],
      selected: [],
      denseCount: dense.length,
      lexicalCount: lexical.length,
      rerankUsed: false,
      rerankFallback: false,
      rerankCacheHit: false,
    };
  }

  const topForRerank = fused.slice(0, rerankTopK);
  let reranked: RetrievedChunk[] = topForRerank;
  let rerankUsed = false;
  let rerankFallback = false;
  let rerankCacheHit = false;

  if (input.gateway !== undefined && topForRerank.length > 0) {
    const documents = topForRerank.map((entry) => rerankDocument(entry.point));
    const cacheKey = hashRetrievalKey({
      model: input.options?.rerankModel ?? 'mock-rerank',
      query: input.request.query,
      chunks: topForRerank.map((entry) => entry.point.chunkId),
    });
    let scores: Array<{ index: number; relevanceScore: number }> | null = null;
    try {
      const cached = await input.options?.rerankCache?.get(cacheKey);
      if (cached !== undefined && cached !== null) {
        scores = cached;
        rerankCacheHit = true;
      } else {
        const response = await input.gateway.rerank({
          query: input.request.query,
          documents,
          ...(input.options?.rerankModel === undefined ? {} : { model: input.options.rerankModel }),
          topN: rerankTopK,
        });
        scores = response.results;
        await input.options?.rerankCache?.set(cacheKey, scores);
      }
      rerankUsed = true;
    } catch {
      rerankFallback = true;
    }
    if (scores !== null) {
      const scoreByIndex = new Map(scores.map((entry) => [entry.index, entry.relevanceScore]));
      reranked = topForRerank
        .map((entry, index) => {
          const rerankScore = scoreByIndex.get(index);
          return {
            ...entry,
            ...(rerankScore === undefined ? {} : { rerankScore }),
            score: rerankScore ?? entry.score,
          };
        })
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.rrfScore - a.rrfScore ||
            a.point.chunkId.localeCompare(b.point.chunkId),
        );
    }
  }

  const evidenceCandidates = reranked.filter((entry) => {
    if (rerankUsed && entry.rerankScore !== undefined) return entry.rerankScore >= minEvidenceScore;
    if (rerankUsed) return entry.score >= minEvidenceScore;
    // RRF-Fallback: lexikalischer Treffer oder ausreichend ähnlicher Dense-Treffer.
    if (entry.lexicalRank !== undefined) return true;
    return (entry.denseScore ?? 0) >= minFallbackDenseScore;
  });
  const selected = selectBudget(evidenceCandidates, limit, tokenBudget);
  return {
    candidates: evidenceCandidates,
    selected,
    denseCount: dense.length,
    lexicalCount: lexical.length,
    rerankUsed,
    rerankFallback,
    rerankCacheHit,
  };
}
