.PHONY: setup dev dev-infra up up-minimal up-local-ai down logs ps test lint typecheck build eval db-migrate db-reset db-verify security docs-build check e2e e2e-install e2e-down doctor seed backup restore sbom

setup:
	bun install

dev-infra:
	bun run dev:infra

dev:
	bun run dev:infra
	bun run dev

up:
	docker compose --profile core -f deploy/compose/docker-compose.yml up -d --build

up-minimal:
	docker compose --profile minimal -f deploy/compose/docker-compose.yml up -d --build --wait

up-local-ai:
	docker compose --profile local-ai -f deploy/compose/docker-compose.yml up -d --build --wait

down:
	docker compose --profile core -f deploy/compose/docker-compose.yml down

logs:
	docker compose -f deploy/compose/docker-compose.yml logs -f

ps:
	docker compose -f deploy/compose/docker-compose.yml ps

test:
	bun run test

lint:
	bun run lint

typecheck:
	bun run typecheck

build:
	bun run build

eval:
	bun run eval:smoke
	bun run eval:g1
	bun run eval:acl

db-migrate:
	bun run db:migrate

db-reset:
	bun run db:reset

db-verify:
	bun run db:verify

security:
	bun run security:secret-scan
	bun run security:license

docs-build:
	bun run docs:typecheck
	bun run docs:build

check:
	bun run lint
	bun run typecheck
	bun run test
	bun run build
	bun run eval:smoke
	bun run eval:g1
	bun run eval:acl
	bun run security:secret-scan
	bun run security:license

e2e-install:
	bun run e2e:install

# Startet den vollständigen Compose-Stack und führt die Playwright-E2E-Suite aus.
e2e:
	docker compose -f deploy/compose/docker-compose.yml up -d --build --wait
	bun run e2e

e2e-down:
	docker compose --profile core -f deploy/compose/docker-compose.yml down -v
