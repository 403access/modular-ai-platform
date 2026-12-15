import { appVersion, createLogger, envPort, envString } from '@map/core';
import { createWorker } from './worker';

const port = envPort('WORKER_HEALTH_PORT', 8003);
const heartbeatMs = envPort('WORKER_HEARTBEAT_MS', 30_000);
const logger = createLogger('worker');
const worker = createWorker({ version: appVersion(), heartbeatMs, logger });
worker.start();

const server = Bun.serve({
  port,
  hostname: envString('HOST', '0.0.0.0'),
  fetch: worker.fetch,
});

logger.info('Worker health server listening', { port: server.port, version: appVersion() });

function shutdown(signal: string): void {
  logger.info('Shutting down worker', { signal });
  worker.stop();
  void server.stop();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
