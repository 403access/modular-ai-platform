import type { AclStatus } from '@map/domain';
import postgres from 'postgres';
import type { IndexAdapter, IndexPoint, IndexSearchRequest, ScoredChunk } from './index';

export type PgVectorIndexAdapterOptions = {
  readonly databaseUrl: string;
  readonly connectTimeoutSeconds?: number;
  readonly maxConnections?: number;
};

type ChunkRow = {
  id: string;
  tenant_id: string;
  document_id: string;
  current_version: number;
  pipeline_version_id: string;
  index_generation: string;
  ordinal: number;
  text: string;
  token_count: number;
  page_from: number | null;
  page_to: number | null;
  section_path: string | null;
  language: string | null;
  metadata: Record<string, unknown>;
  acl_status: string;
  acl_version: string;
  allowed_principals: string[];
  denied_principals: string[];
  embedding_model_id: string;
  source_id: string;
  connector_type: string;
  title: string;
  canonical_uri: string;
  doc_type: string | null;
  source_modified_at: Date | string | null;
  score: number | string;
};

function formatVector(values: readonly number[]): string {
  return `[${values.map((value) => (Number.isFinite(value) ? value : 0)).join(',')}]`;
}

function mapRow(row: ChunkRow, rank: number): ScoredChunk {
  const point: IndexPoint = {
    chunkId: row.id,
    tenantId: row.tenant_id,
    documentId: row.document_id,
    documentVersion: row.current_version,
    pipelineVersionId: row.pipeline_version_id,
    indexGeneration: row.index_generation,
    ordinal: row.ordinal,
    text: row.text,
    tokenCount: row.token_count,
    pageFrom: row.page_from,
    pageTo: row.page_to,
    sectionPath: row.section_path,
    language: row.language ?? 'unknown',
    sourceId: row.source_id,
    sourceType: row.connector_type,
    title: row.title,
    canonicalUri: row.canonical_uri,
    sourceModifiedAt:
      row.source_modified_at === null
        ? null
        : typeof row.source_modified_at === 'string'
          ? row.source_modified_at
          : row.source_modified_at.toISOString(),
    docType: row.doc_type,
    metadata: row.metadata,
    aclStatus: row.acl_status as AclStatus,
    aclVersion: row.acl_version,
    allowedPrincipals: row.allowed_principals,
    deniedPrincipals: row.denied_principals,
    embeddingModelId: row.embedding_model_id,
  };
  return { point, score: Number(row.score), rank };
}

/**
 * PostgreSQL-Baseline-Indexadapter (`baseline-pg`, H5.4):
 * - Dense: pgvector-Kosinusähnlichkeit (`<=>`) mit HNSW-Index.
 * - Lexical: tsvector (`simple`) + `plainto_tsquery` mit GIN-Index.
 * - Pflichtfilter in SQL: tenant_id, aktive Generation, ACL valid, allowed && principals,
 *   NOT denied && principals sowie optionale Filter (Quelle, Sprache, Dokumenttyp, Zeitraum).
 * Jede Operation nutzt eine kurzlebige Verbindung (Pooling folgt in H5.5).
 */
export class PgVectorIndexAdapter implements IndexAdapter {
  readonly backend = 'pgvector-baseline';
  readonly #options: PgVectorIndexAdapterOptions;

  constructor(options: PgVectorIndexAdapterOptions) {
    this.#options = options;
  }

