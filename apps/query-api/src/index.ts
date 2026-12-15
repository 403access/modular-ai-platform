import { appVersion, createLogger, envPort, envString } from '@map/core';
import { createQueryApp } from './app';

const port = envPort('QUERY_API_PORT', 8002);
const app = createQueryApp({ version: appVersion() });
const logger = createLogger('query-api');

const server = Bun.serve({
  port,
  hostname: envString('HOST', '0.0.0.0'),
  fetch: app.fetch,
});

logger.info('Query API listening', { port: server.port, version: appVersion() });

function shutdown(signal: string): void {
  logger.info('Shutting down query-api', { signal });
  void server.stop();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
