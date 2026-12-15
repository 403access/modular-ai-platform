export type EnvSource = Record<string, string | undefined>;

export function envString(name: string, fallback: string, env: EnvSource = process.env): string {
  const value = env[name];
  return value === undefined || value.trim() === '' ? fallback : value.trim();
}

export function envPort(name: string, fallback: number, env: EnvSource = process.env): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Environment variable ${name} must be a valid TCP port (got "${raw}")`);
  }
  return port;
}

export function envBoolean(name: string, fallback: boolean, env: EnvSource = process.env): boolean {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const normalized = raw.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }
  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }
  throw new Error(`Environment variable ${name} must be a boolean (got "${raw}")`);
}

export function envUrl(name: string, fallback: string, env: EnvSource = process.env): string {
  const raw = envString(name, fallback, env);
  try {
    new URL(raw);
  } catch {
    throw new Error(`Environment variable ${name} must be a valid URL (got "${raw}")`);
  }
  return raw;
}

export function appVersion(env: EnvSource = process.env): string {
  return envString('MAP_VERSION', '0.1.0', env);
}
