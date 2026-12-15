import { describe, expect, test } from 'bun:test';
import {
  ProblemDetailsSchema,
  QueryRequestSchema,
  QueryResponseSchema,
  QueryStreamEventSchema,
  SystemInfoSchema,
} from '../src';

describe('API contracts', () => {
  test('QueryRequestSchema applies defaults and rejects unknown fields', () => {
    const parsed = QueryRequestSchema.parse({ query: 'Welche Haftungsgrenzen gelten?' });
    expect(parsed).toMatchObject({ answer_mode: 'cited', top_k: 8, stream: false });
    expect(QueryRequestSchema.safeParse({ query: '', extra: true }).success).toBe(false);
    expect(QueryRequestSchema.safeParse({ query: 'ok', unknown: 1 }).success).toBe(false);
  });

  test('QueryResponseSchema validates a cited answer', () => {
    const response = QueryResponseSchema.parse({
      id: 'qry_1',
      status: 'answered',
      answer: 'Die Haftung ist begrenzt [1].',
      citations: [
        {
          index: 1,
          chunk_id: 'chk_1',
          document_id: 'doc_1',
          title: 'Rahmenvertrag',
          source_id: 'src_1',
          source_type: 'smb',
          page_from: 4,
          page_to: 4,
          section_path: '2.1 Haftung',
          score: 0.91,
          source_modified_at: '2026-11-03T09:12:00Z',
          uri: 'smb://fileserver/contracts/rahmenvertrag.pdf',
        },
      ],
      status_detail: null,
      usage: {
        prompt_tokens: 100,
        completion_tokens: 20,
        embedding_tokens: 12,
        estimated_cost: 0.001,
        model_route: 'local-chat',
        cache_hits: { query_embedding: false, rerank: false },
      },
      trace_id: 'abc',
    });
    expect(response.citations).toHaveLength(1);
  });

  test('SystemInfoSchema exposes capabilities with status', () => {
    const info = SystemInfoSchema.parse({
      name: 'Modular AI Platform',
      version: '0.1.0',
      edition: 'community',
      apiVersion: 'v1',
      environment: 'development',
      docsUrl: 'https://403access.github.io/modular-ai-platform/',
      capabilities: [{ id: 'core', label: 'Core', status: 'available', milestone: 'H5.1' }],
    });
    expect(info.capabilities[0]?.milestone).toBe('H5.1');
  });

  test('ProblemDetails and stream events match contracts', () => {
    expect(
      ProblemDetailsSchema.parse({
        type: 'https://errors.modular-ai-platform.eu/not_implemented',
        title: 'Not Implemented',
        status: 501,
        detail: 'follows in H5.4',
        trace_id: 't',
      }).status,
    ).toBe(501);

    expect(
      QueryStreamEventSchema.parse({ event: 'status', data: { status: 'retrieving' } }).event,
    ).toBe('status');
  });
});
