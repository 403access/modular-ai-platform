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
  readonly topK: number;
  readonly sourceIds?: readonly string[];
  readonly languages?: readonly string[];
};

export type ScoredChunk = {
  readonly point: IndexPoint;
  readonly score: number;
  readonly rank: number;
};

/**
 * Austauschbare Index-Schnittstelle (H4.4). Die pgvector-/Qdrant-/OpenSearch-
 * Implementierungen folgen in H5.4/H6; der In-Memory-Adapter dient als
 * Referenz und Testdouble für Domain- und Harness-Tests.
 */
export interface IndexAdapter {
  readonly backend: string;
  upsert(points: readonly IndexPoint[]): Promise<void>;
  delete(tenantId: string, indexGeneration: string, chunkIds: readonly string[]): Promise<void>;
  search(request: IndexSearchRequest): Promise<ScoredChunk[]>;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replaceAll('ß', 'ss')
      .split(/[^a-z0-9äöü]+/u)
      .map((token) => token.replace(/[äöü]/g, (char) => ({ ä: 'a', ö: 'o', ü: 'u' })[char] ?? char))
      .filter((token) => token.length >= 2),
  );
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

  async search(request: IndexSearchRequest): Promise<ScoredChunk[]> {
    const queryTokens = tokenize(request.query);
    if (queryTokens.size === 0) return [];

    const scored: Array<{ point: IndexPoint; score: number }> = [];
    for (const point of this.#points.values()) {
      if (point.tenantId !== request.tenantId) continue;
      if (point.indexGeneration !== request.indexGeneration) continue;
      if (request.sourceIds !== undefined && !request.sourceIds.includes(point.sourceId)) continue;
      if (request.languages !== undefined && !request.languages.includes(point.language)) continue;
      if (
        !evaluateAcl(
          {
            tenantId: point.tenantId,
            aclStatus: point.aclStatus,
            allowedPrincipals: point.allowedPrincipals,
            deniedPrincipals: point.deniedPrincipals,
          },
          { tenantId: request.tenantId, principalSet: request.principalSet },
        ).allowed
      ) {
        continue;
      }
      const pointTokens = tokenize(`${point.text} ${String(point.metadata.title ?? '')}`);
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
}
