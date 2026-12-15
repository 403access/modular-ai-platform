import { minimatch } from 'minimatch';

export type PathFilterConfig = {
  readonly include?: readonly string[];
  readonly exclude?: readonly string[];
};

function normalizePath(input: string): string {
  return input
    .replaceAll('\\', '/')
    .replace(/^\.?\//, '')
    .replace(/^\/+/, '');
}

/**
 * Kompiliert Include-/Exclude-Globs (z. B. PDF-Dateien oder tmp-Ordner) für Pfade,
 * S3-Keys und URL-Pfade. Leere Include-Liste bedeutet „alles inklusive“.
 */
export function createPathFilter(config: PathFilterConfig): (path: string) => boolean {
  const include = (config.include ?? []).map((pattern) => normalizePath(pattern));
  const exclude = (config.exclude ?? []).map((pattern) => normalizePath(pattern));
  const options = { dot: true, nocase: true, matchBase: false } as const;

  return (rawPath: string): boolean => {
    const candidate = normalizePath(rawPath);
    if (candidate === '') return false;
    const included =
      include.length === 0 || include.some((pattern) => minimatch(candidate, pattern, options));
    if (!included) return false;
    return !exclude.some((pattern) => minimatch(candidate, pattern, options));
  };
}

export function normalizeRelativePath(input: string): string {
  return normalizePath(input);
}
