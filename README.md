# Optimark E2E — Playwright + TypeScript

Test otomatis untuk aplikasi **Optimark** (dan back office **PBO**).
Setiap test punya **ID unik di judulnya** (mis. `DASH-10`, `IMG-01`) supaya mudah dicari dan dicocokkan dengan Google Sheet.

---

## 0. Mulai di sini (QA baru)

1. **Setup sekali** (bagian 2 di bawah): `npm install`, lalu isi akun di `.env`.
2. **Lihat semua perintah**: ketik `npm run bantuan` di terminal. Keluar daftar perintah + penjelasannya.
3. **Jalankan test pertama** (aman, tidak pakai token, tidak ubah data):
   ```bash
   npm run test:staging:e2e -- tests/staging/e2e/dashboard
   ```
4. **Lihat hasilnya**: `npm run report:staging:e2e` (laporan HTML: error, screenshot, video).
5. **Baca satu file test**, misalnya `tests/staging/e2e/dashboard/dashboard.spec.ts`. Setiap file diawali komentar
   yang menjelaskan isinya. Lalu lihat page object-nya di `src/pages/dashboard-page.ts`.

### Pola nama: `<lingkungan>` lalu `<suite>`

Semua nama mengikuti pola yang sama, jadi cukup tahu **lingkungannya** (staging / prod) dan **suite-nya**:

| | Pola | Contoh |
|---|---|---|
| Folder test | `tests/<lingkungan>/<suite>/` | `tests/staging/e2e/` |
| Perintah test | `npm run test:<lingkungan>:<suite>` | `npm run test:staging:e2e` |
| Perintah laporan | `npm run report:<lingkungan>:<suite>` | `npm run report:staging:e2e` |
| Folder laporan | `reports/<lingkungan>-<suite>/` | `reports/staging-e2e/` |
| File config | `playwright.<lingkungan>.<suite>.config.ts` | `playwright.staging.e2e.config.ts` |

(Satu pengecualian: `playwright.sanity.config.ts` dipakai staging DAN prod; lingkungannya diatur oleh perintah npm.)

> Jangan jalankan `npx playwright test` langsung: perintah itu sengaja dihentikan (lihat `playwright.config.ts`)
> karena tidak jelas test mana dan lingkungan mana yang dijalankan. Selalu lewat `npm run ...`.

---

## 1. Pilih suite yang mau dijalankan

| Suite | Untuk apa | Staging | Prod | Panduan |
|---|---|---|---|---|
| **E2E** | Test lengkap per menu (positif & negatif) | `npm run test:staging:e2e` | – | [staging/e2e](tests/staging/e2e/README.md) |
| **Flow positif** | Semua fitur utama **jalan** (generate sampai jadi, CRUD, top-up) | `npm run test:staging:positive` | `npm run test:prod:positive:all` | [staging](tests/staging/positive/README.md) · [prod](tests/prod/positive/README.md) |
| **Sanity** | Checklist before/after deploy dari Google Sheet (Optimark + PBO) | `npm run test:staging:sanity` | `npm run test:prod:sanity` | [staging](tests/staging/sanity/README.md) · [prod](tests/prod/sanity/README.md) |
| **UI checking** | Tampilan vs desain, termasuk tablet & HP | `npm run test:staging:ui` | – | [ui-checking](tests/staging/ui-checking/README.md) |

Laporan HTML: ganti `test:` menjadi `report:`, mis. `npm run report:staging:sanity`.

### Menjalankan sebagian test (manual di terminal)

Semua yang ditulis **setelah `--`** diteruskan ke Playwright:

```bash
npm run test:staging:e2e -- --grep "DASH-10"             # satu test berdasarkan ID di judulnya
npm run test:staging:e2e -- tests/staging/e2e/dashboard  # satu menu / folder
npm run test:staging:sanity -- --grep @high              # hanya prioritas High
npm run test:staging:e2e -- --list                       # lihat daftar test tanpa menjalankannya
npm run test:staging:e2e -- --ui                         # mode UI interaktif (debugging)
npm run test:staging:e2e -- --headed                     # paksa browser tampil
npm run typecheck                                        # cek kesalahan TypeScript tanpa menjalankan test
```

### Membaca output terminal

```
  ✓  12 [chrome] › dashboard/dashboard.spec.ts:40:3 › DASH-01 akses dashboard (8.1s)    <- lolos
  ✘  13 [chrome] › dashboard/dashboard.spec.ts:55:3 › DASH-02 ... (10.2s)               <- gagal (atau bug diketahui)
  -  14 [chrome] › dashboard/dashboard.spec.ts:70:3 › DASH-03 ...                       <- dilewati (skip)
```

Ringkasan di akhir: `passed` / `failed` / `skipped`. Detail kegagalan (screenshot, video, trace) ada di laporan HTML.
Lokasi test flow positif tampil sebagai `src/positive/...` karena di situlah isi test-nya ditulis.

---

