import { z } from 'zod';

export const AnswerModeSchema = z.enum(['cited', 'strict', 'extractive']);
export type AnswerMode = z.infer<typeof AnswerModeSchema>;

export const QueryFiltersSchema = z
  .object({
    source_ids: z.array(z.string().min(1)).max(50).optional(),
    languages: z.array(z.string().min(2).max(8)).max(20).optional(),
    doc_types: z.array(z.string().min(1).max(64)).max(50).optional(),
    modified_after: z.string().datetime().optional(),
  })
  .strict();
export type QueryFilters = z.infer<typeof QueryFiltersSchema>;

export const QueryRequestSchema = z
  .object({
    query: z.string().trim().min(1).max(2000),
    filters: QueryFiltersSchema.optional(),
    answer_mode: AnswerModeSchema.default('cited'),
    top_k: z.number().int().min(1).max(50).default(8),
    stream: z.boolean().default(false),
  })
  .strict();
export type QueryRequest = z.infer<typeof QueryRequestSchema>;
export type QueryRequestInput = z.input<typeof QueryRequestSchema>;

export const CitationSchema = z.object({
  index: z.number().int().min(1),
  chunk_id: z.string(),
  document_id: z.string(),
  title: z.string(),
  source_id: z.string(),
  source_type: z.string(),
  page_from: z.number().int().min(1).nullable(),
  page_to: z.number().int().min(1).nullable(),
  section_path: z.string().nullable(),
  score: z.number(),
  source_modified_at: z.string().datetime().nullable(),
  uri: z.string().nullable(),
});
export type Citation = z.infer<typeof CitationSchema>;

export const QueryUsageSchema = z.object({
  prompt_tokens: z.number().int().min(0),
  completion_tokens: z.number().int().min(0),
  embedding_tokens: z.number().int().min(0),
  estimated_cost: z.number().min(0),
  model_route: z.string(),
  cache_hits: z.object({
    query_embedding: z.boolean(),
    rerank: z.boolean(),
  }),
});
export type QueryUsage = z.infer<typeof QueryUsageSchema>;

export const QueryStatusSchema = z.enum(['answered', 'insufficient_evidence', 'blocked', 'error']);
export type QueryStatus = z.infer<typeof QueryStatusSchema>;

export const QueryResponseSchema = z.object({
  id: z.string(),
  status: QueryStatusSchema,
  answer: z.string(),
  citations: z.array(CitationSchema),
  status_detail: z.string().nullable(),
  usage: QueryUsageSchema,
  trace_id: z.string(),
});
export type QueryResponse = z.infer<typeof QueryResponseSchema>;

export const QueryHealthSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('query-api'),
  version: z.string(),
  pipelineReady: z.boolean(),
  detail: z.string(),
});
export type QueryHealth = z.infer<typeof QueryHealthSchema>;

export const FeedbackRequestSchema = z
  .object({
    rating: z.enum(['up', 'down']),
    comment: z.string().trim().max(2000).optional(),
  })
  .strict();
export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;

export const FeedbackAcceptedSchema = z.object({ accepted: z.literal(true) });
export type FeedbackAccepted = z.infer<typeof FeedbackAcceptedSchema>;

export const QueryStreamEventSchema = z.discriminatedUnion('event', [
  z.object({ event: z.literal('status'), data: z.object({ status: z.string() }) }),
  z.object({
    event: z.literal('citations'),
    data: z.object({ citations: z.array(CitationSchema) }),
  }),
  z.object({ event: z.literal('token'), data: z.object({ delta: z.string() }) }),
  z.object({
    event: z.literal('done'),
    data: z.object({
      id: z.string(),
      status: QueryStatusSchema,
      usage: QueryUsageSchema,
      trace_id: z.string(),
    }),
  }),
]);
export type QueryStreamEvent = z.infer<typeof QueryStreamEventSchema>;
