import { API_VERSION, appVersion, createLogger, type Logger, PLATFORM_NAME } from '@map/core';

export type WorkerOptions = {
  version?: string;
  heartbeatMs?: number;
  logger?: Logger;
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/**
 * Worker-Baseline (H5.1): eigener Prozess mit Health-Endpunkt und Heartbeat.
 * Der Consumer für die Postgres-Job-Queue (Sync, Parsing, Embedding, Evaluation)
 * wird in H5.3 implementiert.
 */
export function createWorker(options: WorkerOptions = {}) {
  const version = options.version ?? appVersion();
  const heartbeatMs = options.heartbeatMs ?? 30_000;
  const logger = options.logger ?? createLogger('worker');
  let timer: ReturnType<typeof setInterval> | null = null;
  let started = false;

  return {
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      if (request.method !== 'GET') {
        return json(405, {
          type: 'https://errors.modular-ai-platform.eu/method_not_allowed',
          title: 'Method Not Allowed',
          status: 405,
          detail: 'Worker exposes health endpoints only.',
          trace_id: 'worker',
        });
      }
      if (url.pathname === '/healthz') {
        return json(200, { status: 'ok', service: 'worker', version });
      }
      if (url.pathname === '/readyz') {
        return json(200, {
          status: 'ready',
          service: 'worker',
          checks: { process: 'ok', queue_consumer: 'skipped' },
          detail: 'Queue consumer follows in H5.3.',
        });
      }
      return json(404, {
        type: 'https://errors.modular-ai-platform.eu/not_found',
        title: 'Not Found',
        status: 404,
        detail: `Route ${request.method} ${url.pathname} does not exist`,
        trace_id: 'worker',
      });
    },

    start(): void {
      if (started) return;
      started = true;
      logger.info('Worker baseline started', {
        platform: PLATFORM_NAME,
        apiVersion: API_VERSION,
        version,
        heartbeatMs,
        queueConsumer: 'planned for H5.3',
      });
      timer = setInterval(() => {
        logger.debug('Worker heartbeat', { heartbeatMs });
      }, heartbeatMs);
    },

    stop(): void {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
      started = false;
      logger.info('Worker stopped');
    },

    isStarted(): boolean {
      return started;
    },
  };
}
