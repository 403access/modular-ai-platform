import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';

const ROOT = process.cwd();
const EXCLUDED_DIRS = new Set([
  '.git',
  'node_modules',
  'build',
  'dist',
  '.docusaurus',
  '.turbo',
  'reports',
  'coverage',
]);
const EXCLUDED_FILES = new Set(['bun.lock', 'package-lock.json']);
const TEXT_EXTENSIONS = new Set([
  '',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.json',
  '.jsonl',
  '.md',
  '.mdx',
  '.yml',
  '.yaml',
  '.css',
  '.html',
  '.sql',
  '.sh',
  '.toml',
  '.txt',
  '.conf',
  '.env',
  '.example',
]);

const PATTERNS: Array<{ id: string; regex: RegExp }> = [
  { id: 'aws-access-key', regex: /AKIA[0-9A-Z]{16}/g },
  { id: 'github-token', regex: /gh[pousr]_[A-Za-z0-9]{36,}/g },
  { id: 'github-fine-grained-token', regex: /github_pat_[A-Za-z0-9_]{60,}/g },
  { id: 'openai-style-key', regex: /sk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}/g },
  { id: 'private-key-block', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { id: 'slack-token', regex: /xox[baprs]-[A-Za-z0-9-]{10,}/g },
  { id: 'google-api-key', regex: /AIza[0-9A-Za-z_-]{35}/g },
];

type Finding = { file: string; line: number; pattern: string };

function shouldScanFile(name: string): boolean {
  if (EXCLUDED_FILES.has(name)) return false;
  if (name === '.DS_Store') return false;
  const extension = extname(name);
  if (name.startsWith('.env.')) return name === '.env.example';
  return TEXT_EXTENSIONS.has(extension);
}

async function walk(dir: string, findings: Finding[]): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      await walk(join(dir, entry.name), findings);
      continue;
    }
    if (!entry.isFile() || !shouldScanFile(entry.name)) continue;
    const fullPath = join(dir, entry.name);
    const content = await readFile(fullPath, 'utf8');
    const lines = content.split('\n');
    for (const [index, line] of lines.entries()) {
      if (line.includes('secret-scan:allow')) continue;
      for (const pattern of PATTERNS) {
        pattern.regex.lastIndex = 0;
        if (pattern.regex.test(line)) {
          findings.push({
            file: relative(ROOT, fullPath),
            line: index + 1,
            pattern: pattern.id,
          });
        }
      }
    }
  }
}

const findings: Finding[] = [];
await walk(ROOT, findings);

if (findings.length > 0) {
  console.error(`Secret scan failed: ${findings.length} potential secret(s) found.`);
  for (const finding of findings) {
    console.error(`  - ${finding.file}:${finding.line} (${finding.pattern})`);
  }
  console.error(
    'Remove the secret, rotate it if it was real, or annotate a verified false positive with "secret-scan:allow".',
  );
  process.exit(1);
}

console.log('Secret scan passed: no credential patterns detected.');
