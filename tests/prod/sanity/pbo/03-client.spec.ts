/**
 * Sanity PROD PBO — Client: daftar, buat client, detail client (PBO-013 s/d PBO-028).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Salinan dari tests/staging/sanity, hanya test AMAN (tanpa @destructive / @tokens).
 * Tidak dijalankan di prod (mengubah data / memakai token): PBO-018, PBO-021 s/d 026, PBO-028.
 */
import fs from 'node:fs';
import { expectDownload, expectHealthy, pick, requiredMessage } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, tc, test } from '../../../../src/fixtures/sanity';
import type { PboPage } from '../../../../src/pages/pbo-page';

const CLIENT_TABS = ['Ringkasan', 'Brand', 'Paket & Kuota', 'Tim & Akses', 'Konten', 'Konten AI', 'Pemakaian Token', 'Riwayat Audit'];

/** Buka detail client pertama di daftar (untuk test yang hanya melihat). */
async function openFirstClient(pbo: PboPage): Promise<void> {
  await pbo.open('/client', 'Client');
  await expect(pbo.rows.first()).toBeVisible({ timeout: 20_000 });
  await pbo.rowAction(pbo.rows.first(), 'Detail');
  await expect(pbo.page).toHaveURL(/\/client\/[^/?]+/);
}

// ==================================================================== Daftar client
test.describe('Prod PBO · Daftar client', () => {
  test('PBO-013 Halaman Client tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/client', 'Client');
    await pbo.expectTexts(
      'STATUS AKUN', 'Aktif', 'Tagihan menunggak', 'Hanya baca', 'Ditangguhkan',
      'STATUS ONBOARDING', 'Selesai', 'Belum selesai', 'Menunggu aktivasi', 'Daftar client',
    );
    await expect(pbo.table).toBeVisible();
    for (const view of ['Grafik', 'Ringkasan']) {
      const button = pbo.main.getByRole('button', { name: rxExact(view) }).or(pbo.main.getByRole('tab', { name: rxExact(view) })).first();
      await button.click();
      expect(await pbo.isActive(button), `Tampilan '${view}' harus aktif`).toBe(true);
      await expectHealthy(pbo.page);
    }
  });

  test('PBO-014 Filter client', tc('High'), async ({ pbo }) => {
    await pbo.open('/client', 'Client');
    const total = await pbo.totalRows();
    for (const [current, option] of [
      ['Semua status', /Aktif/],
      ['Semua tier', null],
      ['Semua tipe', null],
      ['Semua sumber', null],
      ['Semua industri', null],
    ] as const) {
      const trigger = pbo.dropdown(current);
      await expect(trigger, `Dropdown '${current}'`).toBeVisible();
      // Pilih opsi pertama selain "Semua ...", lalu kembalikan.
      await pick(pbo.page, trigger, option ?? /^(?!Semua).+/);
      await expect(pbo.rangeText.or(pbo.page.getByText(rx('Belum ada', 'Tidak ada'))).first()).toBeVisible();
      await expectHealthy(pbo.page);
      await pbo.page.reload();
    }
    await pbo.openDateRange();
    // Kartu ringkasan "Belum selesai" memfilter tabel.
    await pbo.summaryCard('Belum selesai').click();
    await expect.poll(() => pbo.totalRows(), { message: 'Jumlah data harus berubah/tersaring' }).toBeLessThanOrEqual(total);
  });

  test('PBO-015 Paginasi & Tampilkan client dihapus', tc('Low'), async ({ pbo }) => {
    await pbo.open('/client', 'Client');
    const range = await pbo.rangeText.innerText();
    const next = pbo.main.getByRole('button', { name: rx('Berikutnya') });
    if (await next.isEnabled()) {
      await next.click();
      await expect(pbo.rangeText).not.toHaveText(range);
      await pbo.main.getByRole('button', { name: rx('Sebelumnya') }).click();
      await expect(pbo.rangeText).toHaveText(range);
    } else {
      test.info().annotations.push({ type: 'info', description: 'Data client hanya 1 halaman; paginasi tidak bisa diuji.' });
    }
    const total = await pbo.totalRows();
    await pbo.main.getByRole('checkbox', { name: rx('Tampilkan client dihapus') }).or(pbo.main.getByLabel(rx('Tampilkan client dihapus'))).first().check();
    await expect.poll(() => pbo.totalRows()).toBeGreaterThanOrEqual(total);
  });

  test('PBO-016 Ekspor CSV', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/client', 'Client');
    const total = await pbo.totalRows();
    const file = await expectDownload(pbo.page, () => pbo.main.getByRole('button', { name: rx('Ekspor CSV') }).click(), /\.csv$/i);
    const lines = fs.readFileSync(file.path, 'utf8').trim().split(/\r?\n/);
    const columns = await pbo.table.getByRole('columnheader').count();
    expect(lines.length - 1, 'Jumlah baris CSV (tanpa header) = jumlah data tabel').toBe(total);
    expect(lines[0].split(/[,;]/).length, 'Kolom CSV minimal sebanyak kolom tabel (tanpa kolom aksi)').toBeGreaterThanOrEqual(columns - 1);
  });

  test('PBO-017 Validasi form Buat client', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/client', 'Client');
    await pbo.main.getByRole('button', { name: rxExact('Buat client') }).click();
    await expect(pbo.dialog.getByText(rx('Buat client baru')).first()).toBeVisible();
    await pbo.dialogButton('Buat client').click();
    await expect(pbo.dialog, 'Dialog tidak boleh tertutup').toBeVisible();
    await expect(requiredMessage(pbo.dialog)).toBeVisible();
    for (const label of ['Nama client', 'Email kontak', 'Alasan']) {
      const field = pbo.field(label);
      const invalid = await field.evaluate((el) => el.getAttribute('aria-invalid') === 'true' || (el as HTMLInputElement).validity?.valueMissing === true);
      expect.soft(invalid, `Field '${label}' harus ditandai wajib isi`).toBe(true);
    }
  });
});

