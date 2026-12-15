import { createHash } from 'node:crypto';
import type { PipelineSpec } from '@map/domain';
import { parseHTML } from 'linkedom';
import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import * as XLSX from 'xlsx';

export type BlockType = 'heading' | 'paragraph' | 'table' | 'list';
export type DocumentBlock = { type: BlockType; text: string; level?: number };
export type DocumentPage = { number: number; blocks: DocumentBlock[] };
export type NormalizedDocument = {
  pages: DocumentPage[];
  metadata: {
    title?: string;
    language?: string;
    docType?: string;
    dates?: string[];
    [key: string]: unknown;
  };
  warnings: string[];
  parser: { name: string; version: string };
};

export type IngestionInput = {
  tenantId: string;
  sourceId: string;
  externalId: string;
  canonicalUri: string;
  title: string;
  mimeType: string;
  sourceModifiedAt: string;
  content: Uint8Array;
  metadata?: Record<string, unknown>;
};

export type ChunkDraft = {
  chunkId: string;
  ordinal: number;
  text: string;
  tokenCount: number;
  pageFrom: number;
  pageTo: number;
  sectionPath: string | null;
  metadata: Record<string, unknown>;
};

export type EmbeddedChunk = ChunkDraft & {
  embedding: number[];
  embeddingModelId: string;
};

export type EmbeddingGateway = {
  embed(input: {
    input: string[];
    model?: string;
  }): Promise<{ embeddings: number[][]; modelId?: string }>;
};

export type PipelineDeps = {
  embedder?: EmbeddingGateway;
  embeddingModelId?: string;
  pipelineVersionId?: string;
  spec?: PipelineSpec;
  chunkerVersion?: string;
  now?: () => Date;
};

export type PipelineResult = {
  document: NormalizedDocument;
  chunks: EmbeddedChunk[];
  pipelineVersionId: string;
  contentHash: string;
};

export class ParserError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ParserError';
    this.code = code;
  }
}

export const DEFAULT_PIPELINE_SPEC: PipelineSpec = {
  apiVersion: 'map/v1',
  kind: 'Pipeline',
  metadata: { name: 'default-ingestion', description: 'Standard-Pipeline H5.3' },
  spec: {
    source_ref: 'any',
    index_profile_ref: 'baseline-pg',
    acl_policy: { mode: 'inherit', fail_closed: true },
    nodes: [
      { id: 'parse', type: 'parser', needs: [], config: { engine: 'auto', preserve_tables: true } },
      {
        id: 'enrich',
        type: 'metadata_enricher',
        needs: ['parse'],
        config: { language_detection: true },
      },
      {
        id: 'chunk',
        type: 'chunker',
        needs: ['enrich'],
        config: {
          strategy: 'structure_recursive',
          max_tokens: 600,
          overlap_tokens: 80,
          keep_tables_whole: true,
        },
      },
      {
        id: 'embed',
        type: 'embedder',
        needs: ['chunk'],
        config: { model_ref: 'mock-embed', batch_size: 32, cache: true },
      },
      { id: 'index', type: 'index_writer', needs: ['embed'], config: {} },
    ],
    retry_policy: { max_attempts: 3, backoff: 'exponential' },
  },
};

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder('utf-8').decode(bytes);
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n+/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part.length > 0);
}