  async #withClient<T>(fn: (sql: postgres.Sql) => Promise<T>): Promise<T> {
    const client = postgres(this.#options.databaseUrl, {
      max: this.#options.maxConnections ?? 1,
      connect_timeout: this.#options.connectTimeoutSeconds ?? 5,
      idle_timeout: 2,
      onnotice: () => {},
    });
    try {
      return await fn(client);
    } finally {
      await client.end({ timeout: 2 });
    }
  }

  async upsert(points: readonly IndexPoint[]): Promise<void> {
    if (points.length === 0) return;
    await this.#withClient(async (sql) => {
      for (const point of points) {
        if (point.embedding === undefined || point.embedding.length === 0) continue;
        await sql`
          update chunks set
            text = ${point.text},
            token_count = ${point.tokenCount},
            page_from = ${point.pageFrom},
            page_to = ${point.pageTo},
            section_path = ${point.sectionPath},
            language = ${point.language},
            metadata = ${sql.json(point.metadata as postgres.JSONValue)},
            acl_status = ${point.aclStatus},
            acl_version = ${point.aclVersion},
            allowed_principals = ${[...point.allowedPrincipals]}::text[],
            denied_principals = ${[...point.deniedPrincipals]}::text[],
            embedding = ${formatVector(point.embedding)}::vector,
            embedding_model_id = ${point.embeddingModelId},
            is_active = true
          where id = ${point.chunkId}
            and tenant_id = ${point.tenantId}::uuid
            and index_generation = ${point.indexGeneration}
        `;
      }
    });
  }

  async delete(
    tenantId: string,
    indexGeneration: string,
    chunkIds: readonly string[],
  ): Promise<void> {
    if (chunkIds.length === 0) return;
    await this.#withClient(async (sql) => {
      await sql`
        delete from chunks
        where tenant_id = ${tenantId}::uuid
          and index_generation = ${indexGeneration}
          and id = ANY(${[...chunkIds]}::text[])
      `;
    });
  }

  async searchDense(request: IndexSearchRequest): Promise<ScoredChunk[]> {
    if (request.queryEmbedding === undefined || request.queryEmbedding.length === 0) return [];
    const vector = formatVector(request.queryEmbedding);
    const principals = [...request.principalSet];
    const sourceIds = request.sourceIds === undefined ? null : [...request.sourceIds];
    const languages = request.languages === undefined ? null : [...request.languages];
    const docTypes = request.docTypes === undefined ? null : [...request.docTypes];
    const modifiedAfter = request.modifiedAfter ?? null;
    return this.#withClient(async (sql) => {
      const rows = await sql<ChunkRow[]>`
        select
          c.id, c.tenant_id, c.document_id, d.current_version, c.pipeline_version_id,
          c.index_generation, c.ordinal, c.text, c.token_count, c.page_from, c.page_to,
          c.section_path, c.language, c.metadata, c.acl_status, c.acl_version,
          c.allowed_principals, c.denied_principals, c.embedding_model_id,
          d.source_id, s.connector_type, d.title, d.canonical_uri, d.doc_type,
          d.source_modified_at,
          (1 - (c.embedding <=> ${vector}::vector)) as score
        from chunks c
        join documents d on d.id = c.document_id and d.tenant_id = c.tenant_id
        join sources s on s.id = d.source_id and s.tenant_id = d.tenant_id
        where c.tenant_id = ${request.tenantId}::uuid
          and c.is_active = true
          and d.status = 'active'
          and c.index_generation = ${request.indexGeneration}
          and c.acl_status = 'valid'
          and c.allowed_principals && ${principals}::text[]
          and not (c.denied_principals && ${principals}::text[])
          and (${sourceIds}::text[] is null or d.source_id::text = any(${sourceIds}::text[]))
          and (${languages}::text[] is null or c.language = any(${languages}::text[]))
          and (${docTypes}::text[] is null or d.doc_type = any(${docTypes}::text[]))
          and (${modifiedAfter}::timestamptz is null or d.source_modified_at >= ${modifiedAfter}::timestamptz)
          and c.embedding is not null
        order by c.embedding <=> ${vector}::vector asc, c.id asc
        limit ${request.topK}
      `;
      return rows.map((row, index) => mapRow(row, index + 1));
    });
  }

  async searchLexical(request: IndexSearchRequest): Promise<ScoredChunk[]> {
    if (request.query.trim() === '') return [];
    const principals = [...request.principalSet];
    const sourceIds = request.sourceIds === undefined ? null : [...request.sourceIds];
    const languages = request.languages === undefined ? null : [...request.languages];
    const docTypes = request.docTypes === undefined ? null : [...request.docTypes];
    const modifiedAfter = request.modifiedAfter ?? null;
    return this.#withClient(async (sql) => {
      const rows = await sql<ChunkRow[]>`
        select
          c.id, c.tenant_id, c.document_id, d.current_version, c.pipeline_version_id,
          c.index_generation, c.ordinal, c.text, c.token_count, c.page_from, c.page_to,
          c.section_path, c.language, c.metadata, c.acl_status, c.acl_version,
          c.allowed_principals, c.denied_principals, c.embedding_model_id,
          d.source_id, s.connector_type, d.title, d.canonical_uri, d.doc_type,
          d.source_modified_at,
          ts_rank_cd(c.search_vector, plainto_tsquery('simple', ${request.query})) as score
        from chunks c
        join documents d on d.id = c.document_id and d.tenant_id = c.tenant_id
        join sources s on s.id = d.source_id and s.tenant_id = d.tenant_id
        where c.tenant_id = ${request.tenantId}::uuid
          and c.is_active = true
          and d.status = 'active'
          and c.index_generation = ${request.indexGeneration}
          and c.acl_status = 'valid'
          and c.allowed_principals && ${principals}::text[]
          and not (c.denied_principals && ${principals}::text[])
          and (${sourceIds}::text[] is null or d.source_id::text = any(${sourceIds}::text[]))
          and (${languages}::text[] is null or c.language = any(${languages}::text[]))
          and (${docTypes}::text[] is null or d.doc_type = any(${docTypes}::text[]))
          and (${modifiedAfter}::timestamptz is null or d.source_modified_at >= ${modifiedAfter}::timestamptz)
          and c.search_vector @@ plainto_tsquery('simple', ${request.query})
        order by score desc, c.id asc
        limit ${request.topK}
      `;
      return rows.map((row, index) => mapRow(row, index + 1));
    });
  }

  async search(request: IndexSearchRequest): Promise<ScoredChunk[]> {
    if (request.queryEmbedding !== undefined && request.queryEmbedding.length > 0) {
      return this.searchDense(request);
    }
    return this.searchLexical(request);
  }
}
