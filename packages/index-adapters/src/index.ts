import { type AclStatus, evaluateAcl } from '@map/domain';

export type IndexPoint = {
  readonly chunkId: string;
  readonly tenantId: string;
  readonly documentId: string;
  readonly documentVersion: number;
  readonly pipelineVersionId: string;
  readonly indexGeneration: string;
  readonly ordinal: number;
  readonly text: string;
  readonly tokenCount: number;
  readonly pageFrom: number | null;
  readonly pageTo: number | null;
  readonly sectionPath: string | null;
  readonly language: string;
  readonly sourceId: string;
  readonly sourceType?: string;
  readonly title?: string;
  readonly canonicalUri?: string | null;
  readonly sourceModifiedAt?: string | null;
  readonly docType?: string | null;
  readonly metadata: Record<string, unknown>;
  readonly aclStatus: AclStatus;
  readonly aclVersion: string;
  readonly allowedPrincipals: readonly string[];
  readonly deniedPrincipals: readonly string[];
  readonly embeddingModelId: string;
  readonly embedding?: readonly number[];
};

export type IndexSearchRequest = {
  readonly tenantId: string;
  readonly principalSet: ReadonlySet<string>;
  readonly indexGeneration: string;
  readonly query: string;
  readonly queryEmbedding?: readonly number[];
  readonly topK: number;
  readonly sourceIds?: readonly string[];
  readonly languages?: readonly string[];
  readonly docTypes?: readonly string[];
  readonly modifiedAfter?: string;
};

export type ScoredChunk = {
  readonly point: IndexPoint;
  readonly score: number;
  readonly rank: number;
};

/**
 * Austauschbare Index-Schnittstelle (H4.4): der PostgreSQL-Baseline-Adapter
 * (`PgVectorIndexAdapter`) nutzt pgvector-HNSW + tsvector/GIN, der In-Memory-
 * Adapter dient als deterministisches Testdouble.
 */
export interface IndexAdapter {
  readonly backend: string;
  upsert(points: readonly IndexPoint[]): Promise<void>;
  delete(tenantId: string, indexGeneration: string, chunkIds: readonly string[]): Promise<void>;
  search(request: IndexSearchRequest): Promise<ScoredChunk[]>;
  searchDense?(request: IndexSearchRequest): Promise<ScoredChunk[]>;
  searchLexical?(request: IndexSearchRequest): Promise<ScoredChunk[]>;
}

export function tokenizeForSearch(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replaceAll('ß', 'ss')
      .split(/[^a-z0-9äöü]+/u)
      .map((token) => token.replace(/[äöü]/g, (char) => ({ ä: 'a', ö: 'o', ü: 'u' })[char] ?? char))
      .filter((token) => token.length >= 2),
  );
}

export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || b.length !== a.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index] ?? 0;
    const right = b[index] ?? 0;
    dot += left * right;
    normA += left * left;
    normB += right * right;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function matchesFilters(point: IndexPoint, request: IndexSearchRequest): boolean {
  if (point.tenantId !== request.tenantId) return false;
  if (point.indexGeneration !== request.indexGeneration) return false;
  if (request.sourceIds !== undefined && !request.sourceIds.includes(point.sourceId)) return false;
  if (request.languages !== undefined && !request.languages.includes(point.language)) return false;
  if (request.docTypes !== undefined) {
    const docType = String(point.docType ?? point.metadata.docType ?? 'document');
    if (!request.docTypes.includes(docType)) return false;
  }
  if (request.modifiedAfter !== undefined) {
    if (point.sourceModifiedAt === undefined || point.sourceModifiedAt === null) return false;
    if (Date.parse(point.sourceModifiedAt) < Date.parse(request.modifiedAfter)) return false;
  }
  return evaluateAcl(
    {
      tenantId: point.tenantId,
      aclStatus: point.aclStatus,
      allowedPrincipals: point.allowedPrincipals,
      deniedPrincipals: point.deniedPrincipals,
    },
    { tenantId: request.tenantId, principalSet: request.principalSet },
  ).allowed;
}

/**
 * Deterministischer In-Memory-Index mit denselben Fail-Closed-ACL-Regeln wie
 * der produktive Query-Pfad. Nicht für Produktion gedacht.
 */
export class InMemoryIndexAdapter implements IndexAdapter {
  readonly backend = 'memory';
  readonly #points = new Map<string, IndexPoint>();

  async upsert(points: readonly IndexPoint[]): Promise<void> {
    for (const point of points) {
      this.#points.set(`${point.tenantId}:${point.indexGeneration}:${point.chunkId}`, point);
    }
  }

  async delete(
    tenantId: string,
    indexGeneration: string,
    chunkIds: readonly string[],
  ): Promise<void> {
    for (const chunkId of chunkIds) {
      this.#points.delete(`${tenantId}:${indexGeneration}:${chunkId}`);
    }
  }

  async searchLexical(request: IndexSearchRequest): Promise<ScoredChunk[]> {
    const queryTokens = tokenizeForSearch(request.query);
    if (queryTokens.size === 0) return [];
    const scored: Array<{ point: IndexPoint; score: number }> = [];
    for (const point of this.#points.values()) {
      if (!matchesFilters(point, request)) continue;
      const title = String(point.title ?? point.metadata.title ?? '');
      const pointTokens = tokenizeForSearch(`${title} ${point.text}`);
      let overlap = 0;
      for (const token of queryTokens) {
        if (pointTokens.has(token)) overlap += 1;
      }
      if (overlap > 0) {
        scored.push({ point, score: overlap / queryTokens.size + overlap / 10 });
      }
    }
    return scored
      .sort((a, b) => b.score - a.score || a.point.chunkId.localeCompare(b.point.chunkId))
      .slice(0, request.topK)
      .map((entry, index) => ({ point: entry.point, score: entry.score, rank: index + 1 }));
  }

  async searchDense(request: IndexSearchRequest): Promise<ScoredChunk[]> {
    if (request.queryEmbedding === undefined || request.queryEmbedding.length === 0) return [];
    const scored: Array<{ point: IndexPoint; score: number }> = [];
    for (const point of this.#points.values()) {
      if (!matchesFilters(point, request)) continue;
      if (point.embedding === undefined || point.embedding.length === 0) continue;
      const score = cosineSimilarity(request.queryEmbedding, point.embedding);
      scored.push({ point, score });
    }
    return scored
      .sort((a, b) => b.score - a.score || a.point.chunkId.localeCompare(b.point.chunkId))
      .slice(0, request.topK)
      .map((entry, index) => ({ point: entry.point, score: entry.score, rank: index + 1 }));
  }

  async search(request: IndexSearchRequest): Promise<ScoredChunk[]> {
    if (request.queryEmbedding !== undefined && request.queryEmbedding.length > 0) {
      return this.searchDense(request);
    }
    return this.searchLexical(request);
  }
}

export * from './pgvector';
export * from './retrieval';
