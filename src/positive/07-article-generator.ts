/**
 * Article Generator (flow positif, MEMAKAI TOKEN ASLI: +-5 token).
 *   Brief (topik sesuai brand) -> Create Outline -> Generate Article -> artikel tampil di editor.
 * PASS hanya kalau artikel lengkap (judul H1 + beberapa section H2 + isi) berhasil dibuat.
 */
import { brandContext, brandPrompt, generateCost } from '../utils/positive-flows';
import { expect, tc, test } from '../fixtures';

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/07-article-generator.spec.ts dan tests/prod/positive/07-article-generator.spec.ts. */
export const articleGeneratorFlow = (): void => test.describe('Article Generator', () => {
  test.describe.configure({ timeout: 12 * 60_000 });

  test('ART-01 Buat artikel dari Brief > Outline > Article', tc('High', { tokens: true }), async ({ app }) => {
    const brand = await brandContext(app);
    await app.goto('/article-generator');
    const main = app.getByRole('main');

    await test.step('Brief: isi topik sesuai brand', async () => {
      const topic = main.getByRole('textbox', { name: 'Article Topic *' });
      await expect(topic).toBeVisible({ timeout: 20_000 });
      await topic.fill(brandPrompt.article(brand));
      await main.getByRole('button', { name: 'Create Outline' }).click();
    });

    let title = '';
    await test.step('Outline: tunggu outline jadi', async () => {
      await expect(main.getByRole('textbox', { name: 'Section 1 title' }), 'Outline tampil').toBeVisible({ timeout: 3 * 60_000 });
      title = (await main.getByRole('textbox', { name: 'Article title' }).inputValue()).trim();
      expect(title, 'Judul artikel terisi').not.toBe('');
      expect(await main.getByRole('textbox', { name: /^Section \d+ title$/ }).count(), 'Outline punya beberapa section').toBeGreaterThanOrEqual(2);
    });

    await test.step('Article: generate dan tunggu artikel jadi', async () => {
      const generate = main.getByRole('button', { name: /\/ Article$/ });
      test.info().annotations.push({ type: 'token', description: `Biaya artikel: ${await generateCost(generate)} token` });
      await generate.click();
      await expect(main.getByRole('heading', { level: 1, name: title }), 'Judul artikel (H1) tampil di editor').toBeVisible({ timeout: 8 * 60_000 });
      // Artikel ditulis bertahap ("Writing section 2 of 4 ..."): tunggu sampai AI selesai menulis.
      await expect(main.getByText(/AI is writing the article|Writing section \d+ of \d+/).first(), 'AI selesai menulis artikel').toBeHidden({ timeout: 8 * 60_000 });
      await expect.poll(() => main.getByRole('heading', { level: 2 }).count(), { message: 'Artikel punya beberapa section (H2)', timeout: 60_000 }).toBeGreaterThanOrEqual(2);
      // Label jumlah kata editor, mis. "906 words · ±5 min read" (bukan "Medium - 900 words" di panel Settings).
      const label = main.getByText(/\d[\d,.]* words · /).first();
      await expect(label, 'Jumlah kata artikel tampil').toBeVisible();
      const words = Number(((await label.innerText()).match(/\d[\d,.]*/)?.[0] ?? '0').replace(/[.,]/g, ''));
      expect(words, 'Isi artikel cukup panjang').toBeGreaterThan(300);
      test.info().annotations.push({ type: 'artikel', description: `"${title}" · ${words} kata` });
    });
  });
});
