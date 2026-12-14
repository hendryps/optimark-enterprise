# Test Case Article Generator

Sumber: Google Sheet Article Generator (tab gid `810030`), ditambah eksplorasi langsung di staging (`https://staging-app.optimark.ai/article-generator`) pada 23-11-2026 memakai akun QA.
Spec Playwright: [tests/staging/e2e/article-generator/article-generator.spec.ts](../tests/staging/e2e/article-generator/article-generator.spec.ts)
Page object: [article-generator-page.ts](../src/pages/article-generator-page.ts)

ID test di Playwright **sama persis** dengan kolom *Test Case ID* di sheet (`TC-AG-001` .. `TC-AG-138`):

```bash
npm run test:staging:e2e -- tests/staging/e2e/article-generator         # run aman (65 ID, tanpa token)
npm run test:staging:e2e:tokens -- tests/staging/e2e/article-generator  # + test yang generate artikel / Edit with AI
npm run test:staging:e2e:all -- tests/staging/e2e/article-generator     # + test Media Library (pindah/buat folder)
npm run test:staging:e2e -- -g "TC-AG-042"                              # satu test case
```

## Ringkasan

| Hal | Jumlah |
|---|---|
| Total test case di sheet | **138** (semua punya test, TC-AG-007 dipecah jadi 768px dan 375px) |
| Ikut `npm run test:staging:e2e` (aman, tidak memotong token) | 65 ID (56 aman + 9 bug) |
| Butuh `npm run test:staging:e2e:tokens` (generate artikel 5 token / Edit with AI 1 token) | 73 ID (6 di antaranya juga bug, 2 juga destructive) |
| Ditandai bug (diharapkan gagal sampai diperbaiki) | 15 |

Kolom **Tipe**: **P** = positif, **N** = negatif. Kolom **Run**: **Aman** = ikut `npm run test:staging:e2e`, **T** = tokens, **D** = destructive, **Bug** = bug diketahui (test diharapkan gagal), **mock API** = error server disimulasikan dengan `page.route`, sehingga tidak ada token yang terpotong.

## Perilaku aplikasi yang dipelajari (dasar test)

- Menu sidebar bernama **Article Generator** (sheet menyebut "AI Article"). Breadcrumb: "AI Article / Create Article".
- **Create Outline gratis.** Generate artikel memotong **5 token** (`ai_article_generate`) dan Edit with AI memotong **1 token** (`ai_article_edit`), sesuai `/api/credits/action-costs`.
- Brief: Article Topic wajib, minimal 5 karakter (setelah trim) dan maksimal 300 (`maxlength`). Primary Keyword maksimal 80, Target Audience maksimal 120. Supporting Keywords maksimal 8: 9 keyword membuat Create Outline disabled, tapi pesan "Maximum of 8 supporting keywords" **sudah muncul saat tepat 8 keyword** (off-by-one). Keyword kosong (koma ganda) diabaikan.
- Field opsional berupa accordion `<details>` dengan badge ringkasan saat tertutup (Empty / Indonesian / Casual / Medium - 900 words / Inactive).
- Custom Word Count: `type=number min=300 max=3000 step=50`. Nilai di luar 300 sampai 3000 membuat Create Outline disabled, tapi **tidak ada pesan validasi**. Nilai desimal (450.5) dan bukan kelipatan 50 (333) **diterima**.
- Brand Kit ON menampilkan "<brand> · <industri> · Guardrails <status>". Kalau Brand Hub belum lengkap, muncul link "Finish it in Brand Hub".
- Outline dibuat sebagai job background (`POST /api/optimark-ai/article/outline` lalu polling `/jobs/:id`), sekitar 10 sampai 30 detik. Batasnya: judul 150, section 120, point 200 karakter, maksimal 6 point per section, dan maksimal 12 section.
- Tombol "5 / Article" disabled saat judul atau judul section kosong, atau tidak ada section. Tombol ini **tetap enabled saat ada point kosong**. Hapus section dan Regenerate Outline berjalan **tanpa konfirmasi**.
- Saldo 0: klik "5 / Article" langsung mengirim request (tanpa konfirmasi), API membalas 409 `INSUFFICIENT_CLIENT_TOKENS`, lalu UI menampilkan "Failed to create the article / Insufficient tokens / Try Again".
- Copy/Download disabled saat belum ada outline, lalu disembunyikan saat outline tampil (artikel belum ada).
- Regenerate untuk brief yang sama bisa menghasilkan outline yang identik, jadi TC-AG-062 menandai outline dengan editan dulu.
- Drag & drop section memakai HTML5 DnD. Page object mengirim event drag langsung karena `dragTo` gagal di viewport 1280x720.
- Error server saat Create Outline memunculkan toast, Brief tetap terisi, dan tombol Create Outline bisa diklik lagi.
- Brief draft disimpan di `localStorage` (`article_brief_draft`). Tiap test memakai profil browser baru, jadi Brief selalu kosong di awal.
- **Akun QA saat eksplorasi: saldo 0 dan History kosong.** Karena itu locator editor, SEO, Version, Copy/Download, dan Media Library diambil dari teks di sheet dan belum diverifikasi di staging. Kalau test tokens gagal karena locator, perbaiki di page object saja.

