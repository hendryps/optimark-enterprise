# Test Case My Website

Sumber: flowchart My Website, ditambah eksplorasi langsung di staging (`https://staging-app.optimark.ai/my-website`) pada 17-11-2026 memakai akun QA.
Spec Playwright: [tests/staging/e2e/my-website/my-website.spec.ts](../tests/staging/e2e/my-website/my-website.spec.ts)
Page object: [my-website-page.ts](../src/pages/my-website-page.ts), [website-builder-page.ts](../src/pages/website-builder-page.ts)

## Ringkasan

| Hal | Jumlah |
|---|---|
| Total test case | **112** (106 WEB + 6 E2E), tidak ada ID yang dobel |
| Positif | 63 |
| Negatif | 43 |
| End-to-end | 6 |
| Ditandai bug (diharapkan gagal sampai diperbaiki) | 16 |
| Ikut `npm run test:staging:e2e` (aman, tidak membuat data) | 33 |
| Butuh `npm run test:staging:e2e:destructive` (membuat website, dihapus lagi otomatis) | 79 (3 di antaranya juga tokens) |
| Butuh `npm run test:staging:e2e:tokens` (memanggil AI) | 3 |

Kolom **Tipe**: **P** = positif, **N** = negatif, **E2E** = end-to-end.
Kolom **Run**: **Aman** = ikut `npm run test:staging:e2e`, **D** = destructive, **T** = tokens, **Bug** = bug yang ditemukan (test diharapkan gagal).

## Pemetaan flowchart ke grup test

| Node flowchart | Grup |
|---|---|
| MY WEBSITE → Lihat daftar website (Draft/Published) | A |
| Buat website baru? → Ya → Create Website, pilih cara (Build with AI / Choose Template / Start from Scratch) | B, E, F |
| Isi nama website dan subdomain | C |
| Berhasil dibuat? → Ya | D, E, F |
| Berhasil dibuat? → Tidak → ERROR (gagal membuat / subdomain sudah dipakai) | C (WEB-21), G |
| Buat website baru? → Tidak (edit yang ada) | H |
| Edit > Builder: komponen, section, Pages, Design Tokens, Asset Library | I, J, K, L |
| Preview (Desktop/Tablet/Mobile), autosave | I (WEB-54, 55), M |
| Publish sekarang? → Tidak → Tetap Draft → Selesai | N (WEB-84), E2E-06 |
| Publish sekarang? → Ya → status Published, View live site `/sites/{subdomain}.optimark.app` | N |
| Settings → ubah subdomain / tambah custom domain (verifikasi DNS) → Selesai | O, E2E-05 |

## Perilaku aplikasi yang dipelajari (dasar test)

- Daftar kosong menampilkan "Create your first website" dengan tiga tombol cara membuat. Kalau sudah ada website, muncul tombol **Create Website** di kanan atas, dan tiap kartu menampilkan nama, subdomain, deskripsi, jumlah pages/media, badge Draft/Published, serta tombol Settings dan Edit (ditambah View live site kalau Published).
- **Scratch** = 1 langkah. **Template** = 2 langkah: data, lalu pilih gaya Modern/Minimal/Bold/Elegant/Fresh. **AI** = 2 langkah: data + Business Type opsional, lalu prompt yang terisi otomatis.
- Dari chooser, form dibuka di halaman yang sama. URL tetap `/my-website/create`.
- Subdomain otomatis diubah ke huruf kecil. Ketersediaannya dicek saat kolom kehilangan fokus, dengan pesan *available* / *already taken* / *Use lowercase letters, numbers, and hyphens only.* Kalau dikosongkan, subdomain dibuat dari nama.
- Builder punya **autosave** (tanpa tombol Save). Publish tidak memakai dialog konfirmasi. Setelah publish muncul View live site, Unpublish, dan Publish changes.
- Hapus halaman memakai dialog konfirmasi bawaan browser. Hapus custom domain memakai dialog "Remove this domain?".
- UI **tidak punya tombol hapus website**. Test menghapus data uji lewat `DELETE /api/websites/:id`.
- Di staging, domain `*.optimark.app` belum ter-resolve DNS-nya, jadi live site diuji lewat path `/sites/{subdomain}.optimark.app`.

## Daftar test case

