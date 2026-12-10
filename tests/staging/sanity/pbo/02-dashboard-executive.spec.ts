/**
 * Sanity STAGING PBO — Dashboard & Executive Summary (PBO-004 s/d PBO-012).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 */
import { expectDownload, expectHealthy, optionsOf, pick } from '../../../../src/utils/sanity';
import { firstInt, rx, rxExact } from '../../../../src/utils/text';
import { expect, tc, test } from '../../../../src/fixtures/sanity';
import type { PboPage } from '../../../../src/pages/pbo-page';

/** Angka pada kartu berlabel `label` (paragraf/teks angka pertama setelah label). */
async function cardNumber(pbo: PboPage, label: string): Promise<number> {
  const value = pbo.main.getByText(rxExact(label)).first().locator('xpath=following::*[normalize-space()][1]');
  return firstInt(await value.innerText());
}

// ==================================================================== Dashboard
test.describe('Staging PBO · Dashboard', () => {
  test('PBO-004 Halaman Dashboard tampil normal', tc('High'), async ({ pbo }) => {
    await pbo.open('/dashboard');
    await expect(pbo.main.getByText(/Selamat (pagi|siang|sore|malam), Super/i).first()).toBeVisible({ timeout: 20_000 });
    const today = new Date().getDate();
    await expect(pbo.main.getByText(new RegExp(`\\b${today}\\b`)).first(), 'Tanggal hari ini').toBeVisible();
    await pbo.expectTexts(
      'Perlu perhatian', 'Total client', 'Client baru', 'MRR', 'Pendapatan bersih',
      'Aktivitas platform', 'Pembayaran terbaru', 'Client terbaru',
    );
  });

  test('PBO-005 Filter Aktivitas platform', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/dashboard', /Selamat/);
    const section = pbo.main.getByText(rxExact('Aktivitas platform')).first().locator('xpath=ancestor::*[.//button][1]');
    for (const period of ['24 jam', '7 hari', '30 hari', '1 tahun']) {
      const button = section.getByRole('button', { name: rxExact(period) });
      await button.click();
      expect(await pbo.isActive(button), `Filter '${period}' harus aktif`).toBe(true);
      await expect(section.getByText(rx('Konten dibuat')).first()).toBeVisible();
      await expect(section.getByText(rx('Pengguna baru')).first()).toBeVisible();
      await expectHealthy(pbo.page);
    }
  });

  test('PBO-006 Kartu Perlu perhatian', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/dashboard', /Selamat/);
    const refund = await cardNumber(pbo, 'Refund menunggu persetujuan');
    const overdue = await cardNumber(pbo, 'Tagihan terlambat');
    const suspended = await cardNumber(pbo, 'Client ditangguhkan');
    const onboarding = await cardNumber(pbo, 'Onboarding belum selesai');

    await pbo.open('/client', 'Client');
    expect.soft(await cardNumber(pbo, 'Ditangguhkan'), 'Client ditangguhkan: Dashboard vs Client').toBe(suspended);
    expect.soft(await cardNumber(pbo, 'Belum selesai'), 'Onboarding belum selesai: Dashboard vs Client').toBe(onboarding);
    expect.soft(await cardNumber(pbo, 'Tagihan menunggak'), 'Tagihan terlambat: Dashboard vs Client').toBe(overdue);

    await pbo.open('/finance/refunds', 'Refund');
    expect.soft(await cardNumber(pbo, 'Menunggu persetujuan'), 'Refund menunggu: Dashboard vs Refund').toBe(refund);
  });

  test('PBO-007 Tombol cepat & Lihat semua', tc('Medium'), async ({ pbo }) => {
    const page = pbo.page;
    await pbo.open('/dashboard', /Selamat/);
    await pbo.main.getByRole('button', { name: rx('Kelola client') }).or(pbo.main.getByRole('link', { name: rx('Kelola client') })).first().click();
    await expect(page).toHaveURL(/\/client/);
    await page.goBack();
    await pbo.main.getByRole('button', { name: rxExact('Executive Summary') }).or(pbo.main.getByRole('link', { name: rxExact('Executive Summary') })).first().click();
    await expect(page).toHaveURL(/\/executive-summary/);
    await page.goBack();
    const seeAll = (section: string) =>
      pbo.main.getByText(rxExact(section)).first().locator('xpath=ancestor::*[.//a or .//button][1]')
        .getByRole('link', { name: rx('Lihat semua') }).or(
          pbo.main.getByText(rxExact(section)).first().locator('xpath=ancestor::*[.//a or .//button][1]').getByRole('button', { name: rx('Lihat semua') }),
        ).first();
    await seeAll('Pembayaran terbaru').click();
    await expect(page).toHaveURL(/\/finance\/transactions/);
    await page.goBack();
    await seeAll('Client terbaru').click();
    await expect(page).toHaveURL(/\/client/);
  });
});

