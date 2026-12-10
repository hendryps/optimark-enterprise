# Test PROD — `https://app.optimark.ai`

Semua test yang ditembakkan ke **prod**. Akun dibaca dari **`.env.prod`** (salin dari `.env.prod.example`).

| Folder | Isi | Perintah | Panduan |
|---|---|---|---|
| `positive/` | Flow positif: semua fitur utama jalan (17 test; 3 test aman di run default) | `npm run test:prod:positive:all` | [positive/README.md](positive/README.md) |
| `sanity/` | Sanity before/after deploy, Optimark 43 + PBO 38 (81 test, semua aman) | `npm run test:sanity:prod` | [sanity/README.md](sanity/README.md) |

## Langkah wajib: lolos Cloudflare

`app.optimark.ai` memblokir browser otomatis, jadi test prod memakai **Chrome asli** (port 9222).
Cukup jalankan test-nya. Kalau Chrome itu belum terbuka, test **membukanya otomatis**:

```bash
npm run test:prod:positive:all     # atau npm run test:sanity:prod
```

Kalau muncul "Verify you are human" di jendela Chrome, centang sekali, lalu test lanjut sendiri.
Biarkan jendela Chrome itu tetap terbuka supaya run berikutnya langsung jalan.
(`npm run prod:chrome` tetap bisa dipakai untuk membuka Chrome-nya lebih dulu secara manual.)

Syarat di `.env.prod`: `PROD_CHROME_CDP=http://127.0.0.1:9222`.
Tanpa itu, minta DevOps membuat pengecualian WAF lalu isi `PROD_EXTRA_HEADERS` (lihat `src/config/prod-access.ts`).

## Pengaman prod

- Config **menolak jalan** kalau `BASE_URL` di `.env.prod` bukan `https://app.optimark.ai`.
- Test yang **memakai token** (`@tokens`) atau **mengubah data** (`@destructive`) tidak ikut run default;
  ikut hanya lewat `test:prod:positive:all` / `:tokens` / `:destructive`. Sanity prod tidak pernah menjalankannya.
- Data uji berawalan `QA` dan dihapus lagi di akhir test.

## Laporan

```bash
npm run report:prod:positive    # reports/positive-prod/html/
npm run report:sanity:prod      # reports/sanity-prod/html/
```