## Catatan otomasi

- Pengecekan saldo memakai API `/api/billing/subscription`. Fixture `unfunded` bawaan proyek gagal di run ini karena panel "Remaining balance" di Dashboard tidak ditemukan; perlu dicek terpisah untuk menu lain.
- `open()` memuat ulang halaman sekali kalau staging macet di layar "Loading...".
- Fixture `article` membuka artikel terbaru dari History (gratis) dan baru generate kalau History kosong. Test di-skip jika History kosong dan saldo kurang dari 5.
- Test yang menilai kualitas tulisan AI (gaya bahasa per Tone, brand voice) hanya mengotomasi bagian yang bisa diukur. Penilaian gaya bahasanya tetap manual (ada anotasi `manual` di laporan).
- TC-AG-060 (drag & drop) hanya mengecek perubahan urutan. Pemakaian urutan itu di artikel dicakup TC-AG-070.

## Daftar test case

### A. Akses

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-001 | Akses - Buka Article Generator dari sidebar | P | High | Halaman terbuka di /article-generator. Breadcrumb "AI Article / Create Article". Stepper 1 Brief, 2 Outline, 3 Article tampil, panel kanan berisi tab Settings, SEO, Version, History. Menu AI Article aktif di sidebar. | Aman |  |
| TC-AG-002 | Akses - Tanpa login | N | Critical | User diarahkan ke halaman Login. Halaman Article Generator tidak tampil. | Aman |  |
| TC-AG-003 | Akses - Session expired saat di halaman | N | High | User diarahkan ke Login / muncul pesan session expired. Tidak ada error teknis dan token tidak terpotong. | Aman |  |

### B. Layout

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-004 | Layout - State awal halaman | P | Medium | Tab Settings aktif. Semua field Brief kosong. Language = Indonesian, Tone = Casual, Article Length = Medium, Brand Kit off. Create Outline & Reset Brief disabled. Copy & Download disabled. Step Article disabled. Label "Free outline" tampil. | Aman |  |
| TC-AG-005 | Layout - Stepper Article disabled sebelum outline | N | Medium | Step Article disabled, tidak berpindah halaman. | Aman |  |
| TC-AG-006 | Layout - Saldo token tampil di header | P | Medium | Saldo token tampil sesuai saldo akun (format ribuan, contoh 92,462). | Aman |  |
| TC-AG-007 | Layout - Responsive tampilan | P | Low | Layout menyesuaikan, tidak ada elemen terpotong atau overlap, semua tombol tetap bisa diakses. | Aman |  |

