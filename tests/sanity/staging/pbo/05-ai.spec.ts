/**
 * Sanity STAGING PBO — AI Providers, AI Models, AI Templates (PBO-054 s/d PBO-067).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Data uji (provider, model, template) dibuat berurutan dan diberi nama "QA ... <timestamp>".
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../../../../src/config/env';
import { ImageGeneratorPage } from '../../../../src/pages/image-generator-page';
import { expectHealthy, pick, requiredMessage } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';
import type { PboPage } from '../../../../src/pages/pbo-page';

const id = stamp();
const providerName = `QA Provider ${id}`;
const modelName = `QA Model ${id}`;
const templateName = `QA Template ${id}`;

/** Konfirmasi dialog (kalau muncul) dengan salah satu tombol. */
async function confirm(pbo: PboPage, ...names: string[]): Promise<void> {
  const button = pbo.page.getByRole('alertdialog').or(pbo.page.getByRole('dialog')).getByRole('button', { name: rx(...names, 'Ya', 'Konfirmasi') });
  if (await button.count()) await button.last().click();
}

// ==================================================================== AI Providers
test.describe('Staging PBO · AI Providers', () => {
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

  test.describe.serial('Provider uji', () => {
    test('PBO-055 Tambah provider', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-providers', 'AI Providers');
      await pbo.main.getByRole('button', { name: rx('Tambah Provider') }).click();
      await pbo.dialogButton('Tambah').click();
      await expect(requiredMessage(pbo.dialog)).toBeVisible();
      await pbo.field('Nama').fill(providerName);
      await pbo.dialog.getByRole('checkbox', { name: rxExact('Image') }).check();
      await pbo.field('Slug').fill(`qa-provider-${id}`);
      await pbo.dialogButton('Tambah').click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.row(providerName)).toContainText(/Aktif/);
    });

    test('PBO-056 Edit provider & lihat Model', tc('Low', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-providers', 'AI Providers');
      await pbo.rowAction(pbo.row(providerName), 'Edit');
      await pbo.field('Deskripsi').fill('Deskripsi provider sanity');
      await pbo.dialog.getByRole('button', { name: rx('Simpan') }).click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await pbo.rowAction(pbo.row(providerName), 'Model');
      await expect(pbo.page).toHaveURL(/\/ai-models/);
      await expect(pbo.main.getByText(providerName).first().or(pbo.page.getByText(rx('Belum ada', 'No entries', 'Showing 0'))).first()).toBeVisible();
    });

    test('PBO-057 Nonaktifkan / Aktifkan provider', tc('High', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-providers', 'AI Providers');
      await pbo.rowAction(pbo.row(providerName), 'Nonaktifkan');
      await confirm(pbo, 'Nonaktifkan');
      await expect(pbo.row(providerName)).toContainText(/Nonaktif/i);
      // Model provider ikut nonaktif.
      await pbo.open('/ai-models', 'AI Models');
      await pick(pbo.page, pbo.dropdown('Semua provider'), rx(providerName));
      for (const t of await pbo.rows.allInnerTexts()) expect.soft(t, 'Model provider nonaktif').toMatch(/Nonaktif/i);
      await pbo.open('/ai-providers', 'AI Providers');
      await pbo.rowAction(pbo.row(providerName), 'Aktifkan');
      await confirm(pbo, 'Aktifkan');
      await expect(pbo.row(providerName)).not.toContainText(/Nonaktif/i);
    });
  });
});

// ==================================================================== AI Models
test.describe('Staging PBO · AI Models', () => {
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

  test.describe.serial('Model uji', () => {
    test('PBO-059 Tambah model (Draft)', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-models', 'AI Models');
      await pbo.main.getByRole('button', { name: rx('Tambah Model') }).click();
      const provider = pbo.dialog.getByRole('combobox', { name: rx('Provider') }).or(pbo.field('Provider')).first();
      // Provider uji dari PBO-055 kalau ada, selain itu provider pertama.
      await pick(pbo.page, provider, rx(providerName)).catch(() => pick(pbo.page, provider, /^(?!Pilih).+/));
      await pbo.field('Nama').fill(modelName);
      await pbo.field('Kode model').fill(`qa-model-${id}`);
      await pbo.dialog.getByRole('checkbox', { name: rx('Generate video', 'Generate image', 'Generate') }).first().check();
      await pbo.dialogButton('Tambah sebagai Draft').click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.row(modelName)).toContainText(/Draft/);
    });

    test('PBO-060 Aktivasi model tanpa tarif', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-models', 'AI Models');
      await pbo.rowAction(pbo.row(modelName), 'Aktifkan');
      await confirm(pbo, 'Aktifkan');
      await expect(pbo.page.getByText(rx('tarif')).filter({ visible: true }).first(), 'Pesan semua aksi harus punya tarif').toBeVisible();
      await pbo.page.keyboard.press('Escape');
      await pbo.page.reload();
      await expect(pbo.row(modelName)).toContainText(/Draft/);
    });

    test('PBO-061 Lihat & edit tarif', tc('High', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-models', 'AI Models');
      await pbo.rowAction(pbo.row(modelName), 'Lihat tarif');
      const panel = pbo.dialog.or(pbo.page.getByRole('complementary').last()).first();
      await expect(panel).toBeVisible();
      const add = panel.getByRole('button', { name: rx('Tambah tarif', 'Edit tarif', 'Ubah tarif', 'Tambah') }).first();
      if (await add.count()) await add.click();
      await panel.getByRole('spinbutton').or(panel.getByLabel(rx('token', 'tarif'))).first().fill('10');
      await panel.getByRole('button', { name: rx('Simpan') }).first().click();
      await expect(panel.getByText(/\b10\b/).first().or(pbo.successToast)).toBeVisible();
      await pbo.page.keyboard.press('Escape');
      await pbo.page.reload();
      await pbo.rowAction(pbo.row(modelName), 'Aktifkan');
      await confirm(pbo, 'Aktifkan');
      await expect(pbo.row(modelName)).toContainText(/Aktif/);
    });

    test('PBO-062 Nonaktifkan model', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-models', 'AI Models');
      await pbo.rowAction(pbo.row(modelName), 'Nonaktifkan');
      const save = pbo.dialog.getByRole('button', { name: rx('Simpan', 'Nonaktifkan') }).last();
      await save.click();
      await expect(pbo.dialog, 'Tanpa alasan harus ditolak').toBeVisible();
      await pbo.field('Alasan').fill('Sanity test nonaktifkan model');
      await save.click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.row(modelName)).toContainText(/Nonaktif/i);
    });

    test('PBO-063 Riwayat versi & audit', tc('Low', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-models', 'AI Models');
      await pbo.rowAction(pbo.row(modelName), 'Riwayat versi');
      const panel = pbo.dialog.or(pbo.page.getByRole('complementary').last()).first();
      await expect(panel.getByText(rx('Sanity test nonaktifkan model', 'Nonaktif', 'tarif')).first()).toBeVisible();
      await expect(panel.getByText(/\d{1,2}[:.]\d{2}|\d{4}/).first(), 'Waktu perubahan').toBeVisible();
    });
  });
});

