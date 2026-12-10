# Sanity — PROD (Optimark + PBO)

Pengecekan cepat **sebelum dan sesudah deployment** di prod. Hanya berisi test yang **aman**:
tidak memakai token dan tidak mengubah data. Akun dari `.env.prod`. Config: `playwright.sanity.config.ts`.

| Folder | Aplikasi | Isi |
|---|---|---|
| `optimark/` | https://app.optimark.ai | 43 test case (`SAN-xxx`) |
| `pbo/` | https://pbo.optimark.ai | 38 test case (`PBO-xxx`) |

ID dan judul test sama dengan Google Sheet **"Sanity Test — Optimark & PBO"**, jadi hasil run bisa langsung
disalin ke kolom *Status Before / Status After*.

## Cara menjalankan

```bash
npm run prod:chrome                  # buka Chrome asli, centang Cloudflare, biarkan terbuka
npm run test:sanity:prod             # Optimark + PBO
npm run test:sanity:prod:optimark    # Optimark saja
npm run test:sanity:prod:pbo         # PBO saja
npm run test:sanity:prod -- --grep @high     # hanya prioritas High
npm run report:sanity:prod           # laporan HTML
```

## Catatan

- Test password (login password salah, reset password) **sementara di-skip** karena akun QA prod sempat ter-lock.
  Aktifkan lagi dengan menghapus `test.skip(true, SKIP_PASSWORD)` di `optimark/01-auth.spec.ts`.
- Panduan lengkap (isi env, tag, catatan per test case, cara menambah test):
  [tests/staging/sanity/README.md](../../staging/sanity/README.md).
