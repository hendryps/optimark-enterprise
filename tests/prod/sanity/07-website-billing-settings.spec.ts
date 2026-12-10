/**
 * Sanity PROD (migrasi server) — My Website, Billing & Settings (SAN-051 s/d SAN-059).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 *
 * Tidak ikut run default:
 *   @tokens + @destructive  SAN-051 (generate website, dihapus lagi otomatis)
 *   @destructive            SAN-056 (membuat invoice top-up Xendit), SAN-057 & SAN-058 (ubah profil/logo company,
 *                           dikembalikan lagi), SAN-059 (undang member)
 * Pembayaran Xendit (SAN-056) dan memilih plan berbayar (SAN-055) diselesaikan MANUAL.
 */
import type { Page } from '@playwright/test';
import { env } from '../../../src/config/env';
import { expectProdLink, headerBalance, migrationCheck } from '../../../src/utils/prod-sanity';
import { expectHealthy, pick } from '../../../src/utils/sanity';
import { firstInt, rx, rxExact } from '../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../src/fixtures/sanity';

// ==================================================================== My Website
/**
 * Website milik akun (satu website per akun): GET /api/websites/current.
 * Mengembalikan null kalau akun belum punya website.
 */
async function currentWebsite(page: Page): Promise<{ id: string; subdomain: string } | null> {
  const res = await page.request.get(`${env.baseUrl}/api/websites/current`);
  if (res.status() === 404) return null;
  expect(res.ok(), `GET /api/websites/current gagal: HTTP ${res.status()}`).toBe(true);
  const raw = await res.text();
  const id = raw.match(/"id"\s*:\s*"([^"]+)"/)?.[1];
  if (!id) return null;
  return { id, subdomain: raw.match(/"subdomain"\s*:\s*"([^"]+)"/)?.[1] ?? '' };
}

test.describe('Prod Sanity · My Website', () => {
  test('SAN-051 Generate website dengan AI', tc('High', { tokens: true, destructive: true }), async ({ app, funded }) => {
    void funded;
    await app.goto('/dashboard');
    // Satu akun = satu website. Generate di akun yang sudah punya website bisa MENIMPA website lama (data migrasi).
    test.skip(Boolean(await currentWebsite(app)), 'Akun QA sudah punya website; generate baru bisa menimpa website lama. Cek manual atau pakai akun tanpa website.');
    const before = await headerBalance(app);
    await app.goto('/website-builder');
    await app.getByPlaceholder(rx('Example: a home bakery', 'Contoh')).first().fill('Toko kue rumahan dengan pemesanan via WhatsApp');
    await app.getByRole('button', { name: /Generate website|^Generate \(\d+ tokens?\)|^Generate$/i }).first().click();
    await expect(app.getByRole('button', { name: rxExact('Preview') }).first(), 'Website bisa di-preview').toBeVisible({ timeout: env.generateTimeoutMs });
    await app.reload();
    const after = await headerBalance(app);
    test.info().annotations.push({ type: 'token', description: `Saldo ${before} -> ${after} (berkurang ${before - after}; sheet: 60)` });
    expect(before - after, 'Token harus berkurang 60').toBe(60);
    test.info().annotations.push({ type: 'data-uji', description: 'Website hasil generate tersimpan di akun QA prod.' });
  });

  test('SAN-052 Website yang sudah dibuat sebelumnya masih bisa diakses', tc('High'), async ({ app, anon }) => {
    await app.goto('/dashboard');
    const site = await currentWebsite(app);
    migrationCheck('My Website · punya website', site ? 'ya' : 'tidak');
    test.skip(!site, 'Akun QA belum punya website sebelum migrasi');

    const response = await app.goto('/website-builder');
    expect(response?.status() ?? 200, 'Halaman My Website error').toBeLessThan(400);
    await expect(app.getByRole('button', { name: rxExact('Preview') }).first(), 'Builder website lama termuat').toBeVisible({ timeout: 30_000 });
    await expect(app.getByRole('region', { name: 'Canvas' }).or(app.locator('iframe')).first(), 'Isi website tampil di canvas').toBeVisible();
    await expectHealthy(app);

    // URL publik dicek dari tab tanpa login (pengunjung umum), hanya kalau website sudah dipublish.
    const unpublished = await app.getByText(rxExact('Unpublished', 'Belum dipublikasikan')).count();
    if (!site!.subdomain || unpublished) {
      test.info().annotations.push({ type: 'website', description: `Website ${site!.subdomain || site!.id} belum dipublish; URL publik tidak dicek.` });
      return;
    }
    const publicUrl = `https://${site!.subdomain}.optimark.ai`;
    const live = await anon.request.get(publicUrl);
    test.info().annotations.push({ type: 'website', description: `${publicUrl} -> HTTP ${live.status()}` });
    expect(live.status(), `URL publik ${publicUrl} harus bisa dibuka`).toBeLessThan(400);
  });
});