### C. Brief

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-008 | Brief - Article Topic valid (5 karakter) | P | High | Tombol Create Outline enabled. Counter tampil 5/300. | Aman | Batas minimal |
| TC-AG-009 | Brief - Article Topic kosong | N | High | Create Outline disabled. Helper "Minimum 5 characters." tampil. | Aman |  |
| TC-AG-010 | Brief - Article Topic kurang dari 5 karakter | N | High | Create Outline tetap disabled. Helper minimum 5 karakter tampil. | Aman |  |
| TC-AG-011 | Brief - Article Topic hanya spasi | N | High | Create Outline tetap disabled (input di-trim). | Aman |  |
| TC-AG-012 | Brief - Article Topic maksimal 300 karakter | P | Medium | Teks diterima penuh, counter 300/300, Create Outline enabled. | Aman | Batas maksimal |
| TC-AG-013 | Brief - Article Topic lebih dari 300 karakter | N | Medium | Input terpotong di 300 karakter, counter tidak melebihi 300/300. | Aman |  |
| TC-AG-014 | Brief - Article Topic karakter spesial & emoji | P | Low | Topic diterima, outline berhasil dibuat, karakter tampil benar tanpa error. | Aman |  |
| TC-AG-015 | Brief - Article Topic script injection | N | High | Tidak ada popup/script yang tereksekusi. Teks ditampilkan sebagai teks biasa. | Aman |  |
| TC-AG-016 | Brief - Primary Keyword valid | P | Medium | Keyword tersimpan di field, tidak ada error. | Aman |  |
| TC-AG-017 | Brief - Primary Keyword maksimal 80 karakter | N | Low | Input terpotong di 80 karakter. | Aman |  |
| TC-AG-018 | Brief - Supporting Keywords 8 keyword | P | Medium | Tidak ada error, Create Outline enabled. | Bug | Batas maksimal |
| TC-AG-019 | Brief - Supporting Keywords lebih dari 8 | N | Medium | Muncul error "Maximum of 8 supporting keywords" dan Create Outline disabled. | Aman |  |
| TC-AG-020 | Brief - Supporting Keywords format koma tidak rapi | N | Low | Keyword kosong diabaikan (dihitung 3 keyword), tidak ada error palsu. | Aman |  |
| TC-AG-021 | Brief - Target Audience maksimal 120 karakter | N | Low | Input terpotong di 120 karakter. | Aman |  |
| TC-AG-022 | Brief - Field opsional dikosongkan | P | Medium | Outline berhasil dibuat walaupun Primary/Supporting Keywords dan Target Audience kosong. | Aman |  |
| TC-AG-023 | Brief - Language Indonesian | P | High | Outline dan artikel ditulis dalam Bahasa Indonesia. | T |  |
| TC-AG-024 | Brief - Language English | P | High | Outline dan artikel ditulis dalam Bahasa Inggris. | T |  |
| TC-AG-025 | Brief - Tone Professional/Casual/Persuasive/Educational | P | Medium | Hanya satu Tone aktif dalam satu waktu. Gaya bahasa hasil sesuai Tone yang dipilih. | Aman |  |
| TC-AG-026 | Brief - Article Length Short | P | Medium | Label Short (±500 kata, ±3 min). Artikel yang dihasilkan sekitar 500 kata. | T |  |
| TC-AG-027 | Brief - Article Length Medium (default) | P | Medium | Footer outline "about 900 words". Artikel sekitar 900 kata. | T |  |
| TC-AG-028 | Brief - Article Length Long | P | Medium | Artikel sekitar 1.500 kata (±8 min read). | T |  |
| TC-AG-029 | Brief - Article Length Custom valid | P | Medium | Input diterima, footer outline menampilkan sekitar 1200 kata, artikel mendekati 1200 kata. | T |  |
| TC-AG-030 | Brief - Article Length Custom batas bawah 300 | P | Low | Nilai diterima tanpa error. | Aman | Batas minimal |
| TC-AG-031 | Brief - Article Length Custom batas atas 3000 | P | Low | Nilai diterima tanpa error. | Aman | Batas maksimal |
| TC-AG-032 | Brief - Article Length Custom di bawah 300 | N | Medium | Muncul pesan validasi minimal 300 dan Create Outline disabled / nilai dikoreksi ke 300. | Bug |  |
| TC-AG-033 | Brief - Article Length Custom di atas 3000 | N | Medium | Muncul pesan validasi maksimal 3000 dan Create Outline disabled / nilai dikoreksi ke 3000. | Bug |  |
| TC-AG-034 | Brief - Article Length Custom kosong / non angka | N | Medium | Huruf tidak bisa diketik. Nilai kosong/desimal memunculkan validasi dan Create Outline disabled. | Bug |  |
| TC-AG-035 | Brief - Article Length Custom bukan kelipatan 50 | N | Low | Muncul validasi step 50 / nilai dibulatkan ke kelipatan 50 terdekat. | Bug |  |
| TC-AG-036 | Brief - Brand Kit ON | P | High | Switch menampilkan "Active" dan info brand (Sitorus Rent Car · Jasa & Profesional · Guardrails Complete). Artikel menyesuaikan brand voice/guardrails. | Aman |  |
| TC-AG-037 | Brief - Brand Kit OFF | P | Medium | Teks "AI writes without brand context." tampil. Artikel dibuat tanpa menyebut brand. | Aman |  |
| TC-AG-038 | Brief - Brand Kit belum disetup | N | Medium | Switch disabled atau muncul info/arahan untuk setup Brand Hub. Tidak ada error. | Aman (skip kalau Brand Hub lengkap) |  |
| TC-AG-039 | Reset Brief - Mengosongkan brief | P | Medium | Semua field kembali kosong/default, Create Outline dan Reset Brief disabled. | Aman |  |
| TC-AG-040 | Reset Brief - Disabled saat brief kosong | N | Low | Tombol Reset Brief disabled. | Aman |  |
| TC-AG-041 | Reset Brief - Setelah outline/artikel dibuat | N | Medium | Ada konfirmasi bila reset akan mempengaruhi outline/artikel. Artikel yang sudah tersimpan di History/Media Library tidak hilang. | T |  |