## 2. Setup (sekali saja)

Butuh **Node.js 20+** dan **Google Chrome**.

```bash
npm install
copy .env.example .env            # STAGING: isi USER_EMAIL / USER_PASSWORD
copy .env.prod.example .env.prod  # PROD (opsional): isi akun prod
```

> Password yang memuat `#` boleh ditulis apa adanya; lebih aman tetap diberi kutip: `USER_PASSWORD="Abc12##"`.
> File `.env` dan `.env.prod` tidak di-commit.

### Khusus PROD: lolos Cloudflare

`app.optimark.ai` memblokir browser otomatis, jadi test prod menumpang ke **Chrome asli** (diatur
`PROD_CHROME_CDP` di `.env.prod`). Kalau Chrome itu belum terbuka, test membukanya otomatis; centang
"Verify you are human" sekali kalau diminta, dan biarkan jendelanya terbuka. (`npm run prod:chrome` = buka manual.) Solusi permanen: minta DevOps
membuat pengecualian WAF lalu isi `PROD_EXTRA_HEADERS` (lihat `src/config/prod-access.ts`).

---

## 3. Struktur folder

Aturan utamanya: **`tests/` hanya berisi skenario test**, **`src/` berisi kode bersama** (locator, login, helper).
Test dibagi per **lingkungan**: semua yang ke prod di `tests/prod/`, semua yang ke staging di `tests/staging/`.
Setiap folder punya README sendiri (mulai dari [tests/README.md](tests/README.md)).

```
tests/                    SKENARIO TEST
├── prod/                 PROD (app.optimark.ai) · akun .env.prod
│   ├── positive/         flow positif (memanggil src/positive/)
│   └── sanity/           sanity (optimark/, pbo/)
└── staging/              STAGING (staging-app.optimark.ai) · akun .env
    ├── e2e/<menu>/       E2E per menu
    ├── positive/         flow positif (memanggil src/positive/)
    ├── sanity/           sanity (optimark/, pbo/)
    └── ui-checking/      tampilan vs desain

src/                      KODE BERSAMA (penjelasan per file: src/README.md)
├── config/               baca .env/.env.prod, global setup, akses prod (Cloudflare)
├── fixtures/             fixture: login, halaman siap pakai, kondisi akun, Mailsac, PBO
├── pages/                page object: locator & langkah per halaman
├── positive/             isi test flow positif (dipakai staging & prod)
├── ui-compare/           nilai desain + helper untuk UI checking
└── utils/                helper (teks 2 bahasa, meta(), Mailsac, file contoh, flow positif, sanity)

playwright.*.config.ts    satu config per lingkungan + suite (tabel di bawah)
scripts/                  bantuan.mjs (npm run bantuan), open-prod-chrome.mjs (npm run prod:chrome)
docs/                     daftar test case per fitur + pemetaan ID lama -> baru (docs/README.md)
test-data/                file uji (gambar, video); prod-assets/ untuk aset template (opsional)
reports/                  hasil run (laporan HTML, screenshot, video); tidak di-commit
```

| Config | Folder test | Akun |
|---|---|---|
| `playwright.staging.e2e.config.ts` | `tests/staging/e2e/` | `.env` |
| `playwright.staging.positive.config.ts` | `tests/staging/positive/` | `.env` |
| `playwright.staging.ui.config.ts` | `tests/staging/ui-checking/` | `.env` |
| `playwright.prod.positive.config.ts` | `tests/prod/positive/` | `.env.prod` |
| `playwright.sanity.config.ts` | `tests/staging/sanity/` atau `tests/prod/sanity/` | `.env` / `.env.prod` |
| `playwright.config.ts` | – (penjaga: menghentikan `npx playwright test` tanpa config) | – |

### Nama lama → baru (per 2026-12-14)

| Dulu | Sekarang |
|---|---|
| `npm test` | `npm run test:staging:e2e` (`npm test` sekarang menampilkan bantuan) |
| `npm run test:tokens` / `test:destructive` / `test:all` | `npm run test:staging:e2e:tokens` / `:destructive` / `:all` |
| `npm run test:ui` | `npm run test:staging:ui` |
| `npm run test:sanity:staging` / `test:sanity:prod` | `npm run test:staging:sanity` / `test:prod:sanity` |
| `npm run report` / `report:ui` / `report:sanity:staging` | `npm run report:staging:e2e` / `report:staging:ui` / `report:staging:sanity` |
| `npm run test:headless` | isi `HEADLESS=true` di `.env` |
| `tests/staging/ui-compare/` | `src/ui-compare/` |
| `src/fixtures/sanity` | `src/fixtures` (satu pintu masuk untuk semua test) |

---

## 4. Suite E2E (staging)

```bash
npm run test:staging:e2e              # run aman: tanpa test yang memakai token / mengubah data
npm run test:staging:e2e:tokens       # + test yang MEMAKAI TOKEN asli
npm run test:staging:e2e:destructive  # + test yang MENYIMPAN/MENGHAPUS data
npm run test:staging:e2e:all          # semuanya
```

