/**
 * Video Generator (flow positif, MEMAKAI TOKEN ASLI — mahal).
 *   VID-01 Prompt sesuai brand -> tunggu video sampai jadi.
 *          Setelan termurah dipakai: 720p, 4 detik (+-440 token; bawaan 1080p/8 detik = 1.720 token).
 *   VID-02 Template acak + upload aset yang diminta template -> tunggu video sampai jadi.
 *          Harga template tetap dan berbeda-beda (mis. "Our Signature Menu" 2.310 token).
 * PASS hanya kalau video hasil generate benar-benar muncul di History.
 */
import type { Page } from '@playwright/test';
import { brandContext, brandPrompt, fillTemplateSlots, generateCost, historySnapshot, useRandomTemplate, waitGenerated } from '../utils/positive-flows';
import { expect, tc, test } from '../fixtures';

/** Batas tunggu hasil video. */
const VIDEO_TIMEOUT = 15 * 60_000;

/** Pilih opsi konfigurasi (Resolution / Duration): klik tombolnya lalu klik teks opsi di popup. */
async function chooseOption(page: Page, label: string, option: RegExp): Promise<void> {
  const button = page.getByRole('main').getByRole('button', { name: label, exact: true });
  await button.click();
  await button.locator('xpath=..').getByText(option).last().click();
  await expect(button).toHaveText(option);
}

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/06-video-generator.spec.ts dan tests/prod/positive/06-video-generator.spec.ts. */
export const videoGeneratorFlow = (): void => test.describe('Video Generator', () => {
  test.describe.configure({ timeout: 20 * 60_000 });

  test('VID-01 Generate video dari prompt sesuai brand', tc('High', { tokens: true }), async ({ app }) => {
    const brand = await brandContext(app);
    await app.goto('/video-generator');
    const main = app.getByRole('main');
    const prompt = main.getByRole('textbox', { name: /Describe the video/ });
    await expect(prompt).toBeVisible({ timeout: 20_000 });

    const before = await historySnapshot(app, 'video');
    await prompt.fill(brandPrompt.video(brand));
    await chooseOption(app, 'Resolution', /^720p/);
    await chooseOption(app, 'Duration', /^4 detik|^4 sec/);
    const generate = main.getByRole('button', { name: /\/ Video$/ });
    await expect(generate).toBeEnabled();
    test.info().annotations.push({ type: 'token', description: `Biaya video prompt: ${await generateCost(generate)} token (720p, 4 detik)` });
    await generate.click();

    const video = await waitGenerated(app, 'video', before, VIDEO_TIMEOUT);
    await expect(video, 'Video hasil generate tampil').toBeVisible();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: 'Video bisa dimuat', timeout: 30_000 }).toBeGreaterThan(0);
  });

  test('VID-02 Generate video dengan template acak + aset', tc('High', { tokens: true }), async ({ app }) => {
    const brand = await brandContext(app);
    await app.goto('/video-generator');
    const main = app.getByRole('main');
    await expect(main.getByRole('tab', { name: 'Templates' })).toBeVisible({ timeout: 20_000 });

    const before = await historySnapshot(app, 'video');
    await useRandomTemplate(app);
    await fillTemplateSlots(app);
    await main.getByRole('textbox', { name: 'Describe the changes (optional)' }).fill(brandPrompt.videoTemplate(brand));
    const generate = main.getByRole('button', { name: /\/ Video$/ });
    await expect(generate, 'Tombol Generate aktif setelah aset diisi').toBeEnabled();
    test.info().annotations.push({ type: 'token', description: `Biaya template: ${await generateCost(generate)} token` });
    await generate.click();

    const video = await waitGenerated(app, 'video', before, VIDEO_TIMEOUT);
    await expect(video, 'Video hasil template tampil').toBeVisible();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: 'Video bisa dimuat', timeout: 30_000 }).toBeGreaterThan(0);
  });
});
