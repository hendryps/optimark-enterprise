/**
 * Test REGISTER (daftar akun baru dengan email) + verifikasi email lewat Mailsac.
 *
 * Cara membaca file ini (untuk QA baru):
 *   - Satu `test(...)` = satu skenario; komentar di baris pertamanya menjelaskan apa yang dites.
 *   - Bagian dalam tiap test: ARRANGE (buka halaman) -> ACT (isi form / klik) -> ASSERT (cek hasil dengan `expect`).
 *   - Locator + langkah panjang ada di src/pages/register-page.ts; baca email ada di src/utils/mailsac.ts.
 *   - ID di judul (REG-xx) dibuat sendiri. Nomor berurutan sesuai urutan test di file ini.
 *
 * Alur positif (REG-02 .. REG-06) memakai SATU akun dummy baru (Mailsac) yang disimpan di fixture `newAccount`:
 *   daftar di Optimark -> email verifikasi masuk Mailsac -> klik link + isi password -> akun aktif -> login.
 * Akun yang berhasil dibuat otomatis dicatat di test-data/akun-registrasi.csv.
 * Tiap run memakai nama, email, dan password BARU (tidak pernah dipakai ulang).
 *
 * CATATAN: server staging membatasi registrasi (rate limit ~15 menit, pesan "Too many attempts").
 * Kalau kena batas itu test di-SKIP (bukan gagal); jalankan lagi setelah ~15 menit.
 *
 * Menjalankan:  npm run test:staging:e2e -- tests/staging/e2e/auth/register.spec.ts
 */
import { env } from '../../../../src/config/env';
import { VerifyEmailPage } from '../../../../src/pages/register-page';
import { expect, test } from '../../../../src/fixtures';
import { recordTestData } from '../../../../src/utils/mailsac';
import { VERIFY_SUBJECT } from '../../../../src/utils/new-account';
import { rx } from '../../../../src/utils/text';

/** Memenuhi semua aturan: 8-15 karakter, angka, huruf besar, huruf kecil, simbol. */
const VALID_PASSWORD = 'Optimark#2026';
/** Hanya dipakai di test negatif (tidak pernah benar-benar dikirim). */
const VALID_EMAIL = 'calon.user.qa@mailsac.com';

