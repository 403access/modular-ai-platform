import { z } from 'zod';

export const EvaluationMetricsSchema = z.object({
  totalExamples: z.number().int().min(0),
  answerableExamples: z.number().int().min(0),
  unanswerableExamples: z.number().int().min(0),
  recallAtK: z.number(),
  citationPresenceRate: z.number(),
  abstentionAccuracy: z.number(),
  aclLeakExamples: z.number().int().min(0),
  aclLeakRate: z.number(),
  errorCount: z.number().int().min(0),
  averageLatencyMs: z.number(),
  p95LatencyMs: z.number(),
  faithfulness: z.number(),
  citationPrecision: z.number(),
});
export type EvaluationMetricsContract = z.infer<typeof EvaluationMetricsSchema>;

export const EvaluationReportSchema = z.object({
  suite: z.string(),
  target: z.string(),
  datasetVersion: z.string(),
  generatedAt: z.string().datetime(),
  judge: z.object({ name: z.string(), description: z.string() }),
  gate: z.object({ passed: z.boolean(), failures: z.array(z.string()) }),
  metrics: EvaluationMetricsSchema,
  modelCandidates: z.array(
    z.object({
      role: z.enum(['embedding', 'rerank', 'chat']),
      active: z.string(),
      candidates: z.array(z.string()),
      status: z.string(),
    }),
  ),
});
export type EvaluationReportContract = z.infer<typeof EvaluationReportSchema>;
