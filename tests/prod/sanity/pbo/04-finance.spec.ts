/**
 * Sanity PROD PBO — Finance: Transactions, Billing, Billing Logs, Subscription Tiers, Token Packs, Refund,
 * Financial Audit (PBO-029 s/d PBO-053).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Salinan dari tests/staging/sanity, hanya test AMAN (tanpa @destructive / @tokens).
 * Tidak dijalankan di prod (mengubah data / memakai token): PBO-038 s/d 042, PBO-044 s/d 046, PBO-049, PBO-050, PBO-053.
 */
import { expectHealthy, pick, requiredMessage } from '../../../../src/utils/sanity';
import { firstInt, rx, rxExact } from '../../../../src/utils/text';
import { expect, tc, test } from '../../../../src/fixtures/sanity';
import type { PboPage } from '../../../../src/pages/pbo-page';

/** Pilih opsi dropdown filter lalu pastikan tabel/empty state & teks paginasi tetap tampil tanpa error. */
async function filterAndCheck(pbo: PboPage, current: string, option: string | RegExp): Promise<void> {
  await pbo.filter(current, option);
  await expect(pbo.table.or(pbo.page.getByText(rx('Belum ada', 'Tidak ada'))).first()).toBeVisible();
  await expectHealthy(pbo.page);
}

/** Ganti "Baris per halaman" ke setiap nilai yang diberikan. */
async function rowsPerPage(pbo: PboPage, values: string[]): Promise<void> {
  const trigger = pbo.main
    .getByText(rx('Baris per halaman'))
    .first()
    .locator('xpath=following::*[self::select or @role="combobox"][1]');
  await pbo.waitForData();
  test.skip(!(await trigger.count()), 'Kontrol "Baris per halaman" tidak tampil (data kosong)');
  for (const value of values) {
    await pick(pbo.page, trigger, rxExact(value));
    await expect(pbo.table.or(pbo.page.getByText(rx('Belum ada'))).first()).toBeVisible();
  }
}

// ==================================================================== Transactions
test.describe('Prod PBO · Transactions', () => {
  test('PBO-029 Halaman Transactions tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/finance/transactions', 'Daftar Transaksi');
    await pbo.expectTexts('Menunggu bayar', 'Lunas', 'Plan submitted', 'Aktif', 'Terjadwal', 'Gagal', 'Kedaluwarsa');
    await pbo.expectColumns('TANGGAL', 'NO. INVOICE', 'CLIENT', 'ITEM', 'JUMLAH', 'METODE', 'STATUS');
  });

  test('PBO-030 Filter transaksi', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/finance/transactions', 'Daftar Transaksi');
    const total = await pbo.totalRows();
    await filterAndCheck(pbo, 'Semua status', /^Aktif$/);
    expect(await pbo.totalRows()).toBeLessThanOrEqual(total);
    for (const status of await pbo.rows.getByRole('cell').filter({ hasText: /Aktif|Lunas|Gagal|Menunggu|Terjadwal|Kedaluwarsa|Plan/ }).allInnerTexts()) {
      expect.soft(status, 'Baris hasil filter harus berstatus Aktif').toMatch(/Aktif/);
    }
    await pbo.page.reload();
    await pbo.openDateRange();
    await pbo.summaryCard('Gagal').click();
    await expect(pbo.rangeText.or(pbo.page.getByText(rx('Belum ada', 'Tidak ada'))).first()).toBeVisible();
  });

  test('PBO-031 Detail transaksi', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/finance/transactions', 'Daftar Transaksi');
    test.skip(!(await pbo.hasRows()), 'Belum ada transaksi');
    const row = pbo.rows.first();
    const cells = (await row.getByRole('cell').allInnerTexts()).map((c) => c.trim()).filter(Boolean);
    const invoice = cells.find((c) => /INV|#|\d{4,}/.test(c)) ?? cells[1];
    await pbo.rowAction(row, 'Detail').catch(() => row.getByText(invoice).first().click());
    const detail = pbo.dialog.or(pbo.main).first();
    await expect(detail.getByText(invoice).first(), 'No. invoice di detail = baris tabel').toBeVisible();
    for (const value of cells.slice(2, 5)) {
      if (value.length > 1) await expect.soft(detail.getByText(value.split('\n')[0]).first()).toBeVisible();
    }
  });

  test('PBO-032 Ajukan refund dari transaksi', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/finance/transactions', 'Daftar Transaksi');
    await pbo.filter('Semua status', /Lunas|Aktif/);
    const row = pbo.rows.filter({ has: pbo.page.getByRole('button', { name: rx('Ajukan refund') }) }).first();
    const anyRow = pbo.rows.first();
    test.skip(!(await pbo.hasRows()), 'Belum ada transaksi berbayar');
    await pbo.rowAction((await row.count()) ? row : anyRow, 'Ajukan refund');
    await expect(pbo.dialog.getByText(rx('Ajukan Refund')).first()).toBeVisible();
    // Client & payment sudah terisi (bukan placeholder "Pilih ...").
    await expect(pbo.dialog.getByText(rx('Pilih client'))).toHaveCount(0);
    await expect(pbo.dialog.getByText(rx('Pilih payment'))).toHaveCount(0);
    await pbo.page.keyboard.press('Escape'); // jangan diajukan
  });
});

