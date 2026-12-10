/**
 * Sanity PROD PBO — AI Providers, AI Models, AI Templates (PBO-054 s/d PBO-067).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Salinan dari tests/staging/sanity, hanya test AMAN (tanpa @destructive / @tokens).
 * Tidak dijalankan di prod (mengubah data / memakai token): PBO-055 s/d 057, PBO-059 s/d 063, PBO-065 s/d 067.
 */
import { expectHealthy, pick } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';

const id = stamp();

// ==================================================================== AI Providers
test.describe('Prod PBO · AI Providers', () => {
  test('PBO-054 Halaman AI Providers tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/ai-providers', 'AI Providers');
    await pbo.expectColumns('NO', 'PROVIDER', 'TIPE', 'STATUS', 'DIUBAH');
    await expect(pbo.rows.first().getByRole('button', { name: rx('Model') }).or(pbo.rows.first().getByRole('link', { name: rx('Model') })).first()).toBeVisible();
    await expect(pbo.rows.first().getByRole('button', { name: rx('Nonaktifkan', 'Aktifkan') }).first()).toBeVisible();
    for (const type of ['Image', 'Video', 'Chat', 'SEO']) {
      await pbo.filter((await pbo.dropdown('Semua tipe').count()) ? 'Semua tipe' : 'tipe', rxExact(type));
      for (const t of await pbo.rows.allInnerTexts()) expect.soft(t, `Filter tipe ${type}`).toMatch(new RegExp(type, 'i'));
      await expectHealthy(pbo.page);
      await pbo.page.reload();
    }
  });
});

// ==================================================================== AI Models
test.describe('Prod PBO · AI Models', () => {
  test('PBO-058 Halaman AI Models tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/ai-models', 'AI Models');
    await expect(pbo.page.getByText(/Showing \d+\s*-\s*\d+ of \d+ entries/i).first()).toBeVisible();
    await expect(pbo.rows.first().getByRole('button', { name: rx('Lihat tarif') }).first()).toBeVisible();
    await pick(pbo.page, pbo.dropdown('Semua provider'), /^(?!Semua).+/);
    await expectHealthy(pbo.page);
    await pbo.page.reload();
    await pick(pbo.page, pbo.dropdown('Semua status'), /^(?!Semua).+/);
    await expectHealthy(pbo.page);
    await pbo.page.reload();
    const range = pbo.page.getByText(/Showing \d+\s*-\s*\d+ of \d+ entries/i).first();
    const before = await range.innerText();
    const next = pbo.main.getByRole('button', { name: rx('Next') });
    if (await next.isEnabled()) {
      await next.click();
      await expect(range).not.toHaveText(before);
      await pbo.main.getByRole('button', { name: rx('Previous') }).click();
      await expect(range).toHaveText(before);
    }
  });
});

// ==================================================================== AI Templates
test.describe('Prod PBO · AI Templates', () => {
  test('PBO-064 Halaman AI Templates tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/ai-templates', 'AI Templates');
    for (const tab of ['Image', 'Video']) {
      await pbo.tab(tab).or(pbo.main.getByRole('button', { name: rxExact(tab) })).first().click();
      await expect(pbo.table.or(pbo.main.locator('img')).or(pbo.page.getByText(rx('Belum ada template'))).first()).toBeVisible();
      await expectHealthy(pbo.page);
    }
    await pick(pbo.page, pbo.dropdown('Semua status'), /^(?!Semua).+/);
    await pick(pbo.page, pbo.dropdown('Semua kategori'), /^(?!Semua).+/);
    await pbo.main.getByPlaceholder(rx('Cari')).fill(`tidak-ada-${id}`);
    await expect(pbo.page.getByText(rx('Belum ada', 'Tidak ada', 'tidak ditemukan')).first()).toBeVisible();
  });
});
