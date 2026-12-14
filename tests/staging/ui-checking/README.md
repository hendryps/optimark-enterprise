# UI Checking

Pengecekan tampilan **Media Library**, **Brand Hub**, **Image Generator**, dan **Auth** di staging terhadap desainnya:

- Media Library: Figma **[CA-OPT-DM] Media Library** https://www.figma.com/design/XVZMh3Z6BySuZINeDWL0Mo (sebelumnya prototype https://claude.ai/artifact/Qh6LgroG44VKuimpSHnBLG)
- Auth: teks staging English + Bahasa Indonesia (belum ada Figma khusus)
- Brand Hub: Figma **[CA-OPT-DM] Brand Hub** https://www.figma.com/design/e4nIDyITffNKlmeUeaSEfL
- Image Generator: artifact prototype https://claude.ai/artifact/MUsmhnpmtADx7P4ykWWg1w (acuan utama sejak 2026-11-24; Figma lama [CA-OPT-DM] Image Generator)

| File | Isi | ID test |
|---|---|---|
| `auth.spec.ts` | Login, Register, Forgot Password, Verify Email, ganti bahasa, alur email (Mailsac), tablet/HP. Lihat bagian **Auth** di bawah | AUCK-01 .. AUCK-45 |
| `media-library.spec.ts` | Cek UI desktop, alur data, dan tablet/handphone (MLCK-69..82 dijalankan di 4 ukuran layar) | MLCK-01 .. MLCK-87 |
| `brand-hub.spec.ts` | Brand Hub vs artifact + Figma: header, tab, Overview, state error, Brand Profile, Visual Identity, Customer Persona, Guardrails, Content Themes, tablet/handphone (BHCK-60..71, 74 di 4 ukuran layar). Lihat bagian **Brand Hub** di bawah | BHCK-01 .. BHCK-74 |
| `image-generator.spec.ts` | Image Generator vs artifact: navigasi, tab, chip kategori, grid template, detail template, kotak prompt + menu toolbar, Gunakan template, Riwayat, tablet/handphone (IGCK-50..60 di 4 ukuran layar). Lihat bagian **Image Generator** di bawah | IGCK-01 .. IGCK-60 |

Nilai desain (teks, ukuran, urutan) ada di `src/ui-compare/design-spec.ts` (objek `MEDIA`, `BRAND_HUB`, `IMAGE_GEN`, `AUTH`),
helper di `src/ui-compare/ui-helpers.ts` dan `src/ui-compare/responsive-helpers.ts`. Desain berubah? Edit `design-spec.ts` saja.

## Cara membaca test (untuk QA junior)

Setiap test diawali dua baris komentar dengan bahasa sederhana:

```ts
test("BHCK-24 hint \"Minimal 20 karakter.\" dan penghitung n/200", async ({ brandHub }) => {
  // Cek: Teks bantuan dan penghitung karakter Deskripsi.
  // Lolos kalau: Ada "Minimal 20 karakter." dan penghitung "n/200" yang ikut berubah saat mengetik.
  ...
});
```

- **Cek** = apa yang diperiksa. **Lolos kalau** = hasil yang diharapkan.
- `expect(...)` = pengecekan; kalau tidak sesuai, test gagal (ada temuan untuk dev).
- `expect.soft(...)` = pengecekan yang tidak menghentikan test, jadi semua selisih tercatat sekaligus.
- `meta({ bug })` = selisih yang sudah dilaporkan; test sengaja diharapkan gagal. Kalau tiba-tiba lolos, dev sudah memperbaiki: hapus tanda bug-nya.
- `meta({ skip })` = belum bisa dites otomatis (alasan tertulis), bukan berarti lolos.

## Cara jalan

