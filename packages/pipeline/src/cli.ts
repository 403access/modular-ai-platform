import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { type PipelineSpec, validatePipelineSpec } from '@map/domain';
import { classifyPipelineError, dryRunPipeline } from './ingestion';

export type CliIo = {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
};

const MIME_BY_EXTENSION: Record<string, string> = {
  '.html': 'text/html',
  '.htm': 'text/html',
  '.md': 'text/markdown',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export type DryRunCliArgs = {
  files: string[];
  mimeType?: string;
  specJson?: string;
  sourceId?: string;
  tenantId?: string;
};

export function parseDryRunCliArgs(argv: readonly string[]): DryRunCliArgs {
  const args: DryRunCliArgs = { files: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === undefined) continue;
    if (arg === '--file' || arg === '-f') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error('--file requires a path');
      args.files.push(value);
      index += 1;
    } else if (arg === '--mime') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error('--mime requires a value');
      args.mimeType = value;
      index += 1;
    } else if (arg === '--spec') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error('--spec requires JSON');
      args.specJson = value;
      index += 1;
    } else if (arg === '--spec-file') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error('--spec-file requires a path');
      args.specJson = readFileSync(value, 'utf8');
      index += 1;
    } else if (arg === '--source-id') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error('--source-id requires a value');
      args.sourceId = value;
      index += 1;
    } else if (arg === '--tenant-id') {
      const value = argv[index + 1];
      if (value === undefined) throw new Error('--tenant-id requires a value');
      args.tenantId = value;
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      throw new Error(
        'Usage: pipeline-dry-run --file <path> [--file ...] [--mime <type>] [--spec <json>] [--spec-file <path>]',
      );
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (args.files.length === 0) throw new Error('At least one --file is required');
  return args;
}

/**
 * Dry-Run-CLI: führt Dokumente durch Parse/Enrich/Chunk (ohne Embeddings/Index-Schreiben)
 * und gibt Chunks inklusive Seiten-/Abschnittsbezug und Tokenzahl als JSON aus.
 */
export async function runDryRunCli(
  argv: readonly string[],
  io: CliIo = {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  },
): Promise<number> {
  let args: DryRunCliArgs;
  try {
    args = parseDryRunCliArgs(argv);
  } catch (error) {
    io.stderr(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  let spec: PipelineSpec | undefined;
  if (args.specJson !== undefined) {
    try {
      const raw = JSON.parse(args.specJson) as unknown;
      const validated = validatePipelineSpec(raw);
      if (!validated.ok) {
        io.stderr(
          `Invalid pipeline spec: ${validated.error.map((issue) => `${issue.path}: ${issue.message}`).join('; ')}\n`,
        );
        return 2;
      }
      spec = validated.value;
    } catch (error) {
      io.stderr(`Invalid spec JSON: ${error instanceof Error ? error.message : String(error)}\n`);
      return 2;
    }
  }
  const documents: Array<Record<string, unknown>> = [];
  for (const file of args.files) {
    let content: Uint8Array;
    try {
      content = new Uint8Array(readFileSync(file));
    } catch (error) {
      documents.push({
        file,
        error: `read_error: ${error instanceof Error ? error.message : String(error)}`,
        errorClass: 'input_error',
        chunks: [],
      });
      continue;
    }
    const mimeType =
      args.mimeType ?? MIME_BY_EXTENSION[extname(file).toLowerCase()] ?? 'text/plain';
    try {
      const result = await dryRunPipeline(
        {
          tenantId: args.tenantId ?? 'dry-run',
          sourceId: args.sourceId ?? 'dry-run',
          externalId: basename(file),
          canonicalUri: `file://${file}`,
          title: basename(file),
          mimeType,
          sourceModifiedAt: new Date(0).toISOString(),
          content,
        },
        spec === undefined ? {} : { spec },
      );
      documents.push({
        file,
        title: String(result.document.metadata.title ?? basename(file)),
        parser: result.parser.name,
        metadata: result.document.metadata,
        pages: result.document.pages.length,
        warnings: result.document.warnings,
        contentHash: result.contentHash,
        tokenCount: result.tokenCount,
        chunks: result.chunks,
        error: null,
      });
    } catch (error) {
      documents.push({
        file,
        error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
        errorClass: classifyPipelineError(error),
        chunks: [],
      });
    }
  }
  const tokenCount = documents.reduce(
    (sum, document) => sum + (typeof document.tokenCount === 'number' ? document.tokenCount : 0),
    0,
  );
  io.stdout(`${JSON.stringify({ documents, tokenCount }, null, 2)}\n`);
  const successes = documents.filter((document) => document.error === null).length;
  return successes > 0 ? 0 : 1;
}

if (import.meta.main) {
  const code = await runDryRunCli(process.argv.slice(2));
  process.exit(code);
}
