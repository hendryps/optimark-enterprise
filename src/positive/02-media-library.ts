/**
 * Media Library — CRUD folder & media (flow positif).
 * Data uji berawalan "QA" dan dihapus lagi di akhir test (juga kalau test gagal di tengah).
 */
import fs from 'node:fs';
import type { Page } from '@playwright/test';
import { prodAsset } from '../utils/positive-flows';
import { expect, stamp, tc, test } from '../fixtures';

/** Area konten utama halaman. */
const main = (page: Page) => page.getByRole('main');
/** Kartu media berdasarkan nama file. */
const mediaCard = (page: Page, file: string) => main(page).getByRole('button', { name: new RegExp(`${file.replace(/\./g, '\\.')}`) }).first();
/** Tombol "Actions for folder <nama>". */
const folderActions = (page: Page, folder: string) => main(page).getByRole('button', { name: `Actions for folder ${folder}`, exact: true });
/** Dialog konfirmasi hapus ("Delete this item?"). */
const confirmDelete = (page: Page) => page.getByRole('dialog', { name: 'Delete this item?' }).or(page.getByRole('alertdialog')).first();

/** Buka Media Library dan tunggu judulnya tampil. */
async function openLibrary(page: Page): Promise<void> {
  await page.goto('/media-library');
  await expect(main(page).getByRole('heading', { name: 'Media Library', level: 1 })).toBeVisible({ timeout: 20_000 });
}

/** Hapus folder lewat menu aksi folder lalu konfirmasi di dialog. */
async function deleteFolder(page: Page, folder: string): Promise<void> {
  await folderActions(page, folder).click();
  await page.getByText('Delete folder', { exact: true }).filter({ visible: true }).click();
  await confirmDelete(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(folderActions(page, folder)).toHaveCount(0, { timeout: 15_000 });
}

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/02-media-library.spec.ts dan tests/prod/positive/02-media-library.spec.ts. */
export const mediaLibraryFlow = (): void => test.describe('Media Library', () => {
  test('MED-01 CRUD folder dan media', tc('High', { destructive: true }), async ({ app }) => {
    const id = stamp();
    const folder = `QA Folder ${id}`;
    const renamed = `QA Folder ${id} Edit`;
    // Tanpa tanda hubung: search Media Library prod tidak menemukan kata kunci yang mengandung "-" (bug, Des 2026).
    const file = `QAMedia${id}.jpg`;
    let folderNow = '';
    let mediaUploaded = false;

    try {
      await openLibrary(app);

      await test.step('Create: buat folder baru', async () => {
        await main(app).getByRole('button', { name: 'Create Folder', exact: true }).click();
        const dialog = app.getByRole('dialog', { name: 'New Folder' });
        await dialog.getByRole('textbox', { name: 'Folder name' }).fill(folder);
        await dialog.getByRole('button', { name: 'Create Folder' }).click();
        await expect(folderActions(app, folder), 'Folder baru tampil').toBeVisible({ timeout: 15_000 });
        folderNow = folder;
      });

      await test.step('Create: upload gambar', async () => {
        await main(app).getByRole('button', { name: 'Upload', exact: true }).click();
        const dialog = app.getByRole('dialog', { name: 'Upload media' });
        await dialog.locator('input[type=file]').setInputFiles({ name: file, mimeType: 'image/jpeg', buffer: fs.readFileSync(prodAsset('product')) });
        await expect(dialog.getByText(file), 'File masuk daftar upload').toBeVisible();
        await dialog.getByRole('button', { name: 'Upload', exact: true }).click();
        await expect(mediaCard(app, file), 'Media hasil upload tampil').toBeVisible({ timeout: 30_000 });
        mediaUploaded = true;
      });

      await test.step('Read: cari media dan lihat detailnya', async () => {
        await main(app).getByRole('searchbox').fill(file.replace(/\.jpg$/, ''));
        await expect(mediaCard(app, file)).toBeVisible({ timeout: 15_000 });
        await main(app).getByRole('heading', { name: file }).click();
        const detail = app.getByRole('dialog').filter({ has: app.getByRole('img', { name: file }) });
        await expect(detail, 'Detail media terbuka').toBeVisible();
        await expect(detail.getByText(file).first()).toBeVisible();
        await detail.getByRole('button', { name: 'Close' }).click();
        await main(app).getByRole('searchbox').fill('');
      });

      await test.step('Update: rename folder', async () => {
        await folderActions(app, folder).click();
        await app.getByText('Rename', { exact: true }).filter({ visible: true }).click();
        const dialog = app.getByRole('dialog', { name: 'Rename Folder' });
        await dialog.getByRole('textbox').fill(renamed);
        await dialog.getByRole('button', { name: 'Rename' }).click();
        await expect(folderActions(app, renamed), 'Nama folder berubah').toBeVisible({ timeout: 15_000 });
        folderNow = renamed;
      });

      await test.step('Update: pindahkan media ke folder', async () => {
        const card = mediaCard(app, file);
        await card.hover();
        await card.getByRole('button', { name: 'Move to folder' }).click();
        const dialog = app.getByRole('dialog', { name: /Move media/ });
        await dialog.getByRole('button', { name: renamed }).click();
        await dialog.getByRole('button', { name: 'Move here' }).click();
        await expect(app.getByRole('status').filter({ hasText: 'Item moved' })).toBeVisible();
        await main(app).getByRole('link', { name: new RegExp(renamed) }).click();
        await expect(app).toHaveURL(/\/media-library\/[\w-]+/);
        await expect(mediaCard(app, file), 'Media ada di dalam folder').toBeVisible({ timeout: 15_000 });
      });

      await test.step('Delete: hapus media', async () => {
        const card = mediaCard(app, file);
        await card.hover();
        await card.getByRole('button', { name: 'Delete', exact: true }).click();
        await confirmDelete(app).getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(mediaCard(app, file), 'Media terhapus').toHaveCount(0, { timeout: 15_000 });
        mediaUploaded = false;
      });

      await test.step('Delete: hapus folder', async () => {
        await openLibrary(app);
        await deleteFolder(app, renamed);
        folderNow = '';
      });
    } finally {
      // Bersihkan sisa data uji kalau test berhenti di tengah.
      if (folderNow || mediaUploaded) {
        await openLibrary(app).catch(() => undefined);
        if (mediaUploaded && (await mediaCard(app, file).count())) {
          await mediaCard(app, file).hover().catch(() => undefined);
          await mediaCard(app, file).getByRole('button', { name: 'Delete', exact: true }).click().catch(() => undefined);
          await confirmDelete(app).getByRole('button', { name: 'Delete', exact: true }).click().catch(() => undefined);
        }
        if (folderNow) await deleteFolder(app, folderNow).catch(() => undefined);
      }
    }
  });
});
