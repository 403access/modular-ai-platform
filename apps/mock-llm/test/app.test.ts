import { describe, expect, test } from 'bun:test';
import { createMockLlmApp, deterministicEmbedding } from '../src/app';

const post = (body: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

describe('mock-llm', () => {
  test('health endpoint reports deterministic mock metadata', async () => {
    const app = createMockLlmApp({ version: '0.1.0', embeddingDimension: 16 });
    const response = await app.request('/healthz');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: 'ok',
      service: 'mock-llm',
      embeddingDimension: 16,
    });
  });

  test('chat completions are deterministic and OpenAI-compatible', async () => {
    const app = createMockLlmApp();
    const response = await app.request(
      '/v1/chat/completions',
      post({ model: 'mock-chat', messages: [{ role: 'user', content: 'Hallo Welt' }] }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      object: string;
      choices: Array<{ message: { content: string } }>;
      usage: { total_tokens: number };
    };
    expect(body.object).toBe('chat.completion');
    expect(body.choices[0]?.message.content).toContain('Hallo Welt');
    expect(body.usage.total_tokens).toBeGreaterThan(0);
  });

  test('chat completions ground answers in numbered context chunks with citation marker', async () => {
    const app = createMockLlmApp();
    const response = await app.request(
      '/v1/chat/completions',
      post({
        model: 'mock-chat',
        messages: [
          { role: 'system', content: 'Antworte nur mit Kontext und zitiere [n].' },
          {
            role: 'user',
            content:
              'Frage: Welche Haftung gilt?\nKontext:\n[1] Die Haftung ist auf zwölf Monatsentgelte begrenzt.\nQuelle: Rahmenvertrag',
          },
        ],
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { choices: Array<{ message: { content: string } }> };
    expect(body.choices[0]?.message.content).toBe(
      'Die Haftung ist auf zwölf Monatsentgelte begrenzt. [1]',
    );
  });

  test('embeddings are deterministic, normalized and respect dimension', async () => {
    const first = deterministicEmbedding('Haftung Rahmenvertrag', 16);
    const second = deterministicEmbedding('Haftung Rahmenvertrag', 16);
    expect(first).toEqual(second);
    expect(first).toHaveLength(16);
    const norm = Math.sqrt(first.reduce((sum, value) => sum + value * value, 0));
    expect(norm).toBeCloseTo(1, 4);

    const app = createMockLlmApp({ embeddingDimension: 16 });
    const response = await app.request('/v1/embeddings', post({ input: ['a', 'b'] }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { data: Array<{ embedding: number[] }> };
    expect(body.data).toHaveLength(2);
    expect(body.data[0]?.embedding).toHaveLength(16);
  });

  test('rerank scores by token overlap and validates input', async () => {
    const app = createMockLlmApp();
    const response = await app.request(
      '/v1/rerank',
      post({
        query: 'Haftung Rahmenvertrag',
        documents: ['Zahlungsziel 30 Tage', 'Die Haftung im Rahmenvertrag ist begrenzt'],
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      results: Array<{ index: number; relevance_score: number }>;
    };
    expect(body.results[0]?.index).toBe(1);
    expect(body.results[0]?.relevance_score).toBeGreaterThan(body.results[1]?.relevance_score ?? 0);

    const invalid = await app.request('/v1/rerank', post({ query: 'x' }));
    expect(invalid.status).toBe(400);
  });

  test('rerank ignores stopwords for unrelated questions (no false evidence)', async () => {
    const app = createMockLlmApp();
    const response = await app.request(
      '/v1/rerank',
      post({
        query: 'Wie hoch war der Umsatz des Unternehmens im Jahr 2019?',
        documents: ['Der Rahmenvertrag verlängert sich um zwölf Monate.'],
      }),
    );
    const body = (await response.json()) as {
      results: Array<{ relevance_score: number }>;
    };
    expect(body.results[0]?.relevance_score).toBe(0);
  });

  test('streaming requests are rejected explicitly and unknown routes return 404', async () => {
    const app = createMockLlmApp();
    const stream = await app.request(
      '/v1/chat/completions',
      post({ messages: [{ role: 'user', content: 'x' }], stream: true }),
    );
    expect(stream.status).toBe(400);
    const missing = await app.request('/nope');
    expect(missing.status).toBe(404);
  });
});
