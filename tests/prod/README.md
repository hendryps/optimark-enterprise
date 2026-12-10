# Test PROD — Optimark (app.optimark.ai)

Folder ini khusus test yang ditembakkan ke **prod**: `https://app.optimark.ai`.

```
tests/prod/
└── sanity/     Sanity test migrasi server (SAN-001 … SAN-066)
```

Sumber test case: Google Sheet **"Optimark Digimart"**, tab **"Migrasi Server"**
(https://docs.google.com/spreadsheets/d/1pTqif6nPnj4JCTEhFoC1Viup49VOmcBjBCWbOxG-_u8).
ID dan judul test sama dengan kolom *TC ID* + *Test Case* di sheet, prioritas sheet menjadi tag
`@high` / `@medium` / `@low`. Hasil run bisa langsung disalin ke kolom *Actual Result* / *Status*.

> Berbeda dengan `tests/sanity/prod/` (sheet "Sanity Test — Optimark & PBO", sanity sebelum/sesudah deployment).

---

## Pengaman supaya tidak salah tembak

| Pengaman | Isi |
|---|---|
| URL dikunci | `playwright.prod.config.ts` menolak jalan kalau `BASE_URL` di `.env.prod` bukan `https://app.optimark.ai` |
| Akun terpisah | Akun dibaca dari `.env.prod` saja (tidak pernah dari `.env` staging); sesi login di `auth/prod/` |
| Preflight | Sebelum test pertama, halaman login prod dibuka sekali. Kalau diblokir Cloudflare, run berhenti dengan pesan jelas |
| Data prod | Test yang mengubah data (`@destructive`) atau memakai token (`@tokens`) **tidak ikut** run default |

---

## Cara menjalankan

```bash
npm run test:prod:sanity                  # 39 test aman (baca saja)
npm run test:prod:sanity -- --grep @high  # hanya prioritas High
npm run test:prod:sanity -- --grep SAN-015

npm run test:prod:sanity:destructive      # + test yang membuat/mengubah/menghapus data prod
npm run test:prod:sanity:tokens           # + test yang memakai token AI asli
npm run test:prod:sanity:all              # semuanya (66)

npm run report:prod:sanity                # buka laporan HTML (playwright-report-prod/)
```

Pilihan test berat diatur lewat `PROD_INCLUDE` (bukan `INCLUDE` milik staging), supaya nilai `INCLUDE`
yang tertinggal di terminal tidak ikut menyentuh data prod.

---

## Data sebelum vs sesudah migrasi

Banyak test case di sheet meminta data **sama dengan sebelum migrasi** (saldo token, jumlah konten, folder
media, nama brand, plan, dll.). Nilai-nilai itu dicatat lewat `migrationCheck()`:

1. **Sebelum migrasi** (masih di server lama): `npm run test:prod:sanity:baseline`
   → nilai disimpan ke `test-data/prod-migration-baseline.json`.
2. **Sesudah migrasi**: `npm run test:prod:sanity`
   → nilai dibandingkan dengan baseline. Kalau beda, test ditandai gagal (soft assert, langkah lain tetap jalan).

Tanpa baseline, nilainya tetap tampil sebagai anotasi `data` di laporan HTML untuk dibandingkan manual.

---

## Cloudflare (WAJIB dibereskan sebelum run)

`app.optimark.ai` memasang Cloudflare bot challenge ("Performing security verification"). Browser otomatis
(headless maupun tampil) mendapat **HTTP 403** dan tertahan di halaman itu. Run `tests/sanity/prod/` tanggal
27 Nov 2026 gagal karena hal yang sama.

Minta tim DevOps membuat pengecualian Cloudflare untuk QA, salah satunya:

- **Aturan WAF "Skip"** berdasarkan header rahasia, lalu isi di `.env.prod`:
  `PROD_EXTRA_HEADERS="X-QA-Bypass: <token>"`
- **Cloudflare Access service token**:
  `PROD_EXTRA_HEADERS="CF-Access-Client-Id: <id>; CF-Access-Client-Secret: <secret>"`
- **Allowlist IP** kantor / runner QA (tidak perlu isi apa pun).

Header hanya dikirim ke domain `*.optimark.ai` (lihat `src/config/prod-access.ts`).

---

## Test yang tidak sepenuhnya otomatis

| TC | Yang dikerjakan otomatis | Yang manual |
|---|---|---|
| SAN-005 | Kirim email reset, cek link mengarah ke app.optimark.ai, form password baru terbuka | Set password baru (agar password akun QA tidak berubah) |
| SAN-042 | Kalender tampil | Cocokkan tanggal konten terjadwal |
| SAN-055 | Daftar plan & harga tampil, tombol pilih aktif | Klik pilih plan sampai pembayaran |
| SAN-056 | Diarahkan ke halaman Xendit | Bayar, cek token bertambah & invoice Paid |
| SAN-060 – 062 | Halaman OAuth terbuka, `redirect_uri` mengarah ke domain prod | Login & izinkan akses |
| SAN-063, 064 | — (skip) | Publish ke sosmed & auto publish terjadwal |

Data uji yang dibuat test `@destructive` diberi nama `Sanity …` / `sanity-<waktu>` dan dihapus otomatis
bila memungkinkan; yang tidak bisa dihapus otomatis dicatat sebagai anotasi `peringatan` / `data-uji` di laporan.

---

## File pendukung

| File | Isi |
|---|---|
| `playwright.prod.config.ts` | Config prod (URL terkunci, filter `@tokens` / `@destructive`) |
| `src/config/global-setup-prod.ts` | Setup + preflight Cloudflare |
| `src/config/prod-access.ts` | Header `PROD_EXTRA_HEADERS` untuk lolos Cloudflare |
| `src/utils/prod-sanity.ts` | Helper: cek link domain prod, redirect OAuth, baseline migrasi, deteksi hasil generate |
