/**
 * Dashboard — VIEW saja (flow positif): halaman tampil lengkap tanpa error.
 */
import { headerBalance } from '../utils/positive-flows';
import { expectHealthy, trackConsoleErrors } from '../utils/sanity';
import { expect, tc, test } from '../fixtures';

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/01-dashboard.spec.ts dan tests/prod/positive/01-dashboard.spec.ts. */
export const dashboardFlow = (): void => test.describe('Dashboard', () => {
  test('DSB-01 Dashboard Overview tampil lengkap', tc('High'), async ({ app }) => {
    const consoleErrors = trackConsoleErrors(app);
    await app.goto('/dashboard');
    const main = app.getByRole('main');

    await expect(main.getByRole('heading', { name: 'Dashboard Overview', level: 1 })).toBeVisible({ timeout: 20_000 });
    expect(await headerBalance(app), 'Saldo token tampil di header').toBeGreaterThanOrEqual(0);

    // Filter periode
    for (const period of ['1 year', '30 days', '7 days', '24 hours']) {
      await expect(main.getByRole('button', { name: period, exact: true }), `Filter '${period}'`).toBeVisible();
    }
    // Ringkasan konten, grafik, jadwal
    await expect(main.getByText('Total Content', { exact: true })).toBeVisible();
    await expect(main.getByText('Scheduled Content', { exact: true }).first()).toBeVisible();
    await expect(main.getByRole('heading', { name: 'Content Performance Graph' })).toBeVisible();
    await expect(main.getByRole('heading', { name: 'Scheduled Content', level: 3 })).toBeVisible();
    await expect(main.getByRole('link', { name: 'Create New Content' })).toBeVisible();

    // Quick Access
    await expect(main.getByRole('heading', { name: /Quick Access/ })).toBeVisible();
    for (const card of ['AI Content Composer', 'AI Marketing Studio', 'AI Marketing Assistant', 'SEO & Rank Tracking']) {
      await expect(main.getByRole('heading', { name: card, level: 4 }), `Kartu '${card}'`).toBeVisible();
    }

    await expectHealthy(app);
    expect.soft(consoleErrors, 'Error di console browser').toEqual([]);
  });
});