```bash
npm run test:staging:ui -- brand-hub.spec.ts                           # semua cek Brand Hub (desktop + tablet/HP)
npm run test:staging:ui -- --grep "BHCK-30"                            # satu test Brand Hub
npm run test:staging:ui -- image-generator.spec.ts                     # semua cek Image Generator (desktop + tablet/HP)
npm run test:staging:ui -- media-library.spec.ts                       # semua cek Media Library
npm run test:staging:ui -- --grep "MLCK-03"                            # satu test
STRICT_LANGUAGE=true npm run test:staging:ui -- media-library.spec.ts  # teks wajib Indonesia seperti desain
npm run test:staging:ui:destructive -- media-library.spec.ts           # + grup L (upload/buat/pindah/hapus sungguhan)
npm run report:staging:ui                                              # laporan HTML
```

## Kelompok test (Media Library)

| Grup | ID | Yang dicek |
|---|---|---|
| A. Header | 01-07 | judul 24px/500, kolom cari, tinggi tombol, urutan, gaya primary/secondary, ikon |
| B. Tab | 08-14 | 4 tab, urutan, aktif default, satu aktif, ukuran, ARIA tab, sejajar toolbar |
| C. Filter & tampilan | 15-24 | tombol filter, grup Source/Ratio, urutan, checkbox, multi-pilih, kosong, Escape, Grid/List |
| D. Dialog | 25-34 | Folder Baru (isi, modal, disabled, spasi, maks 60, tutup), Upload, overlay drag |
| E. State | 35-40 | error + Coba Lagi, kosong, pencarian tidak ketemu, hapus kata kunci |
| F. Aset staging | 41-48 | gambar termuat, grid 4 kolom, hover aksi, menu, detail, konfirmasi hapus, pindah, List + sortir |
| G. Folder | 49-51 | menu folder, hanya di tab Semua, tombol kembali |
| H. Video | 52 | badge durasi |
| I. Responsif | 53-57 | tanpa scroll horizontal (1440/768/390), elemen di mobile, toolbar sticky |
| J. Belum bisa diuji otomatis | 58-59 | banner penyimpanan (sudah ada di Figma, butuh akun dengan penyimpanan > 80%) dan pilih massal (belum ada di desain), di-skip |
| K. Route | 60 | `/media-library` lewat URL langsung dan menu sidebar |
| M. Tablet & Handphone | 69-82 | per ukuran layar (tablet 768, handphone 390, handphone kecil 360, landscape 844x390): halaman rapi, header, tab, filter, Grid/List, dialog Folder Baru dan Upload, pencarian kosong, area sentuh. Dengan data (`@destructive`): kartu + aksi tanpa hover, List view, menu dan isi folder, dialog Pindahkan dan konfirmasi hapus, detail aset |
| L. Alur data (`@destructive`) | 61-68 | validasi nama (karakter khusus, duplikat), buat folder, hapus folder, upload jpg, upload mp4, pindah ke folder, hapus media |
| N. Figma terbaru | 83-87 | lebar kolom konten 800px, kartu folder 191x98, modal detail 1024x600, dialog Pindahkan 640px, drag & drop tidak tersedia di HP |

## Tag (dari mind map QA)

| Tag | Arti | Grup |
|---|---|---|
| `@auto-ui` | Cek UI otomatis, tanpa data | B, C, D, K, M (tampilan) |
| `@perlu-data-uji` | Butuh media di akun QA atau file uji di `test-data/` | F, G, H, MLCK-65..68 |
| `@destructive` | Mengubah data staging, wajib cleanup. **Tidak ikut** `npm run test:staging:ui` | L, M (dengan data) |
| `@bug` | Bug yang sudah diketahui (lihat label alasannya di laporan) | per test |

Filter di laporan HTML: ketik nama tag di kolom cari. Di terminal: `--grep @auto-ui`.

## Soal aset

Tidak ada data tiruan: aset diambil dari **akun QA di staging**. Grup F, G, H, dan MLCK-57 otomatis **skip**
kalau akun belum punya media/folder. Skip bukan lolos. Upload dulu beberapa gambar, video, dan folder
ke akun QA agar test ini benar-benar berjalan (selector grup ini disusun dari desain prototype dan
belum bisa diverifikasi ke DOM staging selama akun masih kosong).

