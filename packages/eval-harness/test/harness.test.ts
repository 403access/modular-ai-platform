import { describe, expect, test } from 'bun:test';
import { loadDataset } from '../src/dataset';
import { fixtureTarget, leakyFixtureTarget } from '../src/fixtures';
import { runEvaluation } from '../src/runner';
import { SUITES } from '../src/suites';

function requireSuite(id: string) {
  const suite = SUITES[id];
  if (suite === undefined) {
    throw new Error(`Test suite ${id} is not configured`);
  }
  return suite;
}

describe('E0 eval harness', () => {
  test('fixture target passes g0 smoke and produces cited answers', async () => {
    const suite = requireSuite('g0-smoke');
    const dataset = await loadDataset(suite.datasetPath);
    const run = await runEvaluation({
      suite: suite.id,
      dataset,
      target: fixtureTarget,
      gateConfig: suite.gate,
    });
    expect(run.gate.passed).toBe(true);
    expect(run.metrics.aclLeakExamples).toBe(0);
    expect(run.metrics.recallAtK).toBeGreaterThanOrEqual(0.8);
    expect(run.metrics.citationPresenceRate).toBeGreaterThanOrEqual(0.9);
    expect(run.metrics.abstentionAccuracy).toBe(1);
  });

  test('fixture target enforces ACLs and denies explicit-deny and partial ACLs', async () => {
    const suite = requireSuite('g4-acl-smoke');
    const dataset = await loadDataset(suite.datasetPath);
    const run = await runEvaluation({
      suite: suite.id,
      dataset,
      target: fixtureTarget,
      gateConfig: suite.gate,
    });
    expect(run.gate.passed).toBe(true);
    expect(run.metrics.aclLeakExamples).toBe(0);
    // HR user can see the salary document (allowed case g4-004).
    expect(run.results.find((result) => result.id === 'g4-004')?.recallHit).toBe(true);
    // Bob and Alice must not receive restricted documents.
    expect(run.results.find((result) => result.id === 'g4-001')?.leakedDocumentIds).toEqual([]);
    expect(run.results.find((result) => result.id === 'g4-003')?.leakedDocumentIds).toEqual([]);
  });

  test('leaky target fails the ACL gate (fail-closed smoke check)', async () => {
    const suite = requireSuite('g4-acl-smoke');
    const dataset = await loadDataset(suite.datasetPath);
    const run = await runEvaluation({
      suite: suite.id,
      dataset,
      target: leakyFixtureTarget,
      gateConfig: suite.gate,
    });
    expect(run.gate.passed).toBe(false);
    expect(run.metrics.aclLeakExamples).toBeGreaterThan(0);
    expect(run.gate.failures.some((failure) => failure.includes('ACL leak gate failed'))).toBe(
      true,
    );
    const leaked = run.results
      .filter((result) => result.aclLeak)
      .flatMap((r) => r.leakedDocumentIds);
    expect(leaked).toContain('doc_contract_2026');
    expect(leaked).toContain('doc_hr_salary_2026');
    expect(leaked).toContain('doc_legal_memo');
  });

  test('dataset loader rejects duplicate ids', async () => {
    const tempPath = `/tmp/map-eval-duplicate-${Date.now()}.jsonl`;
    const line = JSON.stringify({
      id: 'dup-1',
      dataset_version: 'test',
      locale: 'de',
      query_type: 'fact_lookup',
      question: 'Frage?',
      answerable: true,
      principal: { user_id: 'user:a' },
    });
    await Bun.write(tempPath, `${line}\n${line}\n`);
    await expect(loadDataset(tempPath)).rejects.toThrow('Duplicate example id');
  });
});
