/**
 * Sanity PROD (migrasi server) — Media Library & Brand Hub (SAN-015 s/d SAN-023).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 *
 * Tidak ikut run default (mengubah data prod, @destructive): SAN-016, SAN-017, SAN-018, SAN-021, SAN-023.
 * Data uji dinamai "sanity-<waktu>" / "Sanity Test <waktu>" dan dihapus lagi di SAN-021.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { ROOT } from '../../../src/config/env';
import { MEDIA_CATEGORIES } from '../../../src/pages/media-library-page';
import { brokenImages, migrationCheck } from '../../../src/utils/prod-sanity';
import { expectDownload, expectHealthy } from '../../../src/utils/sanity';
import { rx, rxExact } from '../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../src/fixtures/sanity';

/** Kartu (elemen terdekat yang punya tombol) yang memuat teks `text`, mis. kartu media. */
function cardOf(page: Page, text: string): Locator {
  return page.getByRole('main').getByText(text, { exact: false }).first().locator('xpath=ancestor::*[.//button][1]');
}

/** Tab kategori Media Library (All / Images / Videos / Articles). */
const categoryTab = (page: Page, name: string) => page.getByRole('main').getByRole('tab', { name: rxExact(name) });

/** Tombol aksi folder, mis. "Actions for folder Gambar". */
const folderActions = (page: Page) => page.getByRole('main').getByRole('button', { name: /^Actions for folder /i });

/** Upload satu file lewat tombol Upload, lalu tunggu namanya tampil. */
async function uploadMedia(page: Page, uploadButton: Locator, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await uploadButton.click();
  await (await chooser).setFiles(file);
  // Beberapa versi membuka dialog konfirmasi upload.
  const confirm = page.getByRole('dialog').getByRole('button', { name: rxExact('Upload', 'Unggah') });
  if (await confirm.isVisible().catch(() => false)) await confirm.click();
  await expect(page.getByText(file.name).first(), `File '${file.name}' tampil di daftar`).toBeVisible({ timeout: 120_000 });
}

/** Hapus media berdasarkan nama (cari dulu supaya kartunya terlihat). */
async function deleteMedia(page: Page, search: Locator, name: string): Promise<void> {
  await search.fill(name);
  const card = cardOf(page, name);
  await card.hover();
  await card.getByRole('button', { name: rx('Delete', 'Hapus') }).first().click();
  await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: rx('Delete', 'Hapus', 'Yes', 'Ya') }).last().click();
  await expect(page.getByRole('main').getByText(name), `Media '${name}' harus hilang dari daftar`).toHaveCount(0, { timeout: 20_000 });
}

