/**
 * Billing — Top up token sampai QRIS tampil (flow positif).
 *
 * Paket token dipilih acak, lalu di halaman Xendit dipilih QRIS. PASS kalau kode QR QRIS tampil.
 * Test TIDAK membayar apa pun, tetapi invoice berstatus menunggu pembayaran tercatat di Xendit / Payment history.
 */
import { expect, tc, test } from '../fixtures';

/** Daftarkan test flow ini. Dipanggil dari tests/staging/positive/10-billing.spec.ts dan tests/prod/positive/10-billing.spec.ts. */
export const billingFlow = (): void => test.describe('Billing', () => {
  test('BIL-01 Top up token sampai QRIS tampil', tc('High', { destructive: true }), async ({ app }) => {
    await app.goto('/billing');
    const main = app.getByRole('main');
    await main.getByRole('button', { name: 'Top up token' }).click();
    await expect(app).toHaveURL(/\/billing\/top-up/);
    await expect(main.getByRole('heading', { name: 'Choose a token pack' })).toBeVisible({ timeout: 20_000 });

    // Pilih satu paket secara acak.
    const buy = main.getByRole('button', { name: 'Buy Token' });
    await expect(buy.first()).toBeVisible();
    const count = await buy.count();
    const index = Math.floor(Math.random() * count);
    const pack = (await buy.nth(index).locator('xpath=..').innerText()).replace(/\s+/g, ' ').replace('Buy Token', '').trim();
    test.info().annotations.push({ type: 'paket', description: pack });
    await buy.nth(index).click();

    // Halaman pembayaran Xendit (tab yang sama).
    await expect(app, 'Diarahkan ke checkout Xendit').toHaveURL(/xendit/,{ timeout: 30_000 });
    await expect(app.getByRole('heading', { name: 'Complete your payment' })).toBeVisible({ timeout: 30_000 });
    const tokens = pack.match(/[\d,.]+ token/i)?.[0];
    if (tokens) await expect(app.getByText(new RegExp(`Top-up ${tokens.replace(/[,.]/g, '[,.]?')}`, 'i')).first(), 'Catatan invoice sesuai paket').toBeVisible();

    await app.getByRole('button', { name: /^QRIS/ }).first().click();
    await app.getByRole('button', { name: 'Pay with QRIS' }).click();

    await expect(app.getByText(/Scan this barcode/i), 'Halaman QRIS tampil').toBeVisible({ timeout: 30_000 });
    await expect(app.getByRole('button', { name: 'Download QR' }), 'Kode QR siap dipindai').toBeVisible();
    await expect(app.getByText(/Rp\s?[\d.,]+/).filter({ visible: true }).first(), 'Nominal pembayaran tampil di QRIS').toBeVisible();
    // NMID (ID merchant QRIS) hanya tampil di Xendit produksi.
    if (await app.getByText(/NMID/).count()) test.info().annotations.push({ type: 'qris', description: (await app.getByText(/NMID/).first().innerText()).trim() });
  });
});
