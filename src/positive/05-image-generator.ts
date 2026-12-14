/**
 * Image Generator (flow positif, MEMAKAI TOKEN ASLI).
 *   IMG-01 Prompt sesuai brand -> tunggu gambar sampai jadi.
 *   IMG-02 Template acak + upload aset yang diminta template -> tunggu gambar sampai jadi.
 * PASS hanya kalau gambar hasil generate benar-benar muncul di History.
 */
import { brandContext, brandPrompt, fillTemplateSlots, generateCost, headerBalance, historySnapshot, useRandomTemplate, waitGenerated } from '../utils/positive-flows';
import { expect, tc, test } from '../fixtures';

/** Batas tunggu hasil gambar. */
const IMAGE_TIMEOUT = 8 * 60_000;

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/05-image-generator.spec.ts dan tests/prod/positive/05-image-generator.spec.ts. */
export const imageGeneratorFlow = (): void => test.describe('Image Generator', () => {
  test.describe.configure({ timeout: 12 * 60_000 });

  test('IMG-01 Generate gambar dari prompt sesuai brand', tc('High', { tokens: true }), async ({ app }) => {
    const brand = await brandContext(app);
    await app.goto('/image-generator');
    const main = app.getByRole('main');
    const prompt = main.getByRole('textbox', { name: /Describe the image/ });
    await expect(prompt).toBeVisible({ timeout: 20_000 });

    const before = await historySnapshot(app, 'img');
    const balance = await headerBalance(app);
    await prompt.fill(brandPrompt.image(brand));
    const generate = main.getByRole('button', { name: /\/ Image$/ });
    await expect(generate).toBeEnabled();
    const cost = await generateCost(generate);
    await generate.click();

    const image = await waitGenerated(app, 'img', before, IMAGE_TIMEOUT);
    await expect(image, 'Gambar hasil generate tampil').toBeVisible();
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth), 'Gambar termuat (tidak rusak)').toBeGreaterThan(0);
    test.info().annotations.push({ type: 'token', description: `Biaya ${cost} token; saldo sebelum ${balance}` });
  });

  test('IMG-02 Generate gambar dengan template acak + aset', tc('High', { tokens: true }), async ({ app }) => {
    const brand = await brandContext(app);
    await app.goto('/image-generator');
    const main = app.getByRole('main');
    await expect(main.getByRole('tab', { name: 'Templates' })).toBeVisible({ timeout: 20_000 });

    const before = await historySnapshot(app, 'img');
    await useRandomTemplate(app);
    await fillTemplateSlots(app);
    await main.getByRole('textbox', { name: 'Describe the changes (optional)' }).fill(brandPrompt.imageTemplate(brand));
    const generate = main.getByRole('button', { name: /\/ Image$/ });
    await expect(generate, 'Tombol Generate aktif setelah aset diisi').toBeEnabled();
    test.info().annotations.push({ type: 'token', description: `Biaya template: ${await generateCost(generate)} token` });
    await generate.click();

    const image = await waitGenerated(app, 'img', before, IMAGE_TIMEOUT);
    await expect(image, 'Gambar hasil template tampil').toBeVisible();
    expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth), 'Gambar termuat (tidak rusak)').toBeGreaterThan(0);
  });
});
