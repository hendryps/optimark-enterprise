/**
 * My Website (flow positif, MEMAKAI TOKEN ASLI: 8–28 token per perubahan).
 *
 * Website dibuat & diubah lewat Chat AI di /website-builder. Test mengirim satu permintaan sesuai brand
 * (tambah section promo) dan PASS hanya kalau AI selesai memproses dan hasilnya tampil di Canvas.
 * Website TIDAK dipublish oleh test ini.
 */
import { brandContext, brandPrompt } from '../utils/positive-flows';
import { expect, tc, test } from '../fixtures';

/** Batas tunggu AI menyelesaikan perubahan website. */
const WEBSITE_TIMEOUT = 15 * 60_000;

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/09-my-website.spec.ts dan tests/prod/positive/09-my-website.spec.ts. */
export const myWebsiteFlow = (): void => test.describe('My Website', () => {
  test.describe.configure({ timeout: 20 * 60_000 });

  test('WEB-01 Generate website lewat AI sampai berhasil', tc('High', { tokens: true, destructive: true }), async ({ app }) => {
    const brand = await brandContext(app);
    await app.setViewportSize({ width: 1440, height: 900 }); // panel Chat tersembunyi di layar sempit
    await app.goto('/website-builder');
    const chat = app.getByRole('region', { name: 'Chat' });
    const canvas = app.getByRole('region', { name: 'Canvas' });
    const input = chat.getByRole('textbox').first();
    await expect(input, 'Kolom chat website tampil').toBeVisible({ timeout: 30_000 });
    const working = chat.getByRole('status').filter({ hasText: /AI is working/i });
    await expect(working, 'Tidak ada permintaan lain yang masih diproses').toHaveCount(0, { timeout: 60_000 });

    const messages = chat.getByRole('listitem');
    const before = await messages.count();
    await input.fill(brandPrompt.website(brand));
    await chat.getByRole('button', { name: /^Send/ }).click();
    await expect(messages, 'Permintaan terkirim').toHaveCount(before + 1, { timeout: 30_000 });

    const started = Date.now();
    await expect(messages, 'Balasan AI muncul').toHaveCount(before + 2, { timeout: WEBSITE_TIMEOUT });
    await expect(working, 'AI selesai memproses').toHaveCount(0, { timeout: WEBSITE_TIMEOUT });
    const reply = (await messages.last().innerText()).trim();
    test.info().annotations.push({ type: 'durasi', description: `AI selesai setelah ${Math.round((Date.now() - started) / 1000)} detik` });
    test.info().annotations.push({ type: 'balasan-ai', description: reply.replace(/\s+/g, ' ').slice(0, 200) });
    expect(reply, 'AI benar-benar mengubah website').not.toMatch(/No changes made/i);
    // Staging menandai balasan yang mengubah website dengan "Changes applied".
    if (await chat.getByText('Changes applied').count()) await expect(messages.last().getByText('Changes applied'), 'Perubahan diterapkan').toBeVisible();

    await expect(app.getByRole('status').filter({ hasText: 'Saved' }).first(), 'Website tersimpan').toBeVisible({ timeout: 60_000 });
    await expect(canvas.getByText(/20\s?%/).first(), 'Section promo tampil di Canvas').toBeVisible({ timeout: 60_000 });
  });
});
