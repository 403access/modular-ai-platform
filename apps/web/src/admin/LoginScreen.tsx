import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@map/ui';
import { LogIn, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { completeOidcLogin, oidcConfigFromEnv, startOidcLogin } from '../auth/oidc';
import { useStudioStore } from '../store/studio';
import { decodeTokenClaims, INPUT_CLASS } from './common';

export function LoginScreen() {
  const setToken = useStudioStore((state) => state.setToken);
  const [token, setTokenValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [oidcBusy, setOidcBusy] = useState(false);
  const oidcConfig = oidcConfigFromEnv();

  const handleTokenLogin = () => {
    const trimmed = token.trim();
    const claims = decodeTokenClaims(trimmed);
    if (claims === null) {
      setError('Ungültiges Service-Token-Format (JWT mit drei Teilen erwartet).');
      return;
    }
    if (!claims.roles?.includes('query:read')) {
      setError('Token enthält nicht die Rolle query:read.');
      return;
    }
    setError(null);
    setToken(trimmed);
  };

  const handleOidc = async () => {
    if (oidcConfig === null) return;
    setOidcBusy(true);
    try {
      const pendingCallback = new URLSearchParams(window.location.search).get('code');
      if (pendingCallback !== null) {
        const accessToken = await completeOidcLogin(oidcConfig);
        if (accessToken === null) {
          setError('OIDC-Callback konnte nicht abgeschlossen werden.');
        } else {
          setToken(accessToken);
        }
      } else {
        await startOidcLogin(oidcConfig);
      }
    } catch {
      setError('OIDC-Anmeldung fehlgeschlagen.');
    } finally {
      setOidcBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <Card className="w-full max-w-xl">
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-6 text-primary" />
            <CardTitle>Anmeldung Admin-Studio</CardTitle>
          </div>
          <CardDescription>
            Souveräner Zugang für Workspace-Administration, Quellen, Pipelines, Query-Playground und
            Evaluation. Das Token wird nur lokal im Browser gespeichert.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {oidcConfig !== null && (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <p className="text-sm font-medium">OIDC (Authorization Code + PKCE)</p>
              <Button onClick={() => void handleOidc()} disabled={oidcBusy}>
                <LogIn className="size-4" />
                {oidcBusy ? 'OIDC läuft …' : 'Mit OIDC anmelden'}
              </Button>
            </div>
          )}
          <div className="space-y-2">
            <label htmlFor="studio-token" className="text-sm font-medium">
              Service-Token (Dev / Referenz)
            </label>
            <textarea
              id="studio-token"
              aria-label="Service-Token"
              className={`${INPUT_CLASS} min-h-24 font-mono text-xs`}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…"
              value={token}
              onChange={(event) => setTokenValue(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Token mit Claims <code>sub</code>, <code>tid</code>, <code>groups</code> und Rolle{' '}
              <code>query:read</code>; erzeugbar über <code>signServiceToken()</code> aus{' '}
              <code>@map/core</code>.
            </p>
            <Button onClick={handleTokenLogin}>Anmelden</Button>
          </div>
          {error !== null && (
            <Alert variant="destructive">
              <ShieldCheck />
              <AlertTitle>Anmeldung fehlgeschlagen</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">Dev-Token</Badge>
            <Badge variant="secondary">OIDC PKCE optional</Badge>
            <Badge variant="secondary">Tenant-gebunden</Badge>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
