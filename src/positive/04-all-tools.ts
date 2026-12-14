/**
 * AI Marketing Studio > All Tools — VIEW saja (flow positif): halaman tampil tanpa error.
 */
import { expectHealthy } from '../utils/sanity';
import { expect, tc, test } from '../fixtures';

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/04-all-tools.spec.ts dan tests/prod/positive/04-all-tools.spec.ts. */
export const allToolsFlow = (): void => test.describe('All Tools', () => {
  test('TLS-01 Halaman All Tools tampil', tc('Medium'), async ({ app }) => {
    await app.goto('/ai-marketing-studio');
    const main = app.getByRole('main');
    await expect(main.getByRole('textbox', { name: 'Search tools' }), 'Kolom cari tool').toBeVisible({ timeout: 20_000 });
    await expect(main.getByRole('complementary').getByRole('heading', { level: 2 }).first(), 'Panel tool terpilih').toBeVisible();
    await expect(main.getByRole('textbox', { name: 'Prompt' }), 'Kolom prompt').toBeVisible();
    await expect(main.getByRole('button', { name: 'Generate', exact: true }), 'Tombol Generate').toBeVisible();
    await expectHealthy(app);
  });
});
