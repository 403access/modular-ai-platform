FROM oven/bun:1.4.4-slim

WORKDIR /app

# Workspace manifests and sources; install production dependencies only.
COPY package.json bun.lock tsconfig.base.json ./
COPY apps ./apps
COPY packages ./packages
COPY connectors ./connectors
COPY e2e/package.json ./e2e/package.json

RUN bun install --frozen-lockfile --production

ENV NODE_ENV=production
USER bun

# Compose overrides the command per service (control-api, query-api, worker, mock-llm).
CMD ["bun", "run", "apps/control-api/src/index.ts"]
