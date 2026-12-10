/**
 * Sanity STAGING Optimark — Auth (SAN-001 s/d SAN-008).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 */
import { AuthPage } from '../../../../src/pages/auth-page';
import { DashboardPage } from '../../../../src/pages/dashboard-page';
import { RESET_SUBJECT } from '../../../../src/utils/new-account';
import { rx } from '../../../../src/utils/text';
import { expect, tc, test } from '../../../../src/fixtures/sanity';

test.describe('Staging Optimark · Auth', () => {
  test('SAN-001 Login dengan email & password valid', tc('High'), async ({ auth, account }) => {
    await auth.openLogin();
    await auth.login(account.email, account.password);
    await expect(auth.page).toHaveURL(/\/dashboard/);
    await expect(auth.page.getByRole('heading', { name: rx('Dashboard Overview', 'Ringkasan Dashboard') })).toBeVisible();
    // Kartu profil sidebar berisi email akun.
    await expect(auth.page.getByRole('complementary').getByText(account.email).first()).toBeVisible();
  });

  test('SAN-002 Login dengan password salah', tc('High'), async ({ auth, account }) => {
    await auth.openLogin();
    await auth.submit(account.email, 'SalahPassword123');
    await auth.expectRejected();
    await auth.expectNotLoggedIn();
    await expect(auth.page).not.toHaveURL(/\/dashboard/);
  });

  test('SAN-003 Login dengan Google', tc('High'), async ({ auth }) => {
    // Otomatis sampai redirect ke Google. Memilih akun Google (langkah 3) tetap MANUAL.
    test.info().annotations.push({ type: 'manual', description: 'Langkah 3 (pilih akun Google lalu kembali ke /dashboard) dicek manual.' });
    await auth.openLogin();
    await auth.googleButton.click();
    await expect(auth.page).toHaveURL(/accounts\.google\.com/, { timeout: 20_000 });
  });

  test('SAN-004 Validasi form Register kosong', tc('Medium'), async ({ registerPage }) => {
    await registerPage.open();
    await registerPage.createButton.click();
    await registerPage.expectStillOnForm();
    for (const field of [registerPage.fullName, registerPage.emailField, registerPage.passwordField, registerPage.confirmPassword]) {
      expect(await registerPage.fieldIsInvalid(field), 'Field kosong harus ditandai wajib isi').toBe(true);
    }
  });

  test('SAN-005 Register akun baru', tc('High', { destructive: true }), async ({ newAccount, anon, mailbox }) => {
    // Register + verifikasi lewat Mailsac (akun dummy dibuat sekali per run, lihat src/utils/new-account.ts).
    const user = await newAccount.ensureVerified(anon, mailbox);
    await newAccount.ensureDashboard(anon, new AuthPage(anon));
    await expect(anon).toHaveURL(/\/(dashboard|onboarding)/);
    test.info().annotations.push({ type: 'akun-uji', description: user.email });
  });

  test('SAN-006 Kirim link reset password', tc('Medium'), async ({ forgotPage, mailbox, account }) => {
    test.skip(!/@mailsac\.com$/i.test(account.email), 'Akun uji bukan alamat Mailsac, email reset tidak bisa dicek');
    const before = await mailbox.countMails(account.email, RESET_SUBJECT);
    await forgotPage.open();
    await forgotPage.requestReset(account.email);
    await forgotPage.expectEmailSent();
    await mailbox.waitForMail(account.email, RESET_SUBJECT, before);
    await forgotPage.backToLogin.click();
    await expect(forgotPage.page).toHaveURL(/\/login/);
  });

  test('SAN-007 Logout dan proteksi halaman', tc('High'), async ({ auth, account }) => {
    // Login di sesi tersendiri supaya logout tidak mematikan sesi bersama (auth/default.json) milik test lain.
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

  test('SAN-008 Ganti bahasa EN / ID', tc('Low'), async ({ auth }) => {
    const page = auth.page;
    await auth.openLogin();
    const language = page.getByRole('combobox', { name: rx('Language', 'Bahasa') }).first(); // <select> native
    await language.selectOption({ label: 'Bahasa Indonesia' });
    await expect(page.getByRole('heading', { name: 'Masuk', exact: true })).toBeVisible(); // judul login versi Indonesia
    await page.getByRole('combobox', { name: rx('Language', 'Bahasa') }).first().selectOption({ label: 'English' });
    await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible();
  });
});
