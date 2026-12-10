/**
 * Sanity STAGING PBO — Finance: Transactions, Billing, Billing Logs, Subscription Tiers, Token Packs, Refund,
 * Financial Audit (PBO-029 s/d PBO-053).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Test yang mengubah data diberi tanda destructive dan berjalan berurutan per kelompok
 * (paket uji / paket token uji / refund uji). Pengaturan global (cutoff, diskon, batas pembelian)
 * selalu dikembalikan ke nilai awal.
 */
import { BillingPage } from '../../../../src/pages/billing-page';
import { pboCredentials } from '../../../../src/config/env';
import { expectHealthy, pick, requiredMessage } from '../../../../src/utils/sanity';
import { firstInt, rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';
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

/** Nilai input `label` di halaman (bukan dialog). */
const pageField = (pbo: PboPage, label: string) => pbo.main.getByLabel(rx(label)).or(pbo.main.getByPlaceholder(rx(label))).first();

// ==================================================================== Transactions
test.describe('Staging PBO · Transactions', () => {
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
test.describe('Staging PBO · Billing', () => {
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
test.describe('Staging PBO · Subscription Tiers', () => {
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

  test.describe.serial('Paket uji (buat -> aktifkan -> arsipkan)', () => {
    const tierName = `QA Sanity ${stamp()}`;

    test('PBO-038 Tambah paket (Draft)', tc('High', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/finance/subscription-tiers', 'Manajemen Paket Berlangganan');
      await pbo.main.getByRole('button', { name: rx('Tambah paket') }).click();
      await pbo.field('Nama paket').fill(tierName);
      await pbo.field('Harga/bulan').fill('10000');
      await pbo.field('Token/bulan').fill('100');
      const status = pbo.dialog.getByRole('combobox', { name: rx('Status') }).or(pbo.field('Status')).first();
      await pick(pbo.page, status, /Draft/);
      await pbo.dialog.getByRole('checkbox', { name: rx('Perencana Konten') }).or(pbo.dialog.getByRole('checkbox').first()).first().check();
      await pbo.dialogButton('Buat paket').click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.row(tierName)).toContainText(/Draft/);
    });

    test('PBO-039 Aktifkan paket', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/finance/subscription-tiers', 'Manajemen Paket Berlangganan');
      await pbo.rowAction(pbo.row(tierName), 'Edit paket');
      // Langkah 1: Aktif tanpa deskripsi -> ditolak.
      const status = pbo.dialog.getByRole('combobox', { name: rx('Status') }).or(pbo.field('Status')).first();
      await pick(pbo.page, status, /^Aktif$/);
      const desc = pbo.field('Deskripsi');
      await desc.fill('');
      await pbo.dialog.getByRole('button', { name: rx('Simpan') }).click();
      await expect(pbo.dialog, 'Aktivasi tanpa deskripsi harus ditolak').toBeVisible();
      await expect(pbo.dialog.getByText(rx('wajib', 'harus', 'minimal', 'deskripsi')).filter({ visible: true }).first()).toBeVisible();
      // Langkah 2: lengkapi -> berhasil.
      await desc.fill('Paket uji sanity test');
      await pbo.field('Token/bulan').fill('100');
      await pbo.dialog.getByRole('button', { name: rx('Simpan') }).click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.row(tierName)).toContainText(/Aktif/);
    });

    test('PBO-040 Edit & Arsipkan paket', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/finance/subscription-tiers', 'Manajemen Paket Berlangganan');
      await pbo.rowAction(pbo.row(tierName), 'Edit paket');
      await pbo.field('Deskripsi').fill('Deskripsi diubah sanity');
      await pbo.dialog.getByRole('button', { name: rx('Simpan') }).click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await pbo.rowAction(pbo.row(tierName), 'Arsipkan paket');
      const confirm = pbo.page.getByRole('alertdialog').or(pbo.page.getByRole('dialog')).getByRole('button', { name: rx('Arsipkan', 'Ya') });
      if (await confirm.count()) await confirm.last().click();
      await pbo.filter('Semua status', /Diarsipkan/);
      await expect(pbo.row(tierName)).toContainText(/Diarsipkan/);
    });
  });

  test('PBO-041 Simpan cutoff legacy', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await pbo.open('/finance/subscription-tiers', 'Manajemen Paket Berlangganan');
    const input = pageField(pbo, 'Cutoff user legacy');
    const save = pbo.main.getByRole('button', { name: rx('Simpan cutoff') });
    const original = await input.inputValue();
    const changed = original ? new Date(new Date(original).getTime() + 86_400_000).toISOString().slice(0, 10) : '2026-12-31';
    try {
      await input.fill(changed);
      await save.click();
      await expect(pbo.main.getByText(rx('Cutoff aktif')).first()).toContainText(changed.slice(0, 4));
    } finally {
      if (original) {
        await input.fill(original);
        await save.click();
        await expect(pbo.main.getByText(rx('Cutoff aktif')).first()).toBeVisible();
      }
    }
  });

  test('PBO-042 Simpan diskon global', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await pbo.open('/finance/subscription-tiers', 'Manajemen Paket Berlangganan');
    const monthly = () => pageField(pbo, 'Diskon bulanan');
    const yearly = () => pageField(pbo, 'Diskon tahunan');
    const section = pbo.main.getByText(rx('Diskon global')).first().locator('xpath=ancestor::*[.//button][1]');
    const save = () => section.getByRole('button', { name: rxExact('Simpan') });
    const [m0, y0] = [await monthly().inputValue(), await yearly().inputValue()];
    const [m1, y1] = [String((parseInt(m0, 10) || 0) + 1), String((parseInt(y0, 10) || 0) + 1)];
    try {
      await monthly().fill(m1);
      await yearly().fill(y1);
      await save().click();
      await expect(pbo.successToast).toBeVisible();
      await pbo.page.reload();
      await expect(monthly()).toHaveValue(m1);
      await expect(yearly()).toHaveValue(y1);
    } finally {
      await monthly().fill(m0);
      await yearly().fill(y0);
      await save().click();
    }
  });
});