### D. Outline

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-042 | Outline - Create Outline berhasil | P | Critical | Muncul loading "Drafting the title and structure… / AI is composing the outline...". Outline tampil di step 2 berisi judul artikel, beberapa section dan point. | Aman |  |
| TC-AG-043 | Outline - Create Outline gratis | P | High | Saldo token tidak berubah (label "Free outline"). | Aman |  |
| TC-AG-044 | Outline - Edit judul artikel | P | Medium | Judul berubah dan dipakai saat generate artikel (sebagai H1). | T |  |
| TC-AG-045 | Outline - Judul artikel kosong | N | High | Tombol "5 / Article" disabled. | Aman |  |
| TC-AG-046 | Outline - Judul artikel maksimal 150 karakter | N | Low | Input terpotong di 150 karakter. | Aman |  |
| TC-AG-047 | Outline - Edit judul section & point | P | Medium | Perubahan tersimpan dan dipakai saat generate artikel. | T |  |
| TC-AG-048 | Outline - Judul section / point kosong | N | High | Tombol "5 / Article" disabled sampai field diisi kembali. | Bug |  |
| TC-AG-049 | Outline - Batas karakter section (120) & point (200) | N | Low | Section terpotong di 120 karakter, point di 200 karakter. | Aman |  |
| TC-AG-050 | Outline - Add Point | P | Medium | Point kosong baru muncul di section tersebut. | Aman |  |
| TC-AG-051 | Outline - Maksimal 6 point per section | N | Medium | Setelah 6 point, tombol Add Point disabled. | Aman | Batas maksimal |
| TC-AG-052 | Outline - Delete Point | P | Medium | Point terhapus dari section. | Aman |  |
| TC-AG-053 | Outline - Section tanpa point | P | Low | Section tetap ada dan tombol "5 / Article" tetap enabled. | Aman |  |
| TC-AG-054 | Outline - Add Section | P | Medium | Section kosong baru muncul di akhir outline. Jumlah section di footer bertambah. | Aman |  |
| TC-AG-055 | Outline - Maksimal 12 section | N | Medium | Setelah 12 section, Add Section disabled. | Aman | Batas maksimal |
| TC-AG-056 | Outline - Delete Section | P | Medium | Section terhapus, jumlah section di footer berkurang. | Aman |  |
| TC-AG-057 | Outline - Delete Section tanpa konfirmasi | N | Medium | Muncul konfirmasi atau opsi undo sebelum section terhapus permanen. | Bug | Saat eksplorasi: section langsung terhapus tanpa konfirmasi |
| TC-AG-058 | Outline - Hapus semua section | N | High | Tombol "5 / Article" disabled, footer "0 sections". | Aman |  |
| TC-AG-059 | Outline - Urutkan section (Move up/down) | P | Medium | Urutan section berubah sesuai aksi. Move up disabled di section pertama, Move down disabled di section terakhir. | Aman |  |
| TC-AG-060 | Outline - Drag & drop section | P | Low | Section pindah ke posisi baru dan urutan dipakai saat generate artikel. | Aman |  |
| TC-AG-061 | Outline - Footer ringkasan | P | Low | Footer tampil "N sections · about 900 words · 5 tokens" dan update saat section ditambah/dihapus. | Aman |  |
| TC-AG-062 | Outline - Regenerate Outline | P | Medium | Outline baru dibuat dan menggantikan outline lama, tanpa potong token. | Aman |  |
| TC-AG-063 | Outline - Regenerate menghapus editan tanpa konfirmasi | N | Medium | Muncul konfirmasi bahwa editan akan hilang sebelum outline diganti. | Bug | Saat eksplorasi: editan langsung hilang tanpa konfirmasi |
| TC-AG-064 | Outline - Ubah brief setelah outline | P | Low | Brief bisa diubah dan setting terbaru dipakai saat generate artikel. | T |  |
| TC-AG-065 | Outline - Gagal generate (error server/timeout) | N | High | Muncul pesan error yang jelas dan opsi coba lagi. Loading berhenti, brief tidak hilang. | Aman (mock API) |  |

