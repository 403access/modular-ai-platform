import { createHash } from 'node:crypto';
import type { Citation, QueryRequest, QueryResponse, QueryUsage } from '@map/api';
import { newId } from '@map/core';
import type { QueryRepository } from '@map/db';
import { buildPrincipalSet, validateCitations } from '@map/domain';
import {
  hybridRetrieve,
  type IndexAdapter,
  type IndexSearchRequest,
  type RetrievedChunk,
} from '@map/index-adapters';
import type { AuthContext } from './auth';
import { BLOCKED_ANSWER, buildAnswerMessages, INSUFFICIENT_ANSWER } from './prompt';

export type QueryGateway = {
  embed(input: {
    input: readonly string[];
    model?: string;
  }): Promise<{ embeddings: number[][]; promptTokens: number }>;
  chat(input: {
    messages: readonly { role: 'system' | 'user' | 'assistant'; content: string }[];
    model?: string;
    temperature?: number;
  }): Promise<{
    content: string;
    model: string | null;
    usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  }>;
  rerank?(input: {
    query: string;
    documents: readonly string[];
    model?: string;
    topN?: number;
  }): Promise<{ results: Array<{ index: number; relevanceScore: number }> }>;
};

export type CacheStore = {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): void;
};

export function createMemoryCache(
  options: { ttlMs?: number; maxEntries?: number } = {},
): CacheStore {
  const ttlMs = options.ttlMs ?? 300_000;
  const maxEntries = options.maxEntries ?? 500;
  const entries = new Map<string, { value: unknown; expiresAt: number }>();
  return {
    get<T>(key: string): T | undefined {
      const entry = entries.get(key);
      if (entry === undefined) return undefined;
      if (entry.expiresAt < Date.now()) {
        entries.delete(key);
        return undefined;
      }
      return entry.value as T;
    },
    set<T>(key: string, value: T): void {
      if (entries.size >= maxEntries) {
        const oldest = entries.keys().next().value as string | undefined;
        if (oldest !== undefined) entries.delete(oldest);
      }
      entries.set(key, { value, expiresAt: Date.now() + ttlMs });
    },
  };
}

export type QueryServiceDeps = {
  readonly adapter: IndexAdapter;
  readonly gateway: QueryGateway;
  readonly repository: QueryRepository;
  readonly embeddingModel: string;
  readonly chatModel: string;
  readonly rerankModel: string;
  readonly defaultIndexGeneration: string;
  readonly embeddingCache: CacheStore;
  readonly rerankCache: CacheStore;
  readonly now: () => Date;
  readonly logger?: {
    warn(message: string, fields?: Record<string, unknown>): void;
    error(message: string, fields?: Record<string, unknown>): void;
  };
};

export type QueryExecutionResult = {
  readonly response: QueryResponse;
  readonly retrieved: number;
};

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function mapCitation(entry: RetrievedChunk, index: number): Citation {
  const point = entry.point;
  return {
    index,
    chunk_id: point.chunkId,
    document_id: point.documentId,
    title: point.title ?? String(point.metadata.title ?? 'Dokument'),
    source_id: point.sourceId,
    source_type: point.sourceType ?? 'unknown',
    page_from: point.pageFrom,
    page_to: point.pageTo,
    section_path: point.sectionPath,
    score: Number(entry.score.toFixed(6)),
    source_modified_at: point.sourceModifiedAt ?? null,
    uri: point.canonicalUri ?? null,
  };
}

/**
 * Führt eine Query durch: Query-Embedding (Cache) → Hybrid-Retrieval mit
 * Pflicht-ACL/Tenant/Generation-Filtern → Reranking-Fallback → Tokenbudget →
 * Antwortmodus (cited/strict/extractive) → Zitationsvalidierung → Query-Log.
 */