// ==================================================================== Billing
test.describe('Prod Sanity · Billing', () => {
  /** Grid/tabel Payment history. */
  const historyGrid = (page: Page) => page.getByRole('grid', { name: rx('Payment history') }).or(page.getByRole('table')).first();

  test('SAN-053 Informasi plan, token dan riwayat pembayaran', tc('High'), async ({ billing }) => {
    const page = billing.page;
    const main = page.getByRole('main');
    await expect(main.getByText(rx('Current plan', 'Paket saat ini')).first()).toBeVisible();
    await expect(main.getByText(rx('Token usage', 'Penggunaan token')).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: rx('Payment history', 'Riwayat pembayaran') }).first()).toBeVisible();
    await expectHealthy(page);

    const text = await main.innerText();
    const plan = text.match(/Current plan\s*\n\s*([^\n]+)/i)?.[1]?.trim() ?? '-';
    const remaining = text.match(/Remaining balance\s*([\d.,]+)/i)?.[1];
    migrationCheck('Billing · current plan', plan);
    if (remaining) migrationCheck('Billing · remaining balance', firstInt(remaining));
    const rows = historyGrid(page).getByRole('row').filter({ has: page.getByRole('gridcell').or(page.getByRole('cell')) });
    await expect(rows.first().or(billing.emptyHistory).first()).toBeVisible();
    migrationCheck('Billing · baris payment history (halaman 1)', await rows.count());
  });

  test('SAN-054 Search, filter dan detail invoice', tc('Medium'), async ({ billing }) => {
    const page = billing.page;
    const rows = historyGrid(page).getByRole('row').filter({ has: page.getByRole('gridcell').or(page.getByRole('cell')) });
    await expect(rows.first().or(billing.emptyHistory).first()).toBeVisible();
    test.skip(!(await rows.count()), 'Belum ada invoice di Payment history');

    // Detail invoice pertama (sebelum filter, supaya pasti ada baris). Bisa berupa dialog atau halaman /billing/payments/<id>.
    await rows.first().getByRole('button', { name: rxExact('Detail') }).or(rows.first().getByRole('link', { name: rxExact('Detail') })).first().click();
    await expect(async () => {
      const opened = /\/billing\/payments\//.test(page.url()) || (await page.getByRole('dialog').filter({ visible: true }).count()) > 0;
      expect(opened, 'Detail invoice terbuka (dialog atau halaman detail)').toBe(true);
    }).toPass({ timeout: 15_000 });
    await expectHealthy(page);
    await expect(page.getByText(/Rp\s?[\d.,]+/).first(), 'Nominal invoice tampil di detail').toBeVisible();
    await billing.open();

    // Search & filter
    await page.getByRole('textbox', { name: rx('Payment history') }).fill('Token');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await pick(page, page.getByRole('button', { name: /All statuses/ }), /paid|lunas|success|pending|failed|expired/i);
    await billing.applyButton.click();
    await expect(historyGrid(page).or(billing.emptyHistory).or(page.getByText(rx('No payment', 'No result', 'Tidak ada'))).first()).toBeVisible();
    await expectHealthy(page);
  });

  test('SAN-055 Buka pilihan subscription plan', tc('High'), async ({ billing }) => {
    const page = billing.page;
    const trigger = page.getByRole('main').getByRole('button', { name: rx('Choose plan', 'View plans', 'Change plan', 'Upgrade plan', 'Pilih paket') }).filter({ visible: true }).first();
    await expect(trigger, 'Tombol Choose plan / View plans').toBeVisible();
    await expect(trigger, 'Tombol Choose plan / View plans harus aktif').toBeEnabled();
    await trigger.click();
    // Daftar plan tampil di dialog atau halaman tersendiri (bukan tabel Payment history yang juga berisi "Rp").
    await expect(async () => {
      const dialog = (await page.getByRole('dialog').filter({ visible: true }).count()) > 0;
      expect(dialog || /plan|pricing|subscri/i.test(new URL(page.url()).pathname), 'Daftar plan terbuka').toBe(true);
    }).toPass({ timeout: 15_000 });
    const dialog = page.getByRole('dialog').filter({ visible: true });
    const plans = (await dialog.count()) ? dialog.first() : page.getByRole('main');
    await expect(plans.getByText(/Rp\s?[\d.,]+|IDR/i).first(), 'Harga plan tampil').toBeVisible();
    const choose = plans.getByRole('button', { name: rx('Choose', 'Select', 'Pilih', 'Subscribe', 'Get started', 'Upgrade', 'Berlangganan') }).filter({ visible: true });
    await expect(choose.first(), 'Tombol pilih plan').toBeEnabled();
    await expectHealthy(page);
    test.info().annotations.push({ type: 'manual', description: 'Tombol pilih plan TIDAK diklik (akan membuat tagihan). Cek manual sampai halaman pembayaran.' });
  });

  test('SAN-056 Top up token lewat Xendit', tc('High', { destructive: true }), async ({ billing }) => {
    const page = billing.page;
    await billing.button('Top up token').first().click();
    await expect(page).toHaveURL(/\/billing\/top-up/);
    await expect(page.getByRole('heading', { name: rx('Choose a token pack', 'Pilih paket') })).toBeVisible();
    // Paket terkecil yang tersedia (sheet: 500 token).
    const packs = page.getByRole('main').getByRole('button', { name: rx('Buy Token', 'Beli Token') });
    await expect(packs.first()).toBeVisible();
    const texts = await page.getByRole('main').getByText(/[\d.,]+\s*token\b/i).allInnerTexts();
    const amounts = texts.map((t) => firstInt(t));
    const smallest = amounts.indexOf(Math.min(...amounts));
    test.info().annotations.push({ type: 'paket', description: `Paket dipilih: ${texts[smallest] ?? 'pertama'}` });

    const popup = page.context().waitForEvent('page', { timeout: 30_000 }).catch(() => null);
    await packs.nth(Math.max(0, smallest)).click();
    const xendit = await Promise.race([
      page.waitForURL(/xendit/i, { timeout: 30_000 }).then(() => page),
      popup.then((p) => (p ? p.waitForURL(/xendit/i, { timeout: 30_000 }).then(() => p) : Promise.reject(new Error('tidak ada popup')))),
    ]);
    expect(new URL(xendit.url()).hostname, 'Diarahkan ke halaman pembayaran Xendit').toMatch(/xendit/i);
    test.info().annotations.push({
      type: 'manual',
      description: 'Selesaikan pembayaran (mode test bila ada), lalu cek: token bertambah & invoice "Paid" di Payment history. Invoice pending yang tidak dibayar akan expired sendiri.',
    });
  });
});