### E. Generate artikel

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-066 | Article - Generate artikel berhasil | P | Critical | Loading "AI is writing the article..." tampil. Artikel terbuka di editor dengan badge Media Library, Draft, v1. Footer menampilkan jumlah kata, estimasi baca dan waktu Saved. | T |  |
| TC-AG-067 | Article - Potong token 5 | P | Critical | Saldo berkurang tepat 5 token (92,468 → 92,463). | T |  |
| TC-AG-068 | Article - Konfirmasi sebelum potong token | N | Medium | Muncul konfirmasi pemakaian 5 token sebelum proses dimulai. | Bug (mock API) | Saat eksplorasi: token langsung terpotong tanpa konfirmasi |
| TC-AG-069 | Article - Token tidak cukup | N | Critical | Generate ditolak, muncul pesan saldo tidak cukup + arahan Upgrade/Top up. Saldo tidak menjadi minus. | Aman (butuh saldo < 5; akun QA saldo 0) |  |
| TC-AG-070 | Article - Struktur sesuai outline | P | High | H1 = judul outline, H2 = judul tiap section dengan urutan yang sama, isi mencakup point-point outline. | T |  |
| TC-AG-071 | Article - Keyword dipakai di artikel | P | Medium | Primary keyword muncul di judul/paragraf pembuka, supporting keyword muncul di isi artikel. | T |  |
| TC-AG-072 | Article - Klik generate berulang (double click) | N | High | Hanya 1 proses generate berjalan, token terpotong 5 saja. | Aman (mock API) |  |
| TC-AG-073 | Article - Refresh saat generate berjalan | N | High | Proses tetap selesai di background (tampil di AI Queue/History) atau token dikembalikan bila gagal. Token tidak hilang tanpa hasil. | T |  |
| TC-AG-074 | Article - Koneksi putus saat generate | N | High | Muncul pesan error koneksi. Artikel tetap bisa diakses di History jika sudah selesai, atau token di-refund jika gagal. | T |  |
| TC-AG-075 | Article - Generate gagal dari server | N | High | Pesan error jelas, tombol coba lagi tersedia, token yang terpotong dikembalikan. | Aman (mock API) |  |

