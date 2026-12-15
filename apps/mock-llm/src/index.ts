import { appVersion, createLogger, envPort, envString } from '@map/core';
import { createMockLlmApp } from './app';

const port = envPort('MOCK_LLM_PORT', 8090);
const dimension = envPort('MOCK_EMBEDDING_DIM', 1024);
if (dimension < 8 || dimension > 8192) {
  console.error('MOCK_EMBEDDING_DIM must be between 8 and 8192');
  process.exit(1);
}
const app = createMockLlmApp({ version: appVersion(), embeddingDimension: dimension });
const logger = createLogger('mock-llm');

const server = Bun.serve({
  port,
  hostname: envString('HOST', '0.0.0.0'),
  fetch: app.fetch,
});

logger.info('Mock LLM listening', {
  port: server.port,
  embeddingDimension: dimension,
  version: appVersion(),
  notice: 'Deterministic development mock – not an AI model',
});
