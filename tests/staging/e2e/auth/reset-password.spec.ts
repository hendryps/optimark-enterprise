/**
 * Test LUPA PASSWORD / RESET PASSWORD (/forgot-password dan /reset-password) memakai inbox Mailsac.
 *
 * Cara membaca file ini (untuk QA baru):
 *   - Satu `test(...)` = satu skenario; komentar di baris pertamanya menjelaskan apa yang dites.
 *   - Tiap test: ARRANGE (buka halaman) -> ACT (isi form / klik) -> ASSERT (cek hasil dengan `expect`).
 *   - Locator + langkah panjang ada di src/pages/forgot-password-page.ts; baca email ada di src/utils/mailsac.ts.
 *   - ID di judul (RST-xx) dibuat sendiri. Nomor berurutan sesuai urutan test di file ini.
 *
 * Alur besar (urutan test di file ini mengikuti alur nyata pengguna):
 *   1. Minta link reset di /forgot-password  -> layar "Email Sent"
 *   2. Email reset masuk ke Mailsac           -> salin link /reset-password?token=...
 *   3. Buka link, isi password baru           -> kembali ke /login dengan pesan sukses
 *   4. Login dengan password BARU berhasil, password LAMA ditolak, link yang sama tidak bisa dipakai lagi.
 * Akun yang dipakai = akun dummy Mailsac (fixture `verifiedUser`), BUKAN akun QA utama, jadi password
 * akun utama aman. Akun dibuat otomatis kalau belum ada (daftar + verifikasi lewat email).
 *
 * Menjalankan:  npm run test:staging:e2e -- tests/staging/e2e/auth/reset-password.spec.ts
 */
import { env } from '../../../../src/config/env';
import { expect, test } from '../../../../src/fixtures';
import { NEW_PASSWORD, recordTestData } from '../../../../src/utils/mailsac';
import { RESET_SUBJECT } from '../../../../src/utils/new-account';
import { rx } from '../../../../src/utils/text';

const EMAIL_TIDAK_TERDAFTAR = 'tidak.pernah.daftar.qa.99@mailsac.com';
const LINK_EXPIRED = rx('Link Expired', 'link has expired');

