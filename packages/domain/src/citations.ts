export type ContextChunk = {
  readonly index: number;
  readonly chunkId: string;
  readonly documentId: string;
  readonly title?: string;
  readonly pageFrom?: number;
  readonly pageTo?: number;
  readonly sectionPath?: string;
};

export type CitationDraft = {
  readonly index: number;
  readonly chunkId: string;
  readonly documentId: string;
  readonly title?: string;
  readonly pageFrom?: number;
  readonly pageTo?: number;
  readonly sectionPath?: string;
};

export type CitationValidation = {
  readonly valid: boolean;
  readonly markers: readonly number[];
  readonly invalidMarkers: readonly number[];
  readonly citations: readonly CitationDraft[];
  readonly reason?:
    | 'empty_answer'
    | 'no_citations'
    | 'invalid_marker'
    | 'unknown_chunk'
    | 'duplicate_context_index';
};

const MARKER_PATTERN = /\[(\d{1,3})\]/g;

/**
 * Extrahiert eindeutige `[n]`-Marker in aufsteigender Reihenfolge.
 * Negative oder nicht-numerische Marker werden ignoriert (und damit als fehlend behandelt).
 */
export function extractCitationMarkers(answer: string): number[] {
  const markers = new Set<number>();
  for (const match of answer.matchAll(MARKER_PATTERN)) {
    const raw = match[1];
    if (raw === undefined) continue;
    const value = Number.parseInt(raw, 10);
    if (Number.isInteger(value) && value > 0) {
      markers.add(value);
    }
  }
  return [...markers].sort((a, b) => a - b);
}

/**
 * Validiert, dass jede Zitat-Markierung auf einen tatsächlich übergebenen Kontext-Chunk zeigt.
 * Generierte Antworten ohne gültige Zitate gelten als ungültig (Citation-first, ADR-012).
 */
export function validateCitations(
  answer: string,
  contextChunks: readonly ContextChunk[],
): CitationValidation {
  if (answer.trim() === '') {
    return { valid: false, markers: [], invalidMarkers: [], citations: [], reason: 'empty_answer' };
  }

  const byIndex = new Map<number, ContextChunk>();
  for (const chunk of contextChunks) {
    if (chunk.index < 1 || byIndex.has(chunk.index)) {
      return {
        valid: false,
        markers: [],
        invalidMarkers: [],
        citations: [],
        reason: 'duplicate_context_index',
      };
    }
    byIndex.set(chunk.index, chunk);
  }

  const markers = extractCitationMarkers(answer);
  if (markers.length === 0) {
    return { valid: false, markers, invalidMarkers: [], citations: [], reason: 'no_citations' };
  }

  const invalidMarkers: number[] = [];
  const citations: CitationDraft[] = [];
  for (const marker of markers) {
    const chunk = byIndex.get(marker);
    if (chunk === undefined) {
      invalidMarkers.push(marker);
      continue;
    }
    citations.push({
      index: chunk.index,
      chunkId: chunk.chunkId,
      documentId: chunk.documentId,
      ...(chunk.title === undefined ? {} : { title: chunk.title }),
      ...(chunk.pageFrom === undefined ? {} : { pageFrom: chunk.pageFrom }),
      ...(chunk.pageTo === undefined ? {} : { pageTo: chunk.pageTo }),
      ...(chunk.sectionPath === undefined ? {} : { sectionPath: chunk.sectionPath }),
    });
  }

  if (invalidMarkers.length > 0) {
    return {
      valid: false,
      markers,
      invalidMarkers,
      citations,
      reason: 'invalid_marker',
    };
  }

  return { valid: true, markers, invalidMarkers, citations };
}
