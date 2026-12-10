/**
 * Sanity PROD Optimark — Menu utama: Dashboard, Media Library, Brand Hub, AI Assistant (SAN-009 s/d SAN-026).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 *
 * Salinan dari tests/staging/sanity, hanya test AMAN (tanpa @destructive / @tokens).
 * Tidak dijalankan di prod (mengubah data / memakai token): SAN-015 s/d 017, SAN-019 s/d 022, SAN-024, SAN-025.
 */
import { PERIODS, QUICK_ACCESS, type PeriodKey } from '../../../../src/pages/dashboard-page';
import { MEDIA_CATEGORIES } from '../../../../src/pages/media-library-page';
import { expectHealthy, trackConsoleErrors } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';

// ==================================================================== Dashboard
test.describe('Prod Optimark · Dashboard', () => {
  test('SAN-009 Halaman Dashboard tampil normal', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    const errors = trackConsoleErrors(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: rx('Dashboard Overview', 'Ringkasan Dashboard') })).toBeVisible();
    await expect(dashboard.performanceSection).toBeVisible();
    await expect(dashboard.scheduledSection).toBeVisible();
    await expect(dashboard.quickAccessSection).toBeVisible();
    await expect(page.getByRole('button', { name: rx('Token balance', 'Saldo token') }).first()).toBeVisible();
    await expect(dashboard.notificationButton.first()).toBeVisible();
    await expectHealthy(page);
    expect.soft(errors, 'Ada error di console browser').toEqual([]);
  });

  test('SAN-010 Banner Connect Account', tc('Medium'), async ({ dashboard }) => {
    const banner = dashboard.page.getByRole('heading', { name: rx('Social Media Account Not Connected', 'Belum Terhubung') });
    await expect(dashboard.performanceSection).toBeVisible(); // tunggu dashboard selesai dimuat
    test.skip(!(await banner.count()), 'Akun sudah menghubungkan sosmed, banner tidak tampil');
    await expect(banner).toBeVisible();
    await dashboard.connectAccountLink.click();
    await expect(dashboard.page).toHaveURL(/\/instagram/);
  });

  test('SAN-011 Filter periode', tc('Medium'), async ({ dashboard }) => {
    for (const key of ['1y', '30d', '7d', '24h'] as PeriodKey[]) {
      const response = await dashboard.selectPeriodAndWait(key);
      expect(response.ok(), `API dashboard periode ${PERIODS[key][0]} gagal: ${response.status()}`).toBe(true);
      expect(await dashboard.activePeriods()).toEqual([key]);
      await expectHealthy(dashboard.page);
    }
  });

  test('SAN-012 Navigasi Quick Access & Create New Content', tc('Medium'), async ({ dashboard }) => {
    for (const [title, url] of Object.entries(QUICK_ACCESS)) {
      // Klik diulang kalau halaman belum siap saat klik pertama (URL tidak berubah).
      await expect(async () => {
        await dashboard.quickAccess(title).click({ timeout: 3_000 });
        await expect(dashboard.page).toHaveURL(new RegExp(url), { timeout: 5_000 });
      }, `Quick access '${title}'`).toPass({ timeout: 30_000 });
      await dashboard.open();
    }
    await dashboard.createContentLink.click();
    await expect(dashboard.page).toHaveURL(/\/content-composer/);
  });
});

// ==================================================================== Media Library
test.describe('Prod Optimark · Media Library', () => {
  test('SAN-013 Halaman Media Library tampil', tc('High'), async ({ mediaLibrary }) => {
    for (const name of MEDIA_CATEGORIES) {
      const tab = mediaLibrary.page.getByRole('tab', { name: rxExact(name) });
      await tab.click();
      await expect(tab, `Tab '${name}' harus aktif`).toHaveAttribute('aria-selected', 'true');
      await expectHealthy(mediaLibrary.page);
    }
    await mediaLibrary.gridView.click();
    expect(await mediaLibrary.isActive(mediaLibrary.gridView)).toBe(true);
    await mediaLibrary.listView.click();
    expect(await mediaLibrary.isActive(mediaLibrary.listView)).toBe(true);
  });

  test('SAN-014 Search & filter media', tc('Low'), async ({ mediaLibrary }) => {
    // Kata kunci yang pasti tidak ada -> daftar kosong; dikosongkan lagi -> daftar kembali.
    await mediaLibrary.search.fill(`tidak-ada-${stamp()}`);
    await expect(mediaLibrary.emptyState).toBeVisible();
    await mediaLibrary.search.fill('');
    await expect(mediaLibrary.emptyState).toHaveCount(0);
    await mediaLibrary.filterButton.click();
    const firstFilter = mediaLibrary.page.getByRole('menuitemcheckbox').or(mediaLibrary.page.getByRole('menuitemradio')).or(mediaLibrary.page.getByRole('checkbox')).filter({ visible: true }).first();
    await expect(firstFilter).toBeVisible();
    await firstFilter.click();
    await expectHealthy(mediaLibrary.page);
  });
});

// ==================================================================== Brand Hub
test.describe('Prod Optimark · Brand Hub', () => {
  test('SAN-018 Overview Brand Hub', tc('High'), async ({ brandHub }) => {
    await expect(brandHub.tab('Overview')).toHaveAttribute('aria-selected', 'true');
    for (const card of ['Brand Profile', 'Visual Identity', 'Customer Persona', 'Guardrails', 'Content Themes']) {
      await expect(brandHub.page.getByRole('main').getByText(rxExact(card)).first(), `Kartu '${card}'`).toBeVisible();
    }
    await expectHealthy(brandHub.page);
  });
});

// ==================================================================== AI Assistant
test.describe('Prod Optimark · AI Assistant', () => {
  test('SAN-023 Halaman AI Assistant tampil', tc('High'), async ({ assistant }) => {
    const page = assistant.page;
    await expect(page.getByRole('heading', { name: rx('What can I help you with today') })).toBeVisible();
    for (const card of ['Generate visual', 'Instagram caption', 'Schedule a post', 'Campaign ideas']) {
      await expect(page.getByRole('main').getByText(rx(card)).first(), `Kartu saran '${card}'`).toBeVisible();
    }
    await expect(assistant.input).toBeVisible();
    await expect(assistant.sendButton.first()).toBeVisible();
    await expect(assistant.newChatButton).toBeVisible();
  });

  test('SAN-026 New chat & cari percakapan', tc('Low'), async ({ assistant }) => {
    const page = assistant.page;
    await assistant.newChat();
    await expect(page.getByRole('heading', { name: rx('What can I help you with today') })).toBeVisible();
    // Cari percakapan butuh riwayat (mis. dari SAN-024 "kedai kopi").
    const history = page.getByRole('main').getByRole('complementary');
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {}); // tunggu riwayat termuat
    test.skip(await history.getByText(rx('No history yet')).isVisible(), 'Riwayat chat kosong (jalankan SAN-024 dulu, butuh token)');
    await assistant.historySearch.fill('kopi');
    await expect(history.getByText(rx('kopi')).first()).toBeVisible();
  });
});
