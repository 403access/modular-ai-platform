import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = process.cwd();
type PackageJson = {
  name?: string;
  version?: string;
  license?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

async function readJson(path: string): Promise<PackageJson | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as PackageJson;
  } catch {
    return null;
  }
}

const root = await readJson(join(ROOT, 'package.json'));
if (root === null) throw new Error('package.json not found');
const components: Array<Record<string, unknown>> = [];
const seen = new Set<string>();
for (const pattern of ['apps', 'packages', 'connectors', 'e2e']) {
  let entries: string[] = [];
  try {
    entries = await readdir(join(ROOT, pattern));
  } catch {
    continue;
  }
  for (const entry of entries.sort()) {
    const manifest = await readJson(join(ROOT, pattern, entry, 'package.json'));
    if (manifest?.name === undefined) continue;
    if (seen.has(manifest.name)) continue;
    seen.add(manifest.name);
    components.push({
      type: 'application',
      'bom-ref': `${manifest.name}@${manifest.version ?? '0.0.0'}`,
      name: manifest.name,
      version: manifest.version ?? '0.0.0',
      licenses: [{ license: { id: manifest.license ?? 'Apache-2.0' } }],
      properties: [{ name: 'map:workspacePath', value: `${pattern}/${entry}` }],
    });
    for (const [dep, range] of Object.entries({
      ...(manifest.dependencies ?? {}),
    })) {
      if (dep.startsWith('@map/') || seen.has(dep)) continue;
      seen.add(dep);
      components.push({
        type: 'library',
        'bom-ref': `${dep}@${range}`,
        name: dep,
        version: range,
        properties: [{ name: 'map:dependencyRange', value: range }],
      });
    }
  }
}
const sbom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  version: 1,
  metadata: {
    timestamp: new Date().toISOString(),
    tools: [{ vendor: 'Modular AI Platform', name: 'map-sbom', version: root.version ?? '0.1.0' }],
    component: {
      type: 'application',
      name: root.name ?? 'modular-ai-platform',
      version: root.version ?? '0.1.0',
      licenses: [{ license: { id: root.license ?? 'Apache-2.0' } }],
    },
  },
  components,
};
await mkdir(join(ROOT, 'reports'), { recursive: true });
const out = join(ROOT, 'reports', 'sbom.cdx.json');
await writeFile(out, `${JSON.stringify(sbom, null, 2)}\n`);
console.log(`SBOM geschrieben: ${out} (${components.length} Komponenten)`);