// ==================================================================== Settings
test.describe('Prod Sanity · Settings', () => {
  /** Buka Settings dan pilih tab (Company / Team). */
  async function openSettings(page: Page, tab: 'Company' | 'Team'): Promise<void> {
    await page.goto('/dashboard/settings');
    const tabLocator = page.getByRole('tab', { name: rxExact(tab, tab === 'Company' ? 'Perusahaan' : 'Tim') });
    await tabLocator.click();
    await expect(tabLocator).toHaveAttribute('aria-selected', 'true');
  }
  const saveChanges = (page: Page) => page.getByRole('button', { name: rx('Save Changes', 'Simpan Perubahan') });
  const savedToast = (page: Page) => page.getByText(rx('saved', 'success', 'berhasil', 'tersimpan', 'updated')).first();

  test('SAN-057 Lihat dan update profil company', tc('High', { destructive: true }), async ({ app }) => {
    await openSettings(app, 'Company');
    const companyName = app.getByRole('textbox', { name: rx('Company Name', 'Nama Perusahaan') });
    await expect(companyName, 'Nama company kosong').not.toHaveValue('');
    migrationCheck('Settings · nama company', await companyName.inputValue());

    const tagline = app.getByRole('textbox', { name: rx('Tagline') });
    const original = await tagline.inputValue();
    const value = `Sanity ${stamp()}`;
    try {
      await tagline.fill(value);
      await saveChanges(app).click();
      await expect(savedToast(app)).toBeVisible();
      await app.reload();
      await expect(app.getByRole('textbox', { name: rx('Tagline') }), 'Data tetap ada setelah refresh').toHaveValue(value);
    } finally {
      await app.getByRole('textbox', { name: rx('Tagline') }).fill(original);
      if (await saveChanges(app).isEnabled().catch(() => false)) await saveChanges(app).click();
    }
  });

  test('SAN-058 Upload logo company', tc('Medium', { destructive: true }), async ({ app, files }) => {
    await openSettings(app, 'Company');
    const logo = app.getByRole('img', { name: rx('Company logo', 'Logo') }).first();
    const originalSrc = (await logo.getAttribute('src').catch(() => null)) ?? '';
    // Simpan logo asli supaya bisa dikembalikan.
    let original: { name: string; mimeType: string; buffer: Buffer } | null = null;
    if (originalSrc && !originalSrc.startsWith('data:')) {
      const res = await app.request.get(new URL(originalSrc, env.baseUrl).href).catch(() => null);
      if (res?.ok()) original = { name: 'logo-asli', mimeType: res.headers()['content-type'] ?? 'image/png', buffer: await res.body() };
    }
    try {
      await app.locator('input[type=file]').first().setInputFiles({ ...files.png, name: `sanity-logo-${stamp()}.png` });
      await saveChanges(app).click();
      await expect(savedToast(app)).toBeVisible();
      await app.reload();
      const newLogo = app.getByRole('img', { name: rx('Company logo', 'Logo') }).first();
      await expect(newLogo).toBeVisible();
      expect(await newLogo.getAttribute('src'), 'Logo harus berganti setelah refresh').not.toBe(originalSrc);
      await expect.poll(() => newLogo.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: 'Logo baru rusak' }).toBeGreaterThan(0);
    } finally {
      if (original) {
        const ext = original.mimeType.includes('webp') ? 'webp' : original.mimeType.includes('svg') ? 'svg' : original.mimeType.includes('jpeg') ? 'jpg' : 'png';
        await app.locator('input[type=file]').first().setInputFiles({ ...original, name: `${original.name}.${ext}` });
        if (await saveChanges(app).isEnabled().catch(() => false)) await saveChanges(app).click();
      } else {
        test.info().annotations.push({ type: 'peringatan', description: 'Logo asli tidak bisa diunduh untuk dikembalikan; ganti manual di Settings > Company.' });
      }
    }
  });

  test('SAN-059 Invite member', tc('Medium', { destructive: true }), async ({ app, mailbox }) => {
    const email = `qa-sanity-${stamp()}@mailsac.com`;
    await openSettings(app, 'Team');
    const panel = app.getByRole('tabpanel', { name: rx('Team', 'Tim') });
    await panel.getByRole('textbox', { name: 'Email' }).fill(email);
    await panel.getByRole('button', { name: rxExact('Invite', 'Undang') }).click();
    await expect(panel.getByText(email).first(), 'Member muncul di list').toBeVisible({ timeout: 20_000 });
    const mail = await mailbox.waitForMail(email, '.', 0);
    const link = (mail.match(/https?:\/\/\S+/g) ?? []).find((u) => /invit|accept|join|register|verify/i.test(u));
    if (link) expectProdLink(link, 'Link undangan member');
    test.info().annotations.push({ type: 'data-uji', description: `Member undangan ${email} ditambahkan ke tim prod; hapus manual bila tidak terhapus otomatis.` });

    // Bersihkan undangan (best-effort).
    const row = panel.getByText(email).first().locator('xpath=ancestor::*[.//button][1]');
    const remove = row.getByRole('button', { name: rx('Remove', 'Delete', 'Hapus', 'Revoke', 'Cancel') }).first();
    if (await remove.isVisible().catch(() => false)) {
      await remove.click();
      const confirm = app.getByRole('alertdialog').or(app.getByRole('dialog')).getByRole('button', { name: rx('Remove', 'Delete', 'Hapus', 'Yes', 'Ya', 'Revoke') }).last();
      if (await confirm.isVisible().catch(() => false)) await confirm.click();
    }
  });
});
