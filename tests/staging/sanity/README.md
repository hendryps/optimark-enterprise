# Sanity Test — Optimark & PBO (STAGING + panduan lengkap)

> Versi prod: [`tests/prod/sanity/`](../../prod/sanity/README.md). README ini berlaku untuk keduanya.

Pengecekan cepat **sebelum dan sesudah deployment** untuk dua aplikasi:

- **Optimark**: aplikasi client
- **PBO**: back office, login lewat SSO

Test case diambil dari Google Sheet **"Sanity Test — Optimark & PBO"**. Setiap test memakai **ID dan judul
yang sama** dengan sheet (mis. `SAN-012`, `PBO-031`), jadi hasil run bisa langsung disalin ke kolom
*Status Before / Status After*.

---

## Mulai cepat

```bash
# 1. Isi akun di file env (sekali saja)
#    staging -> .env        (sudah ada)
#    prod    -> .env.prod   (salin dari .env.prod.example)

# 2. Jalankan
npm run test:staging:sanity  # staging
npm run test:prod:sanity     # prod

# 3. Lihat laporan
npm run report:staging:sanity
npm run report:prod:sanity
```

---

## Dua lingkungan

| | Staging | Prod |
|---|---|---|
| Optimark | https://staging-app.optimark.ai | https://app.optimark.ai |
| PBO | https://staging-pbo.optimark.ai | https://pbo.optimark.ai |
| Folder test | `tests/staging/sanity/` | `tests/prod/sanity/` |
| File env | `.env` | `.env.prod` |
| Jumlah test case | 143 (semua) | 81 (hanya yang aman, [lihat bedanya](../../prod/sanity/README.md#beda-dengan-sanity-staging)) |
| Laporan | `reports/staging-sanity/html/` | `reports/prod-sanity/html/` |
| Sesi login | `auth/` | `auth/prod/` |

Lingkungan dipilih oleh script npm (variabel `TEST_ENV`), jadi tidak perlu mengubah apa pun di kode.

---

## Struktur folder

```
tests/staging/sanity/          <- folder ini (panduan lengkap untuk kedua lingkungan)
├── optimark/   SAN-001 … SAN-074   (74 test case)
└── pbo/        PBO-001 … PBO-069   (69 test case)

tests/prod/sanity/             <- versi prod (hanya test aman)
├── optimark/   43 test case
└── pbo/        38 test case
```

Kode pendukung **dipakai bersama** oleh staging dan prod:

| File | Isi |
|---|---|
| `playwright.sanity.config.ts` | Satu config untuk dua lingkungan |
| `src/config/env.ts` | Memilih lingkungan dan membaca `.env` / `.env.prod` |
| `src/pages/pbo-page.ts` | Page object PBO (page object Optimark ada di `src/pages/`) |
| `src/fixtures/pbo.ts` | Fixture `pbo`, `pboAnon`, `pboSecond`, `pboOptional` (di-import lewat `src/fixtures`) |
| `src/utils/sanity.ts` | Helper: `tc()`, dropdown, download, validasi wajib isi, dll. |

File di dalam `optimark/` dan `pbo/` dikelompokkan per menu sesuai urutan sheet, mis. `01-auth`,
`02-menu-utama`, `04-finance`. Nama file di `tests/staging/sanity/` dan `tests/prod/sanity/` sama, jadi mudah dibandingkan.

---

## Semua perintah

| Perintah | Yang dijalankan |
|---|---|
| `npm run test:staging:sanity` | Staging, Optimark + PBO (test aman) |
| `npm run test:staging:sanity:optimark` | Staging, Optimark saja |
| `npm run test:staging:sanity:pbo` | Staging, PBO saja |
| `npm run test:staging:sanity:all` | Staging, **termasuk** test yang memakai token & mengubah data |
| `npm run test:prod:sanity` | Prod, Optimark + PBO |
| `npm run test:prod:sanity:optimark` | Prod, Optimark saja |
| `npm run test:prod:sanity:pbo` | Prod, PBO saja |
| `npm run report:staging:sanity` / `report:prod:sanity` | Buka laporan HTML |

**Filter tambahan** (bisa ditambahkan ke perintah mana pun di atas, setelah `--`):

```bash
npm run test:prod:sanity -- --grep @high    # hanya prioritas High (juga @medium / @low)
npm run test:prod:sanity -- --grep SAN-012  # satu test case
npm run test:prod:sanity -- --headed        # browser tampil (atau HEADLESS=false di file env)
```

---

## Isi file env

**Staging: `.env`**

```env
BASE_URL=https://staging-app.optimark.ai
USER_EMAIL=           # akun QA Optimark
USER_PASSWORD=
PBO_URL=https://staging-pbo.optimark.ai
PBO_EMAIL=            # akun Super Admin PBO (SSO)
PBO_PASSWORD=
PBO_B_EMAIL=          # opsional: staf PBO kedua, untuk persetujuan refund (PBO-050)
PBO_B_PASSWORD=
PBO_REFUND_CLIENT=    # opsional: nama client yang punya pembayaran lunas (PBO-049)
```

**Prod: `.env.prod`** (template: `.env.prod.example`)

```env
BASE_URL=https://app.optimark.ai
USER_EMAIL=
USER_PASSWORD=
PBO_URL=https://pbo.optimark.ai
PBO_EMAIL=
PBO_PASSWORD=
```

- `.env.prod` dibaca **sendiri** (tanpa `.env`), jadi akun staging tidak pernah terpakai di prod.
- Kalau akun kosong, test yang membutuhkannya **di-skip** (bukan gagal), dengan pesan yang menyebut file env-nya.
- Password yang memuat `#` wajib diberi tanda kutip: `USER_PASSWORD="Abc12##"`.

---

## Aturan penting untuk prod

1. **Test yang mengubah data atau memakai token tidak pernah jalan di prod.** Folder `tests/prod/sanity/` tidak berisi test
   semacam itu, dan config tetap membuang tag `@destructive` / `@tokens` walaupun `INCLUDE=all` dipakai.
2. **Test E2E (`npm run test:staging:e2e`) dan cek UI (`npm run test:staging:ui`) menolak jalan ke prod.** Keduanya membuat dan menghapus
   data, jadi hanya untuk staging.
3. **Optimark prod dilindungi Cloudflare.** Jalankan `npm run prod:chrome` dulu, centang "Verify you are human"
   di jendela Chrome yang terbuka, lalu jalankan test prod (lihat bagian *Khusus PROD* di [README utama](../../README.md)).

---

## Tag pada test

| Tag | Arti |
|---|---|
| `@high` `@medium` `@low` | Prioritas dari sheet |
| `@tokens` | Memakai token AI sungguhan (staging saja, ikut lewat `test:staging:sanity:all`) |
| `@destructive` | Membuat / mengubah / menghapus data (staging saja, ikut lewat `test:staging:sanity:all`) |
| `@bug` | Bug yang sudah diketahui: test **diharapkan gagal**. Kalau tiba-tiba lolos, bug-nya sudah diperbaiki |

Data uji di staging selalu bernama `QA Sanity <timestamp>`. Pengaturan global PBO (cutoff legacy, diskon global,
batas pembelian, assumptions) dikembalikan ke nilai awal setelah test.

---

## Catatan per test case

**Bug yang sudah diketahui (staging, ditandai `@bug`).** Di prod tanda ini tidak dipakai, jadi kalau bug yang
sama ada di prod, test langsung gagal.

| ID | Bug |
|---|---|
| SAN-045 | Tab **Site Audit** di halaman SEO crash (`TypeError: w.map is not a function`) |
| SAN-065 | Halaman **/billing/top-up** crash (Application error) |
| SAN-067 | **Choose plan** nonaktif dan **View plans** tidak membuka daftar paket (lihat BILL-03) |

**Sebagian manual.** Otomasi berhenti di redirect/popup, langkah manualnya dicatat di laporan.

| ID | Bagian manual |
|---|---|
| SAN-003 | Memilih akun Google |
| SAN-069, SAN-070 | Login OAuth Facebook / TikTok |
| SAN-053 | Mengecek post muncul di akun sosmed (staging) |

**Butuh data dari test lain.** Kalau datanya belum ada, test di-skip.

| ID | Butuh |
|---|---|
| SAN-026 | Riwayat chat AI Assistant (dari SAN-024) |
| SAN-057 | Minimal 1 campaign (dari SAN-055) |
| PBO-021 … 026, 028 | Client uji dari PBO-018 (staging, berjalan berurutan) |
| PBO-039, 040 | Paket uji dari PBO-038 (staging, berjalan berurutan) |
| PBO-053 | Aksi dari PBO-025 dan PBO-049 (staging) |

**Berbeda dengan sheet.** Expected result di sheet perlu diperbarui:

| ID | Perbedaan |
|---|---|
| SAN-028 | Kategori Image Generator sekarang: All, Promo Poster, Instagram Feed, Instagram Story, Ad Banner, Product Photography |
| SAN-058 | Tombol My Website sekarang "Generate (60 tokens)", bukan "Generate website" |

---

## Menambah atau mengubah test case

- **Tampilan berubah di kedua lingkungan:** perbaiki locator di page object (`src/pages/`) atau helper, tidak
  perlu mengubah dua file test.
- **Langkah atau expected result berubah:** ubah file di `tests/staging/sanity/`, lalu terapkan perubahan yang sama ke file
  dengan nama sama di `tests/prod/sanity/`, kecuali test-nya mengubah data.
- **Hanya prod yang berbeda:** ubah file di `tests/prod/sanity/` saja.
- **Test baru yang mengubah data atau memakai token:** beri `tc('High', { destructive: true })` atau
  `{ tokens: true }`, dan taruh di `tests/staging/sanity/` saja.
- **Menambah tanda `bug` di staging:** cek apakah bug yang sama ada di prod. Kalau ada, beri tanda yang sama di file prod.
- Header tiap file di `tests/prod/sanity/` mencantumkan ID yang sengaja tidak dijalankan di prod.
  Daftar lengkap + alasannya, dan test yang isinya berbeda antara staging dan prod:
  [tests/prod/sanity/README.md](../../prod/sanity/README.md#beda-dengan-sanity-staging).
