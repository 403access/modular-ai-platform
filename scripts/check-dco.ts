import { $ } from 'bun';

/**
 * DCO-Check für Pull Requests: Jeder Nicht-Merge-Commit im Bereich
 * `DCO_BASE_REF..HEAD` muss eine `Signed-off-by:`-Zeile enthalten (`git commit -s`).
 */
const baseRef = process.env.DCO_BASE_REF ?? 'origin/main';
const headRef = process.env.DCO_HEAD_REF ?? 'HEAD';

let output: string;
try {
  output = await $`git log --no-merges --format=%H%x00%B%x1e ${`${baseRef}..${headRef}`}`.text();
} catch (error) {
  console.error(`DCO check could not read git history (${baseRef}..${headRef}).`);
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(2);
}

const commits = output
  .split('\x1e')
  .map((entry) => entry.trim())
  .filter((entry) => entry !== '')
  .map((entry) => {
    const [hash = '', body = ''] = entry.split('\x00');
    return { hash: hash.trim(), body };
  });

if (commits.length === 0) {
  console.log(`DCO check: no non-merge commits in ${baseRef}..${headRef}.`);
  process.exit(0);
}

const missing = commits.filter((commit) => !/^Signed-off-by: .+ <[^>]+>$/m.test(commit.body));

if (missing.length > 0) {
  console.error(`DCO check failed: ${missing.length} commit(s) without Signed-off-by.`);
  for (const commit of missing) {
    console.error(`  - ${commit.hash.slice(0, 12)}`);
  }
  console.error('Amend or rebase with `git commit -s` (Signed-off-by: Name <email>).');
  process.exit(1);
}

console.log(`DCO check passed for ${commits.length} commit(s) in ${baseRef}..${headRef}.`);