// ==================================================================== Billing & Billing Logs
test.describe('Prod PBO · Billing', () => {
  test('PBO-033 Halaman Billing tampil & filter', tc('High'), async ({ pbo }) => {
    await pbo.open('/finance/billing', 'Billing Overview');
    await pbo.expectTexts('Lunas', 'Belum bayar', 'Terlambat');
    await pbo.expectColumns('CLIENT', 'PAKET AKTIF', 'HARGA/BULAN', 'STATUS BILLING', 'JATUH TEMPO', 'SALDO TOKEN');
    await filterAndCheck(pbo, 'Semua status', /Belum bayar/);
    for (const s of await pbo.rows.allInnerTexts()) expect.soft(s, 'Baris hasil filter harus "Belum bayar"').toMatch(/Belum bayar/i);
    await pbo.page.reload();
    await pbo.summaryCard('Lunas').click();
    for (const s of await pbo.rows.allInnerTexts()) expect.soft(s, 'Baris hasil kartu "Lunas"').toMatch(/Lunas/i);
  });

  test('PBO-034 Detail billing client', tc('Low'), async ({ pbo }) => {
    await pbo.open('/finance/billing', 'Billing Overview');
    test.skip(!(await pbo.hasRows()), 'Belum ada data billing');
    const row = pbo.rows.first();
    const client = (await row.getByRole('cell').first().innerText()).split('\n')[0].trim();
    await pbo.rowAction(row, 'Detail');
    await expect(pbo.page.getByText(client).first(), 'Detail harus milik client yang sama').toBeVisible();
    await expectHealthy(pbo.page);
  });

  test('PBO-035 Halaman Billing Logs', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/finance/billing-logs', 'Log Penagihan');
    await pbo.expectTexts('Reminder renewal', 'Retry penagihan', 'Perubahan status');
    await pbo.expectTableOrEmpty('Belum ada log penagihan');
    await filterAndCheck(pbo, 'Semua event', /Reminder renewal/);
    await pbo.openDateRange();
    await rowsPerPage(pbo, ['10', '25', '50', '100']);
  });
});

// ==================================================================== Subscription Tiers
test.describe('Prod PBO · Subscription Tiers', () => {
  test('PBO-036 Halaman Subscription Tiers tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/finance/subscription-tiers', 'Manajemen Paket Berlangganan');
    await pbo.expectTexts('Segment harga langganan', 'Diskon global', 'Daftar paket');
    await pbo.expectColumns('URUTAN', 'PAKET', 'HARGA/BULAN', 'TOKEN & KUOTA', 'FITUR AKTIF', 'TARGET', 'STATUS');
    await filterAndCheck(pbo, 'Semua status', /^Aktif$/);
    await filterAndCheck(pbo, 'Semua target', /^(?!Semua).+/);
  });

  test('PBO-037 Validasi Tambah paket', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/finance/subscription-tiers', 'Manajemen Paket Berlangganan');
    await pbo.main.getByRole('button', { name: rx('Tambah paket') }).click();
    await expect(pbo.dialog.getByText(rx('Tambah paket baru')).first()).toBeVisible();
    await pbo.dialogButton('Buat paket').click();
    await expect(pbo.dialog, 'Dialog tidak boleh tertutup').toBeVisible();
    await expect(requiredMessage(pbo.dialog)).toBeVisible();
    for (const label of ['Nama paket', 'Harga/bulan', 'Token/bulan']) {
      const invalid = await pbo.field(label).evaluate((el) => el.getAttribute('aria-invalid') === 'true' || (el as HTMLInputElement).validity?.valueMissing === true);
      expect.soft(invalid, `Field '${label}' harus ditandai wajib isi`).toBe(true);
    }
  });
});

