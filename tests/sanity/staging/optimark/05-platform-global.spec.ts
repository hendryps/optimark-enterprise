/**
 * Sanity STAGING Optimark — Platform (Connect Facebook/Instagram/TikTok) & Komponen global (SAN-068 s/d SAN-074).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 */
import type { Page } from '@playwright/test';
import { ArticleGeneratorPage } from '../../../../src/pages/article-generator-page';
import { BillingPage } from '../../../../src/pages/billing-page';
import { expectHealthy } from '../../../../src/utils/sanity';
import { firstInt, rx } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';

/** Menu sidebar Optimark -> URL (sesuai SAN-071). */
const SIDEBAR: [string, string][] = [
  ['Dashboard', '/dashboard'],
  ['Media Library', '/media-library'],
  ['Brand Hub', '/brand-hub'],
  ['AI Assistant', '/ai-assistant'],
  ['All Tools', '/ai-marketing-studio'],
  ['Image Generator', '/image-generator'],
  ['Video Generator', '/video-generator'],
  ['Article Generator', '/article-generator'],
  ['Content Composer', '/content-composer'],
  ['Campaign', '/campaign'],
  ['My Website', '/website-builder'],
  ['Billing', '/billing'],
  ['Connect Facebook', '/facebook'],
  ['Connect Instagram', '/instagram'],
];

/** Tombol "Connect with Facebook" membuka POPUP OAuth (halaman Optimark tetap). */
async function expectOAuthPopup(page: Page, host: RegExp): Promise<void> {
  const [popup] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('button', { name: rx('Connect with Facebook') }).click(),
  ]);
  await expect(popup).toHaveURL(host, { timeout: 20_000 });
  await popup.close();
}

// ==================================================================== Platform
test.describe('Staging Optimark · Platform', () => {
  test('SAN-068 Connect Facebook', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    await dashboard.openMenu('Connect Facebook');
    await expect(page).toHaveURL(/\/facebook/);
    await expect(page.getByRole('heading', { name: rx('Facebook Connection') })).toBeVisible();
    await expect(page.getByRole('heading', { name: rx('How Facebook Publishing Works') })).toBeVisible();
    await expectOAuthPopup(page, /facebook\.com/);
  });

  test('SAN-069 Connect Instagram', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    await dashboard.openMenu('Connect Instagram');
    await expect(page).toHaveURL(/\/instagram/);
    await expect(page.getByRole('heading', { name: rx('Instagram Connection') })).toBeVisible();
    await expectOAuthPopup(page, /facebook\.com/);
    test.info().annotations.push({ type: 'manual', description: 'Login OAuth Facebook & akun Instagram terhubung dicek manual.' });
  });

  test('SAN-070 Connect / disconnect TikTok', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    const menu = page.getByRole('navigation').getByRole('link', { name: rx('Connect TikTok', 'TikTok Connected') }).first();
    await menu.click();
    await expect(page).toHaveURL(/\/tiktok/);
    await expect(page.getByRole('heading', { name: rx('TikTok Connection') })).toBeVisible();
    if (/TikTok Connected/i.test(await menu.innerText())) {
      test.info().annotations.push({ type: 'info', description: 'TikTok sudah terhubung; disconnect/connect ulang dicek manual (butuh login TikTok).' });
      return;
    }
    await page.getByRole('button', { name: rx('Connect with TikTok') }).click();
    await expect(page).toHaveURL(/tiktok\.com/, { timeout: 20_000 });
    test.info().annotations.push({ type: 'manual', description: 'Login akun TikTok uji, lalu disconnect & connect lagi dicek manual.' });
  });
});