### A. Akses & daftar website

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-01 | Buka My Website dari sidebar | Dashboard → klik menu My Website | URL `/my-website`, judul "My Websites", subjudul "Manage your websites and builder projects", breadcrumb "My website" | P | Aman |
| WEB-02 | Empty state | Akun tanpa website membuka My Website | "Create your first website" + tombol Build with AI, Choose Template, Start from Scratch; tombol header tidak tampil | P | Aman (skip kalau akun punya website) |
| WEB-03 | Akses tanpa login | Buka `/my-website` tanpa login | Diarahkan ke halaman login | N | Aman |
| WEB-04 | Kartu website Draft | Buat website, buka daftar | Kartu menampilkan nama, `{subdomain}.optimark.app`, deskripsi, "1 page", "0 media", Draft, Settings, Edit; **tanpa** View live site | P | D |
| WEB-05 | Kartu website Published | Publish website, buka daftar | Badge Published + link View live site | P | D |
| WEB-06 | Tombol Create Website di header | Ada ≥1 website → klik Create Website | Masuk ke `/my-website/create` "Choose how you want to start" | P | D |
| WEB-07 | Halaman pilihan cara membuat | Buka `/my-website/create` | Tiga pilihan beserta deskripsi; Build with AI berlabel "Recommended" | P | Aman |
| WEB-08 | Back dari halaman pilihan | Klik Back | Kembali ke daftar `/my-website` | P | Aman |
| WEB-09 | Hapus website dari UI | Cari opsi hapus di kartu dan Settings | Ada opsi hapus website | N | D, **Bug** |

### B. Pilih cara membuat

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-10 | Pilih Build with AI | Chooser → Build with AI | Form "Step 1 of 2" dengan Business Type dan tombol "Continue to AI Prompt" | P | Aman |
| WEB-11 | Pilih Choose Template | Chooser → Choose Template | Form "Step 1 of 2" dengan tombol "Choose Template Style", tanpa Business Type | P | Aman |
| WEB-12 | Pilih Start from Scratch | Chooser → Start from Scratch | Form "Step 1 of 1" dengan tombol "Create Website", tanpa Business Type | P | Aman |

### C. Isi nama & subdomain

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-13 | Tampilan form Scratch | Buka mode Scratch | Website Name*, Description, Subdomain + ".optimark.app", Cancel; Create Website nonaktif | P | Aman |
| WEB-14 | Nama kosong | Isi deskripsi + subdomain saja | Create Website tetap nonaktif | N | Aman |
| WEB-15 | Nama hanya spasi | Nama = "     " | Create Website nonaktif | N | Aman |
| WEB-16 | Huruf besar di subdomain | Ketik "TokoSaya" | Nilai menjadi "tokosaya" | P | Aman |
| WEB-17 | Karakter subdomain tidak valid | "toko saya!@" lalu klik Create | Pesan "Use lowercase letters, numbers, and hyphens only.", kolom invalid, tidak ada website baru | N | Aman |
| WEB-18 | Tanda hubung di awal/akhir | "-toko-" | Kolom invalid + pesan validasi | N | Aman |
| WEB-19 | Tanda hubung ganda | "toko--saya" | Kolom invalid + pesan validasi | N | Aman |
| WEB-20 | Subdomain tersedia | Subdomain unik valid | "Subdomain is available." | P | Aman |
| WEB-21 | Subdomain sudah dipakai | Pakai subdomain website lain lalu klik Create | "Subdomain is already taken.", tetap di form, tidak ada website baru | N | D |
| WEB-22 | Subdomain nama khusus | Cek admin, www, api, app | Ditolak (tidak available) | N | **Bug** |
| WEB-23 | Subdomain > 63 karakter | 64 huruf "a" | Kolom invalid, tidak tampil "available" | N | **Bug** |
| WEB-24 | Cancel di form | Isi nama → Cancel | Kembali ke pilihan cara membuat, tidak ada website baru | N | Aman |
| WEB-25 | Nama berisi HTML (XSS) | Nama `<img src=x onerror=alert(1)> QA` | Tidak ada alert; nama tampil apa adanya di builder dan daftar | N | D |

### D. Create Scratch berhasil

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-26 | Create Scratch lengkap | Isi nama, deskripsi, subdomain → Create | Toast "Website created successfully", overlay "Creating your website...", builder terbuka berstatus Draft; hero berisi nama + deskripsi; URL `https://{subdomain}.optimark.app` tampil di canvas | P | D |
| WEB-27 | Create tanpa subdomain | Isi nama saja | Subdomain dibuat otomatis dari nama (huruf kecil, spasi → "-") | P | D |