function parseHtml(bytes: Uint8Array): {
  pages: DocumentPage[];
  title?: string;
  warnings: string[];
} {
  const { document } = parseHTML(decodeUtf8(bytes));
  for (const element of document.querySelectorAll('script, style, noscript, template')) {
    element.remove();
  }
  const title = document.querySelector('title')?.textContent?.trim() || undefined;
  const htmlLang = document.documentElement?.getAttribute('lang')?.slice(0, 2).toLowerCase();
  const language =
    htmlLang === 'de' || htmlLang === 'en' || htmlLang === 'fr' ? htmlLang : undefined;
  const blocks: DocumentBlock[] = [];
  const candidates = document.querySelectorAll(
    'h1, h2, h3, h4, h5, h6, p, li, table, pre, blockquote',
  );
  for (const element of candidates) {
    const tag = element.tagName.toLowerCase();
    if (tag === 'table') {
      const rows = [...element.querySelectorAll('tr')].map((row) =>
        [...row.querySelectorAll('th, td')]
          .map((cell) => (cell.textContent ?? '').replace(/\s+/g, ' ').trim())
          .join(' | '),
      );
      const text = rows.filter((row) => row !== '').join('\n');
      if (text !== '') blocks.push({ type: 'table', text });
      continue;
    }
    const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text === '') continue;
    if (tag.startsWith('h')) blocks.push({ type: 'heading', text, level: Number(tag.slice(1)) });
    else if (tag === 'li') blocks.push({ type: 'list', text });
    else blocks.push({ type: 'paragraph', text });
  }
  if (blocks.length === 0) {
    const text = (document.documentElement?.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text !== '') blocks.push({ type: 'paragraph', text });
  }
  return {
    pages: [{ number: 1, blocks }],
    ...(title === undefined ? {} : { title }),
    ...(language === undefined ? {} : { language }),
    warnings: [],
  };
}

