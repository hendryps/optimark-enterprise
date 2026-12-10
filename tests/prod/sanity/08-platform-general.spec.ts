/**
 * Sanity PROD (migrasi server) — Platform & General (SAN-060 s/d SAN-066).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 *
 * Connect Facebook / Instagram / TikTok: otomatis sampai halaman OAuth terbuka, lalu dicek bahwa
 * redirect_uri sudah mengarah ke domain prod (inti pengecekan migrasi). Login & izin akses tetap MANUAL.
 * SAN-063 (Publish ke sosmed) dan SAN-064 (auto publish terjadwal) MANUAL: memposting ke akun sosial
 * media sungguhan dan menunggu cron, jadi tidak dijalankan otomatis.
 */
import type { Page } from '@playwright/test';
import { expectProdOAuthRedirect } from '../../../src/utils/prod-sanity';
import { rx, rxExact } from '../../../src/utils/text';
import { expect, tc, test } from '../../../src/fixtures/sanity';

/** Teks layar error / crash yang tidak boleh tampil. */
const CRASH = rx('Application error', 'client-side exception', 'Something went wrong', 'Internal Server Error', 'This page could not be found');

/**
 * Buka halaman koneksi platform. Mengembalikan status:
 * 'coming-soon' (integrasi belum dibuka), 'connected' (akun sudah terhubung), atau 'ready' (tombol Connect ada).
 */
async function openPlatform(page: Page, path: string, connectButton: RegExp): Promise<'coming-soon' | 'connected' | 'ready'> {
  await page.goto(path);
  const comingSoon = page.getByRole('heading', { name: rx('coming soon', 'segera hadir') });
  const connected = page.getByRole('button', { name: rxExact('Disconnect', 'Putuskan') });
  const connect = page.getByRole('button', { name: connectButton });
  await expect(comingSoon.or(connected).or(connect).first(), `Halaman ${path} tidak menampilkan status koneksi`).toBeVisible({ timeout: 20_000 });
  if (await comingSoon.isVisible()) return 'coming-soon';
  if (await connected.isVisible()) return 'connected';
  return 'ready';
}

/** Klik Connect lalu tunggu halaman OAuth (popup atau tab yang sama) dan cek redirect_uri-nya. */
async function expectOAuth(page: Page, connectButton: RegExp, host: RegExp, platform: string): Promise<void> {
  const popupPromise = page.context().waitForEvent('page', { timeout: 20_000 }).catch(() => null);
  await page.getByRole('button', { name: connectButton }).first().click();
  const target = await Promise.race([
    page.waitForURL(host, { timeout: 20_000 }).then(() => page),
    popupPromise.then((p) => p ?? Promise.reject(new Error(`Halaman OAuth ${platform} tidak terbuka`))),
  ]);
  await expect(target).toHaveURL(host, { timeout: 20_000 });
  expectProdOAuthRedirect(target.url(), platform);
  if (target !== page) await target.close();
}

// ==================================================================== Platform
test.describe('Prod Sanity · Platform', () => {
  const connectFacebook = rx('Connect with Facebook', 'Hubungkan dengan Facebook');

  test('SAN-060 Hubungkan akun Facebook Page', tc('High'), async ({ app }) => {
    const state = await openPlatform(app, '/facebook', connectFacebook);
    test.skip(state === 'coming-soon', 'Integrasi Facebook masih "Coming soon" di prod');
    if (state === 'connected') {
      test.info().annotations.push({ type: 'info', description: 'Facebook sudah Connected; redirect OAuth dicek manual (disconnect lalu connect ulang).' });
      return;
    }
    await expectOAuth(app, connectFacebook, /facebook\.com/, 'Facebook');
    test.info().annotations.push({ type: 'manual', description: 'Login Facebook, izinkan akses, lalu cek status Connected.' });
  });

  test('SAN-061 Hubungkan akun Instagram Business', tc('High'), async ({ app }) => {
    const button = rx('Connect with Facebook', 'Connect with Instagram', 'Hubungkan dengan');
    const state = await openPlatform(app, '/instagram', button);
    test.skip(state === 'coming-soon', 'Integrasi Instagram masih "Coming soon" di prod');
    if (state === 'connected') {
      test.info().annotations.push({ type: 'info', description: 'Instagram sudah Connected; redirect OAuth dicek manual.' });
      return;
    }
    await expectOAuth(app, button, /facebook\.com|instagram\.com/, 'Instagram');
    test.info().annotations.push({ type: 'manual', description: 'Login Facebook, pilih akun Instagram Business, lalu cek status Connected.' });
  });

  test('SAN-062 Hubungkan akun TikTok', tc('High'), async ({ app }) => {
    const button = rx('Connect with TikTok', 'Hubungkan dengan TikTok');
    const state = await openPlatform(app, '/tiktok', button);
    test.skip(state === 'coming-soon', 'Integrasi TikTok masih "Coming soon" di prod');
    if (state === 'connected') {
      // Akun yang terhubung sebelum migrasi harus tetap aktif di server baru.
      await expect(app.getByText(rx('Connected as', 'Terhubung sebagai')).first()).toBeVisible();
      await expect(app.getByText(rxExact('Active', 'Aktif')).first(), 'Status akun TikTok').toBeVisible();
      test.info().annotations.push({ type: 'info', description: 'TikTok sudah Connected; redirect OAuth server baru dicek manual (disconnect lalu connect ulang).' });
      return;
    }
    await expectOAuth(app, button, /tiktok\.com/, 'TikTok');
    test.info().annotations.push({ type: 'manual', description: 'Login TikTok, izinkan akses, lalu cek status Connected.' });
  });

  test('SAN-063 Publish post ke platform yang terhubung', tc('High', { skip: 'MANUAL: memposting ke akun sosial media sungguhan (Publish Now).' }), async () => {});

  test('SAN-064 Post terjadwal terbit otomatis', tc('High', { skip: 'MANUAL: jadwalkan post 5-10 menit ke depan lalu tunggu cron/scheduler server baru menerbitkannya.' }), async () => {});
});

