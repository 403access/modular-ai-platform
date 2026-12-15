import { appVersion, createLogger, envPort, envString } from '@map/core';
import { createControlApp } from './app';

const port = envPort('CONTROL_API_PORT', 8001);
const app = createControlApp({ version: appVersion() });
const logger = createLogger('control-api');

const server = Bun.serve({
  port,
  hostname: envString('HOST', '0.0.0.0'),
  fetch: app.fetch,
});

logger.info('Control API listening', { port: server.port, version: appVersion() });

function shutdown(signal: string): void {
  logger.info('Shutting down control-api', { signal });
  void server.stop();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
