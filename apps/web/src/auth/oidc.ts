const VERIFIER_KEY = 'map-oidc-verifier';
const STATE_KEY = 'map-oidc-state';

export type OidcConfig = {
  authority: string;
  clientId: string;
  redirectUri: string;
  scopes: string;
};

export function oidcConfigFromEnv(): OidcConfig | null {
  const authority = import.meta.env.VITE_OIDC_AUTHORITY as string | undefined;
  const clientId = import.meta.env.VITE_OIDC_CLIENT_ID as string | undefined;
  if (authority === undefined || authority === '' || clientId === undefined || clientId === '') {
    return null;
  }
  return {
    authority: authority.replace(/\/$/, ''),
    clientId,
    redirectUri:
      (import.meta.env.VITE_OIDC_REDIRECT_URI as string | undefined) ??
      `${window.location.origin}${window.location.pathname}`,
    scopes: (import.meta.env.VITE_OIDC_SCOPES as string | undefined) ?? 'openid profile email',
  };
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function randomString(length = 48): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

async function sha256Challenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

/** Startet den OIDC Authorization-Code-Flow mit PKCE (S256). */
export async function startOidcLogin(config: OidcConfig): Promise<void> {
  const verifier = randomString(64);
  const state = randomString(24);
  const challenge = await sha256Challenge(verifier);
  window.sessionStorage.setItem(VERIFIER_KEY, verifier);
  window.sessionStorage.setItem(STATE_KEY, state);
  const url = new URL(`${config.authority}/authorize`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('scope', config.scopes);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  window.location.assign(url.toString());
}

/** Schließt den OIDC-Callback ab und liefert das Access-Token (oder null). */
export async function completeOidcLogin(config: OidcConfig): Promise<string | null> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');
  if (code === null || state === null) return null;
  const expectedState = window.sessionStorage.getItem(STATE_KEY);
  const verifier = window.sessionStorage.getItem(VERIFIER_KEY);
  window.sessionStorage.removeItem(STATE_KEY);
  window.sessionStorage.removeItem(VERIFIER_KEY);
  if (expectedState === null || verifier === null || state !== expectedState) return null;
  const response = await fetch(`${config.authority}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      code_verifier: verifier,
    }),
  });
  window.history.replaceState({}, document.title, window.location.pathname);
  if (!response.ok) return null;
  const body = (await response.json()) as { access_token?: unknown };
  return typeof body.access_token === 'string' ? body.access_token : null;
}
