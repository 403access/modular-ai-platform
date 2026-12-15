import { describe, expect, test } from 'bun:test';
import { createGatewayClient } from '../src';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('gateway client', () => {
  test('calls chat, embedding and rerank endpoints with auth header', async () => {
    const requests: Array<{ url: string; auth: string | null; body: unknown }> = [];
    const client = createGatewayClient({
      baseUrl: 'http://gateway.test/',
      apiKey: 'sk-test',
      fetchImpl: async (input, init) => {
        const url = String(input);
        requests.push({
          url,
          auth: new Headers(init?.headers).get('Authorization'),
          body: JSON.parse(String(init?.body)),
        });
        if (url.endsWith('/v1/chat/completions')) {
          return json({
            model: 'mock-chat',
            choices: [{ message: { role: 'assistant', content: 'Antwort [1]' } }],
            usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 },
          });
        }
        if (url.endsWith('/v1/embeddings')) {
          return json({
            data: [
              { index: 1, embedding: [0.2, 0.4] },
              { index: 0, embedding: [0.1, 0.3] },
            ],
            usage: { prompt_tokens: 3 },
          });
        }
        return json({ results: [{ index: 1, relevance_score: 0.9 }] });
      },
    });

    const chat = await client.chat({ messages: [{ role: 'user', content: 'Frage?' }] });
    expect(chat.content).toBe('Antwort [1]');
    expect(chat.usage.totalTokens).toBe(14);

    const embedded = await client.embed({ input: ['a', 'b'] });
    expect(embedded.embeddings).toEqual([
      [0.1, 0.3],
      [0.2, 0.4],
    ]);
    expect(embedded.promptTokens).toBe(3);

    const reranked = await client.rerank({ query: 'q', documents: ['a', 'b'] });
    expect(reranked.results[0]).toEqual({ index: 1, relevanceScore: 0.9 });

    expect(requests.every((request) => request.auth === 'Bearer sk-test')).toBe(true);
    expect(requests[0]?.url).toBe('http://gateway.test/v1/chat/completions');
  });

  test('surfaces gateway errors', async () => {
    const client = createGatewayClient({
      baseUrl: 'http://gateway.test',
      fetchImpl: async () => json({ error: { message: 'budget_exceeded' } }, 429),
    });
    await expect(client.chat({ messages: [{ role: 'user', content: 'x' }] })).rejects.toThrow(
      'budget_exceeded',
    );
  });
});
