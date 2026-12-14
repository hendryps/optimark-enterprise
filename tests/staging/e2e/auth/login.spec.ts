/**
 * Test LOGIN dengan email + password (positif + negatif).
 * Login dengan akun Google belum dites di sini (ditunda).
 *
 * Cara membaca file ini (untuk QA baru):
 *   - Satu `test(...)` = satu skenario. Komentar di baris pertamanya menjelaskan apa yang dites.
 *   - Setiap test punya tiga bagian: ARRANGE (siapkan/buka halaman), ACT (lakukan aksi),
 *     ASSERT (cek hasilnya dengan `expect`).
 *   - `auth` = halaman Login yang belum login, `account` = email + password dari .env (lihat src/fixtures/).
 *   - Locator dan langkah panjang disembunyikan di src/pages/auth-page.ts supaya test tetap pendek.
 *   - ID di judul test dibuat sendiri, nomornya berurutan sesuai urutan test di file ini.
 *
 * Menjalankan:
 *   npm run test:staging:e2e -- tests/staging/e2e/auth/login.spec.ts                  # semua
 *   npm run test:staging:e2e -- tests/staging/e2e/auth/login.spec.ts -g "LOGIN-02"   # satu test berdasarkan ID
 * Hasil: npm run report:staging:e2e (reports/staging-e2e/html/index.html) (berisi pesan error, screenshot, video, dan trace untuk test yang gagal).
 *
 * CATATAN: beberapa test sengaja memasukkan password salah ke akun QA. Kalau server staging
 * membatasi percobaan (rate limit), jalankan lagi beberapa menit kemudian.
 */
import { expect, test } from '../../../../src/fixtures';
import { rx } from '../../../../src/utils/text';

// Pesan yang ditampilkan aplikasi (versi Inggris; rx() juga menerima versi Indonesia)
const MSG_EMAIL_REQUIRED = rx('Email or username is required', 'Email atau username wajib diisi');
const MSG_PASSWORD_REQUIRED = rx('Password is required', 'Kata sandi wajib diisi');
const MSG_INVALID_LOGIN = rx('Invalid email or password', 'Email atau kata sandi salah');
const MSG_INVALID_EMAIL = rx('valid email address', 'alamat email yang valid');

/** Tukar huruf besar <-> kecil, mis. "Abc1" -> "aBC1". */
const swapCase = (text: string) =>
  [...text].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('');

