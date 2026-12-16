import { expect, test } from '@playwright/test';
import {
  cleanupWorkspace,
  E2E_WORKSPACE_NAME,
  E2E_WORKSPACE_SLUG,
  loginStudio,
  queryToken,
  seedWorkspace,
} from './helpers';

let studioToken = '';

test.describe('Studio Web-App (browser E2E)', () => {
  test.beforeAll(async () => {
    const workspace = await seedWorkspace({
      slug: E2E_WORKSPACE_SLUG,
      name: E2E_WORKSPACE_NAME,
      edition: 'community',
    });
    studioToken = queryToken({
      tenantId: workspace.id,
      userId: 'user:studio',
      groups: ['group:internal'],
    });
  });

  test.afterAll(async () => {
    await cleanupWorkspace(E2E_WORKSPACE_SLUG);
  });

  test('loads Studio and shows live Control API, Query API and Drizzle-backed workspace data', async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => pageErrors.push(error));

    await loginStudio(page, studioToken);

    await expect(page).toHaveTitle('Modular AI Platform – Studio');
    await expect(
      page.getByRole('heading', {
        name: 'Souveräne KI-Infrastruktur, jetzt als lauffähiges Fundament.',
      }),
    ).toBeVisible();

    // Live-Daten aus der Control API (TanStack Query → Nginx → Hono → Postgres).
    await expect(page.getByText('Control Plane', { exact: true })).toBeVisible();
    await expect(page.getByText('Query Plane', { exact: true })).toBeVisible();
    await expect(page.getByText('erreichbar', { exact: true })).toHaveCount(2);
    await expect(page.getByText('Pipeline bereit', { exact: true })).toBeVisible();
    await expect(page.getByText('v0.1.0', { exact: true })).toBeVisible();

    // Live-Daten aus PostgreSQL über Drizzle ORM.
    await expect(page.getByText('Mandanten', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('main').getByText(E2E_WORKSPACE_NAME, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(E2E_WORKSPACE_SLUG, { exact: true })).toBeVisible();

    // Fähigkeitslandkarte aus der Control API.
    await expect(page.getByText('MVP-Fähigkeiten', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Connector-SDK & Baseline-Konnektoren', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('H5.4', { exact: true }).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('switches sections through Zustand state and renders architecture and rollout content', async ({
    page,
  }) => {
    await loginStudio(page, studioToken);
    const nav = page.getByRole('navigation', { name: 'Studio-Bereiche' });

    await nav.getByRole('button', { name: 'Architektur' }).click();
    await expect(
      page.getByText('Datenfluss & Verantwortlichkeiten', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('apps/control-api', { exact: true })).toBeVisible();
    await expect(page.getByText('@map/eval-harness', { exact: true })).toBeVisible();
    await expect(page.getByText('ACL Fail-Closed', { exact: true })).toBeVisible();

    await nav.getByRole('button', { name: 'Nächste Schritte' }).click();
    await expect(page.getByText('H5 – Vom Fundament zum MVP', { exact: true })).toBeVisible();
    await expect(page.getByText('H5.2', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('bun run eval:smoke', { exact: true })).toBeVisible();

    await nav.getByRole('button', { name: 'Übersicht' }).click();
    await expect(page.getByText('Vier Schichten, ein Builder', { exact: true })).toBeVisible();
    await expect(page.getByText('Konnektoren & Ingestion', { exact: true })).toBeVisible();
  });

  test('shows the H5.2 connector catalog from the Control API', async ({ page }) => {
    await loginStudio(page, studioToken);
    const nav = page.getByRole('navigation', { name: 'Studio-Bereiche' });
    await nav.getByRole('button', { name: 'Konnektoren' }).click();

    await expect(page.getByText('Baseline-Konnektoren', { exact: true })).toBeVisible();
    await expect(page.getByText('SMB/CIFS-Dateifreigabe', { exact: true })).toBeVisible();
    await expect(page.getByText('Web-Crawler (HTTP/HTTPS)', { exact: true })).toBeVisible();
    await expect(page.getByText('S3-kompatibler Objektspeicher', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Microsoft 365 (SharePoint/OneDrive, read-only)', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText('DocuWare (Enterprise, read-only)', { exact: true })).toBeVisible();
    await expect(page.getByText('WebDAV (HTTP/HTTPS, read-only)', { exact: true })).toBeVisible();
    await expect(page.getByText('ACL-Snapshots', { exact: true })).toHaveCount(8);
    await expect(page.getByText('Quellen & Sync-API (H5.2)', { exact: true })).toBeVisible();
    await expect(
      page.getByText('POST /api/v1/workspaces/{ws}/sources/{id}/sync', { exact: true }),
    ).toBeVisible();
  });

  test('toggles dark mode via Zustand and keeps console free of page errors', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => pageErrors.push(error));

    await loginStudio(page, studioToken);
    const html = page.locator('html');
    await expect(html).not.toHaveClass(/dark/);

    await page.getByRole('button', { name: 'Zu dunklem Farbschema wechseln' }).click();
    await expect(html).toHaveClass(/dark/);

    await page.getByRole('button', { name: 'Zu hellem Farbschema wechseln' }).click();
    await expect(html).not.toHaveClass(/dark/);

    // Dokumentationslink zeigt auf die veröffentlichte Docusaurus-Seite.
    const docsLink = page.getByRole('link', { name: /Dokumentation/ }).first();
    await expect(docsLink).toHaveAttribute('href', /403access\.github\.io\/modular-ai-platform/);

    expect(pageErrors).toEqual([]);
  });
});
