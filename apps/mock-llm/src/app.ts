import { appVersion } from '@map/core';
import { type Context, Hono } from 'hono';
import { z } from 'zod';

export type MockLlmOptions = {
  version?: string;
  embeddingDimension?: number;
};

const MessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant', 'tool']),
  content: z.union([z.string(), z.array(z.unknown())]),
});

const ChatRequestSchema = z.object({
  model: z.string().default('mock-chat'),
  messages: z.array(MessageSchema).min(1),
  temperature: z.number().optional(),
  stream: z.boolean().optional(),
});

const EmbeddingsRequestSchema = z.object({
  model: z.string().default('mock-embed'),
  input: z.union([z.string(), z.array(z.string()).min(1)]),
});

const RerankRequestSchema = z.object({
  model: z.string().default('mock-rerank'),
  query: z.string(),
  documents: z.array(z.string()).min(1),
  top_n: z.number().int().min(1).optional(),
});

function approximateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

const MOCK_STOPWORDS = new Set([
  'der',
  'die',
  'das',
  'den',
  'dem',
  'des',
  'ein',
  'eine',
  'einen',
  'einem',
  'einer',
  'und',
  'oder',
  'ist',
  'sind',
  'war',
  'im',
  'in',
  'am',
  'an',
  'auf',
  'für',
  'von',
  'zu',
  'mit',
  'bei',
  'bis',
  'aus',
  'als',
  'wie',
  'welche',
  'welcher',
  'welches',
  'gilt',
  'laut',
  'wird',
  'werden',
  'sich',
  'nur',
  'auch',
  'nach',
  'über',
  'vor',
  'the',
  'and',
  'or',
  'is',
  'are',
  'was',
  'for',
  'with',
  'what',
  'which',
  'how',
  'to',
  'of',
  'a',
  'an',
]);

function tokenize(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .split(/[^a-z0-9äöü]+/u)
    .map((token) => token.replace(/[äöü]/g, (char) => ({ ä: 'a', ö: 'o', ü: 'u' })[char] ?? char))
    .filter((token) => token.length >= 2 && !MOCK_STOPWORDS.has(token));
  return new Set(tokens);
}

