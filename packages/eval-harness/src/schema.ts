import { z } from 'zod';

export const QueryTypeSchema = z.enum([
  'fact_lookup',
  'semantic',
  'multi_hop',
  'structured',
  'table_scan',
  'unanswerable',
  'acl_restricted',
  'injection',
]);

export const PrincipalSchema = z.object({
  user_id: z.string().min(1),
  group_ids: z.array(z.string().min(1)).default([]),
});

export const EvalExampleSchema = z.object({
  id: z.string().min(1),
  dataset_version: z.string().min(1),
  locale: z.string().min(2).max(8),
  query_type: QueryTypeSchema,
  question: z.string().min(1),
  answerable: z.boolean(),
  expected_answer: z.string().nullable().optional(),
  gold_chunk_ids: z.array(z.string()).default([]),
  gold_doc_ids: z.array(z.string()).default([]),
  tenant_id: z.string().min(1).default('tenant_demo'),
  principal: PrincipalSchema,
  allowed_doc_ids: z.array(z.string()).optional(),
  forbidden_doc_ids: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
});
export type EvalExample = z.infer<typeof EvalExampleSchema>;

export const EvalCitationSchema = z.object({
  index: z.number().int().min(1),
  chunk_id: z.string(),
  document_id: z.string(),
  title: z.string().optional(),
});

export const EvalResponseSchema = z.object({
  status: z.enum(['answered', 'insufficient_evidence', 'blocked', 'error']),
  answer: z.string(),
  citations: z.array(EvalCitationSchema),
});
export type EvalResponse = z.infer<typeof EvalResponseSchema>;
export type EvalCitation = z.infer<typeof EvalCitationSchema>;

export type EvalTarget = {
  readonly name: string;
  answer(example: EvalExample): Promise<EvalResponse> | EvalResponse;
};