// ==================================================================== Token Packs
test.describe('Prod PBO · Token Packs', () => {
  test('PBO-043 Halaman Token Packs tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/finance/token-packs', 'Token Pricelist');
    await pbo.expectTexts('Batas pembelian per transaksi', 'Daftar paket token');
    await pbo.expectColumns('URUTAN', 'TOKEN', 'HARGA', 'DISKON', 'PER TOKEN');
    // PER TOKEN = HARGA / TOKEN
    const headers = (await pbo.table.getByRole('columnheader').allInnerTexts()).map((h) => h.trim().toUpperCase());
    const [iToken, iPrice, iPer] = ['TOKEN', 'HARGA', 'PER TOKEN'].map((h) => headers.findIndex((x) => x === h));
    const count = await pbo.rows.count();
    for (let i = 0; i < count; i++) {
      const cells = await pbo.rows.nth(i).getByRole('cell').allInnerTexts();
      const tokens = firstInt(cells[iToken]);
      const price = firstInt(cells[iPrice]);
      const per = parseFloat(cells[iPer].replace(/[^\d,.]/g, '').replace(/\./g, '').replace(',', '.'));
      if (tokens) expect.soft(Math.abs(per - price / tokens), `Baris ${i + 1}: PER TOKEN ${per} ≠ ${price}/${tokens}`).toBeLessThanOrEqual(1);
    }
  });
});

// ==================================================================== Refund
test.describe('Prod PBO · Refund', () => {
  test('PBO-047 Halaman Refund tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/finance/refunds', 'Refund');
    await pbo.expectTexts('Menunggu persetujuan', 'Disetujui', 'Ditolak', 'Diproses', 'Berhasil', 'Gagal');
    await pbo.expectTableOrEmpty('Belum ada refund');
    await filterAndCheck(pbo, 'Semua status', /Menunggu persetujuan/);
    await rowsPerPage(pbo, ['25', '10']);
  });

  test('PBO-048 Validasi Ajukan refund', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/finance/refunds', 'Refund');
    await pbo.main.getByRole('button', { name: rx('Ajukan refund') }).click();
    await expect(pbo.dialog.getByText(rx('Ajukan Refund')).first()).toBeVisible();
    await pbo.dialogButton('Ajukan').click();
    await expect(pbo.dialog).toBeVisible();
    await expect(requiredMessage(pbo.dialog)).toBeVisible();
    await expect(pbo.dialog.getByText(rx('Pilih client')).first()).toBeVisible();
    await expect(pbo.dialog.getByText(rx('Pilih payment')).first()).toBeVisible();
  });
});

// ==================================================================== Financial Audit
test.describe('Prod PBO · Financial Audit', () => {
  test('PBO-051 Halaman Financial Audit tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/finance/financial-audit', 'Financial Audit');
    await pbo.expectTexts('Penyesuaian token', 'Refund diajukan', 'Refund disetujui', 'Refund ditolak', 'Refund diproses', 'Refund gagal', 'Pembayaran gagal');
    await pbo.expectTableOrEmpty();
    // Read-only: tidak ada tombol ubah/hapus di tabel.
    await expect(pbo.table.getByRole('button', { name: rx('Ubah', 'Edit', 'Hapus', 'Delete') })).toHaveCount(0);
  });

  test('PBO-052 Filter audit', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/finance/financial-audit', 'Financial Audit');
    await filterAndCheck(pbo, 'Semua aksi', /Penyesuaian token/);
    for (const s of await pbo.rows.allInnerTexts()) expect.soft(s, 'Baris hasil filter').toMatch(/Penyesuaian token/i);
    await pbo.openDateRange();
    await pbo.page.reload();
    await pbo.summaryCard('Refund diajukan').click();
    await expect(pbo.table.or(pbo.page.getByText(rx('Belum ada'))).first()).toBeVisible();
    await rowsPerPage(pbo, ['25', '10']);
  });
});