### F. AI Queue

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-076 | Queue - Buka panel AI Queue | P | Medium | Panel "AI Queue" terbuka berisi daftar job aktif. Badge angka di tombol Queue sesuai jumlah job. | T |  |
| TC-AG-077 | Queue - Job tampil saat generate | P | Medium | Job artikel tampil dengan status berjalan, lalu selesai setelah artikel jadi. | T |  |
| TC-AG-078 | Queue - Tutup panel | P | Low | Panel tertutup. | T |  |

### G. Editor

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-079 | Editor - Edit teks langsung | P | High | Teks berubah, word count ter-update dan status Saved diperbarui (auto save). | T |  |
| TC-AG-080 | Editor - Turn into (Text/H1/H2/H3/List/Quote) | P | Medium | Block berubah sesuai tipe yang dipilih. | T |  |
| TC-AG-081 | Editor - Move up / Move down block | P | Medium | Block pindah posisi sesuai aksi dan shortcut. | T |  |
| TC-AG-082 | Editor - Duplicate block | P | Low | Salinan block muncul tepat di bawah block asli. | T |  |
| TC-AG-083 | Editor - Delete block | P | Medium | Block terhapus dan word count berkurang. | T |  |
| TC-AG-084 | Editor - Add block | P | Medium | Block baru sesuai tipe ditambahkan di posisi yang benar. | T |  |
| TC-AG-085 | Editor - Insert Image / Video | P | Medium | Media tampil di artikel. | T |  |
| TC-AG-086 | Editor - Insert Image file tidak valid | N | Medium | Muncul pesan error format/ukuran tidak didukung, file tidak tersisip. | T |  |
| TC-AG-087 | Editor - Insert Link | P | Low | Link tampil dan bisa diklik. | T |  |
| TC-AG-088 | Editor - Insert Link URL tidak valid | N | Low | Muncul validasi URL tidak valid, link javascript: tidak tersimpan. | T |  |
| TC-AG-089 | Editor - Insert Table | P | Low | Tabel tampil dan isi sel tersimpan. | T |  |
| TC-AG-090 | Editor - Hapus semua isi artikel | N | Medium | Editor tetap stabil, word count 0, Copy/Download tetap aman (tidak error). | T |  |
| TC-AG-091 | Editor - Auto save | P | High | Perubahan tetap ada setelah refresh. Label "Saved HH.MM" ter-update. | T |  |
| TC-AG-092 | Editor - Word count & read time | P | Low | Word count konsisten di editor, History dan Version. | T + Bug | Saat eksplorasi: editor 837 vs History/Version 851 |

