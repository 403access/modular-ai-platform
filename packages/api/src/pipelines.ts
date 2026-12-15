import { z } from 'zod';

export const PipelineVersionSchema = z.object({
  id: z.string().uuid(),
  pipelineId: z.string().uuid(),
  version: z.number().int().min(1),
  apiVersion: z.string(),
  spec: z.record(z.string(), z.unknown()),
  specHash: z.string(),
  status: z.enum(['draft', 'validated', 'published', 'archived']),
  validationReport: z.record(z.string(), z.unknown()),
  publishedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type PipelineVersionContract = z.infer<typeof PipelineVersionSchema>;

export const PipelineSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  activeVersionId: z.string().uuid().nullable(),
  activeVersion: z.number().int().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  versions: z.array(PipelineVersionSchema),
});
export type PipelineContract = z.infer<typeof PipelineSchema>;

export const PipelineListSchema = z.object({ items: z.array(PipelineSchema) });
export type PipelineList = z.infer<typeof PipelineListSchema>;

export const CreatePipelineRequestSchema = z
  .object({ name: z.string().trim().min(1).max(80) })
  .strict();
export const AddPipelineVersionRequestSchema = z
  .object({ spec: z.record(z.string(), z.unknown()) })
  .strict();

export const PipelineValidationResponseSchema = z.object({
  ok: z.boolean(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })),
  orderedNodeIds: z.array(z.string()),
});
export type PipelineValidationResponse = z.infer<typeof PipelineValidationResponseSchema>;

export const DryRunDocumentSchema = z.object({
  title: z.string().min(1).max(300),
  mimeType: z.string().min(1).max(128),
  contentBase64: z.string().min(1),
  externalId: z.string().min(1).max(300).optional(),
});
export const DryRunRequestSchema = z
  .object({
    spec: z.record(z.string(), z.unknown()).optional(),
    documents: z.array(DryRunDocumentSchema).min(1).max(5),
  })
  .strict();

export const DryRunChunkSchema = z.object({
  chunkId: z.string(),
  ordinal: z.number().int().min(0),
  text: z.string(),
  tokenCount: z.number().int().min(1),
  pageFrom: z.number().int().min(1),
  pageTo: z.number().int().min(1),
  sectionPath: z.string().nullable(),
});
export const DryRunResultDocumentSchema = z.object({
  title: z.string(),
  parser: z.string(),
  language: z.string(),
  docType: z.string(),
  contentHash: z.string(),
  warnings: z.array(z.string()),
  chunks: z.array(DryRunChunkSchema),
  error: z.string().nullable(),
  errorClass: z.string().nullable(),
});
export const DryRunResponseSchema = z.object({
  documents: z.array(DryRunResultDocumentSchema),
  tokenCount: z.number().int().min(0),
});
export type DryRunResponse = z.infer<typeof DryRunResponseSchema>;

export const PipelineRunSchema = z.object({
  id: z.string().uuid(),
  pipelineId: z.string().uuid().nullable(),
  pipelineVersionId: z.string(),
  sourceId: z.string().uuid().nullable(),
  externalId: z.string(),
  documentId: z.string().uuid().nullable(),
  status: z.enum(['succeeded', 'failed']),
  errorClass: z.string().nullable(),
  errorMessage: z.string().nullable(),
  parser: z.string().nullable(),
  chunkCount: z.number().int().min(0),
  tokenCount: z.number().int().min(0),
  durationMs: z.number().int().min(0),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
});
export type PipelineRunContract = z.infer<typeof PipelineRunSchema>;
export const PipelineRunListSchema = z.object({ items: z.array(PipelineRunSchema) });
export type PipelineRunList = z.infer<typeof PipelineRunListSchema>;