// ==================================================================== Media Library
test.describe('Prod Sanity · Media Library', () => {
  test('SAN-015 Folder dan media lama masih ada', tc('High'), async ({ mediaLibrary }) => {
    const page = mediaLibrary.page;
    const main = page.getByRole('main');
    await page.waitForLoadState('networkidle').catch(() => {});
    await expect(mediaLibrary.emptyState, 'Media Library kosong, data lama tidak tampil').toHaveCount(0);
    migrationCheck('Media Library · jumlah folder', await folderActions(page).count());
    expect(await brokenImages(main), 'Ada thumbnail rusak di tab All').toEqual([]);

    // Gambar: thumbnail benar-benar termuat.
    await categoryTab(page, 'Images').click();
    const image = main.locator('img').first();
    await expect(image, 'Tab Images kosong').toBeVisible({ timeout: 20_000 });
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: 'Thumbnail gambar rusak' }).toBeGreaterThan(0);
    expect(await brokenImages(main), 'Ada gambar rusak di tab Images').toEqual([]);

    // Video: elemen video/thumbnail termuat.
    await categoryTab(page, 'Videos').click();
    const video = main.locator('video').first();
    const anyMedia = video.or(main.locator('img').first()).first();
    await expect(anyMedia, 'Tab Videos kosong').toBeVisible({ timeout: 20_000 });
    if (await video.count()) {
      await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: 'Video tidak bisa dimuat', timeout: 30_000 }).toBeGreaterThan(0);
    }
    expect(await brokenImages(main), 'Ada thumbnail rusak di tab Videos').toEqual([]);
    await expectHealthy(page);
  });

  test.describe.serial('Upload -> folder -> download & hapus', () => {
    const id = stamp();
    const imageName = `sanity-${id}.jpg`;
    const videoName = `sanity-${id}.mp4`;
    const folderName = `Sanity Test ${id}`;
    const file = (name: string, mimeType: string, source: string) => ({ name, mimeType, buffer: fs.readFileSync(path.join(ROOT, 'test-data', source)) });

    test('SAN-016 Upload gambar', tc('High', { destructive: true }), async ({ mediaLibrary }) => {
      const page = mediaLibrary.page;
      await uploadMedia(page, mediaLibrary.uploadButton, file(imageName, 'image/jpeg', 'sample-image.jpg'));
      const thumb = cardOf(page, imageName).locator('img').first();
      await expect(thumb, 'Preview gambar hasil upload').toBeVisible();
      await expect.poll(() => thumb.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: 'Preview gambar rusak' }).toBeGreaterThan(0);
    });

    test('SAN-017 Upload video', tc('High', { destructive: true }), async ({ mediaLibrary }) => {
      const page = mediaLibrary.page;
      await uploadMedia(page, mediaLibrary.uploadButton, file(videoName, 'video/mp4', 'sample-video.mp4'));
      await mediaLibrary.search.fill(videoName);
      const media = cardOf(page, videoName).locator('video, img').first();
      await expect(media, 'Video hasil upload tampil').toBeVisible();
      const video = cardOf(page, videoName).locator('video').first();
      if (await video.count()) {
        await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), { message: 'Video tidak bisa diputar', timeout: 30_000 }).toBeGreaterThan(0);
      }
    });

    test('SAN-018 Buat folder dan pindahkan media', tc('Medium', { destructive: true }), async ({ mediaLibrary }) => {
      const page = mediaLibrary.page;
      await mediaLibrary.createFolderButton.click();
      await mediaLibrary.dialog.getByRole('textbox').first().fill(folderName);
      await mediaLibrary.dialog.getByRole('button', { name: rxExact('Create Folder', 'Buat Folder', 'Create', 'Buat') }).click();
      await expect(page.getByText(folderName).first()).toBeVisible();

      await mediaLibrary.search.fill(imageName);
      const card = cardOf(page, imageName);
      await card.hover();
      await card.getByRole('button', { name: rx('Move to folder', 'Pindahkan') }).first().click();
      await page.getByRole('dialog').getByText(folderName).first().click();
      const move = page.getByRole('dialog').getByRole('button', { name: rx('Move', 'Pindah') }).last();
      if (await move.isVisible().catch(() => false)) await move.click();

      // Buka folder: media ada di dalamnya.
      await mediaLibrary.search.fill('');
      await page.getByRole('main').getByRole('link', { name: rx(folderName) }).first().click();
      await expect(page.getByText(imageName).first(), 'Media harus ada di folder baru').toBeVisible({ timeout: 20_000 });
    });

    test('SAN-021 Download dan hapus media', tc('Medium', { destructive: true }), async ({ mediaLibrary }) => {
      const page = mediaLibrary.page;
      await mediaLibrary.search.fill(imageName);
      const card = cardOf(page, imageName);
      await card.hover();
      await expectDownload(page, () => card.getByRole('button', { name: rx('Download', 'Unduh') }).first().click(), /\.(jpe?g|png|webp)$/i);

      await deleteMedia(page, mediaLibrary.search, imageName);
      await deleteMedia(page, mediaLibrary.search, videoName);

      // Bersihkan folder uji (best-effort, tidak menggagalkan test).
      await mediaLibrary.search.fill('');
      const actions = page.getByRole('main').getByRole('button', { name: `Actions for folder ${folderName}` });
      try {
        await actions.click({ timeout: 5_000 });
        await page.getByRole('menuitem', { name: rx('Delete', 'Hapus') }).first().click();
        await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: rx('Delete', 'Hapus', 'Yes', 'Ya') }).last().click();
      } catch {
        test.info().annotations.push({ type: 'peringatan', description: `Folder uji '${folderName}' tidak terhapus otomatis, hapus manual di Media Library.` });
      }
    });
  });

  test('SAN-019 Filter tab All / Images / Videos / Articles dan search', tc('Medium'), async ({ mediaLibrary }) => {
    const page = mediaLibrary.page;
    for (const name of MEDIA_CATEGORIES) {
      const tab = categoryTab(page, name);
      await tab.click();
      await expect(tab, `Tab '${name}' harus aktif`).toHaveAttribute('aria-selected', 'true');
      await expectHealthy(page);
    }
    await categoryTab(page, 'All').click();
    // Cari nama item pertama yang tampil -> item itu tetap tampil; kata acak -> daftar kosong.
    const firstTitle = page.getByRole('main').getByRole('heading', { level: 2 }).first();
    await expect(firstTitle, 'Tidak ada folder/media untuk dicari').toBeVisible();
    const keyword = (await firstTitle.innerText()).trim();
    await mediaLibrary.search.fill(keyword);
    await expect(page.getByRole('main').getByText(keyword).first()).toBeVisible();
    await mediaLibrary.search.fill(`tidak-ada-${stamp()}`);
    await expect(mediaLibrary.emptyState).toBeVisible();
    await mediaLibrary.search.fill('');
    await expect(mediaLibrary.emptyState).toHaveCount(0);
  });

  test('SAN-020 Ganti Grid view dan List view', tc('Low'), async ({ mediaLibrary }) => {
    // Tombol tampilan yang aktif ditandai class bg-primary (tanpa atribut ARIA).
    const active = /(^|\s)bg-primary(\s|$)/;
    await mediaLibrary.gridView.click();
    await expect(mediaLibrary.gridView, 'Grid view harus aktif').toHaveClass(active);
    await expect(mediaLibrary.listView).not.toHaveClass(active);
    await mediaLibrary.listView.click();
    await expect(mediaLibrary.listView, 'List view harus aktif').toHaveClass(active);
    await expect(mediaLibrary.gridView).not.toHaveClass(active);
    await expectHealthy(mediaLibrary.page);
  });
});