### H. Edit with AI

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-093 | Edit with AI - Buka popover | P | Medium | Popover tampil: Section: <nama>, aksi Rewrite/Shorten/Expand/Simplify, Change Tone, dan info "1 token per request · <saldo> token balance". | T |  |
| TC-AG-094 | Edit with AI - Rewrite | P | High | Hasil tampil sebagai "AI result · not applied yet" dengan tombol Discard/Try Again/Apply. Token berkurang 1. | T |  |
| TC-AG-095 | Edit with AI - Shorten | P | High | Section lebih pendek, word count berkurang, token -1, versi baru "AI Edit: Shorten" dibuat. | T |  |
| TC-AG-096 | Edit with AI - Expand | P | Medium | Section lebih panjang, word count bertambah, token -1. | T |  |
| TC-AG-097 | Edit with AI - Simplify | P | Medium | Bahasa section lebih sederhana, token -1. | T |  |
| TC-AG-098 | Edit with AI - Change Tone | P | Medium | Gaya bahasa section berubah sesuai tone, token -1. | T |  |
| TC-AG-099 | Edit with AI - Discard | P | Medium | Section kembali seperti semula, tidak ada versi baru. | T |  |
| TC-AG-100 | Edit with AI - Try Again | P | Low | Hasil AI baru muncul, token -1 untuk request tambahan. | T |  |
| TC-AG-101 | Edit with AI - Token tidak cukup | N | High | Request ditolak dengan pesan saldo tidak cukup, saldo tidak minus. | Aman (butuh saldo 0 + artikel di History) |  |
| TC-AG-102 | Edit with AI - Gagal dari server | N | Medium | Muncul pesan error, section tidak berubah, token tidak terpotong. | T |  |

