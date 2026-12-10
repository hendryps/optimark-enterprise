/**
 * Sanity PROD (migrasi server) — Dashboard, Header & Profile (SAN-008 s/d SAN-014).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 * Semua test di file ini aman untuk prod (hanya membaca / mengubah tampilan sementara).
 */
import { PERIODS, QUICK_ACCESS, type PeriodKey } from '../../../src/pages/dashboard-page';
import { headerBalance, migrationCheck, profileMenu } from '../../../src/utils/prod-sanity';
import { expectHealthy, trackConsoleErrors } from '../../../src/utils/sanity';
import { rx } from '../../../src/utils/text';
import { expect, tc, test } from '../../../src/fixtures/sanity';

// ==================================================================== Dashboard
test.describe('Prod Sanity · Dashboard', () => {
  test('SAN-008 Dashboard Overview tampil normal', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    const errors = trackConsoleErrors(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: rx('Dashboard Overview', 'Ikhtisar Dashboard', 'Ringkasan Dashboard') })).toBeVisible();
    await expect(dashboard.performanceSection).toBeVisible();
    await expect(dashboard.scheduledSection).toBeVisible();
    await expect(dashboard.quickAccessSection).toBeVisible();
    // Angka dibandingkan dengan data sebelum migrasi (lihat migrationCheck).
    migrationCheck('Dashboard · Total Content', await dashboard.contentTotal());
    migrationCheck('Dashboard · Scheduled Content', await dashboard.scheduledTotal());
    await expectHealthy(page);
    expect.soft(errors, 'Ada error di console browser').toEqual([]);
  });

  test('SAN-009 Ganti filter 1 year / 30 days / 7 days / 24 hours', tc('Low'), async ({ dashboard }) => {
    for (const key of ['1y', '30d', '7d', '24h'] as PeriodKey[]) {
      const response = await dashboard.selectPeriodAndWait(key);
      expect(response.ok(), `API dashboard periode ${PERIODS[key][0]} gagal: ${response.status()}`).toBe(true);
      expect(await dashboard.activePeriods()).toEqual([key]);
      await expectHealthy(dashboard.page);
    }
  });

  test('SAN-010 Shortcut Quick Access dan tombol Create New Content', tc('Medium'), async ({ dashboard }) => {
    await dashboard.createContentLink.click();
    await expect(dashboard.page).toHaveURL(/\/content-composer/);
    for (const [title, url] of Object.entries(QUICK_ACCESS)) {
      await dashboard.open();
      // Klik diulang kalau halaman belum siap saat klik pertama (URL tidak berubah).
      await expect(async () => {
        await dashboard.quickAccess(title).click({ timeout: 3_000 });
        await expect(dashboard.page).toHaveURL(new RegExp(url), { timeout: 5_000 });
      }, `Quick Access '${title}'`).toPass({ timeout: 30_000 });
      await expectHealthy(dashboard.page);
    }
  });
});

// ==================================================================== Header & Profile
test.describe('Prod Sanity · Header & Profile', () => {
  test('SAN-011 Riwayat penggunaan token', tc('Medium'), async ({ dashboard }) => {
    const page = dashboard.page;
    migrationCheck('Token · saldo di header', await headerBalance(page));
    await page.getByRole('button', { name: rx('Token balance', 'Saldo token') }).first().click();
    await expect(page.getByRole('heading', { name: rx('Token Usage History', 'Riwayat') })).toBeVisible();
    await expect(page.getByText(rx('Remaining token', 'Sisa token')).first()).toBeVisible();
    await expectHealthy(page);
  });

  test('SAN-012 Buka panel notifikasi', tc('Low'), async ({ dashboard }) => {
    const page = dashboard.page;
    await dashboard.notificationButton.first().click();
    await expect(page.getByText(rx('Notification', 'Notifikasi')).filter({ visible: true }).first()).toBeVisible();
    await expectHealthy(page);
  });

  test('SAN-013 Ganti bahasa English / Bahasa Indonesia', tc('Medium'), async ({ dashboard }) => {
    const page = dashboard.page;
    const menu = profileMenu(page);
    await menu.open();
    await menu.language().selectOption({ label: 'Bahasa Indonesia' });
    await expect(page.getByRole('heading', { name: 'Ikhtisar Dashboard', level: 1 })).toBeVisible();
    // Label opsi ikut berganti bahasa, jadi English dipilih lewat urutan (opsi pertama).
    await menu.open();
    await menu.language().selectOption({ index: 0 });
    await expect(page.getByRole('heading', { name: 'Dashboard Overview', level: 1 })).toBeVisible();
  });

  test('SAN-014 Aktifkan dan nonaktifkan Dark Mode', tc('Low'), async ({ dashboard }) => {
    const page = dashboard.page;
    const menu = profileMenu(page);
    await menu.open();
    await menu.item('Dark Mode', 'Mode Gelap').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); // tampilan tetap terbaca
    await menu.open();
    await menu.item('Light Mode', 'Mode Terang', 'Dark Mode', 'Mode Gelap').click(); // label berganti saat mode gelap aktif
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });
});
