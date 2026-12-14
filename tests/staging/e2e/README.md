# E2E — test lengkap per menu (STAGING)

Satu folder = satu menu aplikasi. Setiap test punya **ID di awal judul** (mis. `DASH-10`) yang sama dengan Google Sheet
(pemetaan ID lama → baru: `docs/test-id-mapping.csv`). Config: `playwright.staging.e2e.config.ts`, akun dari `.env`. Total 696 test (486 ikut run default `npm run test:staging:e2e`).

| Folder | File | ID test | Daftar test case |
|---|---|---|---|
| `auth/` | `login`, `register`, `reset-password` | `LOGIN-`, `REG-`, `RST-` | |
| `onboarding/` | `onboarding` | `ONB-` | |
| `dashboard/` | `dashboard` | `DASH-` | |
| `media-library/` | `media-library` | `MEDIA-` | |
| `brand-hub/` | `brand-hub` | `BRAND-` | |
| `ai-assistant/` | `ai-assistant` | `ASST-` | |
| `image-generator/` | `image-generator` | `IMG-` | `docs/image-generator-test-cases.md` |
| `video-generator/` | `video-generator` | `VID-` | |
| `article-generator/` | `article-generator` | `TC-AG-` | `docs/article-generator-test-cases.md` |
| `seo/` | `seo-overview`, `seo-articles` | `SEO-`, `ART-` | |
| `content-composer/` | `content-composer` | `COMP-` | |
| `campaign/` | `campaign` | `CAMP-` | |
| `my-website/` | `my-website` | `WEB-` | `docs/my-website-test-cases.md` |
| `billing/` | `billing` | `BILL-` | |

## Cara menjalankan

```bash
npm run test:staging:e2e                                 # run aman (tanpa token & tanpa ubah data)
npm run test:staging:e2e:tokens                          # + test yang memakai token AI asli
npm run test:staging:e2e:destructive                     # + test yang menyimpan/menghapus data
npm run test:staging:e2e:all                             # semuanya
npm run test:staging:e2e -- tests/staging/e2e/dashboard  # satu menu
npm run test:staging:e2e -- -g "DASH-10"                 # satu test
npm run report:staging:e2e                               # laporan HTML
```

## Tanda khusus di test

| Tanda | Arti |
|---|---|
| `meta({ skip: '...' })` | Belum bisa diotomasi, dilewati dengan alasan |
| `meta({ bug: '...' })` | Bug sudah diketahui: test **diharapkan gagal**. Kalau tiba-tiba lolos, bug sudah diperbaiki → hapus tandanya |
| `meta({ tokens: true })` | Memakai token AI asli → hanya ikut `test:staging:e2e:tokens` / `test:staging:e2e:all` |
| `meta({ destructive: true })` | Menyimpan/menghapus data → hanya ikut `test:staging:e2e:destructive` / `test:staging:e2e:all` |
| fixture `funded`, `connected`, `withContent`, ... | Test otomatis di-skip kalau kondisi akun tidak sesuai |

Cara menulis test baru: lihat bagian 4 di [README utama](../../../README.md).
