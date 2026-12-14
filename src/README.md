# Folder `src/` — kode bersama untuk semua test

Test di `tests/` hanya berisi skenario. Locator, langkah, login, dan helper ada di sini supaya
kalau tampilan aplikasi berubah cukup diperbaiki di satu tempat.

## `config/` — lingkungan & akses

| File | Isi |
|---|---|
| `env.ts` | Memilih lingkungan (`TEST_ENV`), membaca `.env` / `.env.prod`, daftar akun per peran, folder sesi `auth/` |
| `global-setup.ts` | Dijalankan sekali di awal run: reset akun dummy |
| `global-setup-prod.ts` | Setup prod: + preflight Cloudflare (centang otomatis/manual, simpan cookie) |
| `prod-access.ts` | Akses prod: header `PROD_EXTRA_HEADERS`, cookie Cloudflare, penanganan challenge di tiap tab |
| `prod-chrome.ts` | Mode Chrome asli (`PROD_CHROME_CDP`): test menumpang ke Chrome dari `npm run prod:chrome` |

## `fixtures/` — yang disiapkan otomatis untuk setiap test

| File | Isi |
|---|---|
| `index.ts` | **Satu-satunya pintu masuk** untuk semua test: `import { expect, meta, tc, test } from '.../src/fixtures'` |
| `sessions.ts` | Tab browser: `app` (sudah login), `anon` (tanpa login), `userB`, `newUser`; video & screenshot saat gagal |
| `pages.ts` | Halaman siap pakai: `dashboard`, `billing`, `imageGen`, `mediaLibrary`, `siteCleanup`, ... |
| `account-state.ts` | Skip otomatis sesuai kondisi akun: `funded`/`unfunded`, `connected`/`unconnected`, `withContent`/`noContent` |
| `auth.ts` | Mailsac (`mailbox`) dan akun dummy registrasi (`newAccount`) |
| `pbo.ts` | Tab PBO / back office: `pbo`, `pboAnon`, `pboSecond`, `pboOptional` (dipakai sanity PBO) |

## `pages/` — page object (satu file per halaman)

Locator dan langkah per halaman, mis. `dashboard-page.ts`, `image-generator-page.ts`, `pbo-page.ts`.
Dasar bersama: `base-page.ts` (navigasi, upload) dan `generator-page.ts` (Image & Video Generator).

## `positive/` — isi suite flow positif

Satu file per fitur (`01-dashboard.ts` … `10-billing.ts`), masing-masing mengekspor fungsi `xxxFlow()` yang
mendaftarkan test-nya. Dipanggil dari `tests/staging/positive/*.spec.ts` DAN `tests/prod/positive/*.spec.ts`,
jadi staging & prod selalu menjalankan test yang sama. Di laporan `list`, lokasi test tampil sebagai
`src/positive/...` karena di situlah kodenya.

## `ui-compare/` — nilai desain untuk UI checking

Bukan test. Isinya nilai "benar" dari Figma/artifact (`design-spec.ts`) dan helper pembanding tampilan
(`ui-helpers.ts`, `responsive-helpers.ts`), dipakai oleh `tests/staging/ui-checking/`. Lihat `ui-compare/README.md`.

## `utils/` — helper

| File | Isi |
|---|---|
| `text.ts` | Pencarian teks dua bahasa (`rx`, `rxExact`), ambil angka dari teks |
| `case-info.ts` | `meta()`: tanda `skip`, `bug`, `tokens`, `destructive` pada test |
| `mailsac.ts` | Baca email verifikasi/reset di Mailsac, catat akun uji ke `test-data/akun-registrasi.csv` |
| `new-account.ts` | Akun dummy untuk test register/reset password |
| `sample-files.ts` | File contoh di memori (PNG, PDF, gambar besar) untuk test upload |
| `sanity.ts` | Helper suite sanity: `tc()`, dropdown, download, validasi wajib isi |
| `positive-flows.ts` | Helper suite flow positif: prompt sesuai brand, template acak + aset, tunggu hasil generate |