// ==================================================================== Token Packs
test.describe('Staging PBO · Token Packs', () => {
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

  test.describe.serial('Paket token uji', () => {
    const description = `QA Sanity ${stamp()}`;

    test('PBO-044 Tambah paket token', tc('Medium', { destructive: true }), async ({ pbo }) => {
      await pbo.open('/finance/token-packs', 'Token Pricelist');
      await pbo.main.getByRole('button', { name: rx('Tambah paket token') }).click();
      await pbo.dialogButton('Buat paket').click();
      await expect(pbo.dialog).toBeVisible();
      await expect(requiredMessage(pbo.dialog)).toBeVisible();
      await pbo.field('Harga').fill('10000');
      await pbo.field('Jumlah token').fill('100');
      await pbo.field('Deskripsi').fill(description);
      await pbo.dialogButton('Buat paket').click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.row(description).or(pbo.row(/10[.,]?000/)).first()).toBeVisible();
    });

    test('PBO-045 Edit & Nonaktifkan paket token', tc('Medium', { destructive: true }), async ({ pbo, app }) => {
      await pbo.open('/finance/token-packs', 'Token Pricelist');
      const row = pbo.row(description);
      await pbo.rowAction(row, 'Edit paket');
      await pbo.field('Bonus token').fill('10');
      await pbo.field('Diskon').fill('5');
      await pbo.dialog.getByRole('button', { name: rx('Simpan') }).click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.row(description)).toContainText(/5\s*%/);
      await pbo.rowAction(pbo.row(description), 'Nonaktifkan paket');
      const confirm = pbo.page.getByRole('alertdialog').or(pbo.page.getByRole('dialog')).getByRole('button', { name: rx('Nonaktifkan', 'Ya') });
      if (await confirm.count()) await confirm.last().click();
      await expect(pbo.row(description)).toContainText(/Nonaktif/i);
      // Tidak tampil di Top up token Optimark.
      const billing = await new BillingPage(app).open();
      await billing.button('Top up token').first().click();
      await expect(app.getByText(description)).toHaveCount(0);
    });
  });

  test('PBO-046 Simpan batas pembelian', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await pbo.open('/finance/token-packs', 'Token Pricelist');
    const min = () => pageField(pbo, 'Minimum');
    const max = () => pageField(pbo, 'Maksimum');
    const save = () => pbo.main.getByRole('button', { name: rx('Simpan batas') });
    const [min0, max0] = [await min().inputValue(), await max().inputValue()];
    try {
      await min().fill('10000');
      await max().fill('5000000');
      await save().click();
      await expect(pbo.successToast).toBeVisible();
    } finally {
      // Kembalikan ke nilai awal (langkah 2 sheet: kosongkan lagi).
      await min().fill(min0);
      await max().fill(max0);
      await save().click();
      await expect(pbo.successToast).toBeVisible();
    }
  });
});

