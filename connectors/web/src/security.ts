import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export type AddressCategory =
  | 'public'
  | 'private'
  | 'loopback'
  | 'link_local'
  | 'metadata'
  | 'multicast'
  | 'unspecified'
  | 'invalid';

export type LookupAddress = { address: string; family?: number };
export type LookupFn = (hostname: string) => Promise<LookupAddress[]>;

export const METADATA_ADDRESSES = new Set(['169.254.169.254', 'fd00:ec2::254', '100.100.100.200']);

function classifyIpv4(address: string): AddressCategory {
  const parts = address.split('.').map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return 'invalid';
  }
  const [a, b] = parts as [number, number, number, number];
  if (a === 0) return 'unspecified';
  if (a === 127) return 'loopback';
  if (a === 169 && b === 254) return 'metadata'; // link-local inkl. Cloud-Metadaten
  if (a === 10) return 'private';
  if (a === 172 && b >= 16 && b <= 31) return 'private';
  if (a === 192 && b === 168) return 'private';
  if (a === 100 && b >= 64 && b <= 127) return 'private'; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return 'private';
  if (a >= 224 && a <= 239) return 'multicast';
  if (a >= 240) return 'private'; // reserviert/broadcast
  return 'public';
}

function expandIpv6(address: string): number[] | null {
  let lower = address.toLowerCase().split('%')[0] ?? '';
  if (!lower.includes(':')) return null;
  // Eingebettete IPv4-Schreibweise (z. B. ::ffff:127.0.0.1) in zwei Hex-Gruppen umwandeln.
  const ipv4Tail = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Tail !== null) {
    const octets = ipv4Tail.slice(1, 5).map((part) => Number(part));
    if (
      octets.length !== 4 ||
      octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
    ) {
      return null;
    }
    const [a = 0, b = 0, c = 0, d = 0] = octets as [number, number, number, number];
    const high = ((a << 8) | b).toString(16);
    const low = ((c << 8) | d).toString(16);
    lower = `${lower.slice(0, ipv4Tail.index)}${high}:${low}`;
  }
  const halves = lower.split('::');
  if (halves.length > 2) return null;
  const head = halves[0] === '' ? [] : (halves[0] ?? '').split(':');
  const tail = halves.length === 2 && halves[1] !== '' ? (halves[1] ?? '').split(':') : [];
  const missing = 8 - (head.length + tail.length);
  if (halves.length === 1 && head.length !== 8) return null;
  if (missing < 0) return null;
  const groups = [...head, ...new Array<string>(missing).fill('0'), ...tail].map((group) =>
    Number.parseInt(group, 16),
  );
  if (
    groups.length !== 8 ||
    groups.some((group) => !Number.isInteger(group) || group < 0 || group > 0xffff)
  ) {
    return null;
  }
  return groups;
}

function classifyIpv6(address: string): AddressCategory {
  const groups = expandIpv6(address);
  if (groups === null) return 'invalid';
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups;

  const isZeroPrefix = g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0;
  if (isZeroPrefix && g5 === 0xffff) {
    // IPv4-gemappt: ::ffff:a.b.c.d
    const ipv4 = `${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`;
    const category = classifyIpv4(ipv4);
    return category === 'public' ? 'public' : category;
  }
  if (isZeroPrefix && g5 === 0 && g6 === 0 && g7 === 0) return 'unspecified';
  if (isZeroPrefix && g5 === 0 && g6 === 0 && g7 === 1) return 'loopback';
  if ((g0 & 0xffc0) === 0xfe80) return 'link_local';
  if ((g0 & 0xffc0) === 0xfec0) return 'private'; // site-local (deprecated)
  if ((g0 & 0xfe00) === 0xfc00) return 'private'; // unique local fc00::/7
  if ((g0 & 0xff00) === 0xff00) return 'multicast';
  return 'public';
}

