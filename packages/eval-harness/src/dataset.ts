import { readFile } from 'node:fs/promises';
import { type EvalExample, EvalExampleSchema } from './schema';

export async function loadDataset(path: string): Promise<EvalExample[]> {
  const raw = await readFile(path, 'utf8');
  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  if (lines.length === 0) {
    throw new Error(`Dataset ${path} is empty`);
  }

  const examples: EvalExample[] = [];
  const seenIds = new Set<string>();
  for (const [index, line] of lines.entries()) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(line);
    } catch (error) {
      throw new Error(
        `Invalid JSON in ${path} line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    const parsed = EvalExampleSchema.safeParse(parsedJson);
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
        .join('; ');
      throw new Error(`Invalid example in ${path} line ${index + 1}: ${detail}`);
    }
    if (seenIds.has(parsed.data.id)) {
      throw new Error(`Duplicate example id "${parsed.data.id}" in ${path}`);
    }
    seenIds.add(parsed.data.id);
    examples.push(parsed.data);
  }
  return examples;
}