// ==================================================================== AI Templates
test.describe('Staging PBO · AI Templates', () => {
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

  test.describe.serial('Template uji', () => {
    test('PBO-065 Tambah template (Draft)', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/ai-templates', 'AI Templates');
      await pbo.main.getByRole('button', { name: rx('Tambah Template') }).click();
      await expect(pbo.dialog.getByText(rx('Tambah Template Image')).first()).toBeVisible();
      await pbo.dialogButton('Tambah').click();
      await expect(requiredMessage(pbo.dialog)).toBeVisible();
      await pbo.field('Nama (Indonesia)').fill(templateName);
      await pick(pbo.page, pbo.dialog.getByRole('combobox', { name: rx('Kategori') }).or(pbo.field('Kategori')).first(), /^(?!Pilih).+/);
      const ratio = pbo.dialog.getByRole('radio', { name: '1:1' }).or(pbo.dialog.getByRole('button', { name: '1:1' })).first();
      if (await ratio.count()) await ratio.click();
      else await pick(pbo.page, pbo.dialog.getByRole('combobox', { name: rx('Rasio') }).first(), /1:1/);
      await pbo.field('Deskripsi').fill('Template uji sanity test');
      await pbo.dialogButton('Tambah').click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await pbo.main.getByPlaceholder(rx('Cari')).fill(templateName);
      await expect(pbo.main.getByText(templateName).first()).toBeVisible();
      await expect(pbo.row(templateName).or(pbo.main.getByText(templateName).locator('xpath=ancestor::*[.//button][1]')).first()).toContainText(/Draft/);
    });

    test('PBO-066 Publish template', tc('High', { destructive: true }), async ({ pbo, app }) => {
      await pbo.open('/ai-templates', 'AI Templates');
      await pbo.main.getByPlaceholder(rx('Cari')).fill(templateName);
      const item = pbo.row(templateName).or(pbo.main.getByText(templateName).locator('xpath=ancestor::*[.//button][1]')).first();
      await pbo.rowAction(item, 'Edit').catch(() => pbo.rowAction(item, 'Publish'));
      if (await pbo.dialog.count()) {
        const upload = pbo.dialog.locator('input[type=file]');
        if (await upload.count()) {
          await upload.first().setInputFiles({ name: 'sample.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(path.join(ROOT, 'test-data', 'sample-image.jpg')) });
        }
        const status = pbo.dialog.getByRole('combobox', { name: rx('Status') }).first();
        if (await status.count()) await pick(pbo.page, status, /Published/i);
        await pbo.dialog.getByRole('button', { name: rx('Simpan', 'Publish') }).last().click();
      }
      await confirm(pbo, 'Publish');
      await expect(item).toContainText(/Published/i);
      // Tampil di galeri Templates Image Generator Optimark.
      const gen = await new ImageGeneratorPage(app).open();
      await gen.openTab('Templates');
      await expect(app.getByText(templateName).first(), 'Template harus tampil di galeri Optimark').toBeVisible({ timeout: 20_000 });
    });

    test('PBO-067 Arsipkan template', tc('Medium', { destructive: true }), async ({ pbo, app }) => {
      await pbo.open('/ai-templates', 'AI Templates');
      await pbo.main.getByPlaceholder(rx('Cari')).fill(templateName);
      const item = pbo.row(templateName).or(pbo.main.getByText(templateName).locator('xpath=ancestor::*[.//button][1]')).first();
      await pbo.rowAction(item, 'Arsipkan');
      await confirm(pbo, 'Arsipkan');
      await expect(item).toContainText(/Diarsipkan/i);
      const gen = await new ImageGeneratorPage(app).open();
      await gen.openTab('Templates');
      await app.reload();
      await gen.openTab('Templates');
      await expect(app.getByText(templateName)).toHaveCount(0);
    });
  });
});