### E. Choose Template

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-28 | Langkah 1 Template | Buka mode Template | "Step 1 of 2"; Choose Template Style nonaktif sampai nama diisi | P | Aman |
| WEB-29 | Pilihan gaya | Lanjut ke langkah 2 | Lima gaya, keterangan "We will generate a complete website template...", Generate Template aktif | P | Aman |
| WEB-30 | Pindah pilihan gaya | Klik Elegant | Hanya Elegant yang terpilih (aria-pressed), Modern tidak lagi | P | Aman |
| WEB-31 | Generate gaya Bold | Pilih Bold → Generate Template | Builder terbuka dengan section otomatis ("Why Choose Us"); Design Tokens Primary/Secondary/Accent = #ef4444/#f97316/#facc15 | P | D |
| WEB-32 | Cancel di langkah 2 | Langkah 2 → Cancel | Kembali ke langkah 1 dengan nama tetap terisi, tidak ada website baru | N | Aman |

### F. Build with AI

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-33 | Langkah 1 AI | Buka mode AI | "Step 1 of 2"; Business Type: Restaurant, Retail, Service, Portfolio, Blog, E-commerce; Continue nonaktif tanpa nama | P | Aman |
| WEB-34 | Business Type opsional | Isi nama saja | Continue to AI Prompt aktif | P | Aman |
| WEB-35 | Prompt otomatis | Nama "Warung QA" + Restaurant → Continue | Prompt "Create a restaurant website for Warung QA." + tip | P | Aman |
| WEB-36 | Prompt kosong | Kosongkan prompt / isi spasi | Generate with AI nonaktif | N | Aman |
| WEB-37 | Back di langkah 2 | Langkah 2 → Back | Kembali ke langkah 1 dengan data tetap (saat ini malah ke daftar dan data hilang) | N | **Bug** |
| WEB-38 | Generate dengan AI | Nama + Restaurant → Generate with AI | Builder terbuka (Draft) dengan nama dan section sesuai bisnis | P | D, T |

### G. Gagal membuat website (node ERROR)

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-39 | Server error | Simulasi POST /api/websites → 500 | "Failed to create website", tetap di form, isian tidak hilang, tombol aktif lagi, tidak ada website baru | N | Aman |
| WEB-40 | Subdomain bentrok saat submit | Simulasi 409 | Pesan menyebut subdomain sudah dipakai (saat ini hanya pesan umum "Failed to create website") | N | **Bug** |
| WEB-41 | Koneksi terputus | Simulasi request gagal | "Failed to create website", overlay hilang, Create aktif lagi | N | Aman |

### H. Edit website yang ada

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-42 | Edit dari kartu | Klik Edit | Builder website yang sama (`/my-website/builder/{id}`) | P | D |
| WEB-43 | ID builder tidak ada | Buka `/my-website/builder/id-tidak-ada-qa` | Pesan tidak ditemukan atau kembali ke daftar; tombol Publish tidak ada | N | Aman |
| WEB-44 | Akses builder milik akun lain | Akun B membuka URL builder akun QA | Builder tidak terbuka, data tidak tampil | N | D (butuh USER_B di .env) |

### I. Builder

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-45 | Tampilan awal | Buka builder website baru | 7 Studio Tools, Desktop/Tablet/Mobile, Undo/Redo nonaktif, zoom 100%, Draft, Preview, Publish, Autosaved, "Home (index.html)" | P | D |
| WEB-46 | Component Library | Add Elements | Hero Banner, Feature Bento Grid, Pricing Matrix, Testimonial Slider, Lead Capture Form, FAQ Accordion, Text, Button, Image + Upload Image | P | D |
| WEB-47 | Cari blok | Cari "faq" | Hanya FAQ Accordion | P | D |
| WEB-48 | Cari blok tanpa hasil | Cari "zzzz-tidak-ada" | Pesan "tidak ditemukan" (saat ini daftar kosong tanpa pesan) | N | D, **Bug** |
| WEB-49 | Tambah komponen | Klik FAQ Accordion | Tampil di canvas dan Layer Tree, Undo aktif, Autosaved | P | D |
| WEB-50 | Undo/Redo | Tambah → Undo → Redo | Komponen hilang lalu muncul lagi; Redo nonaktif di akhir | P | D |
| WEB-51 | Ubah layout section | Stack → Grid → Split | Label layout di canvas ikut berubah | P | D |
| WEB-52 | Add To Component | Pilih section FAQ → klik Text, Button, Image | Text menambah "New text content", Button menambah "New Button", Image membuka pemilih file (Hero bawaan tidak merespons) | P | D |
| WEB-53 | Zoom | Zoom in / Reset / Zoom out | Persentase berubah; Reset kembali ke 100% | P | D |
| WEB-54 | Autosave | Tambah komponen → reload | Komponen masih ada | P | D |
| WEB-55 | Mode perangkat | Pilih section FAQ → Mobile → Tablet → Desktop | Mobile memunculkan "Mobile Overrides" (Auto/Stack/Grid/Split, Pad X/Y); Desktop menyembunyikannya | P | D |

