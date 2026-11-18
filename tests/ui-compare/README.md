# UI Compare: Figma vs Staging

Folder ini berisi **data desain bersama** (`design-spec.ts`) dan helper untuk cek UI staging vs desain Figma/UX.
Test per fitur sekarang ada di `../ui-checking/` (Brand Hub, Image Generator, Media Library, Auth).

| File | Fitur | ID test |
|---|---|---|
| `../ui-checking/brand-hub.spec.ts` | **Brand Hub** (desktop, tablet, handphone; menggantikan BHUI/BHRS lama, lihat README di folder itu) | BHCK-01 .. BHCK-71 |
| `../ui-checking/image-generator.spec.ts` | **Image Generator** (Template, detail, kotak prompt, Use template, Riwayat, tablet/HP; menggantikan TPLUI lama) | IGCK-01 .. IGCK-58 |
| `../ui-checking/media-library.spec.ts` | **Media Library** (desktop, alur data, tablet dan handphone; lihat README di folder itu) | MLCK-01 .. MLCK-87 |
| `responsive-helpers.ts` | Pemeriksa kerapian layar kecil (overflow, menimpa, terpotong, area sentuh, dialog) | - |
| `design-spec.ts` | **Data desain** (teks, ukuran, urutan dari Figma) | - |
| `ui-helpers.ts` | Helper cek teks, urutan, CSS | - |

## Cara jalan

```bash
npm run test:ui                                  # semua cek UI
npm run test:ui -- brand-hub.spec.ts             # satu fitur
npm run test:ui -- --grep "BHCK-03"              # satu test
STRICT_LANGUAGE=true npm run test:ui             # wajib teks Indonesia seperti Figma
npm run report:ui                                # buka laporan HTML
```

Cek UI (folder ini + `../ui-checking/`) sengaja **terpisah dari `tests/e2e/`**: ini pengecekan UI/UX (desain vs staging), bukan test alur E2E.
Memakai konfigurasi sendiri `playwright.ui.config.ts`, dan `npm test` (E2E) tidak ikut menjalankannya.

Run default (`npm run test:ui`) aman: tidak menyimpan/menghapus data dan tidak memakai token AI (dialog selalu ditutup dengan Batal).
Test bertag `@destructive` (Media Library grup L, alur email Auth) hanya jalan lewat `npm run test:ui:destructive` dan selalu membersihkan datanya.

## Cara kerja

1. Nilai "benar" ada di `design-spec.ts`. Desain berubah? Edit file itu saja.
2. Test membaca UI staging lalu membandingkannya (`expect.soft` = semua selisih dalam satu test dilaporkan sekaligus).
3. Label ditulis `{ id, en }` karena Figma berbahasa Indonesia sedangkan staging berbahasa Inggris. Test menerima salah satu; `STRICT_LANGUAGE=true` hanya menerima Indonesia.

## Arti hasil

- **passed**: UI staging sama dengan desain.
- **`bug: ...` (expected failure)**: selisih desain yang sudah terkonfirmasi, alasannya tertulis di test. Kalau dev memperbaiki, test akan lolos dan ditandai gagal -> lepas tanda `bug`-nya.
- **skipped**: tidak ada data untuk diuji (akun QA belum punya media, galeri template kosong). Bukan berarti lolos.

## Tampilan responsif (tablet dan handphone)

Grup J di `../ui-checking/brand-hub.spec.ts` (Brand Hub), grup H di `../ui-checking/image-generator.spec.ts` (Image Generator),
grup M di `../ui-checking/media-library.spec.ts` (Media Library), dan grup G di `../ui-checking/auth.spec.ts` (Auth)
memastikan UI tetap rapi dan menu tidak berantakan di layar kecil. Tiap test dijalankan di 4 ukuran (`VIEWPORTS` di `responsive-helpers.ts`):
tablet 768x1024, handphone 390x844, handphone kecil 360x640, handphone landscape 844x390.
Judul test memuat ukuran layarnya, mis. `BHCK-62 [handphone 390] ...`.

Yang diperiksa otomatis (`auditLayout`): halaman tidak melebar ke samping, elemen tidak terpotong di tepi layar,
teks tombol/tab tidak terpotong atau pecah baris, tidak ada tombol saling menimpa, area sentuh >= 32px,
dan dialog muat di layar (bisa di-scroll di dalamnya, tombol aksi terjangkau).

```bash
npm run test:ui -- --grep "Tablet & Handphone"
npm run test:ui -- --grep "handphone 390"
npm run test:ui -- --grep "BHCK-62"
```

Temuan terkonfirmasi ditulis di bagian atas tiap file spec: objek `BUG` (desktop), `KNOWN_BUGS_MOBILE` (kunci `ID-nomor|ukuran layar`), atau `KNOWN_BUGS` di Auth,
lalu test-nya diharapkan gagal. Kalau dev memperbaiki, test akan ditandai gagal: hapus barisnya.
