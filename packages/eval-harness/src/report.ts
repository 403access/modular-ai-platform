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
    '> E0-Smoke-Lauf zur Validierung von Harness, Metriken und ACL-Gate. Kein G1-/G2-Qualitätsnachweis.',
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
