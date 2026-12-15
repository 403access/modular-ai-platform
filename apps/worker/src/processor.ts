import type {
  Connector,
  ConnectorRegistry,
  DocumentRef,
  SyncContext,
  SyncLogger,
} from '@map/connector-sdk';
import {
  type Database,
  DEFAULT_INDEX_GENERATION,
  deleteIngestedDocument,
  getActivePipelineVersion,
  type JobRecord,
  mapAclForIndex,
  persistIngestedDocument,
  recordPipelineRun,
  updateIngestedAcl,
} from '@map/db';
import { type PipelineSpec, validatePipelineSpec } from '@map/domain';
import {
  classifyPipelineError,
  DEFAULT_PIPELINE_SPEC,
  type EmbeddingGateway,
  formatPipelineError,
  runIngestionPipeline,
} from '@map/pipeline';

export type JobProcessorDeps = {
  connectorRegistry: ConnectorRegistry;
  embedder: EmbeddingGateway;
  embeddingModelId?: string;
  resolveSecret?: (ref: string) => Promise<string>;
  logger?: SyncLogger;
};

export type JobProcessingResult = {
  jobType: string;
  status: 'created' | 'updated' | 'acl_updated' | 'unchanged' | 'deleted' | 'noop';
  documentId?: string | null;
  version?: number;
  chunkCount?: number;
  removedChunks?: number;
  jobId: string;
};

const silentLogger: SyncLogger = { info() {}, warn() {}, error() {} };

async function envSecret(ref: string): Promise<string> {
  if (!ref.startsWith('env:')) throw new Error('Unsupported secret reference; expected env:NAME');
  const value = process.env[ref.slice(4)];
  if (value === undefined || value === '')
    throw new Error(`Secret ${ref.slice(4)} is not configured`);
  return value;
}

async function resolveActiveSpec(
  db: Database,
  tenantId: string,
): Promise<{ spec: PipelineSpec; versionId: string; pipelineId: string | null }> {
  const active = await getActivePipelineVersion(db, tenantId);
  if (active !== null) {
    const validated = validatePipelineSpec(active.spec);
    if (validated.ok) {
      return {
        spec: validated.value,
        versionId: `plv:${active.id}`,
        pipelineId: active.pipelineId,
      };
    }
  }
  return {
    spec: DEFAULT_PIPELINE_SPEC,
    versionId: `builtin:${DEFAULT_PIPELINE_SPEC.metadata.name}`,
    pipelineId: null,
  };
}

async function syncContext(
  job: JobRecord,
  payload: Record<string, unknown>,
  deps: JobProcessorDeps,
  config: Record<string, unknown>,
): Promise<SyncContext> {
  return {
    sourceId: String(payload.sourceId ?? ''),
    tenantId: job.tenantId,
    config,
    resolveSecret: deps.resolveSecret ?? envSecret,
    logger: deps.logger ?? silentLogger,
  };
}

function asRef(payload: Record<string, unknown>): DocumentRef {
  const ref = payload.ref;
  if (ref === null || typeof ref !== 'object')
    throw new Error('Job payload is missing document ref');
  return ref as DocumentRef;
}

/**
 * Verarbeitet einen Job aus der Postgres-Queue (H5.3):
 * - `ingest.document`: fetch → parse/enrich/chunk/embed → ACL-Mapping → idempotenter Upsert inkl. Outbox
 * - `ingest.acl`: ACL-Snapshot neu anwenden (ohne Re-Embedding)
 * - `ingest.delete`: Tombstone + Chunk-Löschung + Outbox
 */