function parseText(bytes: Uint8Array): { pages: DocumentPage[]; warnings: string[] } {
  const blocks: DocumentBlock[] = [];
  for (const line of decodeUtf8(bytes).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === '') continue;
    if (trimmed.startsWith('#')) {
      const level = Math.min(6, trimmed.match(/^#+/)?.[0].length ?? 1);
      blocks.push({ type: 'heading', text: trimmed.replace(/^#+\s*/, ''), level });
    } else {
      blocks.push({ type: 'paragraph', text: trimmed });
    }
  }
  return { pages: [{ number: 1, blocks }], warnings: [] };
}

function parseCsv(bytes: Uint8Array): { pages: DocumentPage[]; warnings: string[] } {
  const rows = decodeUtf8(bytes)
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter((row) => row !== '')
    .map((row) =>
      row
        .split(/[;,]/)
        .map((cell) => cell.trim())
        .join(' | '),
    );
  return {
    pages: [
      { number: 1, blocks: rows.length === 0 ? [] : [{ type: 'table', text: rows.join('\n') }] },
    ],
    warnings: [],
  };
}

async function parsePdf(bytes: Uint8Array): Promise<{ pages: DocumentPage[]; warnings: string[] }> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const result = await extractText(pdf, { mergePages: false });
    const pageTexts = Array.isArray(result.text) ? result.text : [result.text];
    const pages: DocumentPage[] = pageTexts.map((text, index) => ({
      number: index + 1,
      blocks: splitParagraphs(text).map((part) => ({ type: 'paragraph' as const, text: part })),
    }));
    const warnings = pages.some((page) => page.blocks.length === 0)
      ? ['pdf_page_without_text_layer']
      : [];
    return { pages, warnings };
  } catch (error) {
    throw new ParserError(
      'pdf_parse_failed',
      `PDF could not be parsed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

async function parseDocx(
  bytes: Uint8Array,
): Promise<{ pages: DocumentPage[]; warnings: string[] }> {
  try {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    const blocks = splitParagraphs(result.value).map((part) => ({
      type: 'paragraph' as const,
      text: part,
    }));
    return {
      pages: [{ number: 1, blocks }],
      warnings: result.messages.map((message) => `docx:${message.type}`),
    };
  } catch (error) {
    throw new ParserError(
      'docx_parse_failed',
      `DOCX could not be parsed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function parseXlsx(bytes: Uint8Array): { pages: DocumentPage[]; warnings: string[] } {
  try {
    const workbook = XLSX.read(bytes, { type: 'array' });
    const pages: DocumentPage[] = workbook.SheetNames.map((name, index) => {
      const sheet = workbook.Sheets[name];
      const csv = sheet === undefined ? '' : XLSX.utils.sheet_to_csv(sheet).trim();
      return {
        number: index + 1,
        blocks:
          csv === ''
            ? []
            : [
                { type: 'heading' as const, text: name },
                { type: 'table' as const, text: csv },
              ],
      };
    });
    return { pages, warnings: [] };
  } catch (error) {
    throw new ParserError(
      'xlsx_parse_failed',
      `XLSX could not be parsed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function parseDocument(input: IngestionInput): Promise<NormalizedDocument> {
  const mime = input.mimeType.toLowerCase();
  const extension = input.title.toLowerCase().split('.').pop() ?? '';
  let parsed: { pages: DocumentPage[]; title?: string; language?: string; warnings: string[] };
  let parser = 'text';

  if (
    mime.includes('html') ||
    mime.includes('xhtml') ||
    extension === 'html' ||
    extension === 'htm'
  ) {
    parsed = parseHtml(input.content);
    parser = 'linkedom-html';
  } else if (mime === 'application/pdf' || extension === 'pdf') {
    parsed = await parsePdf(input.content);
    parser = 'unpdf';
  } else if (mime.includes('wordprocessingml') || extension === 'docx') {
    parsed = await parseDocx(input.content);
    parser = 'mammoth-docx';
  } else if (mime.includes('spreadsheetml') || extension === 'xlsx') {
    parsed = parseXlsx(input.content);
    parser = 'xlsx';
  } else if (mime === 'text/csv' || extension === 'csv') {
    parsed = parseCsv(input.content);
    parser = 'csv';
  } else {
    parsed = parseText(input.content);
    parser = 'plain-text';
  }

  if (parsed.pages.every((page) => page.blocks.every((block) => block.text.trim() === ''))) {
    throw new ParserError('empty_document', 'Document contains no extractable text');
  }
  return {
    pages: parsed.pages,
    metadata: {
      title: parsed.title ?? input.title,
      ...(parsed.language === undefined ? {} : { languageHint: parsed.language }),
      ...(input.metadata ?? {}),
    },
    warnings: parsed.warnings,
    parser: { name: parser, version: 'h5.3' },
  };
}

const STOPWORDS: Record<string, readonly string[]> = {
  de: [
    'der',
    'die',
    'das',
    'und',
    'ist',
    'nicht',
    'mit',
    'für',
    'auf',
    'von',
    'den',
    'dem',
    'des',
    'sich',
    'werden',
    'wird',
    'eine',
    'einer',
    'im',
  ],
  en: [
    'the',
    'and',
    'of',
    'to',
    'in',
    'is',
    'for',
    'with',
    'that',
    'on',
    'are',
    'be',
    'this',
    'from',
    'by',
    'an',
    'as',
    'at',
  ],
  fr: [
    'le',
    'la',
    'les',
    'de',
    'des',
    'et',
    'est',
    'pour',
    'dans',
    'une',
    'un',
    'du',
    'que',
    'qui',
    'sur',
    'pas',
    'au',
    'aux',
  ],
};

export function detectLanguage(text: string): 'de' | 'en' | 'fr' | 'unknown' {
  const tokens = text
    .toLowerCase()
    .split(/[^a-zà-ÿ]+/)
    .filter((token) => token.length > 0);
  if (tokens.length === 0) return 'unknown';
  const scores = Object.entries(STOPWORDS).map(([language, words]) => {
    const set = new Set(words);
    return [language, tokens.reduce((sum, token) => sum + (set.has(token) ? 1 : 0), 0)] as const;
  });
  scores.sort((a, b) => b[1] - a[1]);
  const [best, score] = scores[0] ?? ['unknown', 0];
  return score >= 2 ? (best as 'de' | 'en' | 'fr') : 'unknown';
}

export function extractDates(text: string): string[] {
  const dates = new Set<string>();
  for (const match of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    dates.add(match[0]);
  }
  for (const match of text.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g)) {
    const day = (match[1] ?? '').padStart(2, '0');
    const month = (match[2] ?? '').padStart(2, '0');
    dates.add(`${match[3]}-${month}-${day}`);
  }
  return [...dates].sort();
}

export function detectDocType(title: string, text: string): string {
  const titleLower = title.toLowerCase();
  if (/rahmenvertrag|vertrag|contract|vereinbarung/.test(titleLower)) return 'contract';
  if (/rechnung|invoice|beleg/.test(titleLower)) return 'invoice';
  if (/notiz|vermerk|memo|note/.test(titleLower)) return 'note';
  const haystack = `${title} ${text}`.toLowerCase();
  if (/rechnung|invoice|beleg/.test(haystack)) return 'invoice';
  if (/rahmenvertrag|vertrag|contract|vereinbarung/.test(haystack)) return 'contract';
  if (/notiz|vermerk|memo|note/.test(haystack)) return 'note';
  if (/ausschreibung|bekanntmachung|tender/.test(haystack)) return 'tender';
  return 'document';
}

export function enrichNormalizedDocument(doc: NormalizedDocument): NormalizedDocument {
  const fullText = doc.pages.flatMap((page) => page.blocks.map((block) => block.text)).join('\n');
  return {
    ...doc,
    metadata: {
      ...doc.metadata,
      language: (() => {
        const detected = detectLanguage(fullText);
        if (detected !== 'unknown') return detected;
        const hint = doc.metadata.languageHint;
        return hint === 'de' || hint === 'en' || hint === 'fr' ? hint : detected;
      })(),
      docType: detectDocType(String(doc.metadata.title ?? ''), fullText),
      dates: extractDates(fullText),
    },
  };
}

export function estimateTokens(text: string): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0).length;
  return Math.max(1, Math.ceil(words * 1.3));
}

export type ChunkOptions = { maxTokens: number; overlapTokens: number; chunkerVersion: string };

function splitToFit(text: string, maxTokens: number, overlapTokens: number): string[] {
  const sentences = text
    .match(/[^.!?]+[.!?]?/g)
    ?.map((part) => part.trim())
    .filter((part) => part !== '') ?? [text];
  const parts: string[] = [];
  let current: string[] = [];
  let currentTokens = 0;
  for (const sentence of sentences) {
    const sentenceTokens = estimateTokens(sentence);
    if (sentenceTokens > maxTokens) {
      // Überlange "Sätze" (z.B. Tabellenzeilen) hart an Wortgrenzen teilen.
      const words = sentence.split(/\s+/);
      let slice: string[] = [];
      for (const word of words) {
        slice.push(word);
        if (estimateTokens(slice.join(' ')) >= maxTokens) {
          parts.push(slice.join(' '));
          slice =
            overlapTokens > 0 ? slice.slice(-Math.max(1, Math.floor(slice.length * 0.15))) : [];
        }
      }
      if (slice.length > 0) parts.push(slice.join(' '));
      continue;
    }
    if (currentTokens + sentenceTokens > maxTokens && current.length > 0) {
      parts.push(current.join(' '));
      const overlap: string[] = [];
      let overlapCount = 0;
      for (let index = current.length - 1; index >= 0; index -= 1) {
        const candidate = current[index];
        if (candidate === undefined) continue;
        overlap.unshift(candidate);
        overlapCount += estimateTokens(candidate);
        if (overlapCount >= overlapTokens) break;
      }
      current = overlap;
      currentTokens = estimateTokens(current.join(' '));
    }
    current.push(sentence);
    currentTokens += sentenceTokens;
  }
  if (current.length > 0) parts.push(current.join(' '));
  return parts.filter((part) => part.trim() !== '');
}

export function chunkDocument(
  input: Pick<IngestionInput, 'tenantId' | 'sourceId' | 'externalId'> & { contentHash: string },
  doc: NormalizedDocument,
  options: ChunkOptions,
): ChunkDraft[] {
  const chunks: ChunkDraft[] = [];
  let ordinal = 0;
  let sectionPath: string | null = null;
  let current: {
    pageFrom: number;
    pageTo: number;
    texts: string[];
    section: string | null;
  } | null = null;
  const title = String(doc.metadata.title ?? input.externalId);

  const flush = (): void => {
    if (current === null) return;
    const text = current.texts.join('\n').trim();
    if (text === '') {
      current = null;
      return;
    }
    const chunkId = createHash('sha256')
      .update(
        [
          input.tenantId,
          input.sourceId,
          input.externalId,
          input.contentHash,
          options.chunkerVersion,
          String(ordinal),
        ].join('|'),
      )
      .digest('hex')
      .slice(0, 32);
    chunks.push({
      chunkId: `chk_${chunkId}`,
      ordinal,
      text,
      tokenCount: estimateTokens(text),
      pageFrom: current.pageFrom,
      pageTo: current.pageTo,
      sectionPath: current.section,
      metadata: {
        title,
        docType: doc.metadata.docType,
        language: doc.metadata.language,
        sourceModifiedAt: doc.metadata.sourceModifiedAt,
      },
    });
    ordinal += 1;
    current = null;
  };

  const append = (page: number, section: string | null, text: string): void => {
    const pieces = splitToFit(text, options.maxTokens, options.overlapTokens);
    for (const piece of pieces) {
      if (current === null) current = { pageFrom: page, pageTo: page, texts: [piece], section };
      else {
        current.pageTo = page;
        current.texts.push(piece);
      }
      if (estimateTokens(current.texts.join('\n')) >= options.maxTokens) flush();
    }
  };

  for (const page of doc.pages) {
    if (current !== null && current.pageTo !== page.number) flush();
    for (const block of page.blocks) {
      if (block.type === 'heading') {
        flush();
        sectionPath = block.text.trim();
        current = {
          pageFrom: page.number,
          pageTo: page.number,
          texts: [block.text.trim()],
          section: sectionPath,
        };
        continue;
      }
      if (block.type === 'table') {
        flush();
        current = {
          pageFrom: page.number,
          pageTo: page.number,
          texts: [block.text],
          section: sectionPath,
        };
        if (estimateTokens(block.text) > options.maxTokens * 2) {
          // Sehr große Tabellen als eigene Chunks an Wortgrenzen teilen.
          current = null;
          append(page.number, sectionPath, block.text);
          flush();
        } else {
          flush();
        }
        continue;
      }
      append(page.number, sectionPath, block.text);
    }
  }
  flush();
  return chunks;
}

export type ResolvedPipelineSettings = {
  maxTokens: number;
  overlapTokens: number;
  chunkerVersion: string;
  batchSize: number;
  embeddingModel: string;
  pipelineVersionId: string;
};

export function resolvePipelineSettings(
  spec: PipelineSpec,
  deps: PipelineDeps = {},
): ResolvedPipelineSettings {
  const chunkCfg = spec.spec.nodes.find((node) => node.type === 'chunker')?.config ?? {};
  const embedCfg = spec.spec.nodes.find((node) => node.type === 'embedder')?.config ?? {};
  const maxTokens = typeof chunkCfg.max_tokens === 'number' ? chunkCfg.max_tokens : 600;
  const overlapTokens = typeof chunkCfg.overlap_tokens === 'number' ? chunkCfg.overlap_tokens : 80;
  const batchSize = typeof embedCfg.batch_size === 'number' ? embedCfg.batch_size : 32;
  const embeddingModel =
    deps.embeddingModelId ??
    (typeof embedCfg.model_ref === 'string' ? embedCfg.model_ref : 'mock-embed');
  return {
    maxTokens,
    overlapTokens,
    chunkerVersion: deps.chunkerVersion ?? 'structure_recursive:v1',
    batchSize,
    embeddingModel,
    pipelineVersionId: deps.pipelineVersionId ?? `spec:${spec.metadata.name}`,
  };
}

/**
 * Führt die vollständige Ingestion-Pipeline (Parse → Enrich → Chunk → Embed) aus.
 * Index-Schreiben und ACL-Anwendung erfolgen im Worker über die Ingestion-Repositories.
 */
export async function runIngestionPipeline(
  input: IngestionInput,
  deps: PipelineDeps = {},
): Promise<PipelineResult> {
  const spec = deps.spec ?? DEFAULT_PIPELINE_SPEC;
  const settings = resolvePipelineSettings(spec, deps);
  const contentHash = createHash('sha256').update(input.content).digest('hex');
  const parsed = await parseDocument(input);
  const enriched = enrichNormalizedDocument({
    ...parsed,
    metadata: {
      ...parsed.metadata,
      title: parsed.metadata.title ?? input.title,
      sourceModifiedAt: input.sourceModifiedAt,
    },
  });
  const drafts = chunkDocument({ ...input, contentHash }, enriched, {
    maxTokens: settings.maxTokens,
    overlapTokens: settings.overlapTokens,
    chunkerVersion: settings.chunkerVersion,
  });
  if (drafts.length === 0) {
    throw new ParserError('no_chunks', 'Document produced no indexable chunks');
  }
  if (deps.embedder === undefined) {
    throw new Error('embedder gateway is required for ingestion pipeline');
  }
  const embedded: EmbeddedChunk[] = [];
  for (let offset = 0; offset < drafts.length; offset += settings.batchSize) {
    const batch = drafts.slice(offset, offset + settings.batchSize);
    const result = await deps.embedder.embed({
      input: batch.map((chunk) => chunk.text),
      model: settings.embeddingModel,
    });
    if (result.embeddings.length !== batch.length) {
      throw new Error(
        `embedding count mismatch: expected ${batch.length}, got ${result.embeddings.length}`,
      );
    }
    for (const [index, chunk] of batch.entries()) {
      const embedding = result.embeddings[index];
      if (embedding === undefined || embedding.length === 0) {
        throw new Error(`embedding missing for chunk ${chunk.ordinal}`);
      }
      embedded.push({ ...chunk, embedding, embeddingModelId: settings.embeddingModel });
    }
  }
  return {
    document: enriched,
    chunks: embedded,
    pipelineVersionId: settings.pipelineVersionId,
    contentHash,
  };
}

/** Chunk-Vorschau für Dry-Run (ohne Embeddings/Index-Schreiben). */
export async function dryRunPipeline(
  input: IngestionInput,
  options: { spec?: PipelineSpec } = {},
): Promise<{
  contentHash: string;
  document: NormalizedDocument;
  chunks: ChunkDraft[];
  tokenCount: number;
  parser: { name: string; version: string };
}> {
  const spec = options.spec ?? DEFAULT_PIPELINE_SPEC;
  const settings = resolvePipelineSettings(spec);
  const contentHash = createHash('sha256').update(input.content).digest('hex');
  const parsed = await parseDocument(input);
  const enriched = enrichNormalizedDocument({
    ...parsed,
    metadata: {
      ...parsed.metadata,
      title: parsed.metadata.title ?? input.title,
      sourceModifiedAt: input.sourceModifiedAt,
    },
  });
  const chunks = chunkDocument({ ...input, contentHash }, enriched, {
    maxTokens: settings.maxTokens,
    overlapTokens: settings.overlapTokens,
    chunkerVersion: settings.chunkerVersion,
  });
  return {
    contentHash,
    document: enriched,
    chunks,
    tokenCount: chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0),
    parser: enriched.parser,
  };
}

/** Fehlerklassifikation für Job-Report/Dead-Letter (stabile Klassen). */
export function formatPipelineError(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as Error & { code?: unknown }).code;
    return typeof code === 'string' && code !== ''
      ? `${error.name}[${code}]: ${error.message}`
      : `${error.name}: ${error.message}`;
  }
  return String(error);
}

export function classifyPipelineError(error: unknown): string {
  if (error instanceof ParserError) return 'parser_error';
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('embedding') || message.includes('gateway.')) return 'embedding_error';
  if (error instanceof Error && error.name === 'TypeError') return 'transport_error';
  return 'internal_error';
}

/** Parser-/Validierungsfehler sind fachlich permanent und werden nicht wiederholt. */
export function isPermanentPipelineError(error: unknown): boolean {
  return error instanceof ParserError;
}

export type EmbeddingCacheStore = {
  getMany(keys: readonly string[]): Promise<Array<string | null>>;
  setMany(
    entries: ReadonlyArray<{ key: string; value: string; ttlSeconds: number }>,
  ): Promise<void>;
};

export type CachedEmbedder = EmbeddingGateway & {
  stats(): { hits: number; misses: number; cached: number; embedded: number };
};

function embeddingCacheKey(model: string, text: string): string {
  return `map:emb:${createHash('sha256').update(`${model}\u0000${text}`).digest('hex')}`;
}

/**
 * Embedder-Knoten mit Cache (Redis im Worker, In-Memory im Test): gleiche Texte/Modelle
 * lösen keine erneuten Gateway-Aufrufe aus. Cache-Fehler degradieren ohne Job-Abbruch.
 */
export function createCachedEmbedder(
  gateway: EmbeddingGateway,
  store: EmbeddingCacheStore,
  options: { model?: string; ttlSeconds?: number } = {},
): CachedEmbedder {
  const model = options.model ?? 'mock-embed';
  const ttlSeconds = options.ttlSeconds ?? 7 * 24 * 3600;
  const stats = { hits: 0, misses: 0, cached: 0, embedded: 0 };
  return {
    stats: () => ({ ...stats }),
    async embed(input) {
      const requestModel = input.model ?? model;
      const keys = input.input.map((text) => embeddingCacheKey(requestModel, text));
      let cached: Array<string | null> = keys.map(() => null);
      try {
        cached = await store.getMany(keys);
      } catch {
        cached = keys.map(() => null);
      }
      const embeddings: number[][] = new Array(input.input.length);
      const missingIndexes: number[] = [];
      for (let index = 0; index < input.input.length; index += 1) {
        const value = cached[index];
        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value) as unknown;
            if (
              Array.isArray(parsed) &&
              parsed.length > 0 &&
              parsed.every((item) => typeof item === 'number')
            ) {
              embeddings[index] = parsed as number[];
              stats.hits += 1;
              stats.cached += 1;
              continue;
            }
          } catch {
            // ungültiger Cache-Eintrag → neu berechnen
          }
        }
        stats.misses += 1;
        missingIndexes.push(index);
      }
      if (missingIndexes.length === 0) return { embeddings };
      const result = await gateway.embed({
        input: missingIndexes.map((index) => input.input[index] as string),
        model: requestModel,
      });
      if (result.embeddings.length !== missingIndexes.length) {
        throw new Error(
          `embedding count mismatch: expected ${missingIndexes.length}, got ${result.embeddings.length}`,
        );
      }
      const entries: Array<{ key: string; value: string; ttlSeconds: number }> = [];
      for (let position = 0; position < missingIndexes.length; position += 1) {
        const index = missingIndexes[position] as number;
        const embedding = result.embeddings[position];
        if (embedding === undefined || embedding.length === 0) {
          throw new Error(`embedding missing for chunk index ${index}`);
        }
        embeddings[index] = embedding;
        stats.embedded += 1;
        entries.push({
          key: keys[index] as string,
          value: JSON.stringify(embedding),
          ttlSeconds,
        });
      }
      try {
        await store.setMany(entries);
      } catch {
        // Cache-Schreibfehler ignorieren – Embeddings wurden erfolgreich erzeugt.
      }
      return { embeddings };
    },
  };
}
