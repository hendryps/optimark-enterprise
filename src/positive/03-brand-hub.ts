/**
 * Brand Hub — CRUD semua menu (flow positif).
 *
 *   Brand Profile    : update + kembalikan (profil tidak bisa dibuat/dihapus)
 *   Visual Identity  : tambah warna, ubah, hapus
 *   Customer Persona : tambah, ubah, hapus
 *   Guardrails       : tambah poin Do/Don't, ubah, hapus
 *   Content Themes   : tambah, ubah, hapus
 * Data uji berawalan "QA" dan dihapus lagi di akhir setiap test. "Reset Brand Kit" sengaja tidak diuji.
 */
import type { Page } from '@playwright/test';
import { expect, stamp, tc, test } from '../fixtures';

/** Isi tab yang sedang aktif. */
const panel = (page: Page) => page.getByRole('tabpanel');
/** Notifikasi kecil (toast) yang memuat teks tertentu, mis. "Saved". */
const toast = (page: Page, text: string | RegExp) => page.getByRole('status').filter({ hasText: text });

/** Buka bagian Brand Hub (mis. /brand-hub/brand-profile) dan pastikan tab-nya aktif. */
async function openSection(page: Page, slug: string, tab: string): Promise<void> {
  await page.goto(`/brand-hub/${slug}`);
  await expect(page.getByRole('tab', { name: tab, exact: true })).toHaveAttribute('aria-selected', 'true', { timeout: 20_000 });
  await expect(panel(page)).toBeVisible();
}

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/03-brand-hub.spec.ts dan tests/prod/positive/03-brand-hub.spec.ts. */
export const brandHubFlow = (): void => test.describe('Brand Hub', () => {
  test('BRH-01 Overview menampilkan semua bagian Brand Kit', tc('Medium'), async ({ app }) => {
    await app.goto('/brand-hub');
    for (const name of ['Brand Profile', 'Visual Identity', 'Customer Persona', 'Guardrails', 'Content Themes']) {
      await expect(panel(app).getByRole('heading', { name, level: 2 }), `Kartu '${name}' di Overview`).toBeVisible({ timeout: 20_000 });
    }
  });

  test('BRH-02 Brand Profile: ubah dan simpan', tc('High', { destructive: true }), async ({ app }) => {
    await openSection(app, 'brand-profile', 'Brand Profile');
    const form = app.getByRole('form', { name: 'Brand Profile' });
    const tagline = form.getByRole('textbox', { name: /Tagline/ });
    const description = form.getByRole('textbox', { name: /Description/ });
    const save = form.getByRole('button', { name: 'Save' });
    const original = await tagline.inputValue();
    const newTagline = `QA Tagline ${stamp()}`;

    try {
      await tagline.fill(newTagline);
      // Deskripsi wajib minimal 20 karakter; kalau data lama kurang, lengkapi supaya bisa disimpan.
      const desc = await description.inputValue();
      if (desc.trim().length < 20) {
        await description.fill(`${desc.trim()} - deskripsi brand untuk konten AI`.trim());
        test.info().annotations.push({ type: 'data', description: 'Deskripsi brand < 20 karakter, dilengkapi supaya bisa disimpan.' });
      }
      await expect(save).toBeEnabled();
      await save.click();
      await expect(save, 'Perubahan tersimpan (tombol Save kembali nonaktif)').toBeDisabled({ timeout: 15_000 });

      await app.reload();
      await expect(form.getByRole('textbox', { name: /Tagline/ }), 'Tagline tersimpan setelah reload').toHaveValue(newTagline, { timeout: 20_000 });
    } finally {
      // Kembalikan tagline semula.
      const box = form.getByRole('textbox', { name: /Tagline/ });
      if ((await box.inputValue().catch(() => original)) !== original) {
        await box.fill(original);
        await save.click().catch(() => undefined);
        await expect(save).toBeDisabled({ timeout: 15_000 }).catch(() => undefined);
      }
    }
  });

  test('BRH-03 Visual Identity: tambah, ubah, hapus warna', tc('High', { destructive: true }), async ({ app }) => {
    await openSection(app, 'visual-identity', 'Visual Identity');
    const form = app.getByRole('form', { name: 'Visual Identity' });
    const save = form.getByRole('button', { name: 'Save' });
    /** Kolom hex semua warna (urut sesuai tampilan) + tombol hapusnya. */
    const hexes = form.getByRole('textbox', { name: / color hex code$/ });
    const clears = form.getByRole('button', { name: /^Clear .+ color$/ });
    /** Klik Simpan, tunggu tersimpan, lalu muat ulang halaman (untuk membuktikan data benar-benar tersimpan). */
    const saveAndReload = async () => {
      await save.click();
      await expect(save, 'Perubahan tersimpan').toBeDisabled({ timeout: 15_000 });
      await app.reload();
      await expect(hexes.first()).toBeVisible({ timeout: 20_000 });
    };
    /** Daftar kode warna (hex) yang sedang tampil, huruf besar semua. */
    const values = async () => (await hexes.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value.toUpperCase())));
    await expect(hexes.first(), 'Daftar warna termuat').toBeVisible({ timeout: 20_000 });
    const original = await values();

    if (original.length < 5) {
      // Masih ada slot: tambah warna uji -> ubah -> hapus.
      await form.getByRole('button', { name: 'Add Color' }).click();
      await expect(hexes).toHaveCount(original.length + 1);
      await hexes.last().fill('#E11D48');
      await saveAndReload();
      expect(await values(), 'Create: warna baru tersimpan').toContain('#E11D48');

      await hexes.last().fill('#16A34A');
      await saveAndReload();
      expect(await values(), 'Update: warna berubah').toContain('#16A34A');

      await clears.last().click();
      await saveAndReload();
      expect(await values(), 'Delete: warna uji terhapus').toEqual(original);
    } else {
      // Sudah 5 warna (maksimal): ubah warna terakhir lalu kembalikan, hapus, lalu tambahkan lagi warna aslinya.
      const last = original[original.length - 1];
      test.info().annotations.push({ type: 'data', description: `Brand sudah 5 warna; CRUD memakai warna terakhir ${last} lalu dikembalikan.` });

      await hexes.last().fill('#E11D48');
      await saveAndReload();
      expect((await values()).at(-1), 'Update: warna berubah').toBe('#E11D48');

      await clears.last().click();
      await saveAndReload();
      expect(await values(), 'Delete: warna terhapus').toHaveLength(original.length - 1);

      await form.getByRole('button', { name: 'Add Color' }).click();
      await expect(hexes).toHaveCount(original.length);
      await hexes.last().fill(last);
      await saveAndReload();
      expect(await values(), 'Create: warna asli ditambahkan kembali').toEqual(original);
    }
  });

  test('BRH-04 Customer Persona: tambah, ubah, hapus', tc('High', { destructive: true }), async ({ app }) => {
    const name = `QA Persona ${stamp()}`;
    const renamed = `${name} Edit`;
    await openSection(app, 'customer-persona', 'Customer Persona');
    const dialog = app.getByRole('dialog');

    // Create
    await panel(app).getByRole('button', { name: /^(Add Persona|Fill Manually)$/ }).first().click();
    await dialog.getByRole('textbox', { name: 'Persona Name *' }).fill(name);
    await dialog.getByRole('textbox', { name: 'Customer Profile *' }).fill('Pekerja kantoran usia 25-40 tahun yang mencari makan siang praktis.');
    await dialog.getByRole('textbox', { name: 'Main Problem / Need *' }).fill('Butuh menu cepat saji yang mengenyangkan dengan harga terjangkau.');
    await dialog.getByRole('textbox', { name: /Location/ }).fill('Jakarta');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(panel(app).getByRole('article', { name }), 'Persona baru tampil').toBeVisible({ timeout: 15_000 });

    // Update
    await panel(app).getByRole('button', { name: `Edit persona ${name}` }).click();
    await dialog.getByRole('textbox', { name: 'Persona Name *' }).fill(renamed);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(panel(app).getByRole('article', { name: renamed }), 'Persona berubah').toBeVisible({ timeout: 15_000 });
    await app.reload();
    await expect(panel(app).getByRole('article', { name: renamed }), 'Perubahan tersimpan setelah reload').toBeVisible({ timeout: 20_000 });

    // Delete
    await panel(app).getByRole('button', { name: `Delete persona ${renamed}` }).click();
    await app.getByRole('alertdialog', { name: 'Delete Persona?' }).getByRole('button', { name: 'Delete Persona' }).click();
    await expect(panel(app).getByRole('article', { name: renamed }), 'Persona terhapus').toHaveCount(0, { timeout: 15_000 });
  });

  test('BRH-05 Guardrails: tambah, ubah, hapus', tc('High', { destructive: true }), async ({ app }) => {
    const id = stamp();
    await openSection(app, 'guardrails', 'Guardrails');
    const region = panel(app);
    const save = region.getByRole('button', { name: 'Save' });
    const doBoxes = region.getByRole('textbox', { name: /^Do point \d+$/ });
    const addDo = region.getByRole('button', { name: 'Add Do', exact: true });
    /** Isi semua kotak "Do" di Guardrails. */
    const doValues = () => doBoxes.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    /** Masuk mode edit (tombol "Edit", atau "Add" kalau belum ada guardrails). */
    const startEdit = async () => {
      await region.getByRole('button', { name: /^(Edit|Add)$/ }).first().click();
      await expect(save).toBeVisible();
      await expect(addDo).toBeVisible();
      await app.waitForTimeout(500); // poin kosong pertama dirender otomatis saat belum ada guardrails
    };
    /** Simpan Guardrails dan tunggu notifikasi "Guardrails saved". */
    const saveGuardrails = async () => {
      await save.click();
      await expect(toast(app, 'Guardrails saved').last()).toBeVisible({ timeout: 15_000 });
      await expect(region.getByRole('button', { name: /^(Edit|Add)$/ }).first()).toBeVisible({ timeout: 15_000 });
    };
    /** Tambah satu poin Do berisi `text` (pakai poin kosong kalau ada). */
    const addDoPoint = async (text: string) => {
      const current = await doValues();
      if (!current.length || current[current.length - 1]) await addDo.click();
      await doBoxes.last().fill(text);
    };
    /** Hapus poin Do yang isinya `text`. */
    const removeDoPoint = async (text: string) => {
      const index = (await doValues()).indexOf(text);
      expect(index, `Poin "${text}" ada di mode edit`).toBeGreaterThanOrEqual(0);
      await region.getByRole('button', { name: `Remove Do point ${index + 1}`, exact: true }).click();
    };

    await startEdit();
    const existing = (await doValues()).filter(Boolean);
    const full = !(await addDo.isEnabled()) && existing.length > 0;

    if (!full) {
      // Create
      const text = `QA Do ${id} selalu gunakan bahasa sopan`;
      await addDoPoint(text);
      await saveGuardrails();
      await expect(region.getByText(text, { exact: true }), 'Create: poin Do tampil').toBeVisible();
      // Update
      const edited = `${text} (edit)`;
      await startEdit();
      await doBoxes.nth((await doValues()).indexOf(text)).fill(edited);
      await saveGuardrails();
      await expect(region.getByText(edited, { exact: true }), 'Update: poin Do berubah').toBeVisible();
      // Delete
      await startEdit();
      await removeDoPoint(edited);
      await saveGuardrails();
      await expect(region.getByText(edited, { exact: true }), 'Delete: poin Do terhapus').toHaveCount(0);
    } else {
      // Poin Do sudah penuh: ubah poin terakhir lalu kembalikan, hapus, lalu tambahkan lagi isi aslinya.
      const last = existing[existing.length - 1];
      test.info().annotations.push({ type: 'data', description: `Poin Do sudah penuh (${existing.length}); CRUD memakai poin terakhir lalu dikembalikan.` });
      const edited = `${last} (QA ${id})`;
      // Update
      await doBoxes.nth((await doValues()).indexOf(last)).fill(edited);
      await saveGuardrails();
      await expect(region.getByText(edited, { exact: true }), 'Update: poin Do berubah').toBeVisible();
      // Delete
      await startEdit();
      await removeDoPoint(edited);
      await saveGuardrails();
      await expect(region.getByText(edited, { exact: true }), 'Delete: poin Do terhapus').toHaveCount(0);
      // Create (kembalikan isi asli)
      await startEdit();
      await addDoPoint(last);
      await saveGuardrails();
      await expect(region.getByText(last, { exact: true }), 'Create: poin Do asli ditambahkan kembali').toBeVisible();
    }
  });

  test('BRH-06 Content Themes: tambah, ubah, hapus', tc('High', { destructive: true }), async ({ app }) => {
    const name = `QA Theme ${stamp()}`;
    const renamed = `${name} Edit`;
    await openSection(app, 'content-themes', 'Content Themes');
    const dialog = app.getByRole('dialog');

    // Create
    await panel(app).getByRole('button', { name: 'Add Theme' }).click();
    await dialog.getByRole('textbox', { name: 'Theme Name *' }).fill(name);
    await dialog.getByRole('textbox', { name: 'Summary *' }).fill('Tips praktis memilih dan menikmati menu makan siang yang sehat.');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(panel(app).getByRole('article', { name }), 'Theme baru tampil').toBeVisible({ timeout: 15_000 });

    // Update
    await panel(app).getByRole('button', { name: `Edit theme ${name}` }).click();
    await dialog.getByRole('textbox', { name: 'Theme Name *' }).fill(renamed);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(panel(app).getByRole('article', { name: renamed }), 'Theme berubah').toBeVisible({ timeout: 15_000 });
    await app.reload();
    await expect(panel(app).getByRole('article', { name: renamed }), 'Perubahan tersimpan setelah reload').toBeVisible({ timeout: 20_000 });

    // Delete
    await panel(app).getByRole('button', { name: `Delete theme ${renamed}` }).click();
    await app.getByRole('alertdialog', { name: 'Delete Theme?' }).getByRole('button', { name: 'Delete Theme' }).click();
    await expect(panel(app).getByRole('article', { name: renamed }), 'Theme terhapus').toHaveCount(0, { timeout: 15_000 });
  });
});
