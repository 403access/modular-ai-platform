import { API_VERSION, appVersion, createLogger, type Logger, PLATFORM_NAME } from '@map/core';

export type WorkerOptions = {
  version?: string;
  heartbeatMs?: number;
  pollIntervalMs?: number;
  jobRunner?: () => Promise<boolean>;
  logger?: Logger;
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/**
 * Worker-Prozess (H5.3): Health-Endpunkt + Queue-Consumer-Loop.
 * Der JobRunner wird vom Einstiegspunkt injiziert (Drizzle-Queue + Pipeline-Processor).
 */
export function createWorker(options: WorkerOptions = {}) {
  const version = options.version ?? appVersion();
  const heartbeatMs = options.heartbeatMs ?? 30_000;
  const pollIntervalMs = options.pollIntervalMs ?? 500;
  const logger = options.logger ?? createLogger('worker');
  const jobRunner = options.jobRunner;
  let idleTimer: ReturnType<typeof setInterval> | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let polling = false;
  let started = false;
  let lastPollAt: string | null = null;
  let lastProcessedAt: string | null = null;
  let processedJobs = 0;

  async function poll(): Promise<void> {
    if (polling || jobRunner === undefined) return;
    polling = true;
    try {
      const worked = await jobRunner();
      lastPollAt = new Date().toISOString();
      if (worked) {
        processedJobs += 1;
        lastProcessedAt = lastPollAt;
      }
    } catch (error) {
      logger.error('Worker poll failed', {
        error:
          error instanceof Error ? { name: error.name, message: error.message } : String(error),
      });
    } finally {
      polling = false;
    }
  }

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
          checks: { process: 'ok', queue_consumer: jobRunner === undefined ? 'skipped' : 'ok' },
          queue: { processedJobs, lastPollAt, lastProcessedAt },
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
      logger.info('Worker started', {
        platform: PLATFORM_NAME,
        apiVersion: API_VERSION,
        version,
        pollIntervalMs,
        queueConsumer: jobRunner === undefined ? 'disabled' : 'enabled',
      });
      idleTimer = setInterval(() => {
        logger.debug('Worker heartbeat', { processedJobs });
      }, heartbeatMs);
      if (jobRunner !== undefined) {
        pollTimer = setInterval(() => void poll(), pollIntervalMs);
        void poll();
      }
    },

    stop(): void {
      if (idleTimer !== null) clearInterval(idleTimer);
      if (pollTimer !== null) clearInterval(pollTimer);
      idleTimer = null;
      pollTimer = null;
      started = false;
      logger.info('Worker stopped', { processedJobs });
    },

    isStarted(): boolean {
      return started;
    },

    stats() {
      return { processedJobs, lastPollAt, lastProcessedAt };
    },
  };
}
