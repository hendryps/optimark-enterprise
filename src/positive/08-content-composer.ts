/**
 * Content Composer (flow positif, MEMAKAI TOKEN ASLI: +-5 token caption AI).
 *   Create Post -> caption dari AI Caption Assistant -> media dari Media Library
 *   -> rekomendasi Best Time to Post -> simpan sebagai Draft (Finish Later).
 *
 * Catatan prod: saat Schedule aktif, tombol "Finish Later" dinonaktifkan. Jadi rekomendasi Best Time to Post
 * dipakai dan dicek terisi ke tanggal/jam, lalu Schedule dimatikan supaya post bisa disimpan ke Draft.
 * Post uji dihapus lagi di akhir test.
 */
import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { brandContext, brandPrompt, prodAsset } from '../utils/positive-flows';
import { expect, stamp, tc, test } from '../fixtures';

/** Hapus post dari tab Draft lewat menu aksi baris. */
async function deleteDraft(page: Page, title: string): Promise<void> {
  await page.goto('/content-composer?status=draft');
  const row = page.getByRole('row', { name: new RegExp(title) });
  if (!(await row.count())) return;
  await row.getByRole('button', { name: 'Button CTA' }).click();
  await page.getByRole('menuitemradio', { name: 'Delete Post' }).click();
  await page.getByRole('dialog', { name: 'Delete Content' }).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row).toHaveCount(0, { timeout: 15_000 });
}

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/08-content-composer.spec.ts dan tests/prod/positive/08-content-composer.spec.ts. */
export const contentComposerFlow = (): void => test.describe('Content Composer', () => {
  test.describe.configure({ timeout: 8 * 60_000 });

  test('CMP-01 Buat post dengan AI caption + Best Time to Post, simpan ke Draft', tc('High', { tokens: true, destructive: true }), async ({ app }) => {
    const brand = await brandContext(app);
    const title = `QA Draft ${stamp()}`;
    const main = app.getByRole('main');
    let saved = false;

    try {
      await test.step('Buka Create Post (Instagram)', async () => {
        await app.goto('/content-composer/create');
        await main.getByRole('tab', { name: 'Instagram' }).click();
        await expect(main.getByRole('tab', { name: 'Instagram' })).toHaveAttribute('aria-selected', 'true');
        await main.getByRole('textbox', { name: /Example: Friday Flash Sale/ }).fill(title);
      });

      await test.step('AI Caption Assistant: generate lalu Apply', async () => {
        await main.getByRole('button', { name: 'Generate with AI' }).click();
        const ai = app.getByRole('dialog', { name: 'AI Caption Assistant' });
        await ai.getByRole('textbox', { name: 'Describe your content...' }).fill(brandPrompt.caption(brand));
        await ai.getByRole('button', { name: /^Generate · \d+ tokens?$/ }).click();
        await expect(ai.getByRole('button', { name: 'Apply' }), 'Hasil caption AI muncul').toBeVisible({ timeout: 2 * 60_000 });
        const caption = (await ai.getByText('Generated Result').locator('xpath=..').innerText()).replace('Generated Result', '').trim();
        await ai.getByRole('button', { name: 'Apply' }).click();
        await expect(ai).toBeHidden();
        const firstWords = caption.split(/\s+/).slice(0, 3).join(' ');
        await expect(main.getByText(firstWords).first(), 'Caption AI masuk ke kolom caption').toBeVisible();
      });

      await test.step('Pilih media dari Media Library', async () => {
        await main.getByRole('button', { name: 'Media Library', exact: true }).click();
        const library = app.getByRole('dialog', { name: 'Media Library' });
        const images = library.getByRole('button', { name: /\.(png|jpe?g|webp)$/i });
        if (await images.first().isVisible({ timeout: 10_000 }).catch(() => false)) {
          await images.first().click();
          await library.getByRole('button', { name: 'Select' }).click();
        } else {
          // Media Library kosong: upload gambar langsung.
          await library.getByRole('button', { name: 'Close' }).click();
          await main.locator('input[type=file]').first().setInputFiles({ name: `qa-composer-${stamp()}.jpg`, mimeType: 'image/jpeg', buffer: fs.readFileSync(prodAsset('product')) });
        }
        await expect(main.getByText(/1 media|Feed \(1/).or(main.locator('img[alt]').first()).first(), 'Media terpasang').toBeVisible({ timeout: 20_000 });
      });

      await test.step('Best Time to Post: pakai rekomendasi AI', async () => {
        const schedule = main.getByRole('switch').last();
        await schedule.check({ force: true });
        const dateButton = main.getByRole('button', { name: /Date picker/ });
        const timeButton = main.getByRole('button', { name: /^\d{2}:\d{2}/ });
        const beforeDate = await dateButton.innerText();
        await main.getByRole('button', { name: 'Choose time recommendation' }).click();
        const dialog = app.getByRole('dialog', { name: 'Best Time to Post' });
        await dialog.getByRole('textbox').fill(brandPrompt.bestTime(brand));
        await dialog.getByRole('button', { name: 'Analyze' }).click();
        const recommendation = dialog.getByRole('button', { name: /Peringkat|Rank|Top|Pilihan/ }).first();
        await expect(recommendation, 'Rekomendasi waktu muncul').toBeVisible({ timeout: 2 * 60_000 });
        const picked = (await recommendation.getAttribute('aria-label')) ?? (await recommendation.innerText());
        await recommendation.click();
        await dialog.getByRole('button', { name: 'Save' }).click();
        await expect(dialog).toBeHidden();
        // Tanggal/jam mengikuti rekomendasi.
        const hour = picked.match(/(\d{2}):(\d{2})/)?.[0];
        if (hour) await expect(timeButton, 'Jam mengikuti rekomendasi').toHaveText(new RegExp(hour));
        test.info().annotations.push({ type: 'best-time', description: `${picked.replace(/\s+/g, ' ').slice(0, 120)} (tanggal sebelumnya ${beforeDate})` });
        // Draft tidak bisa disimpan saat Schedule aktif -> matikan.
        await schedule.uncheck({ force: true });
      });

      await test.step('Simpan ke Draft (Finish Later)', async () => {
        const finishLater = main.getByRole('button', { name: 'Finish Later' });
        await expect(finishLater).toBeEnabled();
        await finishLater.click();
        await expect(app.getByRole('status').filter({ hasText: /created successfully|saved/i }), 'Notifikasi tersimpan').toBeVisible({ timeout: 20_000 });
        await expect(app).toHaveURL(/status=draft/);
        await expect(main.getByRole('row', { name: new RegExp(title) }), 'Post muncul di tab Draft').toBeVisible({ timeout: 15_000 });
        saved = true;
      });
    } finally {
      if (saved || title) await deleteDraft(app, title).catch(() => undefined);
    }
  });
});
