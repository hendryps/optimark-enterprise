/**
 * Sanity STAGING PBO — Client: daftar, buat client, detail client (PBO-013 s/d PBO-028).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Test yang mengubah data (PBO-018, 021–026, 028) berjalan berurutan pada SATU client uji
 * "QA Sanity <timestamp>" yang dibuat PBO-018 dan dihapus lagi di PBO-028.
 */
import fs from 'node:fs';
import { expectDownload, expectHealthy, pick, requiredMessage } from '../../../../src/utils/sanity';
import { firstInt, rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';
import type { PboPage } from '../../../../src/pages/pbo-page';

const CLIENT_TABS = ['Ringkasan', 'Brand', 'Paket & Kuota', 'Tim & Akses', 'Konten', 'Konten AI', 'Pemakaian Token', 'Riwayat Audit'];

/** Buka detail client pertama di daftar (untuk test yang hanya melihat). */
async function openFirstClient(pbo: PboPage): Promise<void> {
  await pbo.open('/client', 'Client');
  await expect(pbo.rows.first()).toBeVisible({ timeout: 20_000 });
  await pbo.rowAction(pbo.rows.first(), 'Detail');
  await expect(pbo.page).toHaveURL(/\/client\/[^/?]+/);
}

/** Klik "Aksi lainnya" lalu pilih menu. */
async function moreAction(pbo: PboPage, action: string): Promise<void> {
  await pbo.main.getByRole('button', { name: rx('Aksi lainnya') }).click();
  await pbo.page.getByRole('menuitem', { name: rx(action) }).filter({ visible: true }).first().click();
  await expect(pbo.dialog).toBeVisible();
}

/** Tab "Riwayat Audit" memuat teks tertentu. */
async function expectAudit(pbo: PboPage, text: string | RegExp): Promise<void> {
  await pbo.tab('Riwayat Audit').click();
  await expect(pbo.page.getByRole('tabpanel').getByText(text).first(), `Riwayat Audit harus mencatat ${text}`).toBeVisible({ timeout: 20_000 });
}

// ==================================================================== Daftar client
test.describe('Staging PBO · Daftar client', () => {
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
test.describe('Staging PBO · Detail client', () => {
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
test.describe.serial('Staging PBO · Client uji (buat -> ubah -> hapus)', () => {
  const id = stamp();
  const clientName = `QA Sanity ${id}`;
  const clientEmail = `qa.pbo.${id}@mailsac.com`;
  let clientUrl = '';

  /** Buka detail client uji yang dibuat PBO-018. */
  async function openTestClient(pbo: PboPage): Promise<void> {
    test.skip(!clientUrl, 'Client uji belum dibuat (PBO-018 harus jalan lebih dulu)');
    await pbo.page.goto(clientUrl);
    await expect(pbo.main.getByText(clientName).first()).toBeVisible({ timeout: 20_000 });
  }

  test('PBO-018 Buat client baru', tc('High', { destructive: true }), async ({ pbo, mailbox }) => {
    await pbo.open('/client', 'Client');
    await pbo.main.getByRole('button', { name: rxExact('Buat client') }).click();
    await pbo.field('Nama client').fill(clientName);
    await pbo.field('Email kontak').fill(clientEmail);
    await pbo.field('Alasan').fill('Sanity test');
    for (const label of ['Tipe', 'Industri', 'Sumber']) {
      const trigger = pbo.dialog.getByRole('combobox', { name: rx(label) }).or(pbo.dialog.getByLabel(rx(label))).first();
      if (await trigger.count()) await pick(pbo.page, trigger, /^(?!Pilih).+/);
    }
    await pbo.dialogButton('Buat client').click();
    await expect(pbo.page.getByRole('dialog')).toHaveCount(0, { timeout: 20_000 });
    await pbo.page.reload();
    const row = pbo.row(clientName);
    await expect(row, 'Client baru harus tampil di Daftar client').toBeVisible();
    await pbo.rowAction(row, 'Detail');
    await expect(pbo.page).toHaveURL(/\/client\/[^/?]+/);
    clientUrl = pbo.page.url();
    // Email undangan diterima di Mailsac.
    await mailbox.waitForMail(clientEmail, '.*');
  });

  test('PBO-021 Ubah data client', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await openTestClient(pbo);
    const website = `https://qa-sanity-${id}.example.com`;
    await pbo.main.getByRole('button', { name: rx('Ubah data') }).click();
    await expect(pbo.dialog.getByText(rx('Ubah data client')).first()).toBeVisible();
    await pbo.field('Website').fill(website);
    await pbo.field('Alasan').fill('Sanity test ubah data');
    await pbo.dialogButton('Simpan perubahan').click();
    await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
    await expect(pbo.main.getByText(website).first()).toBeVisible();
    await expectAudit(pbo, rx('Sanity test ubah data', 'Website', 'Ubah data'));
  });

  test('PBO-022 Ubah status client', tc('High', { destructive: true }), async ({ pbo }) => {
    await openTestClient(pbo);
    for (const target of [/Hanya baca|Ditangguhkan/, /^Aktif$/]) {
      await moreAction(pbo, 'Ubah status');
      const status = pbo.dialog.getByRole('combobox', { name: rx('Status baru') }).or(pbo.field('Status baru')).first();
      await pick(pbo.page, status, target);
      await pbo.field('Alasan').fill('Sanity test ubah status');
      await pbo.dialogButton('Simpan status').click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.main.getByText(target).first(), `Status header harus ${target}`).toBeVisible();
    }
    await expectAudit(pbo, rx('Sanity test ubah status', 'status'));
    await pbo.open('/client', 'Client');
    await expect(pbo.row(clientName)).toContainText(/Aktif/);
  });

  test('PBO-023 Ubah tier & Ubah sumber', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await openTestClient(pbo);
    for (const [action, label] of [['Ubah tier', 'tier'], ['Ubah sumber', 'sumber']] as const) {
      await moreAction(pbo, action);
      const select = pbo.dialog.getByRole('combobox').first();
      const before = (await select.innerText()).trim();
      await pick(pbo.page, select, new RegExp(`^(?!${before.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$)(?!Pilih).+`));
      const reason = pbo.field('Alasan');
      if (await reason.count()) await reason.fill(`Sanity test ${action}`);
      await pbo.dialog.getByRole('button', { name: rx('Simpan') }).click();
      await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
      await expect(pbo.successToast.or(pbo.main.getByText(rx(label)).first())).toBeVisible();
    }
    await expectAudit(pbo, rx('tier', 'sumber'));
  });

  test('PBO-024 Ubah kuota paket', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await openTestClient(pbo);
    await pbo.tab('Paket & Kuota').click();
    await pbo.page.getByRole('button', { name: rx('Ubah kuota') }).click();
    await expect(pbo.dialog.getByText(rx('Ubah batas kuota')).first()).toBeVisible();
    await pbo.field('Batas token bulanan').fill('1234');
    await pbo.field('Batas storage Media Library').fill('567');
    await pbo.field('Batas anggota tim').fill('3');
    await pbo.field('Alasan').fill('Sanity test kuota');
    await pbo.dialogButton('Simpan kuota').click();
    await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
    const panel = pbo.page.getByRole('tabpanel').filter({ visible: true }).first();
    await expect(panel.getByText(/1[.,]?234/).first()).toBeVisible();
    await expect(panel.getByText(/567/).first()).toBeVisible();
  });

  test('PBO-025 Sesuaikan token', tc('High', { destructive: true }), async ({ pbo }) => {
    await openTestClient(pbo);
    const saldo = async () => firstInt(await pbo.main.getByText(rx('Saldo token')).first().locator('xpath=following::*[normalize-space()][1]').innerText());
    const before = await saldo();
    await pbo.tab('Paket & Kuota').click();
    await pbo.page.getByRole('button', { name: rx('Sesuaikan token') }).click();
    await expect(pbo.dialog.getByText(rx('Sesuaikan saldo token')).first()).toBeVisible();
    const kind = pbo.dialog.getByRole('combobox', { name: rx('Jenis penyesuaian') }).or(pbo.dialog.getByRole('radio', { name: rx('Tambah') })).first();
    if ((await kind.getAttribute('role')) === 'radio') await kind.check();
    else await pick(pbo.page, kind, /tambah/i);
    await pbo.field('Jumlah token').fill('100');
    await pbo.field('Referensi').fill(`QA-${id}`);
    await pbo.field('Alasan').fill('Sanity test');
    await pbo.dialogButton('Tambah token').click();
    await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
    await pbo.tab('Ringkasan').click();
    await expect.poll(saldo, { message: 'Saldo token client harus +100' }).toBe(before + 100);
    await pbo.tab('Pemakaian Token').click();
    await expect(pbo.page.getByRole('tabpanel').getByText(rx(`QA-${id}`, '100')).first()).toBeVisible();
    // Financial Audit
    await pbo.open('/finance/financial-audit', 'Financial Audit');
    await expect(pbo.row(`QA-${id}`).or(pbo.row(clientName))).toContainText(/Penyesuaian token/i);
  });

  test('PBO-026 Tim & Akses: Tangguhkan & Cabut sesi', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await openTestClient(pbo);
    await pbo.tab('Tim & Akses').click();
    const panel = pbo.page.getByRole('tabpanel').filter({ visible: true }).first();
    const revoke = panel.getByRole('button', { name: rx('Cabut sesi') }).first();
    await pbo.page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {}); // tunggu daftar anggota termuat
    test.skip(!(await revoke.count()), 'Client uji belum punya anggota aktif (owner belum menerima undangan); uji manual pada client yang punya anggota.');
    await revoke.click();
    const confirm = pbo.page.getByRole('alertdialog').or(pbo.page.getByRole('dialog')).getByRole('button', { name: rx('Cabut', 'Ya', 'Konfirmasi') });
    if (await confirm.count()) await confirm.last().click();
    await expect(pbo.successToast).toBeVisible();
    await panel.getByRole('button', { name: rx('Tangguhkan') }).first().click();
    if (await confirm.count()) await confirm.last().click();
    await expect(panel.getByText(rx('Ditangguhkan')).first()).toBeVisible();
    await panel.getByRole('button', { name: rx('Aktifkan') }).first().click();
    if (await confirm.count()) await confirm.last().click();
    await expect(panel.getByText(rxExact('Aktif')).first()).toBeVisible();
  });

  test('PBO-028 Hapus client', tc('Medium', { destructive: true }), async ({ pbo }) => {
    await openTestClient(pbo);
    await moreAction(pbo, 'Hapus client');
    const reason = pbo.field('Alasan');
    if (await reason.count()) await reason.fill('Sanity test cleanup');
    // Sebagian dialog hapus meminta mengetik nama client sebagai konfirmasi.
    if (await pbo.dialog.getByText(rx('ketik')).count()) await pbo.dialog.getByRole('textbox').last().fill(clientName);
    await pbo.dialog.getByRole('button', { name: rx('Hapus') }).last().click();
    await expect(pbo.page.getByRole('dialog')).toHaveCount(0);
    await pbo.open('/client', 'Client');
    await expect(pbo.row(clientName)).toHaveCount(0);
    await pbo.main.getByRole('checkbox', { name: rx('Tampilkan client dihapus') }).or(pbo.main.getByLabel(rx('Tampilkan client dihapus'))).first().check();
    await expect(pbo.row(clientName)).toBeVisible();
  });
});

