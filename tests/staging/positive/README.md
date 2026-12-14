# Flow Positif — STAGING

Memastikan **setiap fitur utama jalan** di staging (flow positif saja, tanpa kasus negatif).
Config: `playwright.staging.positive.config.ts` · akun dari `.env` · helper bersama: `src/utils/positive-flows.ts`.

> Isi test ada di [`src/positive/`](../../../src/positive/) dan dipakai bersama versi prod ([`tests/prod/positive/`](../../prod/positive/README.md)).
> File `*.spec.ts` di folder ini hanya memanggilnya. Kalau alur aplikasi berubah, cukup ubah file di `src/positive/`.

| File | ID | Yang diuji | PASS kalau |
|---|---|---|---|
| `01-dashboard` | DSB-01 | Dashboard (view) | Semua bagian halaman tampil tanpa error |
| `02-media-library` | MED-01 | CRUD folder & media | Buat folder, upload, cari, rename, pindah, hapus berhasil |
| `03-brand-hub` | BRH-01..06 | Overview + CRUD Brand Profile, Visual Identity, Persona, Guardrails, Content Themes | Data tersimpan setelah reload, lalu dikembalikan |
| `04-all-tools` | TLS-01 | All Tools (view) | Halaman tampil |
| `05-image-generator` | IMG-01, IMG-02 | Prompt sesuai brand; template acak + aset | Gambar hasil generate muncul di History |
| `06-video-generator` | VID-01, VID-02 | Prompt sesuai brand (720p, 4 detik); template acak + aset | Video hasil generate muncul di History |
| `07-article-generator` | ART-01 | Brief → Outline → Article | Artikel selesai ditulis (H1, H2, > 300 kata) |
| `08-content-composer` | CMP-01 | AI caption + Best Time to Post → Draft | Post tersimpan di tab Draft (lalu dihapus) |
| `09-my-website` | WEB-01 | Ubah website lewat Chat AI | AI selesai, perubahan tampil di Canvas |
| `10-billing` | BIL-01 | Top up token | Halaman QRIS Xendit tampil (tidak dibayar) |

SEO, Campaign, dan Platform (Facebook/Instagram/TikTok) sengaja belum diuji.

## Cara menjalankan

```bash
npm run test:staging:positive                        # semua test (17)
npm run test:staging:positive -- --grep "IMG-|VID-"  # sebagian
npm run report:staging:positive                      # laporan HTML
```

Di staging **semua test langsung jalan**, termasuk yang memakai token dan mengubah data (data staging aman dipakai).

## Catatan

- **Prompt sesuai brand:** dibangun dari Brand Hub > Brand Profile (nama, industri, deskripsi).
- **Aset template:** buat folder `test-data/prod-assets/` (tidak di-commit) berisi `product.jpg`, `talent.jpg`, `logo.png`, `video.mp4`
  supaya hasil AI layak. Tanpa itu dipakai `test-data/sample-image.jpg` (320×240).
- **Data uji** berawalan `QA` dan dihapus di akhir test. Kalau daftar Brand Kit sudah penuh (5 warna / 5 poin),
  test memakai item terakhir lalu mengembalikannya persis seperti semula.
- **Billing:** tiap run membuat 1 invoice top-up berstatus menunggu pembayaran.
- **Hasil terakhir (10 Des 2026):** 17/17 lolos.
