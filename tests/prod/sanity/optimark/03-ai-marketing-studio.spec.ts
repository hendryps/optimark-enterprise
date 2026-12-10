/**
 * Sanity PROD Optimark — AI Marketing Studio: All Tools, Image / Video / Article Generator (SAN-027 s/d SAN-044).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 *
 * Salinan dari tests/staging/sanity, hanya test AMAN (tanpa @destructive / @tokens).
 * Tidak dijalankan di prod (mengubah data / memakai token): SAN-029, SAN-030, SAN-034, SAN-039 s/d 044.
 */
import { expectHealthy } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, tc, test } from '../../../../src/fixtures/sanity';

// ==================================================================== All Tools
test.describe('Prod Optimark · All Tools', () => {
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
test.describe('Prod Optimark · Image Generator', () => {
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
test.describe('Prod Optimark · Video Generator', () => {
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
test.describe('Prod Optimark · Article Generator', () => {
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
});

