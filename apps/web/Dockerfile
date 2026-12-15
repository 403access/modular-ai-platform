FROM oven/bun:1.4.4-slim AS build

WORKDIR /app

COPY package.json bun.lock tsconfig.base.json ./
COPY apps ./apps
COPY packages ./packages
COPY connectors ./connectors
COPY e2e/package.json ./e2e/package.json

RUN bun install --frozen-lockfile

WORKDIR /app/apps/web
RUN bun run build

FROM nginx:1.27-alpine AS runtime

COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY deploy/e2e-site /usr/share/nginx/html/e2e-site
COPY deploy/e2e-site/robots.txt /usr/share/nginx/html/robots.txt
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80
