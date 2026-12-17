# Coolify-Referenzdeployment

`docker-compose.yml` beschreibt den Core-Stack für eine Coolify-Anwendung ohne
Dev-Host-Ports. Coolify setzt die Basis auf `/deploy/coolify`; die Build-Kontexte zeigen auf
das Repository-Root. Die Anwendung heißt `modular-ai-platform` und wird aus dem Gitea-Repository
`bravecrumb-innovations-ug/modular-ai-platform` (Branch `main`) deployed.

## Domains und Reverse Proxy

Coolify speichert die Service-Domains einer Docker-Compose-App im Feld
`docker_compose_domains` der Anwendung und generiert daraus die Traefik-Labels. Der
`litellm`-Service deklariert `expose: ["4000"]`, damit Coolify zusätzlich
`loadbalancer.server.port=4000` erzeugt. Aktuell sind zwei Services gemappt:

| Compose-Service | Coolify-Domain (Traefik-Host) | Externe URL |
| --- | --- | --- |
| `web` | `http://modular.olimo.me` | <https://modular.intern.olimo.me/> (Tailnet; öffentlich via `modular.olimo.me`) |
| `litellm` | `http://litellm.modular.olimo.me` | <https://litellm.modular.intern.olimo.me/> (nur Tailnet) |

Auf dem NixOS-Host terminiert Caddy auf Loopback (`127.0.0.1:8443`) TLS für
`*.intern.olimo.me`; die Konfiguration in `olimo-me.nix` enthält den Service
`"litellm.modular"` mit `upstream = "127.0.0.1:80"`. Caddy proxied
`litellm.modular.intern.olimo.me` mit `Host: litellm.modular.olimo.me` an Coolify/Traefik und
das ACME-Zertifikat enthält die SAN `litellm.modular.intern.olimo.me`. Die Domain ist nicht im
Cloudflare-Tunnel und damit nicht öffentlich erreichbar.

### Domain-Mapping per Coolify-API setzen

`PATCH /api/v1/applications/{uuid}` ersetzt das Feld `docker_compose_domains` vollständig.
Bestehende Domains (insbesondere `web`) müssen daher mitgesendet werden. Der API-Token
benötigt Schreib- und Deploy-Rechte:

```bash
curl -sS -X PATCH \
  -H "Authorization: Bearer $COOLIFY_API_TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json' \
  --data-binary '{"docker_compose_domains":[
    {"name":"web","domain":"http://modular.olimo.me"},
    {"name":"litellm","domain":"http://litellm.modular.olimo.me"}
  ]}' \
  "$COOLIFY_API_URL/api/v1/applications/$COOLIFY_APPLICATION_UUID"

# Labels/Container neu generieren:
curl -sS -X POST \
  -H "Authorization: Bearer $COOLIFY_API_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary "{\"uuid\":\"$COOLIFY_APPLICATION_UUID\"}" \
  "$COOLIFY_API_URL/api/v1/deploy"
```

Alternativ lassen sich die Domains in der Coolify-UI unter **Application → Domains** pro
Service pflegen.

## LiteLLM Admin UI

Der LiteLLM-Proxy bringt die offizielle Admin-Oberfläche unter `/ui` mit (optionales Chat-UI
`/ui/chat`, Beta). Im Coolify-Stack wird keine Host-Portfreigabe für LiteLLM gesetzt; der
Zugriff läuft ausschließlich über das Domain-Mapping und Caddy:

- Tailnet: <https://litellm.modular.intern.olimo.me/>
- Lokal/Dev: <http://localhost:4000/ui>

**Login:** Solange `UI_PASSWORD` nicht gesetzt ist, akzeptiert die UI `admin` und den
Master-Key (`LITELLM_MASTER_KEY`, hier `AI_GATEWAY_API_KEY` aus den Coolify-Umgebungsvariablen).
Dieser Env-Login ist nur für das Bootstrap gedacht; vor Produktion einen `proxy_admin`-Account
anlegen und `general_settings.disable_env_credential_login: true` setzen.

**Datenbank:** Der Stack legt über den einmaligen Job `litellm-db-init` eine dedizierte
Postgres-Datenbank `litellm` an. Der `litellm`-Service erhält `DATABASE_URL` und führt vor dem
Start `python -m litellm.runtime.migrations.run` aus; ohne DB verweigert die Admin-UI den Login
mit „Not connected to DB!“. `STORE_MODEL_IN_DB=False` hält die Modellrouten in `config.yaml`;
virtuelle Keys, Nutzer/Teams und Spend-Tracking werden in der DB gespeichert. Die
Tailnet-Beschränkung und die Bootstrap-Härtung gelten unabhängig davon.
