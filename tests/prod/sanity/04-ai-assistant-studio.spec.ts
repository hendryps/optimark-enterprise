/**
 * Sanity PROD (migrasi server) — AI Assistant & AI Marketing Studio (SAN-024 s/d SAN-035).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 *
 * Tidak ikut run default (memakai token AI asli, @tokens): SAN-024, SAN-026, SAN-028 s/d SAN-034.
 * Jalankan dengan: npm run test:prod:sanity:tokens
 */
import fs from 'node:fs';
import path from 'node:path';
import { env, ROOT } from '../../../src/config/env';
import {
  generateError,
  headerBalance,
  mediaSources,
  openStudioTool,
  pickFromMediaLibrary,
  STUDIO_TOOLS,
  waitNewMedia,
} from '../../../src/utils/prod-sanity';
import { expectDownload, expectHealthy } from '../../../src/utils/sanity';
import { rx, rxExact } from '../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../src/fixtures/sanity';

const sampleImage = () => ({ name: 'sample.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(path.join(ROOT, 'test-data', 'sample-image.jpg')) });

// ==================================================================== AI Assistant
test.describe('Prod Sanity · AI Assistant', () => {
  test('SAN-024 Kirim pertanyaan ke AI Assistant', tc('High', { tokens: true }), async ({ assistant, funded }) => {
    void funded;
    const page = assistant.page;
    const before = await headerBalance(page);
    await assistant.newChat();
    const answer = await assistant.ask('Beri 3 ide caption untuk kedai kopi');
    expect(answer.length, 'Balasan AI terlalu pendek / kosong').toBeGreaterThan(20);
    await expectHealthy(page);
    await page.reload();
    await expect.poll(() => headerBalance(page), { message: 'Token harus berkurang sesuai pemakaian', timeout: 30_000 }).toBeLessThan(before);
  });

  test('SAN-025 Riwayat percakapan lama masih ada', tc('Medium'), async ({ assistant }) => {
    const page = assistant.page;
    const toggle = page.getByRole('button', { name: rx('Open chat history', 'Riwayat chat', 'Chat history') });
    if (await toggle.isVisible().catch(() => false)) await toggle.click();
    const history = page.getByRole('main').getByRole('complementary').first();
    const items = history.getByRole('button').filter({ hasNotText: rx('New chat', 'Chat baru') });
    await expect(items.first(), 'Riwayat chat lama tidak tampil').toBeVisible({ timeout: 20_000 });

    const title = (await items.first().innerText()).trim();
    await items.first().click();
    await expect(assistant.userMessages.first(), 'Isi percakapan lama tidak terbuka').toBeVisible({ timeout: 20_000 });
    await expectHealthy(page);

    const keyword = title.split(/\s+/).find((w) => w.length >= 3) ?? title;
    await assistant.historySearch.fill(keyword);
    await expect(history.getByRole('button', { name: rx(keyword) }).first(), `Search '${keyword}' di riwayat chat`).toBeVisible();
  });

  test('SAN-026 Pakai kartu quick prompt', tc('Low', { tokens: true }), async ({ assistant, funded }) => {
    void funded;
    const page = assistant.page;
    await page.getByRole('main').getByRole('button', { name: rx('Instagram caption') }).first().click();
    // Kartu bisa langsung mengirim, atau hanya mengisi prompt.
    if ((await assistant.input.inputValue()).trim()) await assistant.sendButton.first().click();
    await expect(assistant.aiMessages.first(), 'AI tidak memberikan hasil').toBeVisible({ timeout: 90_000 });
    await expectHealthy(page);
  });
});

// ==================================================================== AI Marketing Studio
test.describe('Prod Sanity · AI Marketing Studio', () => {
  test('SAN-027 Halaman All Tools terbuka dan tool bisa dipilih', tc('Medium'), async ({ dashboard }) => {
    const page = dashboard.page;
    await dashboard.openMenu('All Tools');
    await expect(page).toHaveURL(/\/ai-marketing-studio/);
    for (const [group, tools] of Object.entries(STUDIO_TOOLS)) {
      for (const tool of tools) {
        await openStudioTool(page, group, tool);
        await expectHealthy(page);
      }
    }
    const panel = page.getByRole('main').getByRole('complementary').first();
    for (const name of ['Style Library', 'My Project']) {
      await panel.getByRole('button', { name: new RegExp(`^${name}\\b`, 'i') }).first().click();
      await expectHealthy(page);
    }
  });

  test('SAN-028 Generate gambar dari prompt', tc('High', { tokens: true }), async ({ imageGen, funded }) => {
    void funded;
    const page = imageGen.page;
    const before = await headerBalance(page);
    await imageGen.writePrompt('Foto produk kopi susu di meja kayu');
    await imageGen.choose('Number of images', '1').catch(() => {}); // default biasanya sudah 1
    const existing = await mediaSources(page, 'img');
    await imageGen.generate();
    await waitNewMedia(page, 'img', existing);
    await expect(generateError(page)).toHaveCount(0);
    await page.reload();
    await expect.poll(() => headerBalance(page), { message: 'Token harus berkurang', timeout: 30_000 }).toBeLessThan(before);
    await imageGen.openTab('History');
    await expect(page.getByRole('main').locator('img').first(), 'Hasil masuk History').toBeVisible({ timeout: 20_000 });
  });

  test('SAN-029 Pakai template dan simpan hasil', tc('Medium', { tokens: true }), async ({ imageGen, funded }) => {
    void funded;
    const page = imageGen.page;
    await imageGen.openTab('Templates');
    await imageGen.useTemplate(0);
    const existing = await mediaSources(page, 'img');
    await imageGen.generate();
    const result = await waitNewMedia(page, 'img', existing);
    await result.hover();
    const download = page.getByRole('button', { name: rx('Download', 'Unduh') }).filter({ visible: true }).first();
    await expectDownload(page, () => download.click(), /\.(png|jpe?g|webp)$/i);
  });

  test('SAN-030 Enhance gambar', tc('Medium', { tokens: true }), async ({ app, funded }) => {
    void funded;
    await openStudioTool(app, 'AI Image', 'Image Enhancer');
    const panel = app.getByRole('main').getByRole('complementary').filter({ has: app.getByRole('heading', { name: 'Image Enhancer', level: 2 }) });
    await pickFromMediaLibrary(app, panel);
    const existing = await mediaSources(app, 'img');
    await panel.getByRole('button', { name: rxExact('Generate', 'Enhance') }).click();
    await waitNewMedia(app, 'img', existing);
    await expect(generateError(app)).toHaveCount(0);
  });

  test('SAN-031 Hapus background foto produk', tc('Medium', { tokens: true }), async ({ app, funded }) => {
    void funded;
    await openStudioTool(app, 'AI Image', 'Remove Background');
    const panel = app.getByRole('main').getByRole('complementary').filter({ has: app.getByRole('heading', { name: 'Remove Background', level: 2 }) });
    await pickFromMediaLibrary(app, panel);
    const existing = await mediaSources(app, 'img');
    await panel.getByRole('button', { name: rxExact('Generate', 'Remove Background') }).click();
    const result = await waitNewMedia(app, 'img', existing);
    await expect(generateError(app)).toHaveCount(0);
    await result.hover();
    const download = app.getByRole('button', { name: rx('Download', 'Unduh') }).filter({ visible: true }).first();
    await expectDownload(app, () => download.click(), /\.(png|jpe?g|webp)$/i);
  });

  test('SAN-032 Generate video dari prompt', tc('High', { tokens: true }), async ({ videoGen, funded }) => {
    void funded;
    test.setTimeout(10 * 60_000);
    const page = videoGen.page;
    const before = await headerBalance(page);
    await videoGen.writePrompt('Video promosi kopi susu, kamera bergerak pelan di atas meja kayu');
    const existing = await mediaSources(page, 'video');
    await videoGen.generate();
    try {
      const video = await waitNewMedia(page, 'video', existing, Math.max(env.generateTimeoutMs, 6 * 60_000));
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: 'Video harus bisa diputar' }).toBeGreaterThan(0);
    } catch (error) {
      // Gagal generate: sheet mensyaratkan token di-refund.
      await page.reload();
      const after = await headerBalance(page);
      test.info().annotations.push({ type: 'refund', description: `Generate gagal. Saldo sebelum ${before}, sesudah ${after} (${after === before ? 'sudah di-refund' : 'BELUM di-refund'}).` });
      throw error;
    }
    await page.reload();
    await expect.poll(() => headerBalance(page), { message: 'Token harus berkurang sesuai label biaya', timeout: 30_000 }).toBeLessThan(before);
  });

  test('SAN-033 Image to video', tc('Medium', { tokens: true }), async ({ videoGen, funded }) => {
    void funded;
    test.setTimeout(10 * 60_000);
    const page = videoGen.page;
    await videoGen.uploadReference(sampleImage());
    await videoGen.writePrompt('Animasikan foto produk ini dengan gerakan kamera pelan');
    const existing = await mediaSources(page, 'video');
    await videoGen.generate();
    const video = await waitNewMedia(page, 'video', existing, Math.max(env.generateTimeoutMs, 6 * 60_000));
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: 'Video harus bisa diputar' }).toBeGreaterThan(0);
  });

  test('SAN-034 Buat artikel dari Brief > Outline > Article', tc('High', { tokens: true }), async ({ articleGen, funded }) => {
    void funded;
    await articleGen.createOutline({
      topic: `Cara memilih kopi arabica ${stamp()}`,
      primaryKeyword: 'kopi arabica',
      targetAudience: 'Pecinta kopi pemula',
    });
    await expect(articleGen.step('Outline')).toBeEnabled();
    expect(await articleGen.sectionCount(), 'Outline harus punya section').toBeGreaterThan(0);
    await articleGen.generateArticleButton.click();
    await articleGen.waitArticle();
    await expect(articleGen.step('Article')).toBeEnabled();

    const copied = await articleGen.copyAs('Markdown');
    expect(copied.text, 'Copy harus berisi artikel').toMatch(/\S{20,}|\n#/);
    const pdf = await articleGen.downloadAs('PDF');
    expect(pdf.name).toMatch(/\.pdf$/i);
    expect(pdf.body.subarray(0, 4).toString(), 'File PDF tidak valid').toBe('%PDF');
  });

  test('SAN-035 Riwayat hasil generate lama masih ada', tc('Medium'), async ({ imageGen, app }) => {
    await imageGen.openTab('History');
    await expect(app.getByRole('main').locator('img').first(), 'History Image Generator kosong').toBeVisible({ timeout: 20_000 });
    const first = app.getByRole('main').locator('img').first();
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: 'Gambar History rusak', timeout: 20_000 }).toBeGreaterThan(0);

    await app.goto('/video-generator');
    await app.getByRole('main').getByRole('tab', { name: rxExact('History') }).or(app.getByRole('main').getByRole('button', { name: rxExact('History') })).first().click();
    await expect(app.getByRole('main').locator('video').first(), 'History Video Generator kosong').toBeVisible({ timeout: 20_000 });
    await expectHealthy(app);
  });
});
