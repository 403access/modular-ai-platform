import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const ROOT = process.cwd();

const ALLOWED_LICENSES = new Set([
  'MIT',
  'MIT-0',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
  '0BSD',
  'MPL-2.0',
  'CC0-1.0',
  'Unlicense',
  'BlueOak-1.0.0',
  'Python-2.0',
  'Artistic-2.0',
  'Zlib',
  'WTFPL',
  'EUPL-1.2',
]);
const DENIED_LICENSES = new Set([
  'AGPL-3.0',
  'AGPL-3.0-only',
  'AGPL-3.0-or-later',
  'GPL-2.0',
  'GPL-3.0',
  'GPL-3.0-only',
  'GPL-3.0-or-later',
  'SSPL-1.0',
  'BUSL-1.1',
  'Commons-Clause',
]);

type PackageJson = {
  name?: string;
  license?: string | { type?: string };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

type Violation = { package: string; dependency?: string; license: string; reason: string };

function licenseString(value: PackageJson['license']): string | null {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'object' && value !== null && typeof value.type === 'string') {
    return value.type.trim();
  }
  return null;
}

function normalizeToken(token: string): string {
  return token
    .trim()
    .replace(/^\(+|\)+$/g, '')
    .replace(/\+$/, '');
}

/** Einfache SPDX-Ausdrucksprüfung: OR = eine Alternative erlaubt, AND = alle erlaubt. */
function isAllowedExpression(expression: string): boolean {
  const orParts = expression.split(/\s+OR\s+/i);
  return orParts.some((orPart) => {
    const andParts = orPart.split(/\s+AND\s+/i);
    return andParts.every((andPart) => {
      const token = normalizeToken(andPart);
      if (DENIED_LICENSES.has(token)) return false;
      return ALLOWED_LICENSES.has(token) || token === 'Apache-2.0 WITH LLVM-exception';
    });
  });
}

async function readJson(path: string): Promise<PackageJson | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as PackageJson;
  } catch {
    return null;
  }
}

/**
 * Löst ein direct dependency aus Sicht des jeweiligen Workspaces auf – auch bei
 * isoliertem Bun-Linker (`node_modules/.bun` + Workspace-`node_modules`).
 */
async function readInstalledDependency(
  manifestDir: string,
  dependency: string,
): Promise<PackageJson | null> {
  try {
    const entry = Bun.resolveSync(dependency, resolve(ROOT, manifestDir));
    let current = dirname(entry);
    while (true) {
      const manifest = await readJson(join(current, 'package.json'));
      if (manifest !== null && manifest.name === dependency) {
        return manifest;
      }
      const parent = dirname(current);
      if (parent === current) break;
      current = parent;
    }
  } catch {
    // Typ-only-Pakete (z. B. @types/react) haben keinen auflösbaren Entry-Point.
  }
  for (const base of [resolve(ROOT, manifestDir), ROOT]) {
    const manifest = await readJson(join(base, 'node_modules', dependency, 'package.json'));
    if (manifest !== null) return manifest;
  }
  return null;
}

async function workspacePackageJsons(): Promise<Array<{ dir: string; json: PackageJson }>> {
  const result: Array<{ dir: string; json: PackageJson }> = [];
  for (const group of ['apps', 'packages', 'connectors']) {
    let entries: Array<{ name: string; isDirectory(): boolean }>;
    try {
      entries = await readdir(join(ROOT, group), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const dir = join(group, entry.name);
      const json = await readJson(join(ROOT, dir, 'package.json'));
      if (json !== null) result.push({ dir, json });
    }
  }
  const e2eManifest = await readJson(join(ROOT, 'e2e', 'package.json'));
  if (e2eManifest !== null) result.push({ dir: 'e2e', json: e2eManifest });
  return result;
}

const violations: Violation[] = [];
const root = await readJson(join(ROOT, 'package.json'));
if (root === null) {
  console.error('Root package.json not found');
  process.exit(1);
}
const workspaces = await workspacePackageJsons();
const manifests = [{ dir: '.', json: root }, ...workspaces];

let checkedDirectDependencies = 0;
for (const manifest of manifests) {
  const ownLicense = licenseString(manifest.json.license);
  if (ownLicense === null || !isAllowedExpression(ownLicense)) {
    violations.push({
      package: manifest.json.name ?? manifest.dir,
      license: ownLicense ?? 'missing',
      reason: 'workspace/root package must declare an allowed license (expected Apache-2.0)',
    });
  }
  if (ownLicense !== 'Apache-2.0') {
    violations.push({
      package: manifest.json.name ?? manifest.dir,
      license: ownLicense ?? 'missing',
      reason: 'workspace/root packages must use Apache-2.0 in the H5.1 baseline',
    });
  }

  const dependencies = {
    ...(manifest.json.dependencies ?? {}),
    ...(manifest.json.devDependencies ?? {}),
  };
  for (const [dependency, version] of Object.entries(dependencies)) {
    if (version.startsWith('workspace:')) continue;
    checkedDirectDependencies += 1;
    const dependencyJson = await readInstalledDependency(manifest.dir, dependency);
    if (dependencyJson === null) {
      violations.push({
        package: manifest.json.name ?? manifest.dir,
        dependency,
        license: 'not installed',
        reason: 'dependency not found in node_modules (run bun install first)',
      });
      continue;
    }
    const dependencyLicense = licenseString(dependencyJson.license);
    if (dependencyLicense === null) {
      violations.push({
        package: manifest.json.name ?? manifest.dir,
        dependency,
        license: 'missing',
        reason: 'dependency has no license field',
      });
      continue;
    }
    if (!isAllowedExpression(dependencyLicense)) {
      violations.push({
        package: manifest.json.name ?? manifest.dir,
        dependency,
        license: dependencyLicense,
        reason: 'dependency license is not on the direct-dependency allowlist or is denied',
      });
    }
  }
}

if (violations.length > 0) {
  console.error(`License gate failed: ${violations.length} violation(s).`);
  for (const violation of violations) {
    console.error(
      `  - ${violation.package}${violation.dependency ? ` -> ${violation.dependency}` : ''} [${violation.license}]: ${violation.reason}`,
    );
  }
  process.exit(1);
}

console.log(
  `License gate passed: ${manifests.length} manifests (Apache-2.0) and ${checkedDirectDependencies} direct dependencies checked. Transitive/full SBOM scanning follows with the release pipeline (H7.4).`,
);