// ==================================================================== Refund
test.describe('Staging PBO · Refund', () => {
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

  test.describe.serial('Refund uji (ajukan -> persetujuan)', () => {
    const ref = `QA-REF-${stamp()}`;

    test('PBO-049 Ajukan refund full / partial', tc('High', { destructive: true }), async ({ pbo }) => {
      const client = process.env.PBO_REFUND_CLIENT ?? '';
      test.skip(!client, 'PBO_REFUND_CLIENT (client dengan pembayaran lunas) belum diisi di .env');
      for (const type of ['Full', 'Partial'] as const) {
        await pbo.open('/finance/refunds', 'Refund');
        await pbo.main.getByRole('button', { name: rx('Ajukan refund') }).click();
        await pbo.dialog.getByRole('button', { name: rx('Pilih client') }).or(pbo.dialog.getByRole('combobox', { name: rx('client') })).first().click();
        await pbo.page.getByPlaceholder(rx('Cari client')).fill(client);
        await pbo.page.getByRole('option', { name: rx(client) }).first().click();
        await pick(pbo.page, pbo.dialog.getByRole('button', { name: rx('Pilih payment') }).or(pbo.dialog.getByRole('combobox', { name: rx('payment') })).first(), /./);
        await pick(pbo.page, pbo.dialog.getByRole('combobox', { name: rx('Tipe refund') }).or(pbo.field('Tipe refund')).first(), new RegExp(type, 'i'));
        if (type === 'Partial') await pbo.field('Nominal').fill('1000');
        await pbo.field('Alasan').fill(`Sanity test refund ${type}`);
        await pbo.field('Referensi').fill(`${ref}-${type}`);
        await pbo.dialogButton('Ajukan').click();
        await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
        await expect(pbo.row(`${ref}-${type}`).or(pbo.row(client)).first()).toContainText(/Menunggu persetujuan/);
      }
    });

    test('PBO-050 Persetujuan refund (maker-checker)', tc('High', { destructive: true }), async ({ pbo, pboSecond }) => {
      test.skip(!process.env.PBO_REFUND_CLIENT, 'Butuh refund uji dari PBO-049');
      const second = pboCredentials(true);
      test.skip(!second.email, 'Akun staf kedua PBO_B_EMAIL / PBO_B_PASSWORD belum diisi');
      // Pengaju tidak bisa menyetujui sendiri.
      await pbo.open('/finance/refunds', 'Refund');
      const mine = pbo.row(`${ref}-Full`);
      await pbo.rowAction(mine, 'Detail').catch(() => mine.click());
      const approve = pbo.page.getByRole('button', { name: rx('Setujui') }).filter({ visible: true });
      if (await approve.count()) {
        await approve.first().click();
        await expect(pbo.page.getByText(rx('tidak dapat', 'tidak bisa', 'pengaju', 'sendiri')).filter({ visible: true }).first()).toBeVisible();
      }
      // Staf lain menyetujui.
      await pboSecond.open('/finance/refunds', 'Refund');
      const row = pboSecond.row(`${ref}-Full`);
      await pboSecond.rowAction(row, 'Detail').catch(() => row.click());
      await pboSecond.page.getByRole('button', { name: rx('Setujui') }).filter({ visible: true }).first().click();
      const confirm = pboSecond.page.getByRole('alertdialog').or(pboSecond.page.getByRole('dialog')).getByRole('button', { name: rx('Setujui', 'Ya') });
      if (await confirm.count()) await confirm.last().click();
      await pboSecond.open('/finance/refunds', 'Refund');
      await expect(pboSecond.row(`${ref}-Full`)).toContainText(/Disetujui|Diproses|Berhasil/);
    });
  });
});

// ==================================================================== Financial Audit
test.describe('Staging PBO · Financial Audit', () => {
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

  test('PBO-053 Audit tercatat dari aksi lain', tc('High', { destructive: true }), async ({ pbo }) => {
    // Bergantung pada PBO-025 (Sesuaikan token, alasan "Sanity test") dan PBO-049 (Ajukan refund).
    await pbo.open('/finance/financial-audit', 'Financial Audit');
    await pbo.filter('Semua aksi', /Penyesuaian token/);
    const adj = pbo.row(/Sanity test/);
    await expect(adj, 'Penyesuaian token dari PBO-025 harus tercatat').toBeVisible();
    await expect(adj).toContainText(/QA-\d+/); // Ref
    await expect(adj).toContainText(/\d{1,2}[:.]\d{2}|\d{4}/); // Waktu
    if (process.env.PBO_REFUND_CLIENT) {
      await pbo.page.reload();
      await pbo.filter('Semua aksi', /Refund diajukan/);
      await expect(pbo.row(/QA-REF-/), 'Refund dari PBO-049 harus tercatat').toBeVisible();
    }
  });
});
