export type HttpFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type RetryOptions = {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

/**
 * Führt einen HTTP-Aufruf mit Backoff bei 429/502/503/504 aus und respektiert `Retry-After`.
 * Wird von Web- und M365-Konnektoren genutzt; Secrets werden nie geloggt.
 */
export async function fetchWithRetry(
  fetchImpl: HttpFetch,
  input: string | URL | Request,
  init: RequestInit = {},
  options: RetryOptions = {},
): Promise<Response> {
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const maxDelayMs = options.maxDelayMs ?? 10_000;
  const sleep =
    options.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await fetchImpl(input, init);
      if (![429, 502, 503, 504].includes(response.status) || attempt === maxRetries) {
        return response;
      }
      const retryAfter = response.headers.get('retry-after');
      const retryAfterSeconds = retryAfter === null ? Number.NaN : Number(retryAfter);
      const delayMs = Number.isFinite(retryAfterSeconds)
        ? Math.min(Math.max(retryAfterSeconds * 1000, 0), maxDelayMs)
        : Math.min(baseDelayMs * 2 ** attempt, maxDelayMs);
      await sleep(delayMs);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) {
        throw error;
      }
      await sleep(Math.min(baseDelayMs * 2 ** attempt, maxDelayMs));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('HTTP request failed after retries');
}

/** Parst eine Retry-After-Angabe (Sekunden oder HTTP-Datum) in Millisekunden. */
export function parseRetryAfterMs(value: string | null, fallbackMs: number): number {
  if (value === null) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    return Math.max(0, date - Date.now());
  }
  return fallbackMs;
}
