# Test STAGING — `https://staging-app.optimark.ai`

Semua test yang ditembakkan ke **staging**. Akun dibaca dari **`.env`** (salin dari `.env.example`).

| Folder | Isi | Perintah | Panduan |
|---|---|---|---|
| `e2e/` | Test lengkap per menu, positif & negatif (696 test; 486 di run default) | `npm test` | [e2e/README.md](e2e/README.md) |
| `positive/` | Flow positif: semua fitur utama jalan (17 test, semua ikut jalan) | `npm run test:staging:positive` | [positive/README.md](positive/README.md) |
| `sanity/` | Sanity before/after deploy, Optimark + PBO (143 test; 81 di run default) | `npm run test:sanity:staging` | [sanity/README.md](sanity/README.md) |
| `ui-checking/` | Tampilan vs desain, desktop + tablet + HP (394 test; 362 di run default) | `npm run test:ui` | [ui-checking/README.md](ui-checking/README.md) |
| `ui-compare/` | Data desain & helper untuk `ui-checking/` (bukan test) | – | [ui-compare/README.md](ui-compare/README.md) |

## Laporan

```bash
npm run report                    # e2e          -> reports/e2e/html/
npm run report:staging:positive   # positive     -> reports/positive-staging/html/
npm run report:sanity:staging     # sanity       -> reports/sanity-staging/html/
npm run report:ui                 # ui-checking  -> reports/ui-checking/html/
```

## Catatan

- Test berjalan **satu per satu** (akun QA dipakai bersama + rate limit server).
- Di `e2e/`, `sanity/`, dan `ui-checking/`, test yang memakai token atau mengubah data **tidak ikut run default**
  (lihat README masing-masing). Di `positive/` semua test langsung jalan.