test.describe('Lupa dan reset password', () => {
  // =====================================================================================
  // A. FORGOT PASSWORD (minta link reset)
  // =====================================================================================
  test('RST-01 tampilan form forgot password', async ({ forgotPage }) => {
    // Form Reset Password menampilkan kolom Email, tombol Send Email, dan tautan Back to sign in.
    await forgotPage.open();
    await forgotPage.expectForm();
    await expect(forgotPage.emailField).toBeEmpty();
    await expect(forgotPage.backToLogin).toBeVisible();
  });

  test('RST-02 kirim link reset ke email terdaftar', async ({ forgotPage, mailbox, newAccount, verifiedUser }) => {
    // Email terdaftar -> layar 'Email Sent' + hitung mundur 'Resend available in ...s'.
    await newAccount.ensureResetLink(forgotPage, mailbox, true); // isi email, klik Send Email, tunggu email masuk
    await forgotPage.expectEmailSent(); // ASSERT: layar 'Email Sent' tampil
  });

  test('RST-03 email reset masuk ke Mailsac', async ({ mailbox, newAccount, verifiedUser }) => {
    // Email reset dari Optimark ada di Mailsac: pengirim, subjek, link reset, dan peringatan 'expire in 10 minutes'.
    const body = await mailbox.waitForMail(newAccount.user.email, RESET_SUBJECT); // buka email terbaru
    await expect(mailbox.page.getByText('Optimark AI').first()).toBeVisible(); // pengirim
    await expect(mailbox.page.getByText(new RegExp(RESET_SUBJECT, 'i')).first()).toBeVisible(); // subjek
    expect(body, `Link reset tidak ada di email: ${body.slice(0, 400)}`).toContain('/reset-password?token=');
    expect(body, 'Email tidak menyebut masa berlaku link (10 menit)').toContain('10 minutes');
  });

  test('RST-04 halaman reset password tampil', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Link dari email membuka form 'New Password' dengan kolom Password, Confirm Password, dan tombol Save.
    const link = await newAccount.ensureResetLink(forgotPage, mailbox);
    await resetPage.openLink(link);
    await expect(resetPage.newPassword).toBeVisible();
    await expect(resetPage.confirmPassword).toBeVisible();
    await expect(resetPage.saveButton).toBeEnabled();
    await expect(resetPage.page.getByText(rx('Back to sign in'))).toBeVisible();
  });

  test('RST-05 email tidak terdaftar tetap tampil Email Sent', async ({ forgotPage }) => {
    // Email yang tidak terdaftar tetap melihat 'Email Sent' (supaya orang luar tidak bisa menebak email terdaftar).
    await forgotPage.open();
    await forgotPage.requestReset(EMAIL_TIDAK_TERDAFTAR);
    await forgotPage.expectEmailSent();
  });

  test('RST-06 tautan Back to sign in', async ({ forgotPage }) => {
    // Tautan 'Back to sign in' membuka halaman Login.
    await forgotPage.open();
    await forgotPage.backToLogin.click();
    await forgotPage.expectUrlContains('/login');
    await forgotPage.expectLoginPage();
  });

  test('RST-07 tombol kirim ulang saat link expired', async ({ resetPage }) => {
    // Link reset palsu/kadaluarsa -> setelah Save muncul 'Link Expired'; tombol 'Send New Request' membuka /forgot-password.
    await resetPage.openLink(`${env.baseUrl}/reset-password?token=tokenpalsu123`);
    await resetPage.save(NEW_PASSWORD);
    await expect(resetPage.page.getByText(LINK_EXPIRED).first()).toBeVisible();
    await resetPage.button('Send New Request').click();
    await resetPage.expectUrlContains('/forgot-password');
  });

  // =====================================================================================
  // B. FORGOT PASSWORD - NEGATIF
  // =====================================================================================
  test('RST-08 forgot email kosong', async ({ forgotPage }) => {
    // Klik Send Email tanpa mengisi email -> ditolak, tetap di form.
    await forgotPage.open();
    await forgotPage.requestReset('');
    await forgotPage.expectForm();
    // kolom ditandai browser
    expect(await forgotPage.emailField.evaluate((el) => !(el as HTMLInputElement).validity.valid)).toBe(true);
  });

  test('RST-09 forgot format email salah', async ({ forgotPage }) => {
    // Teks bukan email (tanpa '@') -> ditolak, tidak berpindah ke layar 'Email Sent'.
    await forgotPage.open();
    await forgotPage.requestReset('bukanemail');
    await forgotPage.expectForm();
    await expect(forgotPage.page.getByText(rx('Email Sent'))).toHaveCount(0);
  });

  // =====================================================================================
  // C. RESET PASSWORD (form password baru) - NEGATIF
  //    Memakai link reset yang valid; validasi di bawah ditolak sebelum link terpakai.
  // =====================================================================================
  test('RST-10 reset konfirmasi tidak sama', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Confirm Password beda -> 'Passwords do not match.'; link belum terpakai.
    await resetPage.openLink(await newAccount.ensureResetLink(forgotPage, mailbox));
    await resetPage.save(NEW_PASSWORD, 'Beda#Optimark26');
    await expect(resetPage.page.getByText(rx('Passwords do not match'))).toBeVisible();
    await resetPage.expectUrlContains('/reset-password');
  });

  test('RST-11 reset password kurang dari 8 karakter', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Password 3 karakter -> 'Password must be at least 8 characters long'.
    await resetPage.openLink(await newAccount.ensureResetLink(forgotPage, mailbox));
    await resetPage.save('Ab#');
    await expect(resetPage.page.getByText(rx('at least 8 characters'))).toBeVisible();
    await resetPage.expectUrlContains('/reset-password');
  });

  test('RST-12 reset password lebih dari 15 karakter', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Password 16 karakter -> 'Password must be at most 15 characters long'.
    await resetPage.openLink(await newAccount.ensureResetLink(forgotPage, mailbox));
    await resetPage.save('Optimark#2026abcd');
    await expect(resetPage.page.getByText(rx('at most 15 characters'))).toBeVisible();
    await resetPage.expectUrlContains('/reset-password');
  });

  test('RST-13 reset password tanpa angka', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Password tanpa angka -> 'Password must contain at least 1 number'.
    await resetPage.openLink(await newAccount.ensureResetLink(forgotPage, mailbox));
    await resetPage.save('Optimark#abc');
    await expect(resetPage.page.getByText(rx('Password must contain at least 1 number'))).toBeVisible();
    await resetPage.expectUrlContains('/reset-password');
  });

  test('RST-14 reset password kosong', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Klik Save tanpa mengisi password -> ditolak, tetap di form.
    await resetPage.openLink(await newAccount.ensureResetLink(forgotPage, mailbox));
    await resetPage.save('');
    await resetPage.expectUrlContains('/reset-password');
    expect(await resetPage.newPassword.evaluate((el) => !(el as HTMLInputElement).validity.valid)).toBe(true);
  });

  // --- Berhasil mengganti password (dijalankan SETELAH validasi negatif di atas, karena link-nya sekali pakai) ---
  test('RST-15 reset password berhasil', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Password baru valid -> kembali ke /login dengan pesan 'Password has been reset successfully'.
    test.skip(newAccount.passwordChanged, 'Password sudah diganti oleh test lain pada run ini');
    await newAccount.ensurePasswordReset(forgotPage, resetPage, mailbox); // buka link, isi password baru, Save
    await expect(resetPage.page.getByText(rx('reset successfully'))).toBeVisible();
    await resetPage.expectUrlContains('/login');
  });

  test('RST-16 login password baru sampai dashboard', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Setelah reset, login dengan password BARU berhasil; kalau belum onboarding, isi lengkap sampai Dashboard.
    // Masuk Dashboard = test PASS. Datanya (dengan password BARU) dicatat ke test-data/akun-registrasi.csv.
    await newAccount.ensurePasswordReset(forgotPage, resetPage, mailbox);
    await newAccount.ensureDashboard(resetPage.page, resetPage); // login -> (onboarding) -> /dashboard
    await expect(resetPage.page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible();
    expect(newAccount.user.password).toBe(NEW_PASSWORD);
    recordTestData('RST-16', newAccount.user, 'Password diganti lewat Forgot Password; login password baru -> Dashboard (siap dipakai)');
  });

  // =====================================================================================
  // D. SETELAH PASSWORD BERHASIL DIGANTI - NEGATIF
  // =====================================================================================
  test('RST-17 password lama tidak bisa login', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Setelah reset, password LAMA ditolak ('Invalid email or password').
    await newAccount.ensurePasswordReset(forgotPage, resetPage, mailbox);
    await resetPage.openLogin();
    await resetPage.submit(newAccount.user.email, newAccount.oldPassword);
    await expect(resetPage.errorBanner).toContainText(rx('Invalid email or password'));
    await resetPage.expectNotLoggedIn();
  });

  test('RST-18 link reset tidak bisa dipakai dua kali', async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
    // Link reset yang sudah dipakai -> mencoba Save lagi menghasilkan layar 'Link Expired'.
    await newAccount.ensurePasswordReset(forgotPage, resetPage, mailbox);
    await resetPage.openLink(newAccount.usedLink); // link yang SUDAH terpakai dibuka lagi
    await resetPage.save('Lain#Optimark27'); // coba pasang password lain
    await expect(resetPage.page.getByText(LINK_EXPIRED).first()).toBeVisible();
  });

  test('RST-19 link reset palsu', async ({ resetPage }) => {
    // Token asal-asalan -> setelah Save muncul 'Link Expired' dan password tidak berubah.
    await resetPage.openLink(`${env.baseUrl}/reset-password?token=tokenpalsu123`);
    await resetPage.save(NEW_PASSWORD);
    await expect(resetPage.page.getByText(LINK_EXPIRED).first()).toBeVisible();
    await expect(resetPage.newPassword).toHaveCount(0);
  });

  test(
    'RST-20 password baru tidak boleh sama dengan lama',
    async ({ forgotPage, resetPage, mailbox, newAccount, verifiedUser }) => {
      // Halaman bertuliskan "Make sure it's different from your previous password", jadi password yang sama harus ditolak.
      await newAccount.ensurePasswordReset(forgotPage, resetPage, mailbox);
      const link = await newAccount.ensureResetLink(forgotPage, mailbox, true); // link baru
      await resetPage.openLink(link);
      await resetPage.save(newAccount.user.password); // password SAMA dengan yang sekarang
      newAccount.markResetUsed(); // link ini dianggap terpakai (apa pun hasilnya) supaya test lain meminta link baru
      await expect(resetPage.page).not.toHaveURL(/\/login\?reset=success/);
    },
  );
});
