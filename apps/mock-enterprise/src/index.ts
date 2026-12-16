import { appVersion, createLogger, envPort, envString } from '@map/core';
import { createMockEnterpriseApp } from './app';

const port = envPort('MOCK_ENTERPRISE_PORT', 8091);
const app = createMockEnterpriseApp({ version: appVersion() });
const logger = createLogger('mock-enterprise');

const server = Bun.serve({
  port,
  hostname: envString('HOST', '0.0.0.0'),
  fetch: app.fetch,
});
logger.info('Mock enterprise connector server listening', {
  port: server.port,
  version: appVersion(),
});

process.on('SIGTERM', () => {
  void server.stop();
  process.exit(0);
});