// =====================================================================================
// A. LOGIN EMAIL + PASSWORD  -  POSITIF (harus berhasil)
// =====================================================================================
test.describe('Login email + password: positif', () => {
  test('LOGIN-01 tampilan form login', async ({ auth }) => {
    // Form login menampilkan kolom Email, Password (kosong), tombol Sign In, dan tautan Forgot password.
    await auth.openLogin();
    await auth.expectLoginPage();
    for (const field of [auth.email, auth.password]) {
      await expect(field).toBeVisible();
      await expect(field).toBeEmpty();
    }
    await expect(auth.signInButton).toBeEnabled();
    await expect(auth.forgotPasswordLink).toBeVisible();
  });

  test('LOGIN-02 login berhasil', async ({ auth, account }) => {
    // Email + password benar -> masuk ke Dashboard.
    await auth.openLogin(); // ARRANGE: buka /login
    await auth.login(account.email, account.password); // ACT: isi form + klik Sign In
    await auth.expectUrlContains('/dashboard'); // ASSERT: pindah ke dashboard
    await expect(auth.page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible();
    await expect(auth.page.getByText(account.email).first()).toBeVisible(); // email akun tampil di sidebar
  });

  test('LOGIN-03 login dengan tombol Enter', async ({ auth, account }) => {
    // Menekan Enter di kolom Password sama dengan klik Sign In.
    await auth.openLogin();
    await auth.email.fill(account.email);
    await auth.password.fill(account.password);
    await auth.password.press('Enter'); // ACT: Enter, bukan klik tombol
    await auth.expectUrlContains('/dashboard');
  });

  test('LOGIN-04 password disembunyikan dan bisa ditampilkan', async ({ auth }) => {
    // Password tampil sebagai titik-titik; ikon mata menampilkan/menyembunyikannya.
    await auth.openLogin();
    await auth.password.fill('RahasiaKu123');
    await expect(auth.password).toHaveAttribute('type', 'password'); // tersembunyi
    await auth.showPasswordButton.click();
    await expect(auth.password).toHaveAttribute('type', 'text'); // terlihat
    await expect(auth.password).toHaveValue('RahasiaKu123');
    await auth.showPasswordButton.click();
    await expect(auth.password).toHaveAttribute('type', 'password'); // tersembunyi lagi
  });

  test('LOGIN-05 sesi tetap aktif setelah reload', async ({ auth, account }) => {
    // Setelah login lalu refresh halaman, pengguna tetap login (tidak dilempar ke /login).
    await auth.openLogin();
    await auth.login(account.email, account.password);
    await auth.page.reload();
    await auth.expectUrlContains('/dashboard');
    await expect(auth.page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible();
  });

  test('LOGIN-06 tautan lupa password', async ({ auth }) => {
    // Tautan 'Forgot password?' membuka halaman /forgot-password.
    await auth.openLogin();
    await auth.forgotPasswordLink.click();
    await auth.expectUrlContains('/forgot-password');
  });
});

// =====================================================================================
// B. LOGIN EMAIL + PASSWORD  -  NEGATIF (harus ditolak)
// =====================================================================================
test.describe('Login email + password: negatif', () => {
  test('LOGIN-07 form kosong', async ({ auth }) => {
    // Klik Sign In tanpa mengisi apa pun -> dua pesan 'wajib diisi', tidak login.
    await auth.openLogin();
    await auth.submit(); // email & password dibiarkan kosong
    await expect(auth.page.getByText(MSG_EMAIL_REQUIRED)).toBeVisible();
    await expect(auth.page.getByText(MSG_PASSWORD_REQUIRED)).toBeVisible();
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-08 password kosong', async ({ auth, account }) => {
    // Hanya email terisi -> pesan 'Password is required'.
    await auth.openLogin();
    await auth.submit(account.email);
    await expect(auth.page.getByText(MSG_PASSWORD_REQUIRED)).toBeVisible();
    await expect(auth.page.getByText(MSG_EMAIL_REQUIRED)).toHaveCount(0); // email sudah terisi, tidak ada error
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-09 email kosong dan password terisi', async ({ auth }) => {
    // Hanya password terisi -> pesan 'Email or username is required'.
    await auth.openLogin();
    await auth.submit('', 'Abc12345!');
    await expect(auth.page.getByText(MSG_EMAIL_REQUIRED)).toBeVisible();
    await expect(auth.page.getByText(MSG_PASSWORD_REQUIRED)).toHaveCount(0);
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-10 password salah', async ({ auth, account }) => {
    // Email benar tapi password salah -> 'Invalid email or password', tetap di /login.
    await auth.openLogin();
    await auth.submit(account.email, 'PasswordSalah!999');
    await auth.expectRejected(MSG_INVALID_LOGIN);
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-11 email tidak terdaftar', async ({ auth }) => {
    // Email yang tidak ada di sistem -> pesan sama dengan password salah.
    // Pesan sengaja dibuat sama supaya orang luar tidak bisa menebak email mana yang terdaftar.
    await auth.openLogin();
    await auth.submit('wahyu.nugroho.tidakada@mailsac.com', 'Abc12345!');
    await auth.expectRejected(MSG_INVALID_LOGIN);
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-12 format email tidak valid', async ({ auth }) => {
    // Teks bukan email (tanpa @) -> pesan 'Email must be a valid email address'.
    await auth.openLogin();
    await auth.submit('bukan-email', 'Abc12345!');
    await auth.expectRejected(MSG_INVALID_EMAIL);
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-13 password beda huruf besar kecil', async ({ auth, account }) => {
    // Password bersifat case-sensitive: huruf besar/kecil ditukar harus ditolak.
    const swapped = swapCase(account.password);
    test.skip(swapped === account.password, 'Password tidak punya huruf, tidak bisa dites');
    await auth.openLogin();
    await auth.submit(account.email, swapped);
    await auth.expectRejected(MSG_INVALID_LOGIN);
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-14 SQL injection ditolak', async ({ auth }) => {
    // Input berbahaya (SQL injection) tidak membuat login berhasil dan tidak membuat error server.
    await auth.openLogin();
    await auth.submit("' OR '1'='1' --", "' OR '1'='1");
    await auth.expectRejected(); // ada pesan error biasa
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-15 email terlalu panjang', async ({ auth }) => {
    // Email 300 karakter ditolak dengan wajar (halaman tidak crash).
    await auth.openLogin();
    await auth.submit(`${'a'.repeat(290)}@mailsac.com`, 'Abc12345!');
    await auth.expectRejected(); // ada pesan error biasa
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-16 email hanya spasi', async ({ auth }) => {
    // Kolom email berisi spasi saja dianggap kosong / tidak valid -> tidak login.
    await auth.openLogin();
    await auth.submit('   ', 'Abc12345!');
    await expect(auth.page.getByText(MSG_EMAIL_REQUIRED).or(auth.errorBanner).first()).toBeVisible();
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-17 password hanya spasi', async ({ auth, account }) => {
    // Email benar tapi password berisi spasi saja -> ditolak, tidak login.
    await auth.openLogin();
    await auth.submit(account.email, '        ');
    await expect(auth.page.getByText(MSG_PASSWORD_REQUIRED).or(auth.errorBanner).first()).toBeVisible();
    await auth.expectNotLoggedIn();
  });

  test('LOGIN-18 login gagal lalu berhasil', async ({ auth, account }) => {
    // Setelah salah password, mengisi ulang dengan benar tetap bisa login (form tidak "terkunci").
    await auth.openLogin();
    await auth.submit(account.email, 'PasswordSalah!999');
    await auth.expectRejected(MSG_INVALID_LOGIN);
    await auth.login(account.email, account.password); // isi ulang dengan password yang benar -> masuk
    await auth.expectUrlContains('/dashboard');
  });

  test('LOGIN-19 halaman privat tetap terkunci setelah gagal', async ({ auth, account }) => {
    // Login gagal tidak memberi akses: membuka /dashboard langsung tetap dilempar ke /login.
    await auth.openLogin();
    await auth.submit(account.email, 'PasswordSalah!999');
    await auth.goto('/dashboard');
    await auth.expectUrlContains('/login');
  });
});