export async function executeQuery(
  deps: QueryServiceDeps,
  auth: AuthContext,
  request: QueryRequest,
  traceId: string,
): Promise<QueryExecutionResult> {
  const startedAt = performance.now();
  const queryId = newId('qry');
  let embeddingTokens = 0;
  let queryEmbeddingCacheHit = false;
  let rerankCacheHit = false;
  let promptTokens = 0;
  let completionTokens = 0;
  const log = deps.logger;

  const embeddingKey = `qemb:${sha256(`${deps.embeddingModel}\u0000${request.query}`)}`;
  let queryEmbedding = deps.embeddingCache.get<number[]>(embeddingKey);
  if (queryEmbedding === undefined) {
    const embeddingResult = await deps.gateway.embed({
      input: [request.query],
      model: deps.embeddingModel,
    });
    const first = embeddingResult.embeddings[0];
    if (first === undefined || first.length === 0) {
      throw new Error('gateway.embed returned no embedding for query');
    }
    queryEmbedding = [...first];
    embeddingTokens = embeddingResult.promptTokens;
    deps.embeddingCache.set(embeddingKey, queryEmbedding);
  } else {
    queryEmbeddingCacheHit = true;
  }

  const generation =
    (await deps.repository.activeIndexGeneration(auth.tenantId).catch(() => null)) ??
    deps.defaultIndexGeneration;
  const principalSet = buildPrincipalSet({
    userId: auth.userId,
    groupIds: auth.groupIds,
    includeEveryone: true,
  });
  const filters = request.filters ?? {};
  const searchRequest: IndexSearchRequest = {
    tenantId: auth.tenantId,
    principalSet,
    indexGeneration: generation,
    query: request.query,
    queryEmbedding,
    topK: Math.min(request.top_k, 8),
    ...(filters.source_ids === undefined ? {} : { sourceIds: filters.source_ids }),
    ...(filters.languages === undefined ? {} : { languages: filters.languages }),
    ...(filters.doc_types === undefined ? {} : { docTypes: filters.doc_types }),
    ...(filters.modified_after === undefined ? {} : { modifiedAfter: filters.modified_after }),
  };
  const retrieval = await hybridRetrieve({
    adapter: deps.adapter,
    request: searchRequest,
    ...(deps.gateway.rerank === undefined
      ? {}
      : { gateway: { rerank: deps.gateway.rerank.bind(deps.gateway) } }),
    options: {
      limit: Math.min(request.top_k, 8),
      tokenBudget: 2400,
      minEvidenceScore: request.answer_mode === 'strict' ? 0.25 : 0.12,
      rerankModel: deps.rerankModel,
      rerankCache: {
        get: (key) => {
          const cached =
            deps.rerankCache.get<Array<{ index: number; relevanceScore: number }>>(key);
          if (cached !== undefined) rerankCacheHit = true;
          return cached ?? null;
        },
        set: (key, value) => {
          deps.rerankCache.set(key, value);
        },
      },
    },
  });

  const selected = retrieval.selected;
  let status: QueryResponse['status'] = 'answered';
  let answer = '';
  let citations: Citation[] = [];
  let statusDetail: string | null = null;
  let modelRoute = deps.chatModel;

  if (selected.length === 0) {
    status = 'insufficient_evidence';
    statusDetail = 'insufficient_evidence';
    answer = INSUFFICIENT_ANSWER;
  } else if (request.answer_mode === 'extractive') {
    modelRoute = 'extractive';
    answer = selected
      .map((entry, index) => `${entry.point.text.replace(/\s+/g, ' ').trim()} [${index + 1}]`)
      .join('\n');
    citations = selected.map((entry, index) => mapCitation(entry, index + 1));
  } else {
    const messages = buildAnswerMessages({
      query: request.query,
      chunks: selected,
      mode: request.answer_mode,
    });
    try {
      const chat = await deps.gateway.chat({
        messages,
        model: deps.chatModel,
        temperature: 0,
      });
      promptTokens = chat.usage.promptTokens;
      completionTokens = chat.usage.completionTokens;
      const content = chat.content.trim();
      if (content === 'INSUFFICIENT_EVIDENCE') {
        status = 'insufficient_evidence';
        statusDetail = 'insufficient_evidence';
        answer = INSUFFICIENT_ANSWER;
      } else {
        const validation = validateCitations(
          content,
          selected.map((entry, index) => ({
            index: index + 1,
            chunkId: entry.point.chunkId,
            documentId: entry.point.documentId,
            title: entry.point.title ?? String(entry.point.metadata.title ?? 'Dokument'),
            ...(entry.point.pageFrom === null ? {} : { pageFrom: entry.point.pageFrom }),
            ...(entry.point.pageTo === null ? {} : { pageTo: entry.point.pageTo }),
            ...(entry.point.sectionPath === null ? {} : { sectionPath: entry.point.sectionPath }),
          })),
        );
        if (!validation.valid) {
          status = 'blocked';
          statusDetail = 'citation_validation_failed';
          answer = BLOCKED_ANSWER;
        } else {
          answer = content;
          citations = validation.citations
            .map((draft) => {
              const entry = selected[draft.index - 1];
              return entry === undefined ? null : mapCitation(entry, draft.index);
            })
            .filter((citation): citation is Citation => citation !== null);
        }
      }
    } catch (error) {
      status = 'error';
      statusDetail = 'gateway_error';
      answer = '';
      log?.error('Query generation failed', {
        traceId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const usage: QueryUsage = {
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    embedding_tokens: embeddingTokens,
    estimated_cost: 0,
    model_route: modelRoute,
    cache_hits: {
      query_embedding: queryEmbeddingCacheHit,
      rerank: rerankCacheHit,
    },
  };
  const response: QueryResponse = {
    id: queryId,
    status,
    answer,
    citations,
    status_detail: statusDetail,
    usage,
    trace_id: traceId,
  };

  const latencyMs = Math.max(0, Math.round(performance.now() - startedAt));
  try {
    await deps.repository.recordQueryLog({
      id: queryId,
      tenantId: auth.tenantId,
      userId: auth.userId,
      queryHash: sha256(request.query),
      queryType: null,
      filters: { ...filters },
      answerMode: request.answer_mode,
      status,
      statusDetail,
      latencyMs,
      tokenUsage: { ...usage },
      modelRoute,
      citationIds: citations.map((citation) => citation.chunk_id),
      retrieval: {
        indexGeneration: generation,
        denseCount: retrieval.denseCount,
        lexicalCount: retrieval.lexicalCount,
        rerankUsed: retrieval.rerankUsed,
        rerankFallback: retrieval.rerankFallback,
        selectedChunkIds: selected.map((entry) => entry.point.chunkId),
        evidenceCandidates: retrieval.candidates.length,
        topK: Math.min(request.top_k, 8),
      },
      traceId,
    });
  } catch (error) {
    log?.warn('Query log could not be persisted', {
      traceId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return { response, retrieved: selected.length };
}

export function encodeSseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function createSseResponse(response: QueryResponse): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown): void => {
        controller.enqueue(encoder.encode(encodeSseEvent(event, data)));
      };
      send('status', { status: 'retrieving' });
      if (response.status !== 'answered') {
        send('status', { status: response.status });
      }
      send('citations', { citations: response.citations });
      if (response.status === 'answered' && response.answer !== '') {
        const deltas = response.answer.match(/\S+\s*/g) ?? [response.answer];
        for (const delta of deltas) {
          send('token', { delta });
        }
      }
      send('done', {
        id: response.id,
        status: response.status,
        usage: response.usage,
        trace_id: response.trace_id,
      });
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Request-ID': response.trace_id,
    },
  });
}