## Tablet dan handphone (grup M)

Judul test memuat ukuran layarnya, mis. `MLCK-72 [handphone 390] panel filter muat di layar`.

```bash
npm run test:staging:ui -- --grep "handphone 390"  # satu ukuran layar
npm run test:staging:ui -- --grep "MLCK-75"        # satu test di semua ukuran
```

"Rapi" diperiksa otomatis oleh `expectTidy` (`src/ui-compare/responsive-helpers.ts`): tidak scroll ke samping,
tidak terpotong di tepi layar, teks tidak terpotong/pecah baris, tidak saling menimpa, dialog muat, area sentuh >= 32px.
Temuan terkonfirmasi ada di `KNOWN_BUGS_MOBILE` (atas file spec, kunci `MLCK-nomor|ukuran layar`).
Test dengan data menyiapkan folder + gambar di ukuran desktop lalu kembali ke ukuran layar yang diuji.

## Data uji grup L dan M

- File uji: `test-data/sample-image.jpg` (3,7 KB) dan `test-data/sample-video.mp4` (32 KB, 2 detik), ikut di-commit.
- Nama unik: folder `QA Auto <angka>` (staging hanya menerima huruf, angka, spasi), file `qa auto <angka>.jpg|mp4`.
- Cleanup otomatis setelah setiap test: isi folder dihapus dulu, lalu foldernya, lalu media di root.
  Sisa dari run yang gagal di tengah jalan ikut dibersihkan di run berikutnya.

## Arti hasil

- **passed**: staging sama dengan desain.
- **`bug: ...`**: selisih desain yang sudah terkonfirmasi (test diharapkan gagal). Kalau dev memperbaiki,
  test akan ditandai gagal -> lepas tanda `bug`-nya.
- **skipped**: tidak ada data (media/folder) atau fitur belum aktif di desain.

Run default aman: tidak ada yang disimpan/dihapus; dialog selalu ditutup, konfirmasi hapus tidak pernah dikonfirmasi.
Hanya grup L (`npm run test:staging:ui:destructive`) yang mengubah data, dan selalu dibersihkan lagi.

---

# Brand Hub (`brand-hub.spec.ts`)

Desain acuan (urutan prioritas, keputusan QA 2026-11-19):
1. **Artifact** (prototype HTML Brand Hub): https://claude.ai/artifact/Qh6LgroG44VKuimpSHnBLG. Mengikuti tiket
   AC-01..AC-04. Kalau berbeda dengan Figma, **artifact yang dipakai** (mis. teks kosong Guardrails, pesan hex,
   judul disembunyikan di HP).
