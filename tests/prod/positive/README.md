# Flow Positif — PROD

Memastikan **setiap fitur utama jalan** di prod (flow positif saja, tanpa kasus negatif).
Config: `playwright.prod.positive.config.ts` · akun dari `.env.prod` · helper bersama: `src/utils/positive-flows.ts`.

> Isi test ada di [`src/positive/`](../../../src/positive/) dan dipakai bersama versi staging ([`tests/staging/positive/`](../../staging/positive/README.md)).
> File `*.spec.ts` di folder ini hanya memanggilnya. Kalau alur aplikasi berubah, cukup ubah file di `src/positive/`.

| File | ID | Yang diuji | PASS kalau | Token / data |
|---|---|---|---|---|
| `01-dashboard` | DSB-01 | Dashboard (view) | Semua bagian halaman tampil tanpa error | aman |
| `02-media-library` | MED-01 | CRUD folder & media | Buat folder, upload, cari, rename, pindah, hapus berhasil | ubah data |
| `03-brand-hub` | BRH-01..06 | Overview + CRUD 5 bagian Brand Kit | Data tersimpan setelah reload, lalu dikembalikan | BRH-01 aman, sisanya ubah data |
| `04-all-tools` | TLS-01 | All Tools (view) | Halaman tampil | aman |
| `05-image-generator` | IMG-01, IMG-02 | Prompt sesuai brand; template acak + aset | Gambar muncul di History | token (5 + harga template) |
| `06-video-generator` | VID-01, VID-02 | Prompt (720p, 4 detik); template acak + aset | Video muncul di History | token (±440 + ±2.000–2.500) |
| `07-article-generator` | ART-01 | Brief → Outline → Article | Artikel selesai ditulis | token (±5) |
| `08-content-composer` | CMP-01 | AI caption + Best Time to Post → Draft | Post tersimpan di Draft (lalu dihapus) | token (±5) + ubah data |
| `09-my-website` | WEB-01 | Ubah website lewat Chat AI | AI selesai, perubahan tampil di Canvas | token (8–28) + ubah data |
| `10-billing` | BIL-01 | Top up token | Halaman QRIS Xendit tampil (tidak dibayar) | membuat invoice pending |

## Cara menjalankan

```bash
npm run test:prod:positive:all  # semua test (17); Chrome asli dibuka otomatis, centang Cloudflare kalau diminta
npm run test:prod:positive      #    atau hanya test aman (DSB-01, BRH-01, TLS-01)
npm run report:prod:positive    # laporan HTML
```

Pilihan lain: `test:prod:positive:tokens` (+ test bertoken) · `test:prod:positive:destructive` (+ test ubah data).

## Catatan

- **Biaya token per run lengkap:** ±2.500–3.000 token, terbesar dari video template.
- **Aset template:** buat folder `test-data/prod-assets/` (tidak di-commit) berisi `product.jpg`, `talent.jpg`, `logo.png`, `video.mp4` supaya hasil AI layak.
- **Billing:** tiap run membuat 1 invoice top-up berstatus menunggu pembayaran.
- **Temuan prod (10 Des 2026):** generate gambar gagal ("AI service did not accept the request"),
  perubahan website lewat Chat AI macet > 10 menit, search Media Library tidak menemukan kata kunci ber-tanda hubung.
