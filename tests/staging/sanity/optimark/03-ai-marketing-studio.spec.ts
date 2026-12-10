/**
 * Sanity STAGING Optimark — AI Marketing Studio: All Tools, Image / Video / Article Generator (SAN-027 s/d SAN-044).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, env } from '../../../../src/config/env';
import { expectHealthy } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';

const sampleImage = () => ({
  name: 'sample.jpg',
  mimeType: 'image/jpeg',
  buffer: fs.readFileSync(path.join(ROOT, 'test-data', 'sample-image.jpg')),
});

// ==================================================================== All Tools
test.describe('Staging Optimark · All Tools', () => {
  test('SAN-027 Halaman All Tools', tc('Medium'), async ({ dashboard }) => {
    const page = dashboard.page;
    await dashboard.openMenu('All Tools');
    await expect(page).toHaveURL(/\/ai-marketing-studio/);
    await expect(page.getByRole('main').getByText(rx('AI Marketing Studio')).first()).toBeVisible();
    await page.getByRole('textbox', { name: 'Search tools' }).fill('Image');
    const tool = page.getByRole('main').getByRole('button', { name: /^Image Generator Generate/ }).first();
    await expect(tool).toBeVisible();
    // Catatan: kolom "Search tools, templates, or assets" tidak menyaring daftar tool di panel kiri.
    await tool.click();
    await expect(page.getByRole('heading', { name: 'Image Generator', level: 2 })).toBeVisible();
    await expectHealthy(page);
  });
});

// ==================================================================== Image Generator
test.describe('Staging Optimark · Image Generator', () => {
  test('SAN-028 Halaman Image Generator tampil', tc('High'), async ({ imageGen }) => {
    const page = imageGen.page;
    await expect(imageGen.tab('Templates')).toBeVisible();
    await expect(imageGen.tab('History')).toBeVisible();
    // Kategori mengikuti UI terbaru (deploy 27 Nov 2026). Sheet masih menulis: Ad Creative, Reference Adaptation,
    // Brand Campaign, Portrait — kategori itu sudah tidak ada di aplikasi.
    for (const c of ['All', 'Promo Poster', 'Instagram Feed', 'Instagram Story', 'Ad Banner', 'Product Photography']) {
      await expect(imageGen.category(c).first(), `Kategori '${c}'`).toBeVisible();
    }
    await expect(imageGen.prompt).toBeVisible();
    await expect(page.getByRole('button', { name: rx('Upload image') }).first()).toBeVisible();
    await expect(imageGen.brandHub).toBeVisible();
    for (const label of ['Model', 'Orientation', 'Number of images', 'Style']) {
      await expect(page.getByRole('button', { name: rx(label) }).first(), `Tombol '${label}'`).toBeVisible();
    }
    await expect(page.getByRole('button', { name: rx('Kualitas', 'Quality') }).first()).toBeVisible();
    await expect(page.getByText(/30\s*\/\s*Image/i).first()).toBeVisible();
  });

  test('SAN-029 Generate gambar dari prompt', tc('High', { tokens: true }), async ({ imageGen, funded }) => {
    void funded;
    const page = imageGen.page;
    const before = await imageGen.tokenBalance();
    await imageGen.writePrompt('Foto produk kopi susu di meja kayu');
    await imageGen.choose('Number of images', '1').catch(() => {}); // default biasanya sudah 1
    await imageGen.generate();
    await expect(page.getByRole('main').locator('img[src*="http"], img[src^="blob:"]').first()).toBeVisible({ timeout: env.generateTimeoutMs });
    await expect(page.getByText(rx('failed', 'gagal', 'error'))).toHaveCount(0);
    await page.reload();
    await expect.poll(() => imageGen.tokenBalance(), { message: 'Token harus berkurang 30', timeout: 30_000 }).toBe(before - 30);
  });

  test('SAN-030 Generate dengan image referensi & Brand Hub', tc('Medium', { tokens: true }), async ({ imageGen, funded }) => {
    void funded;
    const page = imageGen.page;
    await imageGen.uploadReference(sampleImage());
    await imageGen.brandHub.click();
    expect(await imageGen.isActive(imageGen.brandHub), 'Brand Hub harus aktif').toBe(true);
    await imageGen.writePrompt('Poster promo kopi susu mengikuti gaya referensi');
    await imageGen.generate();
    await expect(page.getByRole('main').locator('img[src*="http"], img[src^="blob:"]').first()).toBeVisible({ timeout: env.generateTimeoutMs });
    await expect(page.getByText(rx('failed', 'gagal'))).toHaveCount(0);
  });

  test('SAN-031 Use template', tc('Medium'), async ({ imageGen }) => {
    const page = imageGen.page;
    await imageGen.openTab('Templates');
    await imageGen.category('Product Photography').first().click();
    const card = page.getByRole('main').getByRole('button', { name: /^Product Studio Shot,/ });
    await card.hover();
    await card.getByRole('button', { name: rxExact('Use', 'Gunakan') }).click();
    await expect(imageGen.templateStrip).toBeVisible();
    await expectHealthy(page);
  });

  test('SAN-032 Hasil masuk History & Media Library', tc('Medium'), async ({ imageGen }) => {
    const page = imageGen.page;
    await imageGen.openTab('History');
    await expect(page.getByRole('main').locator('img').first(), 'History Image Generator kosong').toBeVisible({ timeout: 20_000 });
    await page.goto('/media-library');
    await page.getByRole('main').getByRole('tab', { name: rxExact('Images') }).click();
    await expect(page.getByRole('main').locator('img').first(), 'Media Library tab Images kosong').toBeVisible({ timeout: 20_000 });
  });
});

// ==================================================================== Video Generator
test.describe('Staging Optimark · Video Generator', () => {
  test('SAN-033 Halaman Video Generator tampil', tc('High'), async ({ videoGen }) => {
    const page = videoGen.page;
    await expect(videoGen.tab('Templates')).toBeVisible();
    await expect(videoGen.tab('History')).toBeVisible();
    for (const c of ['All', 'Marketing', 'Personal Branding']) {
      await expect(page.getByRole('main').getByRole('button', { name: rxExact(c) }).first(), `Kategori '${c}'`).toBeVisible();
    }
    for (const label of ['Upload image', 'Brand Hub', 'Model', 'Orientation', 'Resolution', 'Duration']) {
      await expect(page.getByRole('button', { name: rx(label) }).first(), `Tombol '${label}'`).toBeVisible();
    }
    await expect(page.getByText(/800\s*\/\s*Video/i).first()).toBeVisible();
  });

  test('SAN-034 Generate video dari prompt', tc('High', { tokens: true }), async ({ videoGen, funded }) => {
    void funded;
    test.setTimeout(8 * 60_000);
    const page = videoGen.page;
    const before = await videoGen.tokenBalance();
    await videoGen.writePrompt('Video promosi kopi susu, kamera bergerak pelan di atas meja kayu');
    await videoGen.generate();
    const video = page.getByRole('main').locator('video').first();
    await expect(video).toBeVisible({ timeout: Math.max(env.generateTimeoutMs, 5 * 60_000) });
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: 'Video harus bisa diputar' }).toBeGreaterThan(0);
    await page.reload();
    await expect.poll(() => videoGen.tokenBalance(), { message: 'Token harus berkurang sesuai label biaya' }).toBeLessThan(before);
  });

  test('SAN-035 Use template video', tc('Medium'), async ({ videoGen }) => {
    const page = videoGen.page;
    await videoGen.openTab('Templates');
    await page.getByRole('main').getByRole('button', { name: rxExact('Marketing') }).first().click();
    const card = page.getByRole('main').getByRole('button', { name: /^Product Showcase Motion,/ });
    await card.hover();
    await card.getByRole('button', { name: rxExact('Use', 'Gunakan') }).click();
    await expect(page.getByRole('button', { name: /^Template .*view details/i }).or(videoGen.prompt.filter({ hasText: /\S/ })).first()).toBeVisible();
  });

  test('SAN-036 Hasil masuk History', tc('Medium'), async ({ videoGen }) => {
    const page = videoGen.page;
    await videoGen.openTab('History');
    const video = page.getByRole('main').locator('video').first();
    await expect(video, 'History Video Generator kosong').toBeVisible({ timeout: 20_000 });
  });
});

// ==================================================================== Article Generator
test.describe('Staging Optimark · Article Generator', () => {
  test('SAN-037 Isi Brief & Create Outline', tc('High'), async ({ articleGen }) => {
    const before = await articleGen.balance();
    await articleGen.createOutline({ topic: 'Tips merawat tanaman hias indoor', primaryKeyword: 'tanaman hias indoor' });
    await expect(articleGen.step('Outline')).toBeEnabled();
    await expect(articleGen.articleTitle).not.toHaveValue('');
    expect(await articleGen.sectionCount()).toBeGreaterThan(0);
    expect(await articleGen.balance(), 'Create Outline tidak boleh memakai token').toBe(before);
  });

  test('SAN-038 Validasi Topic & Reset Brief', tc('Medium'), async ({ articleGen }) => {
    await articleGen.topic.fill('abc');
    await articleGen.createOutlineButton.click({ trial: false }).catch(() => {}); // tombol bisa disabled
    await expect(articleGen.page.getByText(rx('at least 5', 'minimal 5', 'min. 5', '5 characters', '5 karakter')).first()).toBeVisible();
    await expect(articleGen.sectionTitle(1)).toHaveCount(0);
    await articleGen.resetBriefButton.click();
    const confirm = articleGen.page.getByRole('alertdialog').or(articleGen.page.getByRole('dialog')).getByRole('button', { name: rx('Reset', 'Yes', 'Ya') });
    if (await confirm.count()) await confirm.last().click();
    await expect(articleGen.topic).toHaveValue('');
  });

  test('SAN-039 Generate artikel dari outline', tc('High', { tokens: true }), async ({ articleGen, funded }) => {
    void funded;
    await articleGen.createOutline(`Tips merawat tanaman hias indoor ${stamp()}`);
    await articleGen.sectionTitle(1).fill('Memilih pot dan media tanam yang tepat');
    const before = await articleGen.balance();
    await articleGen.generateArticleButton.click();
    await articleGen.waitArticle();
    await expect(articleGen.step('Article')).toBeEnabled();
    await expect.poll(() => articleGen.balance(), { message: 'Token harus berkurang 5' }).toBe(before - 5);
  });

  test('SAN-040 Edit Section with AI', tc('High', { tokens: true }), async ({ articleGen, funded }) => {
    void funded;
    await articleGen.openOrGenerateArticle();
    const before = await articleGen.balance();
    const oldText = await articleGen.firstSectionText();
    await articleGen.openEditWithAI();
    await articleGen.runAI('Rewrite');
    await articleGen.aiButton('Apply').click();
    await expect.poll(() => articleGen.firstSectionText()).not.toBe(oldText);
    await expect.poll(() => articleGen.balance(), { message: 'Token harus berkurang 1' }).toBe(before - 1);
  });

  test('SAN-041 Editor blok: tambah & atur blok', tc('Medium', { tokens: true, destructive: true }), async ({ articleGen, files }) => {
    const page = articleGen.page;
    await articleGen.openOrGenerateArticle();
    const marker = `Heading sanity ${stamp()}`;
    // Heading baru
    await articleGen.editor.locator('p').last().click();
    await articleGen.addBlockButton.click();
    await articleGen.menuItem('Heading').click();
    await page.keyboard.type(marker);
    // List
    await articleGen.addBlockButton.click();
    await articleGen.menuItem('List', 'Bullet').click();
    await page.keyboard.type('Item list sanity');
    // Image (upload)
    await articleGen.addBlockButton.click();
    await articleGen.menuItem('Image', 'Gambar').click();
    await page.locator('input[type=file]').last().setInputFiles(files.png);
    await expect(articleGen.editor.locator('img').last()).toBeVisible({ timeout: 30_000 });
    // Duplicate lewat handle
    await articleGen.openBlockMenu(articleGen.editor.getByText(marker));
    await articleGen.menuItem('Duplicate', 'Duplikat').click();
    await expect(articleGen.editor.getByText(marker)).toHaveCount(2);
    // Delete duplikat
    await articleGen.openBlockMenu(articleGen.editor.getByText(marker).last());
    await articleGen.menuItem('Delete', 'Hapus').click();
    await expect(articleGen.editor.getByText(marker)).toHaveCount(1);
    // Autosave
    await expect(articleGen.savedLabel).toBeVisible({ timeout: 20_000 });
    await page.reload();
    await articleGen.waitArticle();
    await expect(articleGen.editor.getByText(marker)).toBeVisible();
    await expect(articleGen.editor.getByText('Item list sanity')).toBeVisible();
  });

  test('SAN-042 Tab SEO', tc('Medium', { tokens: true }), async ({ articleGen }) => {
    await articleGen.openOrGenerateArticle();
    await articleGen.openTab('SEO');
    for (const f of ['Primary Keyword', 'SEO Title', 'Meta Description'] as const) {
      await expect(articleGen.seoField(f), `Field SEO '${f}'`).toBeVisible();
    }
    await expect(articleGen.seo.getByText(rx('Google', 'preview')).first()).toBeVisible();
    await expect(articleGen.seo.getByText(rx('SEO Guidance')).first()).toBeVisible();
  });

  test('SAN-043 Version & History', tc('Medium', { tokens: true, destructive: true }), async ({ articleGen }) => {
    const page = articleGen.page;
    await articleGen.openOrGenerateArticle();
    const original = await articleGen.firstParagraph.innerText();
    const versionPanel = await articleGen.openTab('Version');
    const countBefore = await articleGen.versions.count();
    await versionPanel.getByRole('button', { name: rx('Save Version', 'Simpan Versi') }).click();
    await expect(articleGen.versions).toHaveCount(countBefore + 1);
    // Ubah isi
    await articleGen.firstParagraph.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' PERUBAHAN SANITY');
    await expect(articleGen.firstParagraph).toContainText('PERUBAHAN SANITY');
    // Restore versi tersimpan
    await articleGen.openTab('Version');
    await articleGen.versions.first().click();
    await page.getByRole('button', { name: rx('Restore', 'Pulihkan') }).filter({ visible: true }).first().click();
    const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: rx('Restore', 'Pulihkan', 'Yes') });
    if (await confirm.count()) await confirm.last().click();
    await expect(articleGen.firstParagraph).toHaveText(original);
    // History
    await articleGen.openTab('History');
    await expect(articleGen.historyItems.first()).toBeVisible();
  });

  test('SAN-044 Copy & Download', tc('Medium', { tokens: true }), async ({ articleGen }) => {
    await articleGen.openOrGenerateArticle();
    const copied = await articleGen.copyAs('Markdown');
    expect(copied.text, 'Clipboard harus berisi artikel Markdown').toMatch(/^#|\n#/);
    const pdf = await articleGen.downloadAs('PDF');
    expect(pdf.name).toMatch(/\.pdf$/i);
    expect(pdf.body.subarray(0, 4).toString()).toBe('%PDF');
    const word = await articleGen.downloadAs('Word');
    expect(word.name).toMatch(/\.docx$/i);
    expect(word.body.subarray(0, 2).toString()).toBe('PK'); // .docx = zip
  });
});

