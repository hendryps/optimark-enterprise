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
npm run test:prod:sanity                  # Optimark + PBO (Chrome asli dibuka otomatis, centang Cloudflare kalau diminta)
npm run test:prod:sanity:optimark         # Optimark saja
npm run test:prod:sanity:pbo              # PBO saja
npm run test:prod:sanity -- --grep @high  # hanya prioritas High
npm run report:prod:sanity                # laporan HTML
```

## Beda dengan sanity staging

Sanity prod adalah **salinan sanity staging, dikurangi test yang tidak aman untuk prod**.
Hasil pengecekan per 2026-12-14:

| | Jumlah | Keterangan |
|---|---|---|
| Test di staging | 143 | semua test |
| Test di prod | 81 | 76 isinya **sama persis** dengan staging, 5 sedikit berbeda (tabel di bawah) |
| Hanya di staging | 62 | semuanya bertanda `@destructive` dan/atau `@tokens` (48 ubah data, 11 pakai token, 3 keduanya) |
| Hanya di prod | 0 | – |

Artinya: **tidak ada test aman yang hilang dari prod**. Kalau sebuah ID tidak ada di prod, alasannya selalu karena
test itu mengubah data atau memakai token.

### 5 test yang isinya berbeda

| ID | Test | Staging | Prod | Alasan |
|---|---|---|---|---|
| SAN-002 | Login dengan password salah | jalan | **di-skip** | Akun QA prod sempat ter-lock karena password salah berulang |
| SAN-006 | Kirim link reset password | jalan | **di-skip** | Sama seperti SAN-002 |
| SAN-045 | Halaman SEO tampil & pindah tab | tanda `bug` (tab Site Audit crash) | tanpa tanda bug | Bug ditemukan di staging; belum dipastikan ada di prod |
| SAN-065 | Top up token | tanda `bug` (halaman /billing/top-up crash) | tanpa tanda bug | Sama seperti SAN-045 |
| SAN-067 | Choose plan | tanda `bug` (Choose plan nonaktif) | tanpa tanda bug | Sama seperti SAN-045 |

Untuk SAN-045, SAN-065, SAN-067: kalau test ini **gagal di prod** dengan error yang sama, berarti bugnya juga ada
di prod. Tambahkan tanda `bug` yang sama di file prod supaya tercatat sebagai bug diketahui.

### Daftar test yang sengaja tidak ada di prod (62)

<details>
<summary>Klik untuk membuka daftar lengkap per file</summary>

**`optimark/01-auth.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| SAN-005 | Register akun baru | mengubah data |

**`optimark/02-menu-utama.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| SAN-015 | Upload media | mengubah data |
| SAN-016 | Create folder & Move to folder | mengubah data |
| SAN-017 | Delete media | mengubah data |
| SAN-019 | Simpan Brand Profile | mengubah data |
| SAN-020 | Visual Identity | mengubah data |
| SAN-021 | Customer Persona | mengubah data |
| SAN-022 | Guardrails & Content Themes | mengubah data |
| SAN-024 | Kirim pesan ke AI | memakai token AI |
| SAN-025 | Kartu saran & pengaturan General / Budget | memakai token AI |

**`optimark/03-ai-marketing-studio.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| SAN-029 | Generate gambar dari prompt | memakai token AI |
| SAN-030 | Generate dengan image referensi & Brand Hub | memakai token AI |
| SAN-034 | Generate video dari prompt | memakai token AI |
| SAN-039 | Generate artikel dari outline | memakai token AI |
| SAN-040 | Edit Section with AI | memakai token AI |
| SAN-041 | Editor blok: tambah & atur blok | memakai token + mengubah data |
| SAN-042 | Tab SEO | memakai token AI |
| SAN-043 | Version & History | memakai token + mengubah data |
| SAN-044 | Copy & Download | memakai token AI |

**`optimark/04-growth.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| SAN-046 | Analyze website | mengubah data |
| SAN-051 | Generate caption with AI | memakai token AI |
| SAN-052 | Posting manual (Mark as posted) | mengubah data |
| SAN-053 | Publish Now ke akun terhubung | mengubah data |
| SAN-049 | Buat post sebagai Draft | mengubah data |
| SAN-054 | Edit post | mengubah data |
| SAN-055 | Create campaign | mengubah data |
| SAN-060 | Generate website dengan AI | memakai token + mengubah data |
| SAN-061 | Builder: tambah komponen & autosave | mengubah data |
| SAN-062 | Publish website | mengubah data |
| SAN-063 | Settings subdomain | mengubah data |

**`optimark/05-platform-global.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| SAN-074 | Saldo token sinkron setelah generate | memakai token AI |

**`pbo/02-dashboard-executive.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| PBO-011 | Edit & Simpan Assumptions | mengubah data |

**`pbo/03-client.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| PBO-018 | Buat client baru | mengubah data |
| PBO-021 | Ubah data client | mengubah data |
| PBO-022 | Ubah status client | mengubah data |
| PBO-023 | Ubah tier & Ubah sumber | mengubah data |
| PBO-024 | Ubah kuota paket | mengubah data |
| PBO-025 | Sesuaikan token | mengubah data |
| PBO-026 | Tim & Akses: Tangguhkan & Cabut sesi | mengubah data |
| PBO-028 | Hapus client | mengubah data |

**`pbo/04-finance.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| PBO-041 | Simpan cutoff legacy | mengubah data |
| PBO-042 | Simpan diskon global | mengubah data |
| PBO-038 | Tambah paket (Draft) | mengubah data |
| PBO-039 | Aktifkan paket | mengubah data |
| PBO-040 | Edit & Arsipkan paket | mengubah data |
| PBO-046 | Simpan batas pembelian | mengubah data |
| PBO-044 | Tambah paket token | mengubah data |
| PBO-045 | Edit & Nonaktifkan paket token | mengubah data |
| PBO-049 | Ajukan refund full / partial | mengubah data |
| PBO-050 | Persetujuan refund (maker-checker) | mengubah data |
| PBO-053 | Audit tercatat dari aksi lain | mengubah data |

**`pbo/05-ai.spec.ts`**

| ID | Test | Alasan |
|---|---|---|
| PBO-055 | Tambah provider | mengubah data |
| PBO-056 | Edit provider & lihat Model | mengubah data |
| PBO-057 | Nonaktifkan / Aktifkan provider | mengubah data |
| PBO-059 | Tambah model (Draft) | mengubah data |
| PBO-060 | Aktivasi model tanpa tarif | mengubah data |
| PBO-061 | Lihat & edit tarif | mengubah data |
| PBO-062 | Nonaktifkan model | mengubah data |
| PBO-063 | Riwayat versi & audit | mengubah data |
| PBO-065 | Tambah template (Draft) | mengubah data |
| PBO-066 | Publish template | mengubah data |
| PBO-067 | Arsipkan template | mengubah data |

</details>

Daftar ini juga tertulis singkat di komentar pembuka setiap file di folder ini ("Tidak dijalankan di prod: ...").

## Catatan

- Test password (login password salah, reset password) **sementara di-skip** karena akun QA prod sempat ter-lock.
  Aktifkan lagi dengan menghapus `test.skip(true, SKIP_PASSWORD)` di `optimark/01-auth.spec.ts`.
- Panduan lengkap (isi env, tag, catatan per test case, cara menambah test):
  [tests/staging/sanity/README.md](../../staging/sanity/README.md).
