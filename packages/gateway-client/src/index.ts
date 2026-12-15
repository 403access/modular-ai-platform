import { z } from 'zod';

export type GatewayFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type GatewayClientOptions = {
  baseUrl: string;
  apiKey?: string;
  defaultChatModel?: string;
  defaultEmbeddingModel?: string;
  defaultRerankModel?: string;
  fetchImpl?: GatewayFetch;
};

const ChatResponseSchema = z.object({
  id: z.string().optional(),
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        message: z.object({ role: z.string().optional(), content: z.string().nullable() }),
        finish_reason: z.string().nullable().optional(),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative().optional(),
      completion_tokens: z.number().int().nonnegative().optional(),
      total_tokens: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

const EmbeddingResponseSchema = z.object({
  data: z.array(z.object({ embedding: z.array(z.number()), index: z.number().int() })).min(1),
  usage: z.object({ prompt_tokens: z.number().int().nonnegative().optional() }).optional(),
});

const RerankResponseSchema = z.object({
  results: z.array(z.object({ index: z.number().int(), relevance_score: z.number() })).min(1),
});

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export type GatewayChatResult = {
  content: string;
  model: string | null;
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
};

export type GatewayEmbeddingResult = {
  embeddings: number[][];
  promptTokens: number;
};

export type GatewayRerankResult = { results: Array<{ index: number; relevanceScore: number }> };

async function parseJson(response: Response, context: string): Promise<unknown> {
  const text = await response.text();
  let body: unknown;
  try {
    body = text === '' ? undefined : (JSON.parse(text) as unknown);
  } catch {
    body = undefined;
  }
  if (!response.ok) {
    const detail =
      typeof body === 'object' && body !== null && 'error' in body
        ? JSON.stringify((body as { error: unknown }).error)
        : `status ${response.status}`;
    throw new Error(`${context} failed: ${detail}`);
  }
  return body;
}

/**
 * Typisierter Client für das LiteLLM-Gateway (OpenAI-kompatible Endpunkte).
 * Query-API und Worker rufen Modelle ausschließlich über diesen Pfad auf (ADR-007).
 */
export function createGatewayClient(options: GatewayClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/$/, '');
  const fetchImpl = options.fetchImpl ?? fetch;
  const defaultChatModel = options.defaultChatModel ?? 'mock-chat';
  const defaultEmbeddingModel = options.defaultEmbeddingModel ?? 'mock-embed';
  const defaultRerankModel = options.defaultRerankModel ?? 'mock-rerank';

  const headers = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    ...(options.apiKey === undefined ? {} : { Authorization: `Bearer ${options.apiKey}` }),
  });

  return {
    async chat(input: {
      messages: readonly ChatMessage[];
      model?: string;
      temperature?: number;
    }): Promise<GatewayChatResult> {
      const response = await fetchImpl(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          model: input.model ?? defaultChatModel,
          messages: input.messages,
          temperature: input.temperature ?? 0,
        }),
      });
      const parsed = ChatResponseSchema.parse(await parseJson(response, 'gateway.chat'));
      const choice = parsed.choices[0];
      if (choice === undefined) {
        throw new Error('gateway.chat returned no choices');
      }
      return {
        content: choice.message.content ?? '',
        model: parsed.model ?? null,
        usage: {
          promptTokens: parsed.usage?.prompt_tokens ?? 0,
          completionTokens: parsed.usage?.completion_tokens ?? 0,
          totalTokens:
            parsed.usage?.total_tokens ??
            (parsed.usage?.prompt_tokens ?? 0) + (parsed.usage?.completion_tokens ?? 0),
        },
      };
    },

    async embed(input: {
      input: readonly string[];
      model?: string;
    }): Promise<GatewayEmbeddingResult> {
      const response = await fetchImpl(`${baseUrl}/v1/embeddings`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          model: input.model ?? defaultEmbeddingModel,
          input: input.input,
        }),
      });
      const parsed = EmbeddingResponseSchema.parse(await parseJson(response, 'gateway.embed'));
      return {
        embeddings: [...parsed.data]
          .sort((a, b) => a.index - b.index)
          .map((entry) => entry.embedding),
        promptTokens: parsed.usage?.prompt_tokens ?? 0,
      };
    },

    async rerank(input: {
      query: string;
      documents: readonly string[];
      model?: string;
      topN?: number;
    }): Promise<GatewayRerankResult> {
      const response = await fetchImpl(`${baseUrl}/v1/rerank`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          model: input.model ?? defaultRerankModel,
          query: input.query,
          documents: input.documents,
          ...(input.topN === undefined ? {} : { top_n: input.topN }),
        }),
      });
      const parsed = RerankResponseSchema.parse(await parseJson(response, 'gateway.rerank'));
      return {
        results: parsed.results.map((entry) => ({
          index: entry.index,
          relevanceScore: entry.relevance_score,
        })),
      };
    },
  };
}

export type GatewayClient = ReturnType<typeof createGatewayClient>;