Test berjalan **satu per satu** (akun QA dipakai bersama + rate limit server).

### Cara menulis test

Satu test = satu skenario, pola **ARRANGE → ACT → ASSERT**:

```ts
import { expect, meta, test } from '../../../../src/fixtures';   // dari tests/staging/e2e/<menu>/

test('BILL-04 View plans tersedia', async ({ billing }) => {
  await expect(billing.viewPlansButton).toBeVisible();   // fixture `billing` sudah login & membuka Billing
});

test('REG-02 registrasi Google', meta({ skip: 'Butuh akun Google baru' }), async () => {});      // dilewati
test('CAMP-10 bahasa status', meta({ bug: 'Label tercampur bahasa' }), async ({ campaign }) => {}); // bug diketahui
test('IMG-23 generate', meta({ tokens: true }), async ({ imageGen, funded }) => {});              // pakai token
test('MEDIA-12 upload', meta({ destructive: true }), async ({ mediaLibrary, files }) => {});      // ubah data
```

- **Locator & langkah panjang** ada di page object (`src/pages/`), jadi test tetap pendek.
- **Fixture kondisi akun** membuat test otomatis di-skip kalau syarat tidak terpenuhi:
  `funded`/`unfunded` (token), `connected`/`unconnected` (akun sosial), `withContent`/`noContent` (konten).
- `expect(...)` otomatis menunggu; tidak perlu `sleep`.

---

## 5. Arti hasil run

| Hasil | Arti |
|---|---|
| **passed** | Sesuai harapan |
| **skipped** | Tidak aman/bisa diotomasi, atau akun belum memenuhi syarat (alasan ada di laporan) |
| **expected failure** | Test bertanda `bug` yang memang gagal (bug sudah tercatat) |
| **failed** | Ada yang tidak sesuai: buka laporan HTML untuk error, screenshot, video, trace |

---

## 6. Variabel `.env` / `.env.prod`

| Variabel | Fungsi |
|---|---|
| `BASE_URL` | Alamat aplikasi Optimark |
| `USER_EMAIL` / `USER_PASSWORD` | Akun QA utama (wajib) |
| `USER_B_EMAIL/PASSWORD` | Akun kedua, test isolasi data (opsional) |
| `NEW_USER_EMAIL/PASSWORD` | Akun yang belum onboarding (opsional) |
| `PBO_URL` / `PBO_EMAIL` / `PBO_PASSWORD` | Akun PBO untuk sanity PBO |
| `HEADLESS` | `false` = browser tampil, `true` = tidak tampil |
| `SLOW_MO` | Jeda tiap aksi (ms); `0` = paling cepat |
| `DEFAULT_TIMEOUT_MS` / `GENERATE_TIMEOUT_MS` | Batas tunggu aksi biasa / proses AI |
| `PROD_CHROME_CDP` | (prod) alamat Chrome asli dari `npm run prod:chrome`, mis. `http://127.0.0.1:9222` |
| `PROD_EXTRA_HEADERS` | (prod) header pengecualian Cloudflare dari DevOps |

**Variabel opsional saat menjalankan** (ditulis di depan perintah, mis. `npx cross-env INCLUDE=all ...`):

| Variabel | Fungsi |
|---|---|
| `INCLUDE` | E2E / sanity staging / UI: `tokens`, `destructive`, atau `all` (sudah dipakai script `test:staging:e2e:tokens`, dll.) |
| `PROD_INCLUDE` | Flow positif prod: `tokens`, `destructive`, atau `all` (sudah dipakai script `test:prod:positive:*`) |
| `SKIP_PROD_PREFLIGHT` | `true` = lewati cek Cloudflare di awal run prod |
| `CF_MANUAL_TIMEOUT_SEC` | Batas tunggu centang Cloudflare manual (detik, default 180) |
| `PROD_CHROME_PORT` / `CHROME_PATH` | Port & lokasi Chrome untuk `npm run prod:chrome` (default 9222 / lokasi standar) |
| `STRICT_LANGUAGE` | UI checking: `true` = teks wajib Bahasa Indonesia seperti desain |
| `APP_LOCALE` | UI checking Brand Hub: bahasa aplikasi (`id` default, atau `en`) |
| `IG_REF_URL` | UI checking Image Generator: uji test terhadap artifact desain lokal (lihat README ui-checking) |

`TEST_ENV` (`staging`/`prod`) sudah diatur oleh setiap script npm.

---

## 7. Catatan penting

- **Mailsac** dipakai untuk membaca email verifikasi & reset password. Inbox-nya **publik**: jangan pakai data asli.
- **Akun dummy** untuk test register/reset dibuat otomatis (`auth/new-account.json`, direset di awal run).
- **Data uji** yang dibuat test diberi awalan `QA` dan dihapus lagi di akhir test bila memungkinkan.