/** Deterministisches Bag-of-Words-Hashing als Embedding-Ersatz für Dev/Tests. */
export function deterministicEmbedding(text: string, dimension: number): number[] {
  const vector = new Array<number>(dimension).fill(0);
  const tokens = tokenize(text);
  for (const token of [...tokens].sort()) {
    let hash = 2166136261;
    for (let index = 0; index < token.length; index += 1) {
      hash ^= token.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    const bucket = (hash >>> 0) % dimension;
    const current = vector[bucket] ?? 0;
    vector[bucket] = current + (hash & 1 ? 1 : -1);
  }
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  if (norm === 0) {
    vector[0] = 1;
    return vector;
  }
  return vector.map((value) => Number((value / norm).toFixed(6)));
}

function errorJson(type: string, title: string, status: number, detail: string) {
  return {
    error: { type, title, status, detail, code: type },
  };
}

function messageText(content: string | unknown[]): string {
  if (typeof content === 'string') return content;
  return content
    .map((part) =>
      typeof part === 'object' && part !== null && 'text' in part
        ? String((part as { text: unknown }).text)
        : '',
    )
    .join(' ');
}

/**
 * Deterministischer OpenAI-kompatibler Mock für lokale Entwicklung und Tests.
 * Kein Modell, keine KI – nur eine stabile Schnittstelle für Gateway- und
 * Pipeline-Tests, solange kein echtes lokales Modell geladen ist.
 */
export function createMockLlmApp(options: MockLlmOptions = {}) {
  const version = options.version ?? appVersion();
  const dimension = options.embeddingDimension ?? 1024;
  if (!Number.isInteger(dimension) || dimension < 8 || dimension > 8192) {
    throw new Error('embeddingDimension must be an integer between 8 and 8192');
  }

  const app = new Hono();

  app.get('/healthz', (c) =>
    c.json({ status: 'ok', service: 'mock-llm', version, embeddingDimension: dimension }),
  );

  app.post('/v1/chat/completions', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json(
        errorJson('invalid_json', 'Invalid JSON', 400, 'Request body must be JSON'),
        400,
      );
    }
    const parsed = ChatRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json(
        errorJson(
          'validation_error',
          'Validation Error',
          400,
          parsed.error.issues[0]?.message ?? 'invalid request',
        ),
        400,
      );
    }
    if (parsed.data.stream === true) {
      return c.json(
        errorJson(
          'unsupported',
          'Streaming Not Supported',
          400,
          'Mock gateway does not stream responses.',
        ),
        400,
      );
    }
    const lastUser = [...parsed.data.messages].reverse().find((message) => message.role === 'user');
    const promptText = lastUser === undefined ? '' : messageText(lastUser.content);
    const contextLines = [...promptText.matchAll(/^\[(\d+)\]\s+(.+)$/gm)]
      .map((match) => ({ index: match[1] ?? '1', text: (match[2] ?? '').trim() }))
      .filter((entry) => entry.text !== '');
    const content =
      contextLines.length > 0
        ? `${(contextLines[0]?.text ?? '').slice(0, 400)} [${contextLines[0]?.index ?? '1'}]`
        : `Mock-Antwort (deterministisch, kein Modell): ${promptText.slice(0, 280)}`;
    const promptTokens = parsed.data.messages.reduce(
      (sum, message) => sum + approximateTokens(messageText(message.content)),
      0,
    );
    const completionTokens = approximateTokens(content);
    return c.json({
      id: `chatcmpl_mock_${Date.now().toString(36)}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: parsed.data.model,
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content },
          finish_reason: 'stop',
        },
      ],
      usage: {
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
      },
    });
  });

  app.post('/v1/embeddings', async (c) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json(
        errorJson('invalid_json', 'Invalid JSON', 400, 'Request body must be JSON'),
        400,
      );
    }
    const parsed = EmbeddingsRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json(
        errorJson(
          'validation_error',
          'Validation Error',
          400,
          parsed.error.issues[0]?.message ?? 'invalid request',
        ),
        400,
      );
    }
    const inputs = typeof parsed.data.input === 'string' ? [parsed.data.input] : parsed.data.input;
    const totalTokens = inputs.reduce((sum, input) => sum + approximateTokens(input), 0);
    return c.json({
      object: 'list',
      model: parsed.data.model,
      data: inputs.map((input, index) => ({
        object: 'embedding',
        index,
        embedding: deterministicEmbedding(input, dimension),
      })),
      usage: { prompt_tokens: totalTokens, total_tokens: totalTokens },
    });
  });

  const rerankHandler = async (c: Context) => {
    let raw: unknown;
    try {
      raw = await c.req.json();
    } catch {
      return c.json(
        errorJson('invalid_json', 'Invalid JSON', 400, 'Request body must be JSON'),
        400,
      );
    }
    const parsed = RerankRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return c.json(
        errorJson(
          'validation_error',
          'Validation Error',
          400,
          parsed.error.issues[0]?.message ?? 'invalid request',
        ),
        400,
      );
    }
    const queryTokens = tokenize(parsed.data.query);
    const scored = parsed.data.documents
      .map((document, index) => {
        const docTokens = tokenize(document);
        let matches = 0;
        for (const token of queryTokens) {
          if (docTokens.has(token)) matches += 1;
        }
        const score = queryTokens.size === 0 ? 0 : matches / queryTokens.size;
        return { index, relevance_score: Number(score.toFixed(4)) };
      })
      .sort((a, b) => b.relevance_score - a.relevance_score || a.index - b.index);
    const results = parsed.data.top_n === undefined ? scored : scored.slice(0, parsed.data.top_n);
    return c.json({
      id: `rerank_mock_${Date.now().toString(36)}`,
      model: parsed.data.model,
      results,
    });
  };

  app.post('/v1/rerank', rerankHandler);
  app.post('/rerank', rerankHandler);

  app.notFound((c) =>
    c.json(
      errorJson(
        'not_found',
        'Not Found',
        404,
        `Route ${c.req.method} ${c.req.path} does not exist`,
      ),
      404,
    ),
  );

  return app;
}
