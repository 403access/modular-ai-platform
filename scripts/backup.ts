import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = resolve(ROOT, outIndex >= 0 ? (args[outIndex + 1] ?? 'backups') : 'backups');
const timestamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const dumpPath = join(outDir, `map-backup-${timestamp}.dump`);
const user = process.env.POSTGRES_USER ?? 'map';
const database = process.env.POSTGRES_DB ?? 'map';

await mkdir(outDir, { recursive: true });
const proc = Bun.spawn(
  [
    'docker',
    'compose',
    '--profile',
    'core',
    '-f',
    'deploy/compose/docker-compose.yml',
    'exec',
    '-T',
    'postgres',
    'pg_dump',
    '-U',
    user,
    '-d',
    database,
    '--format=custom',
    '--no-owner',
  ],
  { cwd: ROOT, stdout: 'pipe', stderr: 'pipe' },
);
const [bytes, stderr, exitCode] = await Promise.all([
  new Response(proc.stdout).arrayBuffer(),
  new Response(proc.stderr).text(),
  proc.exited,
]);
if (exitCode !== 0) {
  console.error(`Backup fehlgeschlagen (Exit ${exitCode}): ${stderr.trim()}`);
  process.exit(1);
}
const buffer = new Uint8Array(bytes);
await writeFile(dumpPath, buffer);
const sha256 = createHash('sha256').update(buffer).digest('hex');
const manifest = {
  createdAt: new Date().toISOString(),
  dumpPath,
  bytes: buffer.byteLength,
  sha256,
  database: { user, database },
  restoreCommand: `bun run ops:restore -- --file ${dumpPath} --yes`,
};
await writeFile(`${dumpPath}.manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify(manifest, null, 2));