/** Klassifiziert IPv4/IPv6-Adressen für Egress-/SSRF-Schutz. */
export function classifyAddress(address: string): AddressCategory {
  const normalized = address.trim().toLowerCase();
  const family = isIP(normalized);
  if (family === 4) return classifyIpv4(normalized);
  if (family === 6) return classifyIpv6(normalized);
  return 'invalid';
}

export function isBlockedAddress(address: string): boolean {
  return classifyAddress(address) !== 'public';
}

export function isMetadataOrLinkLocal(address: string): boolean {
  const category = classifyAddress(address);
  return (
    category === 'metadata' ||
    category === 'link_local' ||
    category === 'multicast' ||
    category === 'unspecified'
  );
}

export function isHostAllowed(url: URL, allowedHosts: readonly string[]): boolean {
  const host = url.host.toLowerCase();
  const hostname = url.hostname.toLowerCase();
  return allowedHosts.some((rawEntry) => {
    const entry = rawEntry.trim().toLowerCase();
    if (entry === '') return false;
    return entry === host || (!entry.includes(':') && entry === hostname);
  });
}

export class WebSecurityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'WebSecurityError';
    this.code = code;
  }
}

export const defaultLookup: LookupFn = async (hostname) => {
  const results = await dnsLookup(hostname, { all: true, verbatim: true });
  return results.map((entry) => ({ address: entry.address, family: entry.family }));
};

/**
 * Prüft URL, Allowlist und DNS-Auflösung gegen SSRF (private, Loopback-, Link-Local-
 * und Metadaten-Adressen). `allowPrivateNetwork` erlaubt private/Loopback-Ziele
 * ausschließlich für explizit konfigurierte interne/Test-Quellen; Metadaten- und
 * Link-Local-Adressen bleiben immer blockiert.
 */
export async function assertUrlAllowed(
  rawUrl: string,
  options: {
    allowedHosts: readonly string[];
    allowPrivateNetwork: boolean;
    lookup?: LookupFn;
  },
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new WebSecurityError('invalid_url', `Invalid URL: ${rawUrl}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new WebSecurityError(
      'unsupported_protocol',
      `Only http/https URLs are allowed: ${url.protocol}`,
    );
  }
  if (url.username !== '' || url.password !== '') {
    throw new WebSecurityError(
      'credentials_in_url',
      'URLs with embedded credentials are not allowed',
    );
  }
  if (!isHostAllowed(url, options.allowedHosts)) {
    throw new WebSecurityError('host_not_allowed', `Host ${url.host} is not in allowedHosts`);
  }

  // IP-Literale direkt klassifizieren (kein DNS nötig); sonst auflösen.
  const literalCategory = classifyAddress(url.hostname.replace(/^\[|\]$/g, ''));
  const addresses: LookupAddress[] =
    literalCategory === 'invalid'
      ? await (options.lookup ?? defaultLookup)(url.hostname).catch((error: unknown) => {
          throw new WebSecurityError(
            'dns_error',
            `DNS lookup for ${url.hostname} failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        })
      : [{ address: url.hostname.replace(/^\[|\]$/g, '') }];

  if (addresses.length === 0) {
    throw new WebSecurityError('dns_error', `No DNS records for ${url.hostname}`);
  }
  for (const entry of addresses) {
    const category = classifyAddress(entry.address);
    if (category === 'invalid') {
      throw new WebSecurityError('invalid_address', `Invalid resolved address: ${entry.address}`);
    }
    if (isMetadataOrLinkLocal(entry.address)) {
      throw new WebSecurityError(
        'blocked_address',
        `Blocked non-public address ${entry.address} (${category}) for host ${url.hostname}`,
      );
    }
    if ((category === 'private' || category === 'loopback') && !options.allowPrivateNetwork) {
      throw new WebSecurityError(
        'blocked_address',
        `Blocked private/loopback address ${entry.address} for host ${url.hostname}`,
      );
    }
  }
  return url;
}
