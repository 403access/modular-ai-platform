import { z } from 'zod';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ReadinessResponseSchema = z.object({
  status: z.enum(['ready', 'not_ready']),
  service: z.string(),
  checks: z.record(z.string(), z.enum(['ok', 'error', 'skipped'])),
});
export type ReadinessResponse = z.infer<typeof ReadinessResponseSchema>;

export const ProblemDetailsSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string(),
  instance: z.string().optional(),
  trace_id: z.string(),
  errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
});
export type ProblemDetailsContract = z.infer<typeof ProblemDetailsSchema>;

export const WorkspaceSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  edition: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type WorkspaceContract = z.infer<typeof WorkspaceSchema>;

export const WorkspaceListSchema = z.object({
  items: z.array(WorkspaceSchema),
});
export type WorkspaceList = z.infer<typeof WorkspaceListSchema>;
