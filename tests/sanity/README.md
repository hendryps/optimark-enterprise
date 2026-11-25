# Sanity Test — Optimark & PBO

Sanity test sebelum/sesudah deployment. Test case diambil dari Google Sheet
**"Sanity Test — Optimark & PBO"**. ID dan judul test sama persis dengan kolom **ID** dan **Test Scenario**
di sheet, jadi hasil run bisa langsung disalin ke kolom *Status Before / Status After*.

| Folder | Tab sheet | Aplikasi | ID |
|---|---|---|---|
| `optimark/` | Sanity Test - Optimark | https://staging-app.optimark.ai | SAN-001 … SAN-074 (74 TC) |
| `pbo/` | Sanity Test - PBO | https://staging-pbo.optimark.ai | PBO-001 … PBO-069 (69 TC) |

## Setup `.env`

```env
USER_EMAIL=...            # akun QA Optimark (sudah ada)
USER_PASSWORD=...
PBO_URL=https://staging-pbo.optimark.ai
PBO_EMAIL=...             # akun Super Admin PBO, login lewat SSO sso.usahakreatif.co.id
PBO_PASSWORD=...
PBO_B_EMAIL=...           # opsional: staf PBO kedua, untuk persetujuan refund maker-checker (PBO-050)
PBO_B_PASSWORD=...
PBO_REFUND_CLIENT=...     # opsional: nama client PBO yang punya pembayaran lunas (PBO-049)
```

Kalau `PBO_EMAIL` / `PBO_PASSWORD` kosong, test PBO di-**skip** (bukan gagal). SAN-065 dan SAN-067
tetap jalan tanpa akun PBO, hanya perbandingan dengan data PBO yang dilewati.

## Menjalankan

```bash
npm run test:sanity                    # semua sanity yang AMAN (tanpa token & tanpa ubah data)
npm run test:sanity:optimark           # hanya Optimark
npm run test:sanity:pbo                # hanya PBO
npm run test:sanity -- --grep @high    # hanya prioritas High
npm run test:sanity -- --grep SAN-024  # satu test case
npm run test:sanity:all                # SEMUA, termasuk @tokens dan @destructive
npm run report:sanity                  # laporan HTML (playwright-report-sanity/)
```

Seperti test E2E, test bertanda `@tokens` (memakai token AI) dan `@destructive` (membuat/mengubah/menghapus
data staging) tidak ikut run default. Pakai `INCLUDE=tokens`, `INCLUDE=destructive`, atau `test:sanity:all`.

## Catatan

- **Prioritas** sheet menjadi tag `@high` / `@medium` / `@low`.
- **Data uji** selalu bernama `QA Sanity <timestamp>` (client, paket, campaign, post, dll).
  Pengaturan global PBO (cutoff legacy, diskon global, batas pembelian, assumptions) dikembalikan ke nilai awal.
- **Berurutan (serial)**: kelompok test yang memakai data uji yang sama, mis. PBO-018 → 021…026 → 028
  (client uji), PBO-038 → 039 → 040 (paket uji), SAN-015 → 016 → 017 (media uji). Kalau satu gagal,
  sisanya di-skip.
- **Sebagian manual**: SAN-003 (pilih akun Google), SAN-069/070 (OAuth Facebook/TikTok), SAN-053 (cek post di
  sosmed). Bagian otomatis berhenti di redirect, bagian manual dicatat sebagai anotasi `manual` di laporan.
- **Bergantung data lain**: SAN-026 mencari chat "kopi" dari SAN-024; PBO-053 butuh PBO-025 & PBO-049.
- Helper: `src/utils/sanity.ts`, page object PBO `src/pages/pbo-page.ts`, fixture `src/fixtures/sanity.ts`.
