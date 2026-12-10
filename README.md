# Optimark E2E — Playwright + TypeScript

Test otomatis untuk aplikasi **Optimark** (dan back office **PBO**).
Setiap test punya **ID unik di judulnya** (mis. `DASH-10`, `IMG-01`) supaya mudah dicari dan dicocokkan dengan Google Sheet.

---

## 1. Pilih suite yang mau dijalankan

| Suite | Untuk apa | Lingkungan | Perintah | Panduan |
|---|---|---|---|---|
| **E2E** | Test lengkap per menu (positif & negatif) | staging | `npm test` | [staging/e2e](tests/staging/e2e/README.md) |
| **Flow positif** | Memastikan semua fitur utama **jalan** (generate sampai jadi, CRUD, top-up) | staging & prod | `npm run test:staging:positive` · `npm run test:prod:positive:all` | [staging](tests/staging/positive/README.md) · [prod](tests/prod/positive/README.md) |
| **Sanity** | Checklist before/after deploy dari Google Sheet (Optimark + PBO) | staging & prod | `npm run test:sanity:staging` · `npm run test:sanity:prod` | [staging](tests/staging/sanity/README.md) · [prod](tests/prod/sanity/README.md) |
| **UI checking** | Tampilan vs desain, termasuk tablet & HP | staging | `npm run test:ui` | [tests/staging/ui-checking/README.md](tests/staging/ui-checking/README.md) |

Laporan HTML: `npm run report` · `report:staging:positive` · `report:prod:positive` · `report:sanity:staging` · `report:sanity:prod` · `report:ui`

---

## 2. Setup (sekali saja)

Butuh **Node.js 20+** dan **Google Chrome**.

```bash
npm install
copy .env.example .env             # STAGING: isi USER_EMAIL / USER_PASSWORD
copy .env.prod.example .env.prod   # PROD (opsional): isi akun prod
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

Test dibagi per **lingkungan**: semua yang ke prod ada di `tests/prod/`, semua yang ke staging ada di `tests/staging/`.
Setiap folder punya README sendiri (mulai dari [tests/README.md](tests/README.md)).

```
tests/
├── prod/                 PROD (app.optimark.ai) · akun .env.prod
│   ├── positive/         flow positif
│   └── sanity/           sanity (optimark/, pbo/)
└── staging/              STAGING (staging-app.optimark.ai) · akun .env
    ├── e2e/<menu>/       E2E per menu
    ├── positive/         flow positif
    ├── sanity/           sanity (optimark/, pbo/)
    ├── ui-checking/      tampilan vs desain
    └── ui-compare/       data desain & helper UI (bukan test)

src/                      (penjelasan per file: src/README.md)
├── pages/                page object: locator & langkah per halaman
├── fixtures/             fixture: login, halaman siap pakai, kondisi akun, Mailsac
├── utils/                helper (teks 2 bahasa, meta(), Mailsac, file contoh, flow positif, sanity)
└── config/               baca .env/.env.prod, global setup, akses prod (Cloudflare)

scripts/open-prod-chrome.mjs   buka Chrome asli untuk test prod (npm run prod:chrome)
docs/                          daftar test case per fitur + pemetaan ID lama -> baru (docs/README.md)
test-data/                     file uji (gambar, video); prod-assets/ untuk aset template (opsional)
```

| Config | Folder test | Akun |
|---|---|---|
| `playwright.config.ts` | `tests/staging/e2e/` | `.env` |
| `playwright.positive.staging.config.ts` | `tests/staging/positive/` | `.env` |
| `playwright.prod.config.ts` | `tests/prod/positive/` | `.env.prod` |
| `playwright.sanity.config.ts` | `tests/staging/sanity/` atau `tests/prod/sanity/` | `.env` / `.env.prod` |
| `playwright.ui.config.ts` | `tests/staging/ui-checking/` | `.env` |

---

## 4. Suite E2E (staging)

```bash
npm test                         # run aman: tanpa test yang memakai token / mengubah data
npm run test:tokens              # + test yang MEMAKAI TOKEN asli
npm run test:destructive         # + test yang MENYIMPAN/MENGHAPUS data
npm run test:all                 # semuanya
npm run test:headless            # tanpa menampilkan browser

npx playwright test tests/staging/e2e/dashboard        # satu menu
npx playwright test -g "DASH-10"               # satu test berdasarkan ID
npx playwright test --ui                       # mode UI interaktif (debugging)
npm run typecheck                              # cek kesalahan TypeScript
```

Test berjalan **satu per satu** (akun QA dipakai bersama + rate limit server).

### Cara menulis test

Satu test = satu skenario, pola **ARRANGE → ACT → ASSERT**:

```ts
import { expect, meta, test } from '../../src/fixtures';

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
| `INCLUDE` | E2E / sanity staging / UI: `tokens`, `destructive`, atau `all` (sudah dipakai script `test:tokens`, dll.) |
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
