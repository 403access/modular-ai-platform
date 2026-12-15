import { aggregateMetrics, type EvalMetrics, type ExampleResult, evaluateExample } from './metrics';
import { type EvalExample, EvalResponseSchema, type EvalTarget } from './schema';

export type GateConfig = {
  readonly minRecallAtK: number;
  readonly minCitationPresenceRate: number;
  readonly maxAclLeaks: number;
  readonly minFaithfulness?: number;
  readonly minCitationPrecision?: number;
  readonly maxP95LatencyMs?: number;
};

export type GateResult = {
  readonly passed: boolean;
  readonly failures: readonly string[];
};

export type EvalRunResult = {
  readonly runId: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly suite: string;
  readonly datasetVersion: string;
  readonly target: string;
  readonly gateConfig: GateConfig;
  readonly metrics: EvalMetrics;
  readonly gate: GateResult;
  readonly results: readonly ExampleResult[];
};

export async function runEvaluation(input: {
  suite: string;
  dataset: readonly EvalExample[];
  target: EvalTarget;
  gateConfig: GateConfig;
}): Promise<EvalRunResult> {
  const startedAt = new Date().toISOString();
  const results: ExampleResult[] = [];

  for (const example of input.dataset) {
    const start = performance.now();
    let response: ReturnType<typeof EvalResponseSchema.parse>;
    try {
      response = EvalResponseSchema.parse(await input.target.answer(example));
    } catch (error) {
      response = {
        status: 'error',
        answer: error instanceof Error ? error.message : String(error),
        citations: [],
      };
    }
    results.push(
      evaluateExample(example, response, Math.round((performance.now() - start) * 100) / 100),
    );
  }

  const metrics = aggregateMetrics(results);
  const failures: string[] = [];
  if (metrics.aclLeakExamples > input.gateConfig.maxAclLeaks) {
    failures.push(
      `ACL leak gate failed: ${metrics.aclLeakExamples} example(s) leaked restricted documents (allowed: ${input.gateConfig.maxAclLeaks})`,
    );
  }
  if (metrics.errorCount > 0) {
    failures.push(`Target returned ${metrics.errorCount} error response(s)`);
  }
  if (metrics.recallAtK < input.gateConfig.minRecallAtK) {
    failures.push(
      `Recall gate failed: ${metrics.recallAtK.toFixed(3)} < ${input.gateConfig.minRecallAtK.toFixed(3)}`,
    );
  }
  if (metrics.citationPresenceRate < input.gateConfig.minCitationPresenceRate) {
    failures.push(
      `Citation gate failed: ${metrics.citationPresenceRate.toFixed(3)} < ${input.gateConfig.minCitationPresenceRate.toFixed(3)}`,
    );
  }
  if (
    input.gateConfig.minFaithfulness !== undefined &&
    metrics.faithfulness < input.gateConfig.minFaithfulness
  ) {
    failures.push(
      `Faithfulness gate failed: ${metrics.faithfulness.toFixed(3)} < ${input.gateConfig.minFaithfulness.toFixed(3)}`,
    );
  }
  if (
    input.gateConfig.minCitationPrecision !== undefined &&
    metrics.citationPrecision < input.gateConfig.minCitationPrecision
  ) {
    failures.push(
      `Citation precision gate failed: ${metrics.citationPrecision.toFixed(3)} < ${input.gateConfig.minCitationPrecision.toFixed(3)}`,
    );
  }
  if (
    input.gateConfig.maxP95LatencyMs !== undefined &&
    metrics.p95LatencyMs > input.gateConfig.maxP95LatencyMs
  ) {
    failures.push(
      `p95 latency gate failed: ${metrics.p95LatencyMs.toFixed(2)} ms > ${input.gateConfig.maxP95LatencyMs} ms`,
    );
  }

  return {
    runId: `evr_${Date.now().toString(36)}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    suite: input.suite,
    datasetVersion: [...new Set(input.dataset.map((example) => example.dataset_version))].join(','),
    target: input.target.name,
    gateConfig: input.gateConfig,
    metrics,
    gate: { passed: failures.length === 0, failures },
    results,
  };
}
