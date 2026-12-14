# UI Compare — data desain & helper

Folder ini **tidak berisi test**. Isinya data desain dan helper yang dipakai suite
[UI checking](../../tests/staging/ui-checking/README.md) (`tests/staging/ui-checking/`).

| File | Isi |
|---|---|
| `design-spec.ts` | **Nilai desain** dari Figma/artifact (teks, ukuran, urutan) per fitur: `MEDIA`, `BRAND_HUB`, `IMAGE_GEN`, `AUTH`. Desain berubah? Edit file ini saja. |
| `ui-helpers.ts` | Helper cek teks dua bahasa, urutan, dan CSS |
| `responsive-helpers.ts` | Cek kerapian layar kecil (`auditLayout`): tidak melebar ke samping, tidak terpotong, tidak saling menimpa, area sentuh ≥ 32px, dialog muat di layar. Daftar ukuran layar ada di `VIEWPORTS` (tablet 768, HP 390, HP kecil 360, HP landscape 844). |

## Cara kerja singkat

1. Nilai "benar" diambil dari `design-spec.ts`.
2. Test di `tests/staging/ui-checking/` membaca UI staging lalu membandingkannya (`expect.soft`: semua selisih dilaporkan sekaligus).
3. Label ditulis `{ id, en }` karena desain berbahasa Indonesia sedangkan staging berbahasa Inggris.
   Test menerima salah satu; `STRICT_LANGUAGE=true` hanya menerima Indonesia.

Cara menjalankan, daftar test, dan arti hasil: lihat [tests/staging/ui-checking/README.md](../../tests/staging/ui-checking/README.md).
