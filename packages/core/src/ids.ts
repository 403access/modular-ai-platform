const PREFIX_PATTERN = /^[a-z][a-z0-9_]{0,15}$/;

/**
 * Erzeugt eine menschenlesbare, präfixierte ID (z. B. `doc_...`).
 * Die Präfixe folgen der Konvention aus dem Datenmodell (H4.6).
 */
export function newId(prefix: string): string {
  if (!PREFIX_PATTERN.test(prefix)) {
    throw new Error(`Invalid id prefix: ${prefix}`);
  }
  return `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;
}

/** Erzeugt eine 32-stellige Hex-Trace-ID (W3C-traceparent-kompatibel). */
export function newTraceId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Deterministische, URL-taugliche ID für Fixtures und Tests. */
export function prefixed(prefix: string, value: string): string {
  if (!PREFIX_PATTERN.test(prefix)) {
    throw new Error(`Invalid id prefix: ${prefix}`);
  }
  return `${prefix}_${value}`;
}