// ==================================================================== Komponen global
test.describe('Staging Optimark · Komponen global', () => {
  test('SAN-071 Navigasi sidebar', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    for (const [name, url] of SIDEBAR) {
      // Klik diulang kalau halaman sebelumnya belum siap saat klik pertama (URL tidak berubah).
      await expect(async () => {
        await dashboard.openMenu(name);
        await expect(page).toHaveURL(new RegExp(`${url}(\\?|/|$)`), { timeout: 5_000 });
      }, `Menu '${name}'`).toPass({ timeout: 30_000 });
      await expectHealthy(page);
    }
    // TikTok: labelnya "Connect TikTok" atau "TikTok Connected".
    await page.getByRole('navigation').getByRole('link', { name: rx('Connect TikTok', 'TikTok Connected') }).first().click();
    await expect(page).toHaveURL(/\/tiktok/);
    // Grup SEO > Overview
    await dashboard.openMenu('SEO');
    await page.getByRole('navigation').getByRole('link', { name: rx('Overview') }).first().click();
    await expect(page).toHaveURL(/\/seo/);
    // Collapse sidebar
    const nav = page.getByRole('complementary').first();
    const width = (await nav.boundingBox())?.width ?? 0;
    await page.getByRole('button', { name: rx('Collapse sidebar') }).click();
    await expect.poll(async () => (await nav.boundingBox())?.width ?? 0, { message: 'Sidebar harus mengecil' }).toBeLessThan(width);
  });

  test('SAN-072 Token balance & Notifications', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    await page.getByRole('button', { name: rx('Token balance', 'Saldo token') }).first().click();
    await expect(page.getByRole('heading', { name: rx('Token Usage History', 'Riwayat') })).toBeVisible();
    await expect(page.getByText(rx('Remaining token', 'Sisa token')).first()).toBeVisible();
    await page.getByRole('button', { name: rx('Close token history') }).click();
    // Antrean job: tombol "Open queue (n jobs)" (hanya tampil kalau ada job).
    const queue = page.getByRole('button', { name: rx('Open queue') });
    if (await queue.count()) await expect(queue.first()).toBeVisible();
    await dashboard.notificationButton.first().click();
    await expect(page.getByText(rx('Notification', 'Notifikasi')).filter({ visible: true }).first()).toBeVisible();
    await expectHealthy(page);
  });

  test('SAN-073 Menu profil: Profile, Settings, Dark Mode, Bahasa', tc('Medium'), async ({ dashboard }) => {
    const page = dashboard.page;
    // Menu profil = navigation di bawah kartu profil: link Profile/Settings, tombol Dark Mode/Logout, <select> Language.
    const profile = page.getByRole('complementary').getByRole('button').filter({ hasText: /@/ });
    const menu = () => page.getByRole('complementary').getByRole('navigation').last();
    const item = (...names: string[]) => menu().getByRole('link', { name: rx(...names) }).or(menu().getByRole('button', { name: rx(...names) })).first();
    const open = async () => {
      if ((await profile.getAttribute('aria-expanded')) !== 'true') await profile.click();
    };
    await open();
    for (const name of ['Profile', 'Settings', 'Dark Mode', 'Logout']) await expect(item(name), `Menu '${name}'`).toBeVisible();
    await expect(menu().getByRole('combobox', { name: 'Language' })).toBeVisible();

    await item('Profile').click();
    await expect(page).toHaveURL(/\/dashboard\/settings\/profile/);
    await expectHealthy(page);
    await open();
    await item('Settings').click();
    await expect(page).toHaveURL(/\/dashboard\/settings\/?$/);
    await expectHealthy(page);

    // Dark mode on -> off
    await open();
    await item('Dark Mode').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await open();
    await item('Light Mode', 'Dark Mode').click(); // label berganti saat mode gelap aktif
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Bahasa Indonesia -> English, dicek di Dashboard (di halaman Settings sidebar berisi menu Settings).
    // Label opsi ikut berubah bahasa, jadi English dipilih lewat urutan.
    await dashboard.open();
    await expect(page.getByRole('complementary').getByRole('link', { name: 'Media Library', exact: true })).toBeVisible();
    await open();
    await menu().getByRole('combobox').selectOption({ label: 'Bahasa Indonesia' });
    await expect(page.getByRole('heading', { name: 'Ikhtisar Dashboard', level: 1 })).toBeVisible();
    await open();
    await menu().getByRole('combobox').selectOption({ index: 0 });
    await expect(page.getByRole('heading', { name: 'Dashboard Overview', level: 1 })).toBeVisible();
  });

  test('SAN-074 Saldo token sinkron setelah generate', tc('High', { tokens: true }), async ({ app, funded }) => {
    void funded;
    const article = await new ArticleGeneratorPage(app).open();
    const before = await article.tokenBalance();
    await article.generateArticle(`Tips merawat kucing di apartemen ${stamp()}`);
    await app.reload();
    const sidebar = await article.tokenBalance();
    expect(sidebar, 'Saldo harus berkurang sesuai biaya (5)').toBe(before - 5);
    const billing = await new BillingPage(app).open();
    const billingText = await billing.page.getByRole('main').innerText();
    const numbers = (billingText.match(/\d[\d.,]*/g) ?? []).map((n) => firstInt(n));
    expect(numbers, `Saldo ${sidebar} harus sama di halaman Billing`).toContain(sidebar);
  });
});
