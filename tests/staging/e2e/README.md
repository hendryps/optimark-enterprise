# E2E — test lengkap per menu (STAGING)

Satu folder = satu menu aplikasi. Setiap test punya **ID di awal judul** (mis. `DASH-10`) yang sama dengan Google Sheet
(pemetaan ID lama → baru: `docs/test-id-mapping.csv`). Config: `playwright.config.ts`, akun dari `.env`. Total 696 test (486 ikut run default `npm test`).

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
npm test                                         # run aman (tanpa token & tanpa ubah data)
npm run test:tokens                              # + test yang memakai token AI asli
npm run test:destructive                         # + test yang menyimpan/menghapus data
npm run test:all                                 # semuanya
npx playwright test tests/staging/e2e/dashboard  # satu menu
npx playwright test -g "DASH-10"                 # satu test
npm run report                                   # laporan HTML
```

## Tanda khusus di test

| Tanda | Arti |
|---|---|
| `meta({ skip: '...' })` | Belum bisa diotomasi, dilewati dengan alasan |
| `meta({ bug: '...' })` | Bug sudah diketahui: test **diharapkan gagal**. Kalau tiba-tiba lolos, bug sudah diperbaiki → hapus tandanya |
| `meta({ tokens: true })` | Memakai token AI asli → hanya ikut `test:tokens` / `test:all` |
| `meta({ destructive: true })` | Menyimpan/menghapus data → hanya ikut `test:destructive` / `test:all` |
| fixture `funded`, `connected`, `withContent`, ... | Test otomatis di-skip kalau kondisi akun tidak sesuai |

Cara menulis test baru: lihat bagian 4 di [README utama](../../../README.md).
