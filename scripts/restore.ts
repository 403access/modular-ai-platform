import { existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const fileIndex = args.findIndex((arg) => arg === '--file' || arg === '-f');
const fileArg = fileIndex >= 0 ? args[fileIndex + 1] : args.find((arg) => !arg.startsWith('--'));
if (fileArg === undefined) {
  console.error('Usage: bun run scripts/restore.ts --file <backup.dump> --yes');
  process.exit(2);
}
if (!args.includes('--yes') && process.env.RESTORE_CONFIRM !== 'yes') {
  console.error(
    'Restore überschreibt die Datenbank. Bestätigen mit --yes oder RESTORE_CONFIRM=yes.',
  );
  process.exit(2);
}
const dumpPath = resolve(ROOT, fileArg);
if (!existsSync(dumpPath)) {
  console.error(`Backup-Datei nicht gefunden: ${dumpPath}`);
  process.exit(1);
}
const user = process.env.POSTGRES_USER ?? 'map';
const database = process.env.POSTGRES_DB ?? 'map';
const input = new Uint8Array(await Bun.file(dumpPath).arrayBuffer());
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
    'pg_restore',
    '--clean',
    '--if-exists',
    '--no-owner',
    '--single-transaction',
    '-U',
    user,
    '-d',
    database,
  ],
  { cwd: ROOT, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' },
);
await proc.stdin.write(input);
await proc.stdin.end();
const [stdout, stderr, exitCode] = await Promise.all([
  new Response(proc.stdout).text(),
  new Response(proc.stderr).text(),
  proc.exited,
]);
if (exitCode !== 0) {
  console.error(`Restore fehlgeschlagen (Exit ${exitCode}): ${stderr.trim() || stdout.trim()}`);
  process.exit(1);
}
console.log(`Restore erfolgreich aus ${basename(dumpPath)}; danach 'bun run db:verify' ausführen.`);
