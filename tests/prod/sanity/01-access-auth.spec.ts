/**
 * Sanity PROD (migrasi server) — Access & Auth (SAN-001 s/d SAN-007).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 *
 * Tidak ikut run default (mengubah data prod): SAN-004 (@destructive, membuat akun baru).
 * Sebagian manual: SAN-005 langkah 4 (ganti password) supaya password akun QA prod tidak berubah.
 */
import { openSession } from '../../../src/fixtures/sessions';
import { AuthPage } from '../../../src/pages/auth-page';
import { DashboardPage } from '../../../src/pages/dashboard-page';
import { extractLink } from '../../../src/utils/mailsac';
import { RESET_SUBJECT } from '../../../src/utils/new-account';
import { expectProdLink, migrationCheck } from '../../../src/utils/prod-sanity';
import { expectHealthy } from '../../../src/utils/sanity';
import { rx } from '../../../src/utils/text';
import { expect, tc, test } from '../../../src/fixtures/sanity';

/** Test password (password salah bisa mengunci akun, reset password) dimatikan sementara. */
const SKIP_PASSWORD = 'Sementara di-skip: test password dinonaktifkan dulu (akun QA prod ter-lock). Aktifkan lagi setelah akun diganti.';

test.describe('Prod Sanity · Access & Auth', () => {
  test('SAN-001 Halaman login di server baru bisa dibuka', tc('High'), async ({ anon }) => {
    const failedAssets: string[] = [];
    anon.on('response', (r) => {
      const type = r.request().resourceType();
      if (['stylesheet', 'script', 'image', 'font'].includes(type) && r.status() >= 400) failedAssets.push(`${r.status()} ${r.url().slice(0, 150)}`);
    });
    const response = await anon.goto('/login');
    expect(response, 'Tidak ada respons dari halaman login').not.toBeNull();
    expect(response!.status(), 'Halaman login error 4xx/5xx').toBeLessThan(400);
    expect(anon.url(), 'Halaman login harus HTTPS').toMatch(/^https:\/\//);
    expectProdLink(anon.url(), 'Halaman login');

    await expect(anon.getByRole('heading', { name: rx('Welcome Back', 'Selamat Datang', 'Masuk') }).first()).toBeVisible();
    const logo = anon.getByRole('img', { name: 'Optimark' }).first();
    await expect(logo).toBeVisible();
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: 'Logo gagal dimuat' }).toBeGreaterThan(0);
    expect(await anon.evaluate(() => document.styleSheets.length), 'CSS tidak termuat').toBeGreaterThan(0);
    await anon.waitForLoadState('networkidle').catch(() => {});
    expect(failedAssets, 'Ada aset (CSS/JS/gambar/font) yang gagal dimuat').toEqual([]);

    // SSL: navigasi HTTPS hanya berhasil kalau sertifikat valid (browser menolak sertifikat tidak sah).
    const ssl = await response!.securityDetails();
    if (ssl?.validTo) {
      const validTo = new Date(ssl.validTo * 1000);
      expect(validTo.getTime(), `Sertifikat SSL kedaluwarsa (${validTo.toISOString()})`).toBeGreaterThan(Date.now());
      test.info().annotations.push({ type: 'ssl', description: `${ssl.issuer ?? '-'} · berlaku sampai ${validTo.toISOString().slice(0, 10)}` });
    } else {
      test.info().annotations.push({ type: 'ssl', description: 'Detail sertifikat tidak tersedia; sertifikat sudah divalidasi browser (navigasi HTTPS berhasil).' });
    }
    await expectHealthy(anon);
  });

  test('SAN-002 Login dengan akun yang sudah ada sebelum migrasi', tc('High'), async ({ auth, account }) => {
    await auth.openLogin();
    await auth.login(account.email, account.password);
    await expect(auth.page).toHaveURL(/\/dashboard/);
    const profile = auth.page.getByRole('complementary').getByRole('button').filter({ hasText: account.email }).first();
    await expect(profile, 'Email akun tampil di sidebar').toBeVisible();
    const name = (await profile.innerText()).split('\n')[0].trim();
    expect(name, 'Nama di kartu profil sidebar kosong').not.toBe('');
    migrationCheck('Profil · nama di sidebar', name);
  });

  test('SAN-003 Login dengan password salah', tc('Medium'), async ({ auth, account }) => {
    test.skip(true, SKIP_PASSWORD);
    await auth.openLogin();
    await auth.submit(account.email, 'SalahPassword123');
    await auth.expectRejected();
    await auth.expectNotLoggedIn();
    await expect(auth.page).not.toHaveURL(/\/dashboard/);
  });

  test('SAN-004 Daftar akun baru di server baru', tc('High', { destructive: true }), async ({ newAccount, registerPage, mailbox, anon, browser }) => {
    await newAccount.register(registerPage);
    const mail = await newAccount.readVerifyMail(mailbox);
    expectProdLink(extractLink(mail, 'verify-email'), 'Link verifikasi email');
    const user = await newAccount.ensureVerified(anon, mailbox);
    test.info().annotations.push({ type: 'data-uji', description: `Akun baru: ${user.email} (tercatat di test-data/akun-registrasi.csv)` });

    // Login di profil browser baru supaya benar-benar menguji login, bukan sesi sisa verifikasi.
    const session = await openSession(browser);
    try {
      const login = new AuthPage(session.page);
      await login.openLogin();
      await login.login(user.email, user.password);
      await expect(session.page).toHaveURL(/\/(dashboard|onboarding)/);
    } finally {
      await session.close();
    }
  });

  test('SAN-005 Reset password lewat email', tc('High'), async ({ forgotPage, resetPage, mailbox, account }) => {
    test.skip(true, SKIP_PASSWORD);
    test.skip(!/@mailsac\.com$/i.test(account.email), 'Akun uji bukan alamat Mailsac, email reset tidak bisa dibaca otomatis');
    const before = await mailbox.countMails(account.email, RESET_SUBJECT);
    await forgotPage.open();
    await forgotPage.requestReset(account.email);
    await forgotPage.expectEmailSent();
    const mail = await mailbox.waitForMail(account.email, RESET_SUBJECT, before);
    const link = extractLink(mail, 'reset-password');
    expectProdLink(link, 'Link reset password');
    await resetPage.openLink(link); // form password baru tampil = token reset valid di server baru
    test.info().annotations.push({
      type: 'manual',
      description: 'Langkah 4 (set password baru lalu login) TIDAK dijalankan otomatis supaya password akun QA prod tidak berubah. Cek manual.',
    });
  });

  test('SAN-006 Sesi tetap aktif saat refresh dan pindah halaman', tc('Medium'), async ({ dashboard }) => {
    const page = dashboard.page;
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    for (const [menu, url] of [['Media Library', '/media-library'], ['Brand Hub', '/brand-hub'], ['Content Composer', '/content-composer'], ['Billing', '/billing']]) {
      await dashboard.openMenu(menu);
      await expect(page, `Menu '${menu}' harus terbuka tanpa diminta login ulang`).toHaveURL(new RegExp(url));
    }
    await page.reload();
    await expect(page).toHaveURL(/\/billing/);
    await expect(page.getByRole('heading', { name: 'Billing' }).first()).toBeVisible();
  });

  test('SAN-007 Logout dari menu profil', tc('High'), async ({ auth, account }) => {
    // Login di sesi tersendiri supaya logout tidak mematikan sesi bersama (auth/prod/default.json) milik test lain.
    const page = auth.page;
    await auth.openLogin();
    await auth.login(account.email, account.password);
    const dashboard = await new DashboardPage(page).open();
    await dashboard.profileButton.click();
    await page.getByRole('menuitem', { name: rx('Logout', 'Keluar') }).or(page.getByRole('button', { name: rx('Logout', 'Keluar') })).first().click();
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/, { timeout: 20_000 });
  });
});