### J. Pages, Page Settings, Navigation

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-56 | Tambah halaman | "About Us" + Enter | Toast "Page created", slug `about-us`, pemilih halaman "About Us (about-us.html)" | P | D |
| WEB-57 | Nama halaman duplikat | Tambah "About Us" dua kali | Keduanya ada; slug kedua `about-us-1` | P | D |
| WEB-58 | Nama halaman kosong | Enter dengan kolom kosong | Diabaikan, jumlah halaman tetap | N | D |
| WEB-59 | Home terlindungi | Hover baris Home | Tidak ada Delete; slug terkunci "(homepage)" | N | D |
| WEB-60 | Rename halaman | Rename "Promo" → "Promo Akhir Tahun" | Nama berubah, slug tetap `/promo` | P | D |
| WEB-61 | Rename jadi kosong | Kosongkan nama saat rename | Nama lama dipertahankan | N | D |
| WEB-62 | Duplicate halaman | Duplicate Home | Muncul "Home Copy" | P | D |
| WEB-63 | Hapus halaman → batal | Delete → Cancel | Dialog "Delete this page? This cannot be undone."; halaman tetap ada | N | D |
| WEB-64 | Hapus halaman | Delete → OK | Halaman hilang, juga setelah reload | P | D |
| WEB-65 | Simpan SEO | SEO Title + Meta Description → Save settings → reload | Nilai tersimpan | P | D |
| WEB-66 | Social Image URL tidak valid | "bukan-url" → Save → reload | Ditolak, tidak tersimpan (saat ini tersimpan tanpa pesan) | N | D, **Bug** |
| WEB-67 | Tambah link navigasi | Add link "Tentang Kami" + `/about-us` → Save navigation → reload | Link tersimpan | P | D |
| WEB-68 | Link navigasi kosong | Add link kosong → Save → reload | Ditolak (saat ini tersimpan sebagai menu kosong) | N | D, **Bug** |

