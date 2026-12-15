import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { loadDataset } from './dataset';
import { citedFixtureTarget, fixtureTarget, leakyFixtureTarget } from './fixtures';
import { renderMarkdownReport, writeReports } from './report';
import { runEvaluation } from './runner';
import type { EvalTarget } from './schema';
import { SUITES } from './suites';

function usage(): string {
  return [
    'map-eval – Evaluations-Harness (E0)',
    '',
    'Verwendung:',
    '  bun run packages/eval-harness/src/cli.ts run --suite <g0-smoke|g4-acl-smoke> [Optionen]',
    '',
    'Optionen:',
    '  --suite <id>           Suite aus src/suites.ts (Pflicht)',
    '  --target <name>        fixture (Standard) | fixture-cited | fixture-leaky',
    '  --dataset <pfad>       Optionaler JSONL-Pfad (überschreibt Suite-Dataset)',
    '  --out <verzeichnis>    Report-Verzeichnis (Standard: reports)',
    '  --min-recall <0..1>    Optionales Recall-Gate',
    '  --min-citations <0..1> Optionales Citation-Gate',
    '  --help                 Hilfe anzeigen',
    '',
  ].join('\n');
}

function selectTarget(name: string): EvalTarget {
  switch (name) {
    case 'fixture':
      return fixtureTarget;
    case 'fixture-cited':
      return citedFixtureTarget;
    case 'fixture-leaky':
      return leakyFixtureTarget;
    default:
      throw new Error(
        `Unknown target "${name}" (supported: fixture, fixture-cited, fixture-leaky)`,
      );
  }
}

function parseRatio(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    throw new Error(`${name} must be a number between 0 and 1`);
  }
  return parsed;
}

async function main(): Promise<number> {
  const { positionals, values } = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: {
      suite: { type: 'string' },
      target: { type: 'string', default: 'fixture' },
      dataset: { type: 'string' },
      out: { type: 'string', default: 'reports' },
      'min-recall': { type: 'string' },
      'min-citations': { type: 'string' },
      help: { type: 'boolean', default: false },
    },
  });

  if (values.help || positionals[0] !== 'run') {
    console.log(usage());
    return values.help ? 0 : 2;
  }

  const suiteId = values.suite;
  const suite = suiteId === undefined ? undefined : SUITES[suiteId];
  if (suite === undefined) {
    console.error(`Unknown or missing --suite. Available: ${Object.keys(SUITES).join(', ')}`);
    return 2;
  }
  const target = selectTarget(values.target ?? 'fixture');
  const dataset = await loadDataset(resolve(values.dataset ?? suite.datasetPath));
  const minRecall = parseRatio(values['min-recall'], '--min-recall');
  const minCitations = parseRatio(values['min-citations'], '--min-citations');

  const run = await runEvaluation({
    suite: suite.id,
    dataset,
    target,
    gateConfig: {
      ...suite.gate,
      ...(minRecall === undefined ? {} : { minRecallAtK: minRecall }),
      ...(minCitations === undefined ? {} : { minCitationPresenceRate: minCitations }),
    },
  });

  const outDir = resolve(values.out ?? 'reports');
  const paths = await writeReports(run, outDir);

  const { metrics, gate } = run;
  console.log(`\nmap-eval: ${run.suite} (target=${run.target}, dataset=${run.datasetVersion})`);
  console.log(
    `Beispiele: ${metrics.totalExamples} | Recall@k: ${(metrics.recallAtK * 100).toFixed(1)} % | Citation Presence: ${(metrics.citationPresenceRate * 100).toFixed(1)} % | Abstention: ${(metrics.abstentionAccuracy * 100).toFixed(1)} % | ACL-Leaks: ${metrics.aclLeakExamples}`,
  );
  console.log(
    `Faithfulness: ${(metrics.faithfulness * 100).toFixed(1)} % | Citation Precision: ${(metrics.citationPrecision * 100).toFixed(1)} % | p95: ${metrics.p95LatencyMs.toFixed(2)} ms`,
  );
  console.log(`Gate: ${gate.passed ? 'BESTANDEN' : 'FEHLGESCHLAGEN'}`);
  for (const failure of gate.failures) {
    console.error(`  - ${failure}`);
  }
  console.log(`Report: ${paths.markdownPath} (JSON: ${paths.jsonPath})`);
  if (!gate.passed) {
    console.log(renderMarkdownReport(run));
  }
  return gate.passed ? 0 : 1;
}

try {
  const code = await main();
  process.exit(code);
} catch (error) {
  console.error(`map-eval error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
}