// ==================================================================== Brand Hub
test.describe('Prod Sanity · Brand Hub', () => {
  const description = (page: Page) => page.getByRole('textbox', { name: rx('Description', 'Deskripsi') }).first();

  test('SAN-022 Data Brand Hub lama masih tampil', tc('High'), async ({ brandHub }) => {
    const page = brandHub.page;
    for (const name of ['Overview', 'Brand Profile', 'Visual Identity', 'Customer Persona', 'Guardrails', 'Content Themes']) {
      await brandHub.openTab(name);
      await expect(page.getByRole('tabpanel').first(), `Isi tab '${name}'`).toBeVisible();
      await expectHealthy(page);
    }
    await brandHub.openTab('Brand Profile');
    await expect(brandHub.company, 'Nama bisnis Brand Hub kosong').not.toHaveValue('');
    migrationCheck('Brand Hub · nama bisnis', await brandHub.company.inputValue());
    migrationCheck('Brand Hub · deskripsi', (await description(page).inputValue()).trim());
  });

  test('SAN-023 Edit dan simpan data brand', tc('High', { destructive: true }), async ({ brandHub }) => {
    const page = brandHub.page;
    await brandHub.openTab('Brand Profile');
    const edit = page.getByRole('main').getByRole('button', { name: rxExact('Edit', 'Ubah') });
    if (await edit.isVisible().catch(() => false)) await edit.click();
    const original = await description(page).inputValue();
    const text = `${original.trim()} (sanity ${stamp()})`.slice(0, 1900);
    try {
      await description(page).fill(text);
      await brandHub.saveButton.click();
      await expect(page.getByText(rx('saved', 'success', 'berhasil', 'tersimpan')).first()).toBeVisible();
      await page.reload();
      await brandHub.openTab('Brand Profile');
      await expect(description(page), 'Perubahan harus tetap ada setelah refresh').toHaveValue(text);
    } finally {
      // Kembalikan deskripsi asli.
      if (await edit.isVisible().catch(() => false)) await edit.click();
      await description(page).fill(original);
      if (await brandHub.saveButton.isEnabled().catch(() => false)) await brandHub.saveButton.click();
    }
  });
});
