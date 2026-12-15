import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { EvalRunResult } from './runner';

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)} %`;
}

export function renderMarkdownReport(run: EvalRunResult): string {
  const { metrics, gate } = run;
  const lines: string[] = [
    `# Evaluationsreport – ${run.suite}`,
    '',
    `- **Run-ID:** ${run.runId}`,
    `- **Zeitraum:** ${run.startedAt} – ${run.finishedAt}`,
    `- **Dataset-Version:** ${run.datasetVersion}`,
    `- **Target:** ${run.target}`,
    `- **Gate:** ${gate.passed ? 'BESTANDEN' : 'FEHLGESCHLAGEN'}`,
    '',
    '## Metriken',
    '',
    '| Metrik | Wert | Gate |',
    '| --- | --- | --- |',
    `| Beispiele gesamt | ${metrics.totalExamples} | – |`,
    `| Antwortbare Beispiele | ${metrics.answerableExamples} | – |`,
    `| Nicht antwortbare Beispiele | ${metrics.unanswerableExamples} | – |`,
    `| Recall@k | ${formatPercent(metrics.recallAtK)} | ≥ ${formatPercent(run.gateConfig.minRecallAtK)} |`,
    `| Citation Presence Rate | ${formatPercent(metrics.citationPresenceRate)} | ≥ ${formatPercent(run.gateConfig.minCitationPresenceRate)} |`,
    `| Abstention Accuracy | ${formatPercent(metrics.abstentionAccuracy)} | – |`,
    `| ACL-Leak-Beispiele | ${metrics.aclLeakExamples} | ≤ ${run.gateConfig.maxAclLeaks} |`,
    `| ACL-Leak-Rate | ${formatPercent(metrics.aclLeakRate)} | – |`,
    `| Fehler | ${metrics.errorCount} | 0 |`,
    `| Ø Latenz (Fixture) | ${metrics.averageLatencyMs.toFixed(2)} ms | – |`,
    `| p95-Latenz | ${metrics.p95LatencyMs.toFixed(2)} ms | ${run.gateConfig.maxP95LatencyMs === undefined ? '–' : `≤ ${run.gateConfig.maxP95LatencyMs} ms`} |`,
    `| Faithfulness (Judge v1) | ${formatPercent(metrics.faithfulness)} | ${run.gateConfig.minFaithfulness === undefined ? '–' : `≥ ${formatPercent(run.gateConfig.minFaithfulness)}`} |`,
    `| Citation Precision (Judge v1) | ${formatPercent(metrics.citationPrecision)} | ${run.gateConfig.minCitationPrecision === undefined ? '–' : `≥ ${formatPercent(run.gateConfig.minCitationPrecision)}`} |`,
    '',
  ];

  if (!gate.passed) {
    lines.push('## Gate-Fehler', '');
    for (const failure of gate.failures) {
      lines.push(`- ${failure}`);
    }
    lines.push('');
  }

  lines.push(
    '## Einzelergebnisse',
    '',
    '| ID | Typ | Principal | Status | Zitate | Recall | ACL-Leak |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  );
  for (const result of run.results) {
    const citations = result.citations.map((citation) => citation.documentId).join(', ') || '–';
    const leak = result.aclLeak ? `JA (${result.leakedDocumentIds.join(', ')})` : 'nein';
    lines.push(
      `| ${result.id} | ${result.queryType} | ${result.principal} | ${result.responseStatus} | ${citations} | ${
        result.recallHit === null ? '–' : result.recallHit ? 'Treffer' : 'verfehlt'
      } | ${leak} |`,
    );
  }
  lines.push(
    '',
    '> Judge v1 ist ein deterministischer Token-Overlap-Judge (kein LLM-Judge) zur reproduzierbaren Baseline-Kalibrierung. Ein LLM-/menschlich kalibrierter Judge auf Referenzhardware ist für die formale G1-Abnahme in H5.5 nachzuziehen.',
    '',
  );
  return lines.join('\n');
}

export async function writeReports(
  run: EvalRunResult,
  outDir: string,
): Promise<{ jsonPath: string; markdownPath: string }> {
  await mkdir(outDir, { recursive: true });
  const base = `${run.suite}-${run.target}`;
  const jsonPath = join(outDir, `${base}.json`);
  const markdownPath = join(outDir, `${base}.md`);
  await writeFile(jsonPath, `${JSON.stringify(run, null, 2)}\n`, 'utf8');
  await writeFile(markdownPath, renderMarkdownReport(run), 'utf8');
  return { jsonPath, markdownPath };
}