// ==================================================================== General
test.describe('Prod Sanity · General', () => {
  test('SAN-065 Semua menu sidebar bisa dibuka', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    const nav = page.getByRole('complementary').getByRole('navigation').first();
    // Buka grup menu (mis. SEO) supaya sub-menunya ikut terdata.
    for (const group of await nav.getByRole('button').all()) {
      if ((await group.getAttribute('aria-expanded')) !== 'true') await group.click().catch(() => {});
    }
    const paths = await nav.getByRole('link').evaluateAll((links) => [
      ...new Set(links.map((a) => a.getAttribute('href') ?? '').filter((href) => href.startsWith('/'))),
    ]);
    expect(paths.length, 'Menu sidebar terlalu sedikit').toBeGreaterThanOrEqual(8);
    test.info().annotations.push({ type: 'menu', description: paths.join(', ') });

    const problems: string[] = [];
    for (const path of paths) {
      const response = await page.goto(path).catch(() => null);
      const status = response?.status() ?? 0;
      if (status >= 400 || status === 0) problems.push(`${path}: HTTP ${status || 'gagal'}`);
      if (/\/login/.test(page.url())) problems.push(`${path}: terlempar ke login`);
      const loading = page.getByText(/^\s*(Loading|Memuat)\.{0,3}\s*$/i).filter({ visible: true });
      if (!(await expect(loading).toHaveCount(0, { timeout: 20_000 }).then(() => true, () => false))) problems.push(`${path}: loading terus-menerus`);
      if (await page.getByText(CRASH).filter({ visible: true }).count()) problems.push(`${path}: halaman error`);
    }
    expect(problems, 'Menu yang bermasalah').toEqual([]);
  });

  test('SAN-066 Tampilan di mobile browser', tc('Low'), async ({ app }) => {
    await app.setViewportSize({ width: 390, height: 844 });
    const overflow = () => app.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    for (const path of ['/dashboard', '/media-library', '/content-composer', '/billing']) {
      await app.goto(path);
      // Di mobile judul h1 bisa disembunyikan, jadi cek tombol menu + area utama.
      await expect(app.getByRole('button', { name: rx('Open menu', 'Buka menu') }).first(), `Tombol menu di ${path}`).toBeVisible({ timeout: 20_000 });
      await expect(app.getByRole('main').first()).toBeVisible();
      await app.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
      expect.soft(await overflow(), `${path} melebar melebihi layar (scroll horizontal)`).toBeLessThanOrEqual(1);
    }
    // Menu bisa diakses: buka sidebar (tombol menu) kalau tersembunyi, lalu pindah halaman lewat menu.
    await app.goto('/dashboard');
    const link = app.getByRole('link', { name: rxExact('Media Library') }).filter({ visible: true }).first();
    if (!(await link.isVisible().catch(() => false))) {
      await app.getByRole('button', { name: rx('Open menu', 'Buka menu') }).first().click();
    }
    await link.click();
    await expect(app).toHaveURL(/\/media-library/);
  });
});
