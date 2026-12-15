import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chunks, createDb, databaseUrl, tenants } from '@map/db';
import { expect, test } from '@playwright/test';
import { eq } from 'drizzle-orm';
import {
  CONTROL_API_URL,
  cleanupWorkspace,
  loginStudio,
  queryToken,
  seedWorkspace,
  waitFor,
} from './helpers';

const workspaceSlug = `e2e-admin-${Date.now().toString(36)}`;
const workspaceName = 'E2E Admin Studio Workspace';
let workspaceId = '';
let token = '';

test.describe('H5.5 Admin-Studio – Quellen, Pipelines, Playground, Evaluation, Mitglieder', () => {
  test.beforeAll(async () => {
    const workspace = await seedWorkspace({ slug: workspaceSlug, name: workspaceName });
    workspaceId = workspace.id;
    token = queryToken({
      tenantId: workspaceId,
      userId: 'user:admin',
      groups: ['group:internal'],
    });
  });

  test.afterAll(async () => {
    await cleanupWorkspace(workspaceSlug);
  });

  test('admin completes UJ-01..UJ-03 without CLI: source wizard, pipeline publish/dry-run, cited playground', async ({
    page,
    request,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => pageErrors.push(error));

    await loginStudio(page, token);
    await page.getByLabel('Workspace auswählen').selectOption(workspaceId);
    const nav = page.getByRole('navigation', { name: 'Studio-Bereiche' });

    // UJ-01: Quelle über Assistent anlegen, testen, synchronisieren.
    await nav.getByRole('button', { name: 'Quellen' }).click();
    await expect(page.getByText('Quellen-Assistent', { exact: true })).toBeVisible();
    await page.getByLabel('Quellenname').fill('Studio Web Quelle E2E');
    await page.getByRole('button', { name: 'Quelle anlegen' }).click();
    await expect(page.getByText('Studio Web Quelle E2E', { exact: true })).toBeVisible();
    const sourceCard = page
      .locator('div.rounded-lg')
      .filter({ hasText: 'Studio Web Quelle E2E' })
      .first();
    await sourceCard.getByRole('button', { name: 'Verbindungstest' }).click();
    await expect(sourceCard.getByText('Verbindung erfolgreich')).toBeVisible();
    await sourceCard.getByRole('button', { name: 'Sync starten' }).click();
    await expect(sourceCard.getByText('Sync: completed')).toBeVisible();
    await expect(sourceCard.getByText(/ACL-Abdeckung: valid 3/)).toBeVisible();

    // Warten bis der Worker die Fixture-Seiten in Chunks/Vektoren geschrieben hat.
    const { db, close } = createDb(databaseUrl());
    try {
      await waitFor(
        async () => {
          const rows = await db
            .select({ id: chunks.id })
            .from(chunks)
            .where(eq(chunks.tenantId, workspaceId));
          return rows.length >= 3 ? rows.length : null;
        },
        { label: 'admin studio source ingestion' },
      );
    } finally {
      await close();
    }

    // UJ-02: Pipeline anlegen, Version validieren, veröffentlichen, Dry-Run.
    await nav.getByRole('button', { name: 'Pipelines' }).click();
    await expect(page.getByText('Pipeline-Ansicht', { exact: true })).toBeVisible();
    await page.getByLabel('Pipeline-Name').fill('Studio E2E Pipeline');
    await page.getByRole('button', { name: 'Pipeline anlegen' }).click();
    await expect(page.getByText('Studio E2E Pipeline', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Version anlegen' }).click();
    await expect(page.getByText('v1', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Validieren' }).first().click();
    await expect(page.getByText(/Validierung erfolgreich/)).toBeVisible();
    await page.getByRole('button', { name: 'Veröffentlichen' }).first().click();
    await expect(page.getByText('Aktive Version v1')).toBeVisible();
    await page.getByRole('button', { name: 'Dry-Run ausführen' }).click();
    await expect(page.getByText(/Dry-Run: 1 Dokument/)).toBeVisible();
    await expect(
      page.getByText(/Die Haftung im Rahmenvertrag ist auf zwölf Monatsentgelte begrenzt/).first(),
    ).toBeVisible();

    // UJ-03: Query-Playground mit Zitat, Quellensprung und Feedback.
    await nav.getByRole('button', { name: 'Query-Playground' }).click();
    await page.getByLabel('Frage').fill('Welche Haftung ist im Rahmenvertrag begrenzt?');
    await page.getByRole('button', { name: 'Frage stellen' }).click();
    await expect(page.getByText('answered', { exact: true })).toBeVisible();
    await expect(page.getByText(/\[1\]/).first()).toBeVisible();
    await expect(page.getByText('Seite A – Haftung', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Quelle öffnen' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Hilfreich', exact: true }).click();
    await expect(page.getByText('Feedback gespeichert')).toBeVisible();

    // Evaluation-Report-Ansicht.
    await nav.getByRole('button', { name: 'Evaluation' }).click();
    await expect(page.getByText('G1-Evaluationsreport', { exact: true })).toBeVisible();
    await expect(page.getByText('Gate BESTANDEN')).toBeVisible();
    await expect(page.getByText('Faithfulness', { exact: true })).toBeVisible();
    await expect(page.getByText(/Modellkandidaten/).first()).toBeVisible();

    // Mitglieder-Basisverwaltung.
    await nav.getByRole('button', { name: 'Mitglieder' }).click();
    await page.getByLabel('Principal').fill('user:studio-member');
    await page.getByLabel('Rolle').selectOption('builder');
    await page.getByRole('button', { name: 'Mitglied hinzufügen' }).click();
    await expect(page.getByText('user:studio-member', { exact: true })).toBeVisible();
    await expect(
      page.locator('span[data-slot="badge"]').filter({ hasText: 'builder' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'user:studio-member entfernen' }).click();
    await expect(page.getByText('user:studio-member', { exact: true })).toHaveCount(0);

    // Abmelden führt zurück zum Login.
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await expect(page.getByText('Anmeldung Admin-Studio', { exact: true })).toBeVisible();

    // Control-API-Gegenprüfung: Quelle/Pipeline/Mitglieder wurden persistiert.
    const sources = await request.get(
      `${CONTROL_API_URL}/api/v1/workspaces/${workspaceId}/sources`,
    );
    expect(sources.ok()).toBe(true);
    expect((await sources.json()) as { items: Array<{ name: string }> }).toMatchObject({
      items: [expect.objectContaining({ name: 'Studio Web Quelle E2E' })],
    });
    const g1 = await request.get(`${CONTROL_API_URL}/api/v1/evaluations/g1`);
    expect(g1.ok()).toBe(true);
    expect(await g1.json()).toMatchObject({ gate: { passed: true }, suite: 'g1-baseline' });

    // Demo-Seed-Skript legt Workspace/Quelle/Pipeline idempotent an.
    const seed = spawnSync('bun', ['run', 'scripts/seed-demo.ts'], {
      cwd: fileURLToPath(new URL('../..', import.meta.url)),
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl(),
        CONTROL_API_URL: CONTROL_API_URL,
        DEMO_SEED_URL: 'http://web/e2e-site/index.html',
      },
      encoding: 'utf8',
    });
    expect(seed.status, seed.stderr).toBe(0);
    expect(seed.stdout).toContain('Demo-Token');
    const cleanupDb = createDb(databaseUrl());
    try {
      await cleanupDb.db.delete(tenants).where(eq(tenants.slug, 'demo'));
    } finally {
      await cleanupDb.close();
    }

    expect(pageErrors).toEqual([]);
  });
});
