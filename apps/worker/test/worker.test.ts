import { describe, expect, test } from 'bun:test';
import { createWorker } from '../src/worker';

const silentLogger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
  child() {
    return silentLogger;
  },
};

describe('worker baseline', () => {
  test('health and readiness endpoints respond', async () => {
    const worker = createWorker({ version: '0.1.0', logger: silentLogger });
    const health = await worker.fetch(new Request('http://worker.local/healthz'));
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok', service: 'worker', version: '0.1.0' });

    const ready = await worker.fetch(new Request('http://worker.local/readyz'));
    expect(ready.status).toBe(200);
    expect(await ready.json()).toMatchObject({ status: 'ready' });
  });

  test('start/stop toggles lifecycle once and unknown routes return problem details', async () => {
    const worker = createWorker({ heartbeatMs: 60_000, logger: silentLogger });
    expect(worker.isStarted()).toBe(false);
    worker.start();
    worker.start();
    expect(worker.isStarted()).toBe(true);
    worker.stop();
    expect(worker.isStarted()).toBe(false);

    const missing = await worker.fetch(new Request('http://worker.local/nope'));
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ status: 404 });

    const post = await worker.fetch(new Request('http://worker.local/healthz', { method: 'POST' }));
    expect(post.status).toBe(405);
  });
});