2. Figma **[CA-OPT-DM] Brand Hub** (https://www.figma.com/design/e4nIDyITffNKlmeUeaSEfL) untuk hal yang tidak ada di artifact.

Staging dikatakan **lolos** kalau sesuai artifact (dan Figma untuk hal di luar artifact); selain itu **bug**.
Nilai desain ada di `src/ui-compare/design-spec.ts` (objek `BRAND_HUB`; nilai dari artifact diberi komentar `ARTIFACT`).

Bahasa: test membuka staging dalam **Bahasa Indonesia** (cookie `locale=id`, sama seperti artifact). Teks Inggris
tetap diterima. Ganti dengan `APP_LOCALE=en`. Perbedaan huruf besar/kecil tidak dihitung bug.

```bash
npm run test:staging:ui -- brand-hub.spec.ts            # semua
npm run test:staging:ui -- --grep "BHCK-3[0-1]"         # dialog Buang Perubahan
npm run test:staging:ui -- --grep "Tablet & Handphone"  # grup J saja
APP_LOCALE=en npm run test:staging:ui -- brand-hub.spec.ts # staging berbahasa Inggris
```

| Grup | ID | Yang dicek |
|---|---|---|
| A. Header & navigasi | 01-05 | judul 24px/500 #535862, breadcrumb "Brand Hub / tab" (termasuk "Brand Hub / Overview"), menu titik-tiga + dialog "Reset Brand Kit?" (batal), URL per tab + buka langsung |
| B. Tab | 06-12 | 6 tab + urutan, Social Links dihapus, Overview aktif default, tinggi 36 / 14px/600 / warna aktif-tidak aktif, ikon 20px, kolom 768px, tab menempel saat scroll |
| C. Overview | 13-19, 55 | kartu per bagian, grid 2 kolom, judul 16px/600, badge status, teks kosong 5 kartu (artifact), tombol Edit/Tambah, aksi kartu membuka tab, tombol kartu 32px + jarak 20px + tinggi kartu sama |
| D. State error | 20-21 | API `/api/brand-hub` gagal -> "Gagal memuat Brand Hub" + Coba Lagi, Coba Lagi memuat ulang |
| E. Brand Profile | 22-32, 56-57 | label + tanda wajib/opsional, tata letak, hint + penghitung n/200, maks 200, Batal/Simpan nonaktif, Batal mengembalikan data + toast "Perubahan dibatalkan", pesan error persis (Nama kosong, Deskripsi < 20), dialog "Buang Perubahan?", daftar industri, placeholder + maks 80 Nama/Tagline, tinggi kolom 36px |
| F. Visual Identity | 33-44, 58-59 | 3 bagian + deskripsi, teks area unggah, logo format salah / > 2 MB ditolak (pesan persis), maks 5 warna, peran Primary/Secondary/Neutral, hex otomatis "#", pesan hex "Format kode hex belum valid. Contoh: #F3BD2B.", tombol hapus per kartu, pemilih font, Batal/Simpan nonaktif, hex maks 7 + placeholder + kotak warna 40px, placeholder "Pilih font" + "Font tidak ditemukan" |
| G. Customer Persona | 45-49, 72-73 | judul + deskripsi, Tambah Persona / Isi Manual, dialog Persona (kolom + maks 60), pesan error 3 kolom wajib, kartu persona (`@perlu-data-uji`), dialog Tambah Persona (judul/deskripsi/placeholder/batas 60-240-120/tombol Tutup/Simpan nonaktif), empty state tab |
| H. Guardrails | 50-51 | judul/deskripsi, Edit (ada isi) atau "Belum ada guardrails" + Tambah (kosong), daftar Do dan Don't |
| I. Content Themes | 52-54 | judul/deskripsi/Tambah Tema + empty state, dialog Tambah Tema, validasinya |
| J. Tablet & Handphone | 60-71, 74 | per ukuran layar: Overview rapi, judul + menu (HP <= 640px: judul disembunyikan, sesuai artifact), tab satu baris bisa digeser, tiap tab rapi, kartu 1 kolom (HP) / 2 kolom (tablet), menu Reset, form Brand Profile (HP bertumpuk), Batal/Simpan terjangkau, dialog Buang Perubahan, Visual Identity 5 warna, dialog Persona, area sentuh, Tipografi 1 kolom + Tambah Warna di bawah judul (HP) / 2 kolom (tablet) |

Semua aman: perubahan form selalu dibatalkan (Batal), dialog ditutup, Reset/Hapus tidak pernah dikonfirmasi.
BHCK-36/37 hanya memilih file logo yang memang ditolak dan tidak pernah menekan Simpan.

Bug terkonfirmasi (2026-11-18) ditulis di objek `BUG` / `NOT_READY_*` dan `KNOWN_BUGS_MOBILE` di atas file:
tombol titik-tiga tanpa nama aksesibel + teks "Reset Brand Hub", tab Social Links masih ada, tab tidak menempel saat scroll,
daftar industri, deskripsi Warna (Primary wajib), Primary/Secondary tanpa tombol hapus, maks Nama Persona 80,
Guardrails dan Content Themes masih "being prepared", area sentuh < 32px.

Temuan vs **artifact** (2026-11-19): breadcrumb Overview "Dashboard / Brand Hub" (BHCK-75), dialog reset memakai
"Brand Hub" bukan "Brand Kit" (BHCK-04), teks kartu kosong Customer Persona / Guardrails / Content Themes (BHCK-17),
tombol kartu 36px bukan 32px (BHCK-55), dropdown Industri 40px bukan 36px (BHCK-57), placeholder font
"Cari font, contoh: Inter" bukan "Pilih font" (BHCK-59), dialog Tambah Persona tanpa tombol X + batas karakter
80/500/150 bukan 60/240/120 (BHCK-72), di HP judul h1 masih tampil (BHCK-61) dan tombol Tambah Warna tidak turun ke
bawah judul (BHCK-74).
(Dialog Persona di HP dulu tercatat "tidak bisa di-scroll" (UAT-171), ternyata salah deteksi helper `expectDialogFits`; sudah diperbaiki.)

Klik pertama pemilih font Headline kadang tidak membuka daftar (UAT-169, hanya di mode headed, tidak selalu terjadi).
Karena tidak menentu, BHCK-43 tidak memakai `test.fail()`: test mengklik sekali lagi dan mencatat anotasi `known-bug` di laporan.

---

# Image Generator (`image-generator.spec.ts`)

Acuan: **artifact prototype** https://claude.ai/artifact/MUsmhnpmtADx7P4ykWWg1w (dibaca 2026-11-24). Artifact menang atas
Figma lama. Staging sesuai artifact = lolos, selain itu = temuan. Nilai desain di `src/ui-compare/design-spec.ts` (objek `IMAGE_GEN`).
Breakpoint artifact: HP <= 640px, tablet 641-1024px, desktop >= 1025px. Staging dibuka dengan cookie `locale=id`.

```bash
npm run test:staging:ui -- image-generator.spec.ts     # semua
npm run test:staging:ui -- --grep "IGCK-3[1-6]"        # grup Gunakan template
npm run test:staging:ui -- --grep "Image Generator H"  # grup H (tablet/HP) saja
```

| Grup | ID | Yang dicek |
|---|---|---|
| A. Halaman & navigasi | 01-06 | menu sidebar "Image Generator" aktif, breadcrumb "Image Generator / tab", tab Template + Riwayat (urutan, ikon, aktif default), tab 36px 14/600 + warna, sudut 8px, sidebar 256px + kolom konten 1048px |
| B. Chip kategori | 07-11 | daftar + urutan kategori artifact, "Semua" pertama + aktif, pilih kategori memfilter grid, gaya chip (36px, padding 12, ikon 16, warna aktif/tidak), kategori video tidak tampil |
| C. Grid template | 12-15 | gambar termuat + nama "template, kategori", grid rata (tinggi sebaris sama, gap 8, sudut 12), tombol "Gunakan" saat hover, Muat lebih banyak (catatan) |
| D. Detail template | 16-20 | modal 1024x600 (pratinjau kiri), isi (kategori, nama, badge, Cara memakai 4 langkah Wajib/Opsional, Gunakan Template), deskripsi, tutup X/Escape, Gunakan Template memasang template |
| E. Kotak prompt | 21-30 | 640px di tengah bawah (sudut 16, padding 10), upload "Gambar" 72x72, placeholder 16/24, toggle Brand Hub, tombol "n / Gambar", toolbar 5 tombol, tanpa "Pengaturan lanjutan", menu Model, menu Orientasi/Resolusi/Kualitas/Jumlah, warna |
| F. Gunakan template | 31-36 | strip template (badge, "kategori · rasio", Lepas template), tile Produk wajib + menu Unggah Lokal/Pilih Media Library, picker 720px "Dipilih: 0", dialog "Ganti template?" 400px, lepas template, strip membuka detail |
| G. Riwayat | 37-42 | filter cari/Status/Tanggal 36px, state kosong, grup riwayat (tanggal, gambar, kartu info 248px), badge "n token", detail hasil 1024x600, Unduh saat hover |
| H. Tablet & Handphone | 50-60 | per ukuran layar: halaman rapi, sidebar (tablet ikon 64px, HP tersembunyi), tab (HP dibagi dua, tablet selebar isi), chip digeser tanpa scrollbar, kotak prompt muat + tidak tertutup, toolbar (HP: Model + Pengaturan), detail template (HP bertumpuk, tablet dua kolom), picker, dialog Ganti template, Riwayat, area sentuh |

Aman: tombol Generate **tidak pernah** diklik (tanpa token), template selalu dilepas lagi, dialog ditutup.

Bug terkonfirmasi ada di objek `BUG` dan `KNOWN_BUGS_MOBILE` di atas file (kunci `IGCK-nomor|ukuran layar`).

**Cek kunci jawaban** (setelah artifact berubah): simpan `index.html`, `tokens/`, `assets/` artifact ke satu folder,
jalankan server lokal di folder itu (mis. `python -m http.server 8765`), lalu
`IG_REF_URL=http://127.0.0.1:8765/index.html npm run test:staging:ui -- image-generator.spec.ts`. Di mode ini tanda bug diabaikan
dan semua test harus lolos; kalau ada yang gagal, berarti test/`IMAGE_GEN` belum mengikuti artifact terbaru.

---

# Auth (`auth.spec.ts`)

Disusun dari mind map QA Auth. Teks EN/ID ada di `src/ui-compare/design-spec.ts` (objek `AUTH`).
Semua test memakai tab **belum login** (fixture `anon`), kecuali AUCK-11 (login akun QA dari `.env`).

```bash
npm run test:staging:ui -- auth.spec.ts                # semua kecuali alur akun baru
npm run test:staging:ui:destructive -- auth.spec.ts    # + daftar akun baru, verifikasi email, reset password (Mailsac)
npm run test:staging:ui -- --grep "AUCK-2[89]|AUCK-3"  # grup ganti bahasa
```

| Grup | ID | Yang dicek |
|---|---|---|
| A. Route dan prasyarat | 01-05 | `/login`, `/register`, `/forgot-password`, `/verify-email` (tanpa/dengan token), halaman privat dialihkan ke login |
| B. Login | 06-13 | elemen + urutan, atribut kolom, tombol mata, form kosong, login salah, login berhasil ke Dashboard, tautan, Google |
| C. Forgot Password | 14-18 | elemen, kosong, format salah, layar Email Sent + hitung mundur, Back to sign in |
| D. Register | 19-27 | elemen + urutan, atribut kolom, form kosong, format email, aturan password (centang), konfirmasi beda, 2 tombol mata, Sign In, Google |
| E. Ganti bahasa | 28-36 | pemilih di semua halaman, Login ID, bahasa bertahan saat pindah halaman/reload, validasi ID, aturan password ID, error login ID, aria-label, istilah konsisten, kembali EN |
| F. Alur email (`@destructive @mailsac`) | 37-40 | Create account -> layar cek email, email verifikasi + halaman Verify, verifikasi -> Onboarding -> Dashboard, link reset password di email |
| G. Tampilan per layar | 41-45 | desktop 1440, tablet 768, HP 390, HP 360, landscape: Login, Register, Forgot + Email Sent, Verify Email, area sentuh |

| Tag | Arti |
|---|---|
| `@auto-ui` | Elemen form, pesan validasi, ganti bahasa. Aman, ikut run default |
| `@cek-tampil` | Continue with Google: hanya cek diarahkan ke accounts.google.com |
| `@mailsac` | Membaca email verifikasi / reset di Mailsac |
| `@destructive` | Membuat akun baru (email unik `@mailsac.com`), sekali per run |

Bug terkonfirmasi ada di `KNOWN_BUGS` di atas file (kunci `AUCK-nomor` atau `AUCK-nomor|ukuran layar`).
Batas server ("Too many attempts", ~15 menit) membuat test di-skip, bukan gagal.