// ==================================================================== Executive Summary
test.describe('Staging PBO · Executive Summary', () => {
  test('PBO-008 Halaman Executive Summary tampil', tc('High'), async ({ pbo }) => {
    await pbo.open('/executive-summary', 'Executive Summary');
    await pbo.expectTexts(
      'Soft Launch', 'FOREX RATE', 'Yahoo Finance', 'Paid users', 'MRR', 'Gross profit',
      'Net revenue', 'Unit economics', 'Pendapatan aktual',
    );
    await expect(pbo.main.getByText(/Rp\s?[\d.,]+/).first()).toBeVisible();
  });

  test('PBO-009 Ganti periode & Refresh', tc('Medium'), async ({ pbo }) => {
    const page = pbo.page;
    await pbo.open('/executive-summary', 'Executive Summary');
    const period = pbo.main.getByRole('combobox').filter({ hasText: /20\d\d/ }).or(pbo.main.getByRole('button', { name: /^[A-Za-z]{3,9}\s+20\d\d$/ })).first();
    const current = (await period.innerText()).trim();
    const options = (await optionsOf(page, period)).filter((o) => o !== current && /20\d\d/.test(o));
    expect(options.length, 'Harus ada periode lain').toBeGreaterThan(0);
    const response = page.waitForResponse((r) => r.request().method() === 'GET' && /\/api\//.test(r.url()) && r.ok());
    await pick(page, period, rxExact(options[0]));
    await response;
    await expect(period).toContainText(options[0]);
    await expectHealthy(page);

    const fetched = pbo.main.getByText(rx('Diambil')).first();
    const before = await fetched.innerText();
    await pbo.main.getByRole('button', { name: rxExact('Refresh') }).click();
    await expect.poll(() => fetched.innerText(), { message: 'Waktu "Diambil" Forex harus diperbarui', timeout: 30_000 }).not.toBe(before);
  });

  test('PBO-010 Download Excel', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/executive-summary', 'Executive Summary');
    const file = await expectDownload(pbo.page, () => pbo.main.getByRole('button', { name: rx('Download Excel') }).click(), /\.xlsx$/i);
    const fs = await import('node:fs');
    expect(fs.readFileSync(file.path).subarray(0, 2).toString(), 'File .xlsx harus berformat zip').toBe('PK');
  });

  test('PBO-011 Edit & Simpan Assumptions', tc('Medium', { destructive: true }), async ({ pbo }) => {
    const page = pbo.page;
    await pbo.open('/executive-summary', 'Executive Summary');
    const section = pbo.main.getByText(rx('Assumptions')).first().locator('xpath=ancestor::*[.//button[contains(., "Simpan Assumptions")]][1]');
    await section.scrollIntoViewIfNeeded();
    const save = section.getByRole('button', { name: rx('Simpan Assumptions') });
    const field = section.getByLabel(rx('attach rate', 'top-up')).or(section.getByRole('spinbutton')).first();
    const original = await field.inputValue();
    const changed = String((parseFloat(original) || 0) + 0.01);
    try {
      await field.fill(changed);
      await save.click();
      await expect(pbo.successToast).toBeVisible();
      await page.reload();
      await expect(section.getByLabel(rx('attach rate', 'top-up')).or(section.getByRole('spinbutton')).first()).toHaveValue(changed);
    } finally {
      await section.getByLabel(rx('attach rate', 'top-up')).or(section.getByRole('spinbutton')).first().fill(original);
      await save.click();
    }
    // Customer mix yang totalnya != 1.0 ditolak.
    const mix = section.getByLabel(rx('Customer mix', 'mix')).first();
    const mixOriginal = await mix.inputValue();
    await mix.fill(String((parseFloat(mixOriginal) || 0) + 0.5));
    await save.click();
    await expect(page.getByText(rx('1.0', 'harus 1', 'total', '100%')).filter({ visible: true }).first(), 'Pesan validasi customer mix').toBeVisible();
    await page.reload(); // buang perubahan yang ditolak
  });

  test('PBO-012 Section token & customer mix', tc('Medium'), async ({ pbo }) => {
    await pbo.open('/executive-summary', 'Executive Summary');
    for (const section of [
      'Assumed Mix', 'Actual Mix', 'Customer Mix Detail', 'Subs Token Utilization',
      'Top-up Token Utilization', 'Token Floor', 'Feature Token Usage', 'Top Token Usage',
    ]) {
      const heading = pbo.main.getByText(rx(section)).first();
      await heading.scrollIntoViewIfNeeded();
      await expect(heading, `Section '${section}'`).toBeVisible();
    }
    await expectHealthy(pbo.page);
  });
});
