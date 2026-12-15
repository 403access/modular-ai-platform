import { createHmac, timingSafeEqual } from 'node:crypto';

export type ServiceTokenClaims = {
  readonly sub: string;
  readonly tid: string;
  readonly groups: readonly string[];
  readonly roles: readonly string[];
  readonly iat: number;
  readonly exp: number;
};

export type VerifyTokenResult =
  | { readonly ok: true; readonly claims: ServiceTokenClaims }
  | { readonly ok: false; readonly reason: string };

function base64UrlEncode(value: string | Uint8Array): string {
  return Buffer.from(value).toString('base64url');
}

function base64UrlDecode(value: string): string | null {
  try {
    return Buffer.from(value, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

function sign(input: string, secret: string): string {
  return createHmac('sha256', secret).update(input).digest('base64url');
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

/**
 * Erstellt ein HS256-signiertes Service-Token (JWT-Format) für die Query-API.
 * Claims: `sub` (interner Principal), `tid` (Tenant/Workspace-Bindung),
 * `groups` (interne Gruppen-Referenzen), `roles` (z. B. `query:read`), `exp`.
 */
export function signServiceToken(
  input: {
    sub: string;
    tenantId: string;
    groups?: readonly string[];
    roles?: readonly string[];
    expiresInSeconds?: number;
    now?: Date;
  },
  secret: string,
): string {
  if (secret === '') throw new Error('Service token secret must not be empty');
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1000);
  const payload: ServiceTokenClaims = {
    sub: input.sub,
    tid: input.tenantId,
    groups: [...(input.groups ?? [])],
    roles: [...(input.roles ?? ['query:read'])],
    iat: nowSeconds,
    exp: nowSeconds + (input.expiresInSeconds ?? 3600),
  };
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const signature = sign(`${header}.${body}`, secret);
  return `${header}.${body}.${signature}`;
}

export function verifyServiceToken(
  token: string,
  secret: string,
  options: { now?: Date } = {},
): VerifyTokenResult {
  if (secret === '') return { ok: false, reason: 'secret_not_configured' };
  const parts = token.split('.');
  if (parts.length !== 3) return { ok: false, reason: 'malformed_token' };
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];
  const expectedSignature = sign(`${headerPart}.${payloadPart}`, secret);
  const provided = Buffer.from(signaturePart, 'utf8');
  const expected = Buffer.from(expectedSignature, 'utf8');
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return { ok: false, reason: 'invalid_signature' };
  }
  const headerJson = base64UrlDecode(headerPart);
  const payloadJson = base64UrlDecode(payloadPart);
  if (headerJson === null || payloadJson === null) return { ok: false, reason: 'malformed_token' };
  let header: unknown;
  let payload: unknown;
  try {
    header = JSON.parse(headerJson);
    payload = JSON.parse(payloadJson);
  } catch {
    return { ok: false, reason: 'malformed_token' };
  }
  if (
    typeof header !== 'object' ||
    header === null ||
    (header as { alg?: unknown }).alg !== 'HS256'
  ) {
    return { ok: false, reason: 'unsupported_algorithm' };
  }
  if (typeof payload !== 'object' || payload === null) {
    return { ok: false, reason: 'malformed_token' };
  }
  const raw = payload as Record<string, unknown>;
  if (
    typeof raw.sub !== 'string' ||
    raw.sub === '' ||
    typeof raw.tid !== 'string' ||
    raw.tid === '' ||
    !isStringArray(raw.groups) ||
    !isStringArray(raw.roles) ||
    typeof raw.iat !== 'number' ||
    typeof raw.exp !== 'number'
  ) {
    return { ok: false, reason: 'invalid_claims' };
  }
  const nowSeconds = Math.floor((options.now ?? new Date()).getTime() / 1000);
  if (raw.exp <= nowSeconds) return { ok: false, reason: 'token_expired' };
  return {
    ok: true,
    claims: {
      sub: raw.sub,
      tid: raw.tid,
      groups: raw.groups,
      roles: raw.roles,
      iat: raw.iat,
      exp: raw.exp,
    },
  };
}
