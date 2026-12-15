import { createDocuWareConnector } from '@map/connector-docuware';
import { createExchangeConnector } from '@map/connector-exchange';
import { createM365Connector } from '@map/connector-m365';
import { createNfsConnector } from '@map/connector-nfs';
import { createS3Connector } from '@map/connector-s3';
import { ConnectorRegistry } from '@map/connector-sdk';
import { createSmbConnector } from '@map/connector-smb';
import { createWebConnector } from '@map/connector-web';
import { createWebDavConnector } from '@map/connector-webdav';
import { appVersion, createLogger, envPort, envString } from '@map/core';
import {
  claimNextJob,
  completeJob,
  createDb,
  failJob,
  heartbeatJob,
  requeueStaleJobs,
} from '@map/db';
import { createGatewayClient } from '@map/gateway-client';
import { createCachedEmbedder, formatPipelineError, isPermanentPipelineError } from '@map/pipeline';
import { createRedisEmbeddingCache } from './embed-cache';
import { processJob } from './processor';
import { createWorker } from './worker';

const port = envPort('WORKER_HEALTH_PORT', 8003);
const pollIntervalMs = envPort('WORKER_POLL_MS', 500);
const heartbeatMs = envPort('WORKER_HEARTBEAT_MS', 30_000);
const visibilityTimeoutMs = envPort('WORKER_VISIBILITY_TIMEOUT_MS', 60_000);
const retryBaseDelayMs = envPort('WORKER_RETRY_BASE_MS', 500);
const workerId = envString('INGESTION_WORKER_ID', `worker-${process.pid}`);
const embeddingModelId = envString('EMBEDDING_MODEL_ID', 'mock-embed');
const gatewayUrl = envString('AI_GATEWAY_URL', 'http://localhost:4000');
const gatewayKey = envString('AI_GATEWAY_API_KEY', 'sk-map-dev');
const redisUrl = envString('REDIS_URL', 'redis://localhost:6379');
const embeddingCacheTtlSeconds = envPort('EMBEDDING_CACHE_TTL_SECONDS', 604800);
const logger = createLogger('worker');

const edition = envString('MAP_EDITION', 'community') === 'enterprise' ? 'enterprise' : 'community';
const registry = new ConnectorRegistry();
registry.register(createSmbConnector());
registry.register(createWebConnector());
registry.register(createS3Connector());
registry.register(createM365Connector());
registry.register(createWebDavConnector());
registry.register(createNfsConnector());
if (edition === 'enterprise') {
  registry.register(createDocuWareConnector());
  registry.register(createExchangeConnector());
}

const { db, close } = createDb();
const gateway = createGatewayClient({
  baseUrl: gatewayUrl,
  apiKey: gatewayKey,
  defaultEmbeddingModel: embeddingModelId,
});
const rawEmbedder = {
  async embed(input: { input: string[]; model?: string }) {
    const result = await gateway.embed(input);
    return { embeddings: result.embeddings };
  },
};
const embeddingCache = createRedisEmbeddingCache(redisUrl);
const embedder = createCachedEmbedder(rawEmbedder, embeddingCache, {
  model: embeddingModelId,
  ttlSeconds: embeddingCacheTtlSeconds,
});
const queues = ['ingest', 'evaluation', 'maintenance'] as const;
let staleSweepCounter = 0;

async function jobRunner(): Promise<boolean> {
  staleSweepCounter += 1;
  if (staleSweepCounter % 20 === 0) {
    await requeueStaleJobs(db, visibilityTimeoutMs);
  }
  const job = await claimNextJob(db, workerId, queues);
  if (job === null) return false;
  const log = logger.child({ jobId: job.id, jobType: job.jobType, attempts: job.attempts });
  const heartbeat = setInterval(() => {
    void heartbeatJob(db, job.id, workerId).catch(() => undefined);
  }, 10_000);
  try {
    const result = await processJob(db, job, {
      connectorRegistry: registry,
      embedder,
      embeddingModelId,
      logger: log,
    });
    await completeJob(db, job.id, workerId);
    logger.info('Job completed', {
      jobId: job.id,
      jobType: job.jobType,
      status: result.status,
      documentId: result.documentId,
      version: result.version,
      chunkCount: result.chunkCount,
      removedChunks: result.removedChunks,
    });
  } catch (error) {
    const formatted = formatPipelineError(error);
    const delay = retryBaseDelayMs * 2 ** Math.max(0, job.attempts - 1);
    const permanent = isPermanentPipelineError(error);
    const failed = await failJob(db, job.id, workerId, formatted, delay, permanent);
    logger.error('Job failed', {
      jobId: job.id,
      jobType: job.jobType,
      attempts: failed?.attempts,
      status: failed?.status,
      permanent,
      error: formatted,
    });
  } finally {
    clearInterval(heartbeat);
  }
  return true;
}

const worker = createWorker({
  version: appVersion(),
  heartbeatMs,
  pollIntervalMs,
  jobRunner,
  logger,
});
worker.start();

const server = Bun.serve({
  port,
  hostname: envString('HOST', '0.0.0.0'),
  fetch: worker.fetch,
});

logger.info('Worker health server listening', {
  port: server.port,
  version: appVersion(),
  workerId,
  queues,
  gatewayUrl,
  embeddingModelId,
});

function shutdown(signal: string): void {
  logger.info('Shutting down worker', { signal });
  worker.stop();
  void server.stop();
  void embeddingCache
    .close()
    .catch(() => undefined)
    .then(() => close())
    .finally(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