test.describe('Register', () => {
  // =====================================================================================
  // A. REGISTER - POSITIF
  // CATATAN URUTAN: test di bawah sengaja berurutan mengikuti alur nyata (daftar -> belum verifikasi
  // -> verifikasi -> login), karena server membatasi jumlah registrasi per ~15 menit (rate limit).
  // =====================================================================================
  test('REG-01 tampilan form register', async ({ registerPage }) => {
    // Form Register menampilkan 4 kolom, tombol Create account, tombol Google, dan tautan Sign in.
    await registerPage.open();
    await registerPage.expectRegisterPage();
    for (const field of [registerPage.fullName, registerPage.emailField, registerPage.passwordField, registerPage.confirmPassword]) {
      await expect(field).toBeVisible();
      await expect(field).toBeEmpty();
    }
    await expect(registerPage.createButton).toBeEnabled();
  });

  test('REG-02 registrasi email baru berhasil sampai dashboard', async ({ anon, mailbox, registerPage, newAccount }) => {
    // Data BARU tiap run (nama, email, password acak, tidak pernah dipakai ulang). Test PASS hanya jika
    // alur lengkap selesai: daftar -> verifikasi email -> onboarding diisi -> masuk Dashboard.
    await test.step('Daftar: muncul layar cek email', async () => {
      if (!newAccount.registered) await newAccount.register(registerPage); // isi form + klik Create account
      await expect(registerPage.resendButton).toBeVisible();
      await registerPage.expectUrlContains('/register');
    });
    await test.step('Verifikasi email lewat Mailsac', async () => {
      await newAccount.ensureVerified(anon, mailbox);
    });
    await test.step('Login, isi onboarding, masuk Dashboard', async () => {
      await newAccount.ensureDashboard(anon, registerPage);
      await expect(anon).toHaveURL(/\/dashboard/);
      await expect(anon.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible();
    });
    recordTestData('REG-02', newAccount.user, 'Registrasi + verifikasi + onboarding lengkap -> Dashboard (siap dipakai)');
  });

  test('REG-03 email verifikasi masuk ke Mailsac', async ({ registerPage, mailbox, newAccount }) => {
    // Setelah daftar, email verifikasi dari Optimark masuk ke inbox Mailsac dan berisi link verifikasi.
    if (!newAccount.registered) await newAccount.register(registerPage);
    const body = await newAccount.readVerifyMail(mailbox); // menunggu email masuk (maks 150 detik)
    await expect(mailbox.page.getByText('Optimark AI').first()).toBeVisible(); // nama pengirim
    await expect(mailbox.page.getByText(new RegExp(VERIFY_SUBJECT, 'i')).first()).toBeVisible(); // subjek
    expect(body, `Link verifikasi tidak ada di email:\n${body.slice(0, 400)}`).toContain('/verify-email?token=');
  });

  test('REG-04 login sebelum verifikasi ditolak', async ({ registerPage, newAccount }) => {
    // Akun yang baru didaftarkan tapi belum verifikasi email tidak bisa login.
    test.skip(newAccount.verified, "Akun sudah terverifikasi oleh test lain; skenario 'belum verifikasi' tidak bisa diulang");
    if (!newAccount.registered) await newAccount.register(registerPage);
    await registerPage.openLogin();
    await registerPage.submit(newAccount.user.email, newAccount.user.password);
    await expect(registerPage.page.getByText(rx('verify your email'))).toBeVisible();
    await registerPage.expectNotLoggedIn();
  });

  test('REG-05 verifikasi email otomatis login', async ({ anon, mailbox, newAccount, registerPage }) => {
    // Link verifikasi dari email dibuka di tab baru + isi password -> akun aktif dan otomatis login.
    // Setelah verifikasi, aplikasi langsung membuka /onboarding (pengguna baru belum mengisi profil bisnis).
    if (!newAccount.registered) await newAccount.register(registerPage);
    test.skip(newAccount.verified, 'Akun sudah diverifikasi oleh test lain pada run ini');
    const tab = await newAccount.verify(new VerifyEmailPage(anon), mailbox); // buka link di tab baru + isi password
    await expect(tab.page).toHaveURL(/\/onboarding/); // ASSERT: otomatis login
    await expect(tab.page.getByText(rx('complete your business profile'))).toBeVisible();
  });

  test('REG-06 login akun baru isi onboarding sampai dashboard', async ({ anon, mailbox, newAccount, registerPage }) => {
    // Akun baru login manual -> diarahkan ke Onboarding -> isi profil bisnis lengkap -> masuk Dashboard.
    // Masuk Dashboard = akun siap dipakai, jadi test dinyatakan PASS. Datanya dicatat ke
    // test-data/akun-registrasi.csv untuk ditempel ke Google Sheet.
    await newAccount.ensureVerified(anon, mailbox);
    await newAccount.ensureDashboard(anon, registerPage); // login -> onboarding -> Finish -> /dashboard
    await expect(anon.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible();
    await expect(anon.getByText(newAccount.user.email).first()).toBeVisible();
  });

  test('REG-07 email sudah terdaftar', async ({ registerPage, verifiedUser }) => {
    // Email akun dummy yang SUDAH terdaftar dan terverifikasi (dibuat test ini sendiri, bukan akun QA di .env)
    // didaftarkan lagi dengan nama lain -> 'User with this email already exists'.
    await registerPage.open();
    await registerPage.submitForm('Agus Setiawan', verifiedUser.email, VALID_PASSWORD);
    const done = registerPage.page.getByText(rx('already exists')).or(registerPage.page.getByText(rx('Too many attempts')));
    await expect(done.first()).toBeVisible({ timeout: 30_000 });
    test.skip((await registerPage.page.getByText(rx('Too many attempts')).count()) > 0, 'Kena rate limit server staging, ulangi ~15 menit lagi');
    await registerPage.expectStillOnForm();
  });

  test('REG-08 ikon mata password dan konfirmasi', async ({ registerPage }) => {
    // Ikon mata di kolom Password dan Confirm Password menampilkan / menyembunyikan isinya.
    await registerPage.open();
    await registerPage.passwordField.fill(VALID_PASSWORD);
    await registerPage.confirmPassword.fill(VALID_PASSWORD);
    const toggles = registerPage.page.getByRole('button', { name: rx('Show password') });
    await expect(toggles).toHaveCount(2);
    await expect(registerPage.passwordField).toHaveAttribute('type', 'password');
    await toggles.first().click(); // tampilkan password
    await expect(registerPage.passwordField).toHaveAttribute('type', 'text');
    await registerPage.page.getByRole('button', { name: rx('Hide password') }).first().click(); // sembunyikan lagi
    await expect(registerPage.passwordField).toHaveAttribute('type', 'password');
  });

  test('REG-09 tautan Sign In ke halaman login', async ({ registerPage }) => {
    // Tautan 'Sign In' di bawah form membuka halaman Login.
    await registerPage.open();
    await registerPage.page.getByRole('link', { name: 'Sign In' }).click();
    await registerPage.expectUrlContains('/login');
    await registerPage.expectLoginPage();
  });

  test('REG-10 aturan password tampil', async ({ registerPage }) => {
    // Daftar aturan password (8-15 karakter, angka, huruf besar/kecil, simbol) tampil saat password diisi.
    await registerPage.open();
    await registerPage.passwordField.fill('a');
    for (const aturan of ['8-15 Characters', 'at least 1 number', 'at least 1 uppercase letter', 'at least 1 lowercase letter', 'at least 1 symbol']) {
      await expect(registerPage.page.getByText(rx(aturan))).toBeVisible();
    }
  });

  // =====================================================================================
  // B. REGISTER - NEGATIF (harus ditolak)
  // =====================================================================================
  test('REG-11 form kosong', async ({ registerPage }) => {
    // Klik Create account tanpa mengisi apa pun -> ditolak, tetap di form (kolom wajib ditandai browser).
    await registerPage.open();
    await registerPage.createButton.click();
    await registerPage.expectStillOnForm();
    expect(await registerPage.fieldIsInvalid(registerPage.fullName)).toBe(true);
  });

  test('REG-12 nama kosong', async ({ registerPage }) => {
    // Semua terisi kecuali Full Name -> ditolak.
    await registerPage.open();
    await registerPage.submitForm('', VALID_EMAIL, VALID_PASSWORD);
    await registerPage.expectStillOnForm();
    expect(await registerPage.fieldIsInvalid(registerPage.fullName)).toBe(true);
  });

  test('REG-13 email kosong', async ({ registerPage }) => {
    // Semua terisi kecuali Email -> ditolak.
    await registerPage.open();
    await registerPage.submitForm('Calon User', '', VALID_PASSWORD);
    await registerPage.expectStillOnForm();
    expect(await registerPage.fieldIsInvalid(registerPage.emailField)).toBe(true);
  });

  test('REG-14 format email salah', async ({ registerPage }) => {
    // Email tanpa '@' -> ditolak validasi format email.
    await registerPage.open();
    await registerPage.submitForm('Calon User', 'bukanemail', VALID_PASSWORD);
    await registerPage.expectStillOnForm();
    expect(await registerPage.fieldIsInvalid(registerPage.emailField)).toBe(true);
  });

  test('REG-15 password kurang dari 8 karakter', async ({ registerPage }) => {
    // Password 'Ab#1xyz' (7 karakter) -> pesan minimal 8 karakter.
    await registerPage.open();
    await registerPage.submitForm('Calon User', VALID_EMAIL, 'Ab#1xyz');
    await expect(registerPage.page.getByText(rx('at least 8 characters'))).toBeVisible();
    await registerPage.expectStillOnForm();
  });

  test('REG-16 password lebih dari 15 karakter', async ({ registerPage }) => {
    // Password 16 karakter -> ditolak (batas maksimal 15).
    await registerPage.open();
    await registerPage.submitForm('Calon User', VALID_EMAIL, 'Optimark#2026abcd');
    await expect(registerPage.page.getByText(rx('at most 15 characters'))).toBeVisible();
    await registerPage.expectStillOnForm();
  });

  test('REG-17 password tanpa angka', async ({ registerPage }) => {
    // Password tanpa angka -> pesan 'at least 1 number'.
    await registerPage.open();
    await registerPage.submitForm('Calon User', VALID_EMAIL, 'Optimark#abc');
    await expect(registerPage.page.getByText(rx('Password must contain at least 1 number'))).toBeVisible();
    await registerPage.expectStillOnForm();
  });

  test('REG-18 password tanpa huruf besar', async ({ registerPage }) => {
    // Password tanpa huruf besar -> pesan 'at least 1 uppercase letter'.
    await registerPage.open();
    await registerPage.submitForm('Calon User', VALID_EMAIL, 'optimark#2026');
    await expect(registerPage.page.getByText(rx('Password must contain at least 1 uppercase'))).toBeVisible();
    await registerPage.expectStillOnForm();
  });

  test('REG-19 password tanpa huruf kecil', async ({ registerPage }) => {
    // Password tanpa huruf kecil -> pesan 'at least 1 lowercase letter'.
    await registerPage.open();
    await registerPage.submitForm('Calon User', VALID_EMAIL, 'OPTIMARK#2026');
    await expect(registerPage.page.getByText(rx('Password must contain at least 1 lowercase'))).toBeVisible();
    await registerPage.expectStillOnForm();
  });

  test('REG-20 password tanpa simbol', async ({ registerPage }) => {
    // Password tanpa simbol -> pesan 'at least 1 symbol'.
    await registerPage.open();
    await registerPage.submitForm('Calon User', VALID_EMAIL, 'Optimark2026');
    await expect(registerPage.page.getByText(rx('Password must contain at least 1 symbol'))).toBeVisible();
    await registerPage.expectStillOnForm();
  });

  test('REG-21 konfirmasi password tidak sama', async ({ registerPage }) => {
    // Confirm Password berbeda dari Password -> 'Passwords do not match.'.
    await registerPage.open();
    await registerPage.submitForm('Calon User', VALID_EMAIL, VALID_PASSWORD, 'Beda#2026xyz');
    await expect(registerPage.page.getByText(rx('Passwords do not match'))).toBeVisible();
    await registerPage.expectStillOnForm();
  });

  test('REG-22 konfirmasi password kosong', async ({ registerPage }) => {
    // Confirm Password dikosongkan -> ditolak.
    await registerPage.open();
    await registerPage.fillForm('Calon User', VALID_EMAIL, VALID_PASSWORD, '');
    await registerPage.createButton.click();
    await registerPage.expectStillOnForm();
    expect(await registerPage.fieldIsInvalid(registerPage.confirmPassword)).toBe(true);
  });

  test('REG-23 link verifikasi palsu', async ({ anon }) => {
    // Link verifikasi dengan token asal-asalan -> setelah password dikirim muncul 'Verification failed'.
    const tab = await new VerifyEmailPage(anon).openLink(`${env.baseUrl}/verify-email?token=tokenpalsu123`);
    await tab.submitPassword(VALID_PASSWORD);
    await expect(tab.page.getByText(rx('Verification failed')).first()).toBeVisible();
    await expect(tab.page.getByText(rx('invalid or has expired'))).toBeVisible();
  });

  test(
    'REG-24 layar cek email tidak menampilkan kunci mentah',
    async ({ registerPage, newAccount }) => {
      // Layar setelah daftar harus berisi kalimat utuh, bukan kunci terjemahan seperti 'verify.checkEmailTitle'.
      if (!newAccount.registered) await newAccount.register(registerPage);
      const teks = newAccount.checkEmailText;
      expect(/verify\.\w+/.test(teks), `Layar cek-email menampilkan kunci mentah: ${JSON.stringify(teks)}`).toBe(false);
    },
  );
});