// ==================================================================== Detail client (lihat saja)
test.describe('Prod PBO · Detail client', () => {
  test('PBO-019 Detail client: tab Ringkasan', tc('High'), async ({ pbo }) => {
    await openFirstClient(pbo);
    await expect(pbo.main.getByRole('button', { name: rx('Ubah data') })).toBeVisible();
    await expect(pbo.main.getByRole('button', { name: rx('Aksi lainnya') })).toBeVisible();
    await expect(pbo.main.getByText(/@/).first(), 'Email di header').toBeVisible();
    await pbo.expectTexts('Akun', 'Owner', 'Brand', 'Saldo token');
    await expect(pbo.main.getByText(/\d\s*\/\s*4/).first(), 'Brand x/4 bagian lengkap').toBeVisible();
  });

  test('PBO-020 Pindah semua tab detail', tc('High'), async ({ pbo }) => {
    await openFirstClient(pbo);
    for (const name of CLIENT_TABS.slice(1)) {
      await pbo.tab(name).click();
      await expect(pbo.tab(name), `Tab '${name}'`).toHaveAttribute('aria-selected', 'true');
      await expect(pbo.page.getByRole('tabpanel').filter({ visible: true }).first()).not.toBeEmpty();
      await expectHealthy(pbo.page);
    }
  });

  test('PBO-027 Tab Konten', tc('Low'), async ({ pbo }) => {
    await openFirstClient(pbo);
    await pbo.tab('Konten').click();
    const panel = pbo.page.getByRole('tabpanel').filter({ visible: true }).first();
    for (const view of ['Kalender', 'List']) {
      await panel.getByRole('button', { name: rxExact(view) }).or(panel.getByRole('tab', { name: rxExact(view) })).first().click();
      await expectHealthy(pbo.page);
    }
    for (const status of ['Draft', 'Dijadwalkan', 'Diterbitkan']) {
      await panel.getByRole('button', { name: rx(status) }).or(panel.getByRole('tab', { name: rx(status) })).first().click();
      await expect(panel.getByRole('table').or(panel.getByText(rx('Belum ada', 'Tidak ada'))).first()).toBeVisible();
    }
    await expect(panel.getByRole('combobox').filter({ hasText: rx('Semua jenis') }).or(panel.getByRole('button', { name: rx('Semua jenis') })).first()).toBeVisible();
    await expect(panel.getByRole('button', { name: rx('Platform') }).or(panel.getByRole('combobox').filter({ hasText: rx('Platform') })).first()).toBeVisible();
    await expect(panel.getByRole('button', { name: rx('Select dates') }).first()).toBeVisible();
  });
});

// ==================================================================== Client uji (mengubah data, berurutan)