### I. Copy & Download

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-103 | Copy - Disabled sebelum ada artikel | N | Low | Kedua tombol disabled. | Aman |  |
| TC-AG-104 | Copy - Formatted text | P | Medium | Isi versi aktif ter-copy lengkap dengan format heading/list. Muncul notifikasi berhasil. | T |  |
| TC-AG-105 | Copy - HTML | P | Medium | Clipboard berisi HTML valid (h1, h2, p, ul) dari versi aktif. | T |  |
| TC-AG-106 | Copy - Markdown | P | Medium | Clipboard berisi Markdown valid (#, ##, -) dari versi aktif. | T |  |
| TC-AG-107 | Download - PDF | P | Medium | File .pdf terunduh, isi sesuai versi aktif dan format rapi. | T |  |
| TC-AG-108 | Download - Word | P | Medium | File .docx terunduh dan bisa dibuka di Word/Google Docs dengan heading yang benar. | T |  |
| TC-AG-109 | Download - Markdown | P | Low | File .md terunduh, isi sesuai versi aktif. | T |  |
| TC-AG-110 | Copy/Download - Mengikuti versi aktif | P | Medium | Hasil Copy/Download berisi konten v2 (versi aktif), bukan v1. | T |  |

### J. Media Library

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-111 | Media Library - Artikel tersimpan otomatis | P | High | Artikel tampil di Media Library dengan judul yang sesuai. | T |  |
| TC-AG-112 | Media Library - Pindah folder | P | Medium | Dialog "Move media to…" tampil, artikel pindah ke folder terpilih. | T + D |  |
| TC-AG-113 | Media Library - Buat folder baru | P | Low | Folder baru dibuat dan artikel masuk ke folder tersebut. | T + D |  |
| TC-AG-114 | Media Library - Nama folder kosong | N | Low | Muncul validasi nama wajib diisi, folder tidak dibuat. | T |  |
| TC-AG-115 | Media Library - Cancel pindah | P | Low | Dialog tertutup, artikel tetap di folder semula. | T |  |

### K. SEO

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-116 | SEO - Sebelum ada artikel | N | Low | Tampil "No article yet — Generate the article first…". | Aman |  |
| TC-AG-117 | SEO - Primary Keyword diambil dari brief | P | High | Field Primary Keyword di tab SEO otomatis terisi sesuai brief. | T + Bug | Saat eksplorasi: field tertulis "Pulled from your brief" tapi kosong |
| TC-AG-118 | SEO - SEO Title & counter | P | Medium | SEO Title = H1 artikel, counter x/60 tampil dan berubah warna/peringatan bila > 60. | T |  |
| TC-AG-119 | SEO - Edit SEO Title | P | Medium | Judul tersimpan, checklist "Title 30–60" menjadi hijau, Search Result Preview ter-update. | T |  |
| TC-AG-120 | SEO - Meta Description | P | Medium | Counter x/160 ter-update, checklist "Meta 120–160" hijau, preview ter-update. | T |  |
| TC-AG-121 | SEO - Fill from opening paragraph | P | Medium | Meta Description terisi dari paragraf pembuka dan dipotong maksimal 160 karakter. | T + Bug | Saat eksplorasi: terisi 402 karakter (tidak dipotong) |
| TC-AG-122 | SEO - Meta Description lebih dari 160 | N | Low | Counter menandai melebihi batas dan checklist Meta tetap tidak hijau. | T |  |
| TC-AG-123 | SEO - Guidance checklist | P | Medium | 8 checklist tampil (focus keyword, Title 30–60, Meta 120–160, keyword di H1, keyword di paragraf pembuka, keyword di H2, heading order, image alt text) dan skor sesuai jumlah yang hijau. | T |  |
| TC-AG-124 | SEO - Checklist keyword saat keyword kosong | N | Medium | Checklist keyword in H1/opening/H2 tidak boleh hijau saat focus keyword belum diisi. | T + Bug | Saat eksplorasi: checklist keyword hijau padahal keyword kosong |
| TC-AG-125 | SEO - Fill in Keyword | P | Low | Keyword terisi dan skor Guidance naik (contoh 5 of 8 → 6 of 8). | T |  |
| TC-AG-126 | SEO - Open SEO Suite | P | Low | Halaman SEO Suite terbuka dengan artikel terkait. | T |  |

### L. Version

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-127 | Version - v1 dibuat otomatis | P | High | Tampil v1 (Active) dengan label draft dari AI, waktu dan word count. | T |  |
| TC-AG-128 | Version - Versi baru setelah Apply AI | P | Medium | Muncul v2 "AI Edit: Shorten" sebagai Active, badge editor menjadi v2. | T |  |
| TC-AG-129 | Version - Preview versi lama | P | Medium | Tampil "Preview v1 … Read-only" dengan tombol Back to Active Version dan Restore This Version. Konten tidak bisa diedit. | T |  |
| TC-AG-130 | Version - Back to Active Version | P | Low | Editor kembali ke versi aktif dan bisa diedit. | T |  |
| TC-AG-131 | Version - Restore versi | P | High | Dialog konfirmasi "Restore this version?" tampil. Setelah Restore, muncul v3 "Restored from v1" sebagai Active dengan konten v1. v1 & v2 tetap ada. | T + Bug | Saat eksplorasi: label versi berbahasa Indonesia ("Dipulihkan dari v1") di UI English |
| TC-AG-132 | Version - Cancel restore | N | Low | Dialog tertutup, versi aktif tidak berubah, tidak ada versi baru. | T |  |
| TC-AG-133 | Version - Save Version manual | P | Medium | Versi baru muncul di list dengan waktu saat ini. | T + Bug | Saat eksplorasi: klik Save Version tidak menampilkan versi baru |
| TC-AG-134 | Version - Save Version tanpa perubahan | N | Low | Tidak membuat versi duplikat atau muncul info "No changes". | T |  |

### M. History

| ID | Skenario | Tipe | Severity | Hasil yang diharapkan | Run | Catatan |
|---|---|---|---|---|---|---|
| TC-AG-135 | History - Empty state | N | Low | Tampil "No history yet. Articles that finish generating will appear here." | Aman (skip kalau History sudah berisi) |  |
| TC-AG-136 | History - Artikel tercatat | P | Medium | Artikel tampil dengan judul, word count dan tanggal. | T |  |
| TC-AG-137 | History - Buka artikel dari History | P | Medium | Artikel terbuka di editor dengan versi terakhir. | Aman (skip kalau History kosong) |  |
| TC-AG-138 | History - Data antar user terpisah | N | Critical | Artikel A tidak tampil di History B dan akses langsung ditolak. | Aman (butuh USER_B di .env) |  |