export async function processJob(
  db: Database,
  job: JobRecord,
  deps: JobProcessorDeps,
): Promise<JobProcessingResult> {
  const payload = job.payload;
  const tenantId = job.tenantId;
  const sourceId = String(payload.sourceId ?? '');
  const connectorType = String(payload.connectorType ?? '');

  if (job.jobType === 'ingest.delete') {
    const externalId = String(payload.externalId ?? '');
    const result = await deleteIngestedDocument(db, { tenantId, sourceId, externalId });
    return {
      jobType: job.jobType,
      status: result.deleted ? 'deleted' : 'noop',
      documentId: result.documentId,
      removedChunks: result.removedChunks,
      jobId: job.id,
    };
  }

  if (job.jobType !== 'ingest.document' && job.jobType !== 'ingest.acl') {
    throw new Error(`Unsupported job type: ${job.jobType}`);
  }

  const config = (payload.config ?? {}) as Record<string, unknown>;
  let connector: Connector;
  try {
    connector = deps.connectorRegistry.get(connectorType);
  } catch {
    throw new Error(`Connector type "${connectorType}" is not registered in worker`);
  }
  const ref = asRef(payload);
  const ctx = await syncContext(job, payload, deps, config);

  if (job.jobType === 'ingest.acl') {
    const snapshot = await connector.fetchAcl(ctx, ref);
    const result = await updateIngestedAcl(db, {
      tenantId,
      sourceId,
      externalId: ref.externalId,
      acl: mapAclForIndex(snapshot),
    });
    return {
      jobType: job.jobType,
      status: result.updated ? 'acl_updated' : 'noop',
      documentId: result.documentId,
      jobId: job.id,
    };
  }

  const { spec, versionId, pipelineId } = await resolveActiveSpec(db, tenantId);
  const startedAt = new Date();
  try {
    const fetched = await connector.fetch(ctx, ref);
    const snapshot = await connector.fetchAcl(ctx, ref);
    const acl = mapAclForIndex(snapshot);
    const pipeline = await runIngestionPipeline(
      {
        tenantId,
        sourceId,
        externalId: fetched.externalId,
        canonicalUri: fetched.canonicalUri,
        title: fetched.title,
        mimeType: fetched.mimeType,
        sourceModifiedAt: fetched.sourceModifiedAt,
        content: fetched.content,
        ...(fetched.metadata === undefined ? {} : { metadata: fetched.metadata }),
      },
      {
        embedder: deps.embedder,
        spec,
        pipelineVersionId: versionId,
        ...(deps.embeddingModelId === undefined ? {} : { embeddingModelId: deps.embeddingModelId }),
      },
    );
    const persisted = await persistIngestedDocument(db, {
      tenantId,
      sourceId,
      externalId: fetched.externalId,
      canonicalUri: fetched.canonicalUri,
      title: fetched.title,
      mimeType: fetched.mimeType,
      sourceModifiedAt: fetched.sourceModifiedAt,
      contentHash: pipeline.contentHash,
      sizeBytes: fetched.content.byteLength,
      document: pipeline.document,
      chunks: pipeline.chunks,
      acl,
      indexGeneration: DEFAULT_INDEX_GENERATION,
      pipelineVersionId: pipeline.pipelineVersionId,
    });
    const completedAt = new Date();
    await recordPipelineRun(db, {
      tenantId,
      pipelineId,
      pipelineVersionId: versionId,
      sourceId,
      externalId: fetched.externalId,
      documentId: persisted.documentId,
      status: 'succeeded',
      parser: pipeline.document.parser.name,
      chunkCount: persisted.chunkCount,
      tokenCount: pipeline.chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0),
      durationMs: completedAt.getTime() - startedAt.getTime(),
      startedAt,
      completedAt,
    });
    return {
      jobType: job.jobType,
      status: persisted.status,
      documentId: persisted.documentId,
      version: persisted.version,
      chunkCount: persisted.chunkCount,
      jobId: job.id,
    };
  } catch (error) {
    const completedAt = new Date();
    await recordPipelineRun(db, {
      tenantId,
      pipelineId,
      pipelineVersionId: versionId,
      sourceId,
      externalId: ref.externalId,
      documentId: null,
      status: 'failed',
      errorClass: classifyPipelineError(error),
      errorMessage: formatPipelineError(error),
      parser: null,
      chunkCount: 0,
      tokenCount: 0,
      durationMs: completedAt.getTime() - startedAt.getTime(),
      startedAt,
      completedAt,
    }).catch(() => undefined);
    throw error;
  }
}