### K. Design Tokens

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-69 | Nilai default | Buka Design Tokens | Warna #3b82f6, #8b5cf6, #10b981, #ffffff, #1f2937; font 16, max width 1200, radius 8; 8 pilihan font; spacing Comfortable | P | D |
| WEB-70 | Ubah warna | Primary "#ff0000" → Save tokens → reload | Tersimpan | P | D |
| WEB-71 | Hex tidak valid | Primary "zzz" | Pesan tidak valid (saat ini diam-diam menjadi #000000) | N | D, **Bug** |
| WEB-72 | Reset warna | Ubah warna → Reset | Kembali ke #3b82f6 (saat ini menjadi #65a30d; perlu konfirmasi apakah memang default brand) | N | D, **Bug** |
| WEB-73 | Ukuran negatif/nol | Font -5, Max width 0 → Save → reload | Ditolak (saat ini tersimpan) | N | D, **Bug** |
| WEB-74 | Ganti font heading | Poppins → Save → reload | Tersimpan | P | D |

### L. Asset Library, Submissions, AI Assistant

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-75 | Asset Library kosong | Buka Asset Library | "No assets yet. Upload images to reuse them across your pages." + Upload | P | D |
| WEB-76 | Upload gambar | Upload PNG | Gambar tampil dengan nama filenya | P | D |
| WEB-77 | Upload bukan gambar | Upload PDF | Pesan format tidak didukung (saat ini ditolak server dengan 400 tanpa pesan) | N | D, **Bug** |
| WEB-78 | Submissions kosong | Buka Submissions | "Inbox 0", "No submissions yet. ..." | P | D |
| WEB-79 | Panel AI Assistant | Buka AI Assistant | Kolom prompt, Draft page sections, Add one AI section, Rewrite selected section, petunjuk | P | D |
| WEB-80 | AI prompt kosong | Prompt kosong | Tombol AI nonaktif (saat ini tetap jalan dan diam-diam memakai jawaban fallback) | N | D, **Bug** |
| WEB-81 | AI membuat section | Isi prompt → Draft page sections | Section baru ditambahkan | P | D, T |

### M. Preview

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-82 | Preview | Klik Preview → Back to editor | "Home Preview - Live view of the current canvas", konten tampil; kembali ke builder | P | D |
| WEB-83 | Preview mode Mobile | Mobile → Preview | Lebar konten sempit (< 600 px) | P | D |

### N. Publish & live site

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-84 | Draft tidak tampil publik | Website belum pernah dipublish | API live site mengembalikan 404 | N | D |
| WEB-85 | Publish | Klik Publish | Toast "Website published", status Published, muncul View live site / Unpublish / Publish changes | P | D |
| WEB-86 | Link View live site | Cek link | href `/sites/{subdomain}.optimark.app`, `target=_blank` | P | D |
| WEB-87 | Live site (pemilik) | Buka live site | Judul tab "Home · {nama}", konten tampil | P | D |
| WEB-88 | Live site tanpa login | Pengunjung anonim membuka live site | Konten tampil (saat ini diarahkan ke login) | N | D, **Bug** |
| WEB-89 | Publish changes | Publish → tambah komponen → Publish changes | Perubahan baru tampil di live site setelah Publish changes | P | D |
| WEB-90 | Unpublish | Publish → Unpublish | Status Draft; kartu tanpa View live site | P | D |
| WEB-91 | Unpublish menutup akses publik | Publish → Unpublish → panggil API live site | 404 (saat ini masih 200 dan konten dikirim) | N | D, **Bug** |
| WEB-92 | Halaman tambahan di live | Tambah "About Us" → Publish → buka `/about-us` | Judul "About Us · {nama}" | P | D |
| WEB-93 | SEO Title di live | SEO Title → Publish → buka live | Judul tab = SEO Title | P | D |
| WEB-94 | Subdomain tidak terdaftar | Buka `/sites/tidak-ada-xxx.optimark.app` | "This site is not available - ... has not been published yet, or the address is incorrect." | N | Aman |

### O. Settings (subdomain & custom domain)

| ID | Skenario | Langkah singkat | Hasil yang diharapkan | Tipe | Run |
|---|---|---|---|---|---|
| WEB-95 | Halaman Settings | Kartu → Settings | `/my-website/{id}/settings`, "Website Settings", subdomain saat ini, Save Subdomain, "No custom domains yet." | P | D |
| WEB-96 | Ubah subdomain | Subdomain baru → Save | Tersimpan; kartu memakai alamat baru | P | D |
| WEB-97 | Subdomain tidak valid | "bad sub!" → Save | Pesan validasi; subdomain lama tetap | N | D |
| WEB-98 | Subdomain dikosongkan | Kosongkan kolom | Save Subdomain nonaktif | N | D |
| WEB-99 | Subdomain milik website lain | Isi subdomain website lain → Save | Ditolak "already taken"; subdomain lama tetap | N | D |
| WEB-100 | Custom domain kosong | Kolom domain kosong | Add nonaktif | N | D |
| WEB-101 | Custom domain tidak valid | "bukan domain" → Add | Toast "Enter a valid domain, e.g. www.example.com" | N | D |
| WEB-102 | Tambah custom domain | Domain valid → Add | Toast "Domain added. Configure the DNS records below.", status Pending, record TXT `_optimark-verify.{domain}` + CNAME `@ → sites.optimark.ai`, Verify, Remove | P | D |
| WEB-103 | Verify tanpa DNS | Verify tanpa membuat record DNS | Tetap Pending / gagal (saat ini langsung Verified) | N | D, **Bug** |
| WEB-104 | Hapus domain → batal | Remove → Cancel | Dialog "Remove this domain?"; domain tetap ada | N | D |
| WEB-105 | Hapus domain | Remove → Delete | Domain hilang, juga setelah reload | P | D |
| WEB-106 | Back to websites | Klik Back to websites | Kembali ke daftar | P | D |

### P. End-to-end

| ID | Jalur flowchart | Langkah | Hasil yang diharapkan | Run |
|---|---|---|---|---|
| WEB-E2E-01 | Scratch → Builder → Preview → Publish → Live | Buat dari nol, tambah FAQ, Preview, Publish, buka live site, cek daftar | Live site berisi deskripsi + FAQ, judul "Home · {nama}", kartu Published | D |
| WEB-E2E-02 | Template → Publish → Settings (ganti subdomain) | Template Minimal, Publish, ganti subdomain | Live site tersedia di alamat baru, alamat lama "not available" | D |
| WEB-E2E-03 | AI → Pages → Publish | AI Restaurant, tambah halaman Menu, Publish | Halaman `/menu` terbuka dengan judul "Menu · {nama}" | D, T |
| WEB-E2E-04 | Tidak buat baru → Edit yang ada → Publish changes | Publish, buka dari daftar (Edit), tambah FAQ, Publish changes | Live site menampilkan FAQ | D |
| WEB-E2E-05 | Publish → Settings custom domain → hapus | Publish, tambah domain, cek DNS, Remove | Pending + instruksi DNS, lalu kembali "No custom domains yet." | D |
| WEB-E2E-06 | Publish sekarang? Tidak → Tetap Draft → Selesai | Buat, tambah FAQ, jangan publish | Kartu Draft tanpa View live site, API live 404 | D |

## Bug yang ditemukan saat eksplorasi

| No | Test | Ringkasan | Dampak |
|---|---|---|---|
| 1 | WEB-91 | Website yang sudah **Unpublish masih dikirim** oleh API publik `/api/public/websites/resolve` (kolom `publishedAt` tidak dikosongkan) | Tinggi: konten yang ditarik pemilik masih bisa diakses |
| 2 | WEB-88 | Live site `/sites/...` **meminta login** untuk pengunjung anonim | Tinggi: website publik tidak bisa dibuka pengunjung |
| 3 | WEB-103 | Custom domain langsung **Verified** tanpa record DNS (`example.com`). Mungkin di-mock di staging, perlu konfirmasi dev | Tinggi kalau terjadi juga di production |
| 4 | WEB-22 | Subdomain `admin`, `www`, `api`, `app` dianggap available | Sedang: risiko bentrok dengan subdomain sistem |
| 5 | WEB-23 | Subdomain 64 karakter dianggap available (batas DNS 63) | Sedang: website tidak bisa diakses lewat DNS |
| 6 | WEB-40 | Bentrok subdomain saat submit (409) hanya menampilkan "Failed to create website" | Sedang: pengguna tidak tahu penyebabnya |
| 7 | WEB-37 | Back di langkah 2 AI kembali ke daftar, data hilang | Sedang (UX) |
| 8 | WEB-09 | Tidak ada cara menghapus website dari UI | Sedang |
| 9 | WEB-71 | Hex warna tidak valid diterima, diam-diam menjadi #000000 | Rendah |
| 10 | WEB-72 | Reset warna menjadi #65a30d, bukan nilai awal #3b82f6 (perlu konfirmasi desain) | Rendah |
| 11 | WEB-73 | Base Font Size -5 dan Max Width 0 tersimpan | Rendah |
| 12 | WEB-66 | Social Image URL "bukan-url" tersimpan tanpa validasi | Rendah |
| 13 | WEB-68 | Link navigasi kosong tersimpan | Rendah |
| 14 | WEB-77 | Upload PDF ditolak server (400) tanpa pesan di UI | Rendah (UX) |
| 15 | WEB-80 | AI Assistant tetap jalan dengan prompt kosong dan diam-diam memakai jawaban fallback | Rendah (UX) |
| 16 | WEB-48 | Cari blok tanpa hasil tidak menampilkan pesan | Rendah (UX) |

Catatan tambahan (bukan test terpisah): Save settings, Save navigation, Save tokens, Duplicate page, dan Unpublish tidak menampilkan toast sukses, sehingga pengguna tidak tahu apakah aksinya berhasil.

## Cara menjalankan

```powershell
npm run test:staging:e2e -- tests/staging/e2e/my-website                  # 33 test aman
npm run test:staging:e2e:destructive -- tests/staging/e2e/my-website # + test yang membuat website (dihapus otomatis)
npm run test:staging:e2e:all -- tests/staging/e2e/my-website              # semua, termasuk AI (tokens)
npm run test:staging:e2e -- tests/staging/e2e/my-website --grep "WEB-26"  # satu test
```
