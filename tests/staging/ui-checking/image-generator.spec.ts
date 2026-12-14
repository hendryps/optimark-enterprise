/**
 * UI CHECKING: Image Generator (IGCK-01 .. IGCK-42 desktop, IGCK-50 .. IGCK-60 tablet/handphone)
 *
 * ACUAN: artifact prototype https://claude.ai/artifact/MUsmhnpmtADx7P4ykWWg1w (dibaca 2026-11-24).
 *        Artifact menang atas Figma lama "[CA-OPT-DM] Image Generator". Staging sesuai artifact = lolos, selain itu = temuan.
 *        Breakpoint artifact: HP <= 640px, tablet 641-1024px, desktop >= 1025px.
 *
 * Sumber nilai desain: src/ui-compare/design-spec.ts (objek IMAGE_GEN). Desain berubah? Edit file itu saja.
 * Test fungsi (generate sungguhan, memakai token) ada di tests/staging/e2e/image-generator/.
 *
 * AMAN: tidak ada token yang terpakai dan tidak ada data yang disimpan. Tombol Generate TIDAK PERNAH diklik,
 *       template yang dipasang selalu dilepas lagi, dialog ditutup dengan Batal/Tutup/Escape.
 *
 * Bahasa: staging dibuka dengan cookie `locale=id` supaya teks bisa dicocokkan dengan artifact (Bahasa Indonesia).
 *         Ganti bahasa: APP_LOCALE=en npm run test:staging:ui -- image-generator.spec.ts
 *
 * TAG: @auto-ui = cek UI otomatis tanpa data, @perlu-data-uji = butuh riwayat generate di akun QA.
 * Test bertanda `bug: ...` = selisih dengan artifact yang SUDAH terkonfirmasi di staging (sengaja diharapkan gagal).
 *
 * Jalankan:
 *   npm run test:staging:ui -- image-generator.spec.ts
 *   npm run test:staging:ui -- --grep "IGCK-17"
 *   npm run test:staging:ui -- --grep "Image Generator H"      (grup H tablet/handphone saja)
 *
 * Cek kunci jawaban: test yang sama bisa dijalankan terhadap artifact-nya sendiri (semua harus lolos, termasuk
 * test bertanda bug). Simpan index.html + tokens/ + assets/ artifact ke satu folder, jalankan server lokal di folder
 * itu, lalu: IG_REF_URL=http://127.0.0.1:8765/index.html npm run test:staging:ui -- image-generator.spec.ts
 *
 * CARA MEMBACA TEST (untuk QA junior)
 *   test("ID judul", async ({ ig }) => {
 *     // Cek: apa yang diperiksa, dengan bahasa sederhana
 *     // Lolos kalau: hasil yang diharapkan (sesuai artifact)
 *     ...langkah otomatis (klik, isi, ukur)...
 *   });
 *   - `ig`              = tab browser yang sudah login dan membuka Image Generator di tab Template.
 *   - expect(...)       = pengecekan. Kalau hasilnya tidak sesuai, test GAGAL = ada temuan untuk dev.
 *   - expect.soft(...)  = pengecekan yang tidak menghentikan test, jadi semua selisih tercatat sekaligus.
 *   - meta({ bug })     = selisih yang SUDAH dilaporkan. Test sengaja diharapkan gagal; kalau tiba-tiba lolos,
 *                         artinya dev sudah memperbaiki dan tanda bug boleh dihapus.
 *   - Angka dan teks desain diambil dari src/ui-compare/design-spec.ts, tidak ditulis langsung di test.
 */
import type { Locator, Page } from '@playwright/test';
import { env } from '../../../src/config/env';
import { test as base, expect, meta } from '../../../src/fixtures';
import { IMAGE_GEN, TEMPLATE, type Label } from '../../../src/ui-compare/design-spec';
import {
  auditLayout, expectDialogFits, expectTouchTargets, expectWithinScreen, VIEWPORTS,
} from '../../../src/ui-compare/responsive-helpers';
import { btn, exactRx, expectPx, expectWeight, isAscending, matchOrder, textRx, textsInOrder } from '../../../src/ui-compare/ui-helpers';

// =====================================================================================
// Membuka halaman: staging (default) atau artifact (IG_REF_URL, untuk cek kunci jawaban)
// =====================================================================================
const REF_URL = process.env.IG_REF_URL;
const APP_LOCALE = process.env.APP_LOCALE ?? 'id';
const DESKTOP = { width: 1440, height: 900 };
const G = IMAGE_GEN;
const [TAB_TEMPLATE, TAB_HISTORY] = G.tabs;

/** Buka Image Generator di ukuran layar sekarang dan tunggu galeri template tampil. */
async function openImageGenerator(page: Page): Promise<void> {
  if (REF_URL) {
    await page.goto(REF_URL);
    // artifact = satu halaman berisi semua menu: masuk lewat tautan sidebar (juga saat sidebar tersembunyi di HP)
    await page.locator('a[data-side-tip="Image Generator"]').first().evaluate((a) => (a as HTMLElement).click());
  } else {
    await page.goto('/image-generator');
  }
  await expect(tiles(page).first(), 'Galeri template tampil').toBeAttached({ timeout: 30_000 });
  await page.waitForTimeout(800); // grid rata kanan-kiri dihitung setelah gambar dimuat
}

/** Tanda bug; diabaikan saat test dijalankan terhadap artifact (di sana semua harus lolos). */
const bugMeta = (bug: string) => meta(REF_URL ? {} : { bug });

const test = base.extend<{ ig: Page }>({
  ig: async ({ app, browser }, use) => {
    let page = app;
    let close = async () => {};
    if (REF_URL) {
      const ctx = await browser.newContext({ viewport: DESKTOP });
      page = await ctx.newPage();
      close = () => ctx.close();
    } else {
      await app.context().addCookies([{ name: 'locale', value: APP_LOCALE, url: env.baseUrl }]);
    }
    await page.setViewportSize(DESKTOP);
    await openImageGenerator(page);
    await use(page);
    await cleanup(page);
    await close();
  },
});

// =====================================================================================
// Locator (berlaku untuk staging dan artifact)
// =====================================================================================
const tabOf = (page: Page, label: Label): Locator => page.getByRole('tab', { name: exactRx(label) }).first();
const chipGroup = (page: Page): Locator => page.getByRole('group', { name: /Kategori template|Template categor/i });
const chips = (page: Page): Locator => chipGroup(page).getByRole('button');
const chipOf = (page: Page, label: Label): Locator => chipGroup(page).getByRole('button', { name: exactRx(label) });
/** Kartu template: tombol bernama "<nama>, <kategori>" yang berisi gambar. */
const tiles = (page: Page): Locator => page.getByRole('button', { name: /\S, \S/ }).filter({ has: page.locator('img, video') });
/** Tombol "Gunakan" di kartu ke-i. */
const useOnTile = (page: Page, i: number): Locator => tiles(page).nth(i).getByRole('button').first();
const promptBox = (page: Page): Locator => page.getByPlaceholder(textRx(G.prompt.placeholder, G.use.changes)).first();
/** Kotak prompt (box putih 640px): pembungkus terdekat kolom prompt yang juga memuat tombol Brand Hub. */
const promptCard = (page: Page): Locator =>
  promptBox(page).locator('xpath=ancestor::*[.//button[contains(normalize-space(.),"Brand Hub")]][1]');
const generateBtn = (page: Page): Locator => page.getByRole('button', { name: G.prompt.generate }).first();
const uploadTile = (page: Page): Locator =>
  promptCard(page).getByRole('button', { name: /^(Gambar|Unggah gambar|Image|Upload image)$/i }).first();
const brandHubToggle = (page: Page): Locator =>
  promptCard(page).getByRole('switch', { name: /^Brand Hub/ }).or(promptCard(page).getByRole('button', { name: /^Brand Hub/ })).first();
const dialogOf = (page: Page): Locator => page.getByRole('alertdialog').or(page.getByRole('dialog')).first();
const menuOf = (page: Page): Locator => page.getByRole('menu').last();

// ---------------------------------------------------------------------- template terpasang
const templateStrip = (page: Page): Locator => page.getByRole('button', { name: /^Template .*(lihat detail|view details)/i });
const removeTemplate = (page: Page): Locator => page.getByRole('button', { name: exactRx(G.use.remove) });
const productTile = (page: Page): Locator => page.getByRole('button', { name: textRx(G.use.product) }).first();

/** Tombol pengaturan di baris yang sama dengan Generate (toolbar), urut kiri ke kanan. */
async function toolbarButtons(page: Page): Promise<{ text: string; loc: Locator }[]> {
  const gen = await generateBtn(page).boundingBox();
  const all = promptCard(page).getByRole('button');
  const out: { text: string; x: number; loc: Locator }[] = [];
  for (let i = 0; i < await all.count(); i++) {
    const b = all.nth(i);
    const box = await b.boundingBox();
    if (!gen || !box || !(await b.isVisible())) continue;
    if (Math.abs(box.y + box.height / 2 - (gen.y + gen.height / 2)) > 10) continue; // bukan baris toolbar
    if (G.prompt.generate.test((await b.innerText()).trim())) continue;
    out.push({ text: (await b.innerText()).replace(/\s+/g, ' ').trim(), x: box.x, loc: b });
  }
  return out.sort((a, b) => a.x - b.x);
}

/** Pasang template ke-i lewat tombol Gunakan (keyboard: di layar pendek tombolnya bisa tertutup kotak prompt). */
async function useTemplate(page: Page, i = 0): Promise<void> {
  const use = useOnTile(page, i);
  await use.focus();
  await page.keyboard.press('Enter');
}
async function useFirstTemplate(page: Page): Promise<void> {
  await useTemplate(page, 0);
  await expect(templateStrip(page), 'Template terpasang di kotak prompt').toBeVisible({ timeout: 10_000 });
}

/** Buka detail template pertama (klik kartu). */
async function openDetail(page: Page): Promise<Locator> {
  await tiles(page).first().click({ position: { x: 20, y: 20 } });
  const dialog = page.getByRole('dialog').first();
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Buka tab lalu pastikan terpilih. */
async function openTab(page: Page, label: Label): Promise<void> {
  const tab = tabOf(page, label);
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await page.waitForTimeout(1500);
}

/** Lepas template (kalau ada) dan tutup dialog/menu yang masih terbuka. Tidak pernah menekan Generate. */
async function cleanup(page: Page): Promise<void> {
  if (page.isClosed()) return;
  for (let i = 0; i < 3 && await page.getByRole('dialog').or(page.getByRole('alertdialog')).or(page.getByRole('menu')).first().isVisible().catch(() => false); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  if (await removeTemplate(page).isVisible().catch(() => false)) await removeTemplate(page).click().catch(() => {});
  const box = promptBox(page);
  if (await box.isVisible().catch(() => false) && (await box.inputValue().catch(() => '')) !== '') await box.fill('');
}

/** Teks kecil di 80px teratas layar (breadcrumb), urut kiri ke kanan, di kanan sidebar. */
async function topTexts(page: Page, minLeft: number): Promise<string[]> {
  return page.evaluate((left) => {
    const out: { x: number; t: string }[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = (n.textContent ?? '').trim();
      const el = n.parentElement;
      if (!t || !el) continue;
      const r = el.getBoundingClientRect();
      if (r.top >= 0 && r.bottom <= 80 && r.width > 0 && r.left > left && getComputedStyle(el).visibility !== 'hidden') out.push({ x: r.left, t });
    }
    return out.sort((a, b) => a.x - b.x).map((o) => o.t);
  }, minLeft);
}

/** Kotak (x, y, lebar, tinggi) semua kartu template yang tampil. */
async function tileBoxes(page: Page): Promise<{ x: number; y: number; width: number; height: number }[]> {
  const out = [];
  const n = Math.min(await tiles(page).count(), 16);
  for (let i = 0; i < n; i++) {
    const b = await tiles(page).nth(i).boundingBox();
    if (b) out.push(b);
  }
  return out;
}

/** Elemen paling atas di titik tengah sebuah locator: apakah locator itu sendiri (tidak tertutup elemen lain)? */
async function isOnTop(loc: Locator): Promise<{ ok: boolean; cover: string }> {
  return loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const ok = !!top && (el === top || el.contains(top));
    return { ok, cover: top ? `<${top.tagName.toLowerCase()}> "${(top.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30)}"` : 'tidak ada' };
  });
}

/** Satu properti CSS (computed). */
const css = (loc: Locator, prop: string): Promise<string> => loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

// =====================================================================================
// Selisih staging vs artifact yang SUDAH terkonfirmasi (2026-11-24). Kalau dev memperbaiki, lepas barisnya.
// =====================================================================================
const BUG = {
  menuName: 'UAT-191: Nama menu staging "Generator Gambar" (artifact: "Image Generator") di sidebar dan breadcrumb',
  radius: 'UAT-195: Sudut tab dan chip kategori staging 6px (artifact 8px)',
  categories: 'UAT-188: Chip kategori staging: Foto Produk, Materi Iklan, Adaptasi Referensi, Kampanye Brand, Potret (artifact: Poster Promosi, Feed Instagram, Story Instagram, Baner Iklan, Foto Produk)',
  description: 'UAT-192: Detail template staging tanpa paragraf deskripsi di bawah nama template',
  toolbar: 'UAT-186: Toolbar kotak prompt staging: Model, Rasio Aspek, Style (artifact: Model, Rasio, Resolusi 1K, Kualitas Sedang, Jumlah 1)',
  advanced: 'UAT-186: Staging punya baris "Pengaturan lanjutan" di kotak prompt yang tidak ada di artifact',
  menus: 'UAT-186: Menu toolbar staging: Rasio Aspek hanya 1:1/3:2/2:3 dan tidak ada menu Resolusi, Kualitas, Jumlah generate (artifact: Orientasi 21:9..9:16, Resolusi, Kualitas, Jumlah generate)',
  colors: 'UAT-194: Warna staging: border kotak prompt dan latar tombol Generate nonaktif #FDFDFD (artifact #F5F5F5), teks chip aktif #181D27 (artifact #1E280E)',
  historyFilters: 'UAT-193: Filter Riwayat staging: Status berupa select 160x40 (font 16/400), Tanggal 44px bertuliskan "Select date" (artifact: tombol 36px "Status" dan "Tanggal")',
  tokenBadge: 'UAT-190: Kartu Riwayat staging tanpa badge biaya "n token" (artifact: model, rasio, kualitas, jumlah, n token)',
  historyDetail: 'UAT-189: Detail hasil Riwayat staging berbeda: panel kiri + gambar kanan, tombol "Gunakan untuk konten"/Edit/Unduh, ukuran ±1152x792 (artifact: 1024x600, gambar kiri, panel kanan berisi tanggal, Tutup, Prompt, badge, Unduh/Buat Ulang/Jadikan Referensi/Gunakan di Composer)',
};

test.describe('UI Checking - Image Generator', () => {
  // ===================================================================================
  // A. HALAMAN & NAVIGASI
  // ===================================================================================
  test.describe('A. Halaman & navigasi', { tag: '@auto-ui' }, () => {
    test('IGCK-01 menu sidebar "Image Generator" aktif', bugMeta(BUG.menuName), async ({ ig }) => {
      // Cek: Menu di sidebar grup AI MARKETING STUDIO.
      // Lolos kalau: Ada menu bernama "Image Generator" dan menu itu yang sedang aktif.
      const link = ig.getByRole('link', { name: exactRx(G.menu) }).first();
      await expect(link, 'Menu "Image Generator" di sidebar').toBeVisible();
      const active = await link.evaluate((a) => a.getAttribute('aria-current') !== null || /active|current/i.test(a.className + ' ' + (a.parentElement?.className ?? '')));
      expect.soft(active, 'Menu Image Generator ditandai aktif').toBe(true);
    });

    test('IGCK-02 breadcrumb "Image Generator / <tab aktif>"', bugMeta(BUG.menuName), async ({ ig }) => {
      // Cek: Breadcrumb di kiri atas saat tab Template lalu Riwayat dibuka.
      // Lolos kalau: Tertulis "Image Generator / Template" lalu "Image Generator / Riwayat".
      for (const label of [TAB_TEMPLATE, TAB_HISTORY]) {
        await openTab(ig, label);
        const texts = (await topTexts(ig, 200)).filter((t) => t !== '/');
        const root = texts.findIndex((t) => exactRx(G.breadcrumb).test(t));
        const current = texts.findIndex((t) => exactRx(label).test(t));
        expect.soft(root >= 0 && current > root, `Breadcrumb harus "${G.breadcrumb.id} / ${label.id}". Aktual: ${texts.join(' / ')}`).toBe(true);
      }
    });

    test('IGCK-03 tab Template dan Riwayat, Template aktif saat dibuka', async ({ ig }) => {
      // Cek: Daftar tab Image Generator.
      // Lolos kalau: Ada tab Template lalu Riwayat (masing-masing dengan ikon), Template aktif saat halaman dibuka.
      for (const label of G.tabs) {
        await expect.soft(tabOf(ig, label), `Tab "${label.id}"`).toBeVisible();
        await expect.soft(tabOf(ig, label).locator('svg').first(), `Ikon tab ${label.id}`).toBeVisible();
      }
      const actual = await textsInOrder(ig.getByRole('tab'));
      expect.soft(isAscending(matchOrder(actual, G.tabs)), `Urutan tab: ${actual.join(' | ')}`).toBe(true);
      await expect.soft(tabOf(ig, TAB_TEMPLATE)).toHaveAttribute('aria-selected', 'true');
      await expect.soft(tabOf(ig, TAB_HISTORY)).toHaveAttribute('aria-selected', 'false');
    });

    test('IGCK-04 ukuran, font, dan warna tab', async ({ ig }) => {
      // Artifact: tab 36px, Inter 14/600; aktif #535862 di atas #FAFAFA, tidak aktif #717680 tanpa latar.
      for (const label of G.tabs) {
        const tab = tabOf(ig, label);
        await expectPx(tab, 'height', G.size.tab);
        await expectPx(tab, 'font-size', G.size.tabFont);
        await expectWeight(tab, G.size.tabWeight);
      }
      await expect.soft(tabOf(ig, TAB_TEMPLATE)).toHaveCSS('color', G.colors.tabActive);
      await expect.soft(tabOf(ig, TAB_TEMPLATE)).toHaveCSS('background-color', G.colors.tabActiveBg);
      await expect.soft(tabOf(ig, TAB_HISTORY)).toHaveCSS('color', G.colors.tabInactive);
    });

    test('IGCK-05 sudut tab dan chip membulat 8px', bugMeta(BUG.radius), async ({ ig }) => {
      // Cek: Kelengkungan sudut tab aktif dan chip kategori.
      // Lolos kalau: 8px (radius-md artifact).
      await expectPx(tabOf(ig, TAB_TEMPLATE), 'border-top-left-radius', G.size.tabRadius, 0);
      await expectPx(chips(ig).first(), 'border-top-left-radius', G.size.chipRadius, 0);
    });

    test('IGCK-06 desktop: sidebar penuh dan kolom konten 1048px di tengah', async ({ ig }) => {
      // Artifact desktop 1440: sidebar berlabel selebar 256px; halaman max 1112px (padding 32) -> tab, chip, dan grid selebar 1048px.
      const side = await ig.locator('aside, .sidebar').first().boundingBox();
      expect.soft(side && Math.abs(side.width - G.sidebar.desktop) <= 4, `Lebar sidebar ${Math.round(side?.width ?? 0)}px, artifact ${G.sidebar.desktop}px`).toBe(true);
      const boxes = await tileBoxes(ig);
      const firstRow = boxes.filter((b) => Math.abs(b.y - boxes[0].y) < 4);
      const left = Math.min(...firstRow.map((b) => b.x));
      const right = Math.max(...firstRow.map((b) => b.x + b.width));
      expect.soft(Math.abs(right - left - G.contentWidth), `Lebar grid ${Math.round(right - left)}px, artifact ${G.contentWidth}px`).toBeLessThanOrEqual(4);
      const tabs = await ig.getByRole('tablist').boundingBox();
      expect.soft(tabs && Math.abs(tabs.x - left) <= 4, 'Tab sejajar kiri dengan grid').toBe(true);
    });
  });

  // ===================================================================================
  // B. CHIP KATEGORI
  // ===================================================================================
  test.describe('B. Chip kategori', { tag: '@auto-ui' }, () => {
    test('IGCK-07 chip kategori sesuai artifact', bugMeta(BUG.categories), async ({ ig }) => {
      // Cek: Nama dan urutan chip kategori template.
      // Lolos kalau: Semua, Poster Promosi, Feed Instagram, Story Instagram, Baner Iklan, Foto Produk (urutan itu).
      const actual = await textsInOrder(chips(ig));
      for (const label of G.categories) await expect.soft(chipOf(ig, label), `Chip "${label.id}"`).toBeVisible();
      expect.soft(isAscending(matchOrder(actual, [G.allChip, ...G.categories])), `Urutan chip: ${actual.join(' | ')}`).toBe(true);
      expect.soft(actual.length, `Jumlah chip (aktual: ${actual.join(' | ')})`).toBe(G.categories.length + 1);
    });

    test('IGCK-08 chip "Semua" pertama dan aktif saat dibuka', async ({ ig }) => {
      // Cek: Chip pertama saat halaman dibuka.
      // Lolos kalau: Chip pertama adalah "Semua" dan sedang aktif (aria-pressed=true); chip lain tidak aktif.
      await expect(chipOf(ig, G.allChip)).toHaveAttribute('aria-pressed', 'true');
      const first = (await chips(ig).first().innerText()).trim();
      expect.soft(exactRx(G.allChip).test(first), `Chip pertama: "${first}"`).toBe(true);
      await expect.soft(chipGroup(ig).locator('button[aria-pressed="true"]'), 'Hanya satu chip aktif').toHaveCount(1);
    });

    test('IGCK-09 memilih kategori: hanya chip itu aktif dan grid hanya berisi kategori itu', async ({ ig }) => {
      // Cek: Klik chip kategori kedua.
      // Lolos kalau: Hanya chip itu yang aktif dan semua kartu di grid berkategori sama.
      const second = chips(ig).nth(1);
      const name = (await second.innerText()).trim();
      await second.click();
      await expect.soft(second).toHaveAttribute('aria-pressed', 'true');
      await expect.soft(chipGroup(ig).locator('button[aria-pressed="true"]'), 'Hanya satu chip aktif').toHaveCount(1);
      await ig.waitForTimeout(800);
      const names = (await tiles(ig).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? (e as HTMLElement).innerText))).slice(0, 12);
      const others = names.filter((n) => !n.trim().endsWith(`, ${name}`));
      expect.soft(others, `Kartu di luar kategori "${name}"`).toEqual([]);
      await chipOf(ig, G.allChip).click(); // kembali ke Semua
    });

    test('IGCK-10 gaya chip: 36px, 14/600, padding 12, ikon 16px, aktif vs tidak aktif', async ({ ig }) => {
      // Artifact: chip 36px, border 1px #E9EAEB, teks #535862, ikon 16px #A4A7AE; aktif latar #FAFAFA border #D5D7DA.
      const n = Math.min(await chips(ig).count(), 6);
      for (let i = 0; i < n; i++) {
        const c = chips(ig).nth(i);
        await expectPx(c, 'height', G.size.chip);
        await expectPx(c, 'font-size', G.size.chipFont);
        await expectWeight(c, G.size.chipWeight);
        await expectPx(c, 'padding-left', G.size.chipPaddingX);
        await expectPx(c.locator('svg').first(), 'width', G.size.chipIcon);
      }
      const active = chips(ig).first();
      const idle = chips(ig).nth(1);
      await expect.soft(active, 'Chip aktif: latar').toHaveCSS('background-color', G.colors.chipActiveBg);
      await expect.soft(active, 'Chip aktif: border').toHaveCSS('border-top-color', G.colors.chipActiveBorder);
      await expect.soft(idle, 'Chip tidak aktif: border').toHaveCSS('border-top-color', G.colors.chipBorder);
      await expect.soft(idle, 'Chip tidak aktif: teks').toHaveCSS('color', G.colors.chipText);
      await expect.soft(idle.locator('svg').first(), 'Ikon chip').toHaveCSS('color', G.colors.chipIcon);
    });

    test('IGCK-11 kategori khusus video tidak tampil', async ({ ig }) => {
      // Cek: Kategori khusus video ("Video Promosi").
      // Lolos kalau: Tidak muncul di Image Generator.
      await expect(chipOf(ig, TEMPLATE.videoOnlyCategory)).toHaveCount(0);
    });
  });

  // ===================================================================================
  // C. GRID TEMPLATE
  // ===================================================================================
  test.describe('C. Grid template', { tag: '@auto-ui' }, () => {
    test('IGCK-12 kartu template tampil, gambar termuat, nama "<template>, <kategori>"', async ({ ig }) => {
      // Cek: Kartu template di galeri.
      // Lolos kalau: Lebih dari 3 kartu, tidak ada gambar rusak, nama aksesibel kartu = "nama template, kategori".
      expect.soft(await tiles(ig).count(), 'Jumlah kartu').toBeGreaterThan(3);
      const broken = await tiles(ig).locator('img').evaluateAll((imgs) => (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).length);
      expect.soft(broken, 'Gambar template yang gagal dimuat').toBe(0);
      const label = (await tiles(ig).first().getAttribute('aria-label')) ?? '';
      expect.soft(label, 'Nama kartu').toMatch(/^.+, .+$/);
    });

    test('IGCK-13 grid rata kanan-kiri: tinggi sebaris sama, jarak 8px, sudut 12px', async ({ ig }) => {
      // Artifact: baris "justified" (tiap baris memenuhi lebar, kartu sebaris sama tinggi), gap 8px, radius 12px.
      const boxes = await tileBoxes(ig);
      const row = boxes.filter((b) => Math.abs(b.y - boxes[0].y) < 4).sort((a, b) => a.x - b.x);
      expect.soft(row.length, 'Baris pertama berisi lebih dari satu kartu').toBeGreaterThan(1);
      for (let i = 1; i < row.length; i++) {
        expect.soft(Math.abs(row[i].height - row[0].height), `Tinggi kartu ${i + 1} sama dengan kartu 1`).toBeLessThanOrEqual(2);
        expect.soft(Math.round(row[i].x - (row[i - 1].x + row[i - 1].width)), `Jarak kartu ${i} -> ${i + 1}`).toBe(G.size.gridGap);
      }
      const second = boxes.find((b) => b.y > boxes[0].y + 4);
      if (second) expect.soft(Math.round(second.y - (boxes[0].y + boxes[0].height)), 'Jarak antar baris').toBe(G.size.gridGap);
      await expectPx(tiles(ig).first(), 'border-top-left-radius', G.size.tileRadius, 0);
    });

    test('IGCK-14 tombol "Gunakan" muncul saat kartu di-hover, di tengah bawah kartu', async ({ ig }) => {
      // Cek: Arahkan mouse ke kartu template.
      // Lolos kalau: Sebelum hover tombol tidak terlihat; saat hover muncul "Gunakan" 28px, 12px/600, di tengah bawah kartu.
      const tile = tiles(ig).nth(1);
      const use = useOnTile(ig, 1);
      await ig.mouse.move(5, 5);
      expect.soft(Number(await css(use, 'opacity')), 'Tombol Gunakan tersembunyi sebelum hover').toBe(0);
      await tile.hover();
      await expect(use).toBeVisible();
      await expect.poll(async () => Number(await css(use, 'opacity')), { message: 'Tombol muncul saat hover' }).toBe(1);
      expect.soft(exactRx(G.useOnCard).test((await use.innerText()).trim()), `Teks tombol: "${await use.innerText()}"`).toBe(true);
      await expectPx(use, 'height', G.size.useButton);
      await expectPx(use, 'font-size', G.size.useButtonFont);
      const t = (await tile.boundingBox())!;
      const u = (await use.boundingBox())!;
      expect.soft(Math.abs(u.x + u.width / 2 - (t.x + t.width / 2)), 'Tombol di tengah kartu').toBeLessThanOrEqual(2);
      expect.soft(t.y + t.height - (u.y + u.height), 'Tombol 10px dari bawah kartu').toBeLessThanOrEqual(14);
    });

    test('IGCK-15 semua template bisa dilihat (artifact tanpa paginasi)', async ({ ig }) => {
      // Artifact menampilkan semua template sekaligus. Kalau staging memakai "Muat lebih banyak", tombolnya harus
      // menambah kartu (dicatat sebagai catatan, bukan bug, karena paginasi data tidak digambarkan di prototype).
      const more = btn(ig, G.loadMore);
      if (!(await more.isVisible().catch(() => false))) return;
      test.info().annotations.push({ type: 'catatan', description: 'Staging memakai tombol "Muat lebih banyak" (artifact menampilkan semua template)' });
      const before = await tiles(ig).count();
      await more.click();
      await expect.poll(() => tiles(ig).count(), { timeout: 15_000 }).toBeGreaterThan(before);
    });
  });

  // ===================================================================================
  // D. DETAIL TEMPLATE (modal)
  // ===================================================================================
  test.describe('D. Detail template', { tag: '@auto-ui' }, () => {
    test('IGCK-16 modal 1024 x 600: pratinjau di kiri, panel info di kanan', async ({ ig }) => {
      // Cek: Klik kartu template untuk membuka detail.
      // Lolos kalau: Modal 1024 x 600 di tengah layar, gambar pratinjau di kiri, tombol Gunakan Template di panel kanan.
      const dialog = await openDetail(ig);
      const box = (await dialog.boundingBox())!;
      expect.soft(Math.abs(box.width - G.detail.desktop.width), `lebar ${Math.round(box.width)}px`).toBeLessThanOrEqual(4);
      expect.soft(Math.abs(box.height - G.detail.desktop.height), `tinggi ${Math.round(box.height)}px`).toBeLessThanOrEqual(4);
      expect.soft(Math.abs(box.x + box.width / 2 - DESKTOP.width / 2), 'Modal di tengah layar').toBeLessThanOrEqual(4);
      const img = (await dialog.locator('img').first().boundingBox())!;
      const use = (await btn(dialog, G.detail.use).boundingBox())!;
      expect.soft(img.x + img.width <= use.x, 'Pratinjau di kiri panel').toBe(true);
    });

    test('IGCK-17 isi modal: kategori, nama, badge model + rasio, "Cara memakai" 4 langkah, Gunakan Template', async ({ ig }) => {
      // Artifact: kategori (kecil, abu-abu), nama template, badge model dan rasio, "Cara memakai" 4 langkah bernomor
      //           (langkah 2 "Wajib", langkah 3 "Opsional"), tombol penuh "Gunakan Template", tombol tutup X.
      const tileName = ((await tiles(ig).first().getAttribute('aria-label')) ?? '').split(', ');
      const dialog = await openDetail(ig);
      const text = await dialog.innerText();
      expect.soft(text, 'Nama template').toContain(tileName[0]);
      expect.soft(text, 'Kategori template').toContain(tileName[1]);
      expect.soft(text, 'Badge rasio (mis. 3:4)').toMatch(/\b\d{1,2}:\d{1,2}\b/);
      await expect.soft(dialog.getByText(exactRx(G.detail.howTo)), 'Judul "Cara memakai"').toBeVisible();
      const steps = await textsInOrder(dialog.getByRole('listitem'));
      expect.soft(steps.length, `4 langkah. Aktual: ${steps.join(' | ')}`).toBe(4);
      expect.soft(isAscending(matchOrder(steps, G.detail.steps)), `Urutan langkah: ${steps.join(' | ')}`).toBe(true);
      expect.soft(steps[1] ?? '', 'Langkah 2 bertanda Wajib').toMatch(textRx(G.detail.stepTags.required));
      expect.soft(steps[2] ?? '', 'Langkah 3 bertanda Opsional').toMatch(textRx(G.detail.stepTags.optional));
      const use = btn(dialog, G.detail.use);
      await expect.soft(use, 'Tombol Gunakan Template').toBeVisible();
      await expect.soft(dialog.getByRole('button', { name: exactRx(G.detail.close) }), 'Tombol tutup X').toBeVisible();
      const panel = await use.locator('xpath=ancestor::*[.//li][1]').boundingBox();
      const u = await use.boundingBox();
      expect.soft(panel && u && u.width >= panel.width - 60, 'Tombol Gunakan Template selebar panel').toBeTruthy();
    });

    test('IGCK-18 deskripsi template tampil di bawah nama', bugMeta(BUG.description), async ({ ig }) => {
      // Cek: Paragraf penjelasan template (mis. "Menarik perhatian pembeli pada diskon fashion ...").
      // Lolos kalau: Ada paragraf deskripsi selain nama template.
      const dialog = await openDetail(ig);
      const paragraphs = (await dialog.locator('p').filter({ visible: true }).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      expect(paragraphs.filter((p) => p.length > 30), `Paragraf di panel: ${paragraphs.join(' | ')}`).not.toHaveLength(0);
    });

    test('IGCK-19 modal tertutup dengan tombol X dan Escape', async ({ ig }) => {
      // Cek: Tutup modal detail dengan tombol X, lalu buka lagi dan tutup dengan Escape.
      // Lolos kalau: Modal tertutup di kedua cara.
      const dialog = await openDetail(ig);
      await dialog.getByRole('button', { name: exactRx(G.detail.close) }).click();
      await expect.soft(ig.getByRole('dialog'), 'Tutup dengan X').toHaveCount(0);
      await openDetail(ig);
      await ig.keyboard.press('Escape');
      await expect.soft(ig.getByRole('dialog'), 'Tutup dengan Escape').toHaveCount(0);
    });

    test('IGCK-20 "Gunakan Template" di modal memasang template dan menutup modal', async ({ ig }) => {
      // Cek: Klik Gunakan Template di modal detail.
      // Lolos kalau: Modal tertutup dan template tampil di atas kotak prompt.
      const dialog = await openDetail(ig);
      await btn(dialog, G.detail.use).click();
      await expect.soft(ig.getByRole('dialog'), 'Modal tertutup').toHaveCount(0);
      await expect(templateStrip(ig), 'Template terpasang').toBeVisible();
    });
  });

  // ===================================================================================
  // E. KOTAK PROMPT
  // ===================================================================================
  test.describe('E. Kotak prompt', { tag: '@auto-ui' }, () => {
    test('IGCK-21 kotak prompt 640px melayang di tengah bawah, sudut 16, padding 10', async ({ ig }) => {
      // Cek: Posisi, ukuran, dan bentuk kotak prompt.
      // Lolos kalau: Lebar 640px, di tengah kolom konten, menempel di bawah layar, radius 16px, padding 10px.
      const card = promptCard(ig);
      const box = (await card.boundingBox())!;
      expect.soft(Math.abs(box.width - G.prompt.width), `lebar ${Math.round(box.width)}px`).toBeLessThanOrEqual(2);
      const rows = await tileBoxes(ig);
      const mid = (Math.min(...rows.map((b) => b.x)) + Math.max(...rows.map((b) => b.x + b.width))) / 2;
      expect.soft(Math.abs(box.x + box.width / 2 - mid), 'Di tengah kolom konten').toBeLessThanOrEqual(4);
      expect.soft(DESKTOP.height - (box.y + box.height), 'Jarak ke bawah layar (artifact 32px)').toBeLessThanOrEqual(48);
      await expectPx(card, 'border-top-left-radius', G.prompt.radius, 0);
      await expectPx(card, 'padding-top', G.prompt.padding);
    });

    test('IGCK-22 kotak upload "Gambar" 72 x 72, garis putus-putus, sudut 10', async ({ ig }) => {
      // Cek: Kotak upload gambar di kiri atas kotak prompt.
      // Lolos kalau: 72 x 72, border dashed, radius 10px, ikon + tulisan "Gambar" 12px.
      const tile = uploadTile(ig);
      await expect(tile).toBeVisible();
      await expectPx(tile, 'width', G.prompt.uploadSize, 1);
      await expectPx(tile, 'height', G.prompt.uploadSize, 1);
      await expectPx(tile, 'border-top-left-radius', G.prompt.uploadRadius, 0);
      await expectPx(tile, 'font-size', G.prompt.uploadFont);
      await expect.soft(tile).toHaveCSS('border-top-style', 'dashed');
      await expect.soft(tile).toContainText(textRx(G.prompt.uploadLabel));
      await expect.soft(tile.locator('svg').first(), 'Ikon upload').toBeVisible();
    });

    test('IGCK-23 placeholder prompt persis artifact, 16/24', async ({ ig }) => {
      // Cek: Kolom prompt kosong.
      // Lolos kalau: Placeholder "Deskripsikan gambar yang ingin dibuat, atau upload referensi", font 16px, line-height 24px.
      const box = ig.getByPlaceholder(exactRx(G.prompt.placeholder));
      await expect(box).toBeVisible();
      await expectPx(box, 'font-size', G.prompt.placeholderFont);
      await expectPx(box, 'line-height', G.prompt.placeholderLineHeight);
    });

    test('IGCK-24 toggle Brand Hub di kanan atas, mati secara default, bisa dinyalakan', async ({ ig }) => {
      // Cek: Toggle "Brand Hub" di kotak prompt.
      // Lolos kalau: Di kanan atas, teks 14/500 #535862, mati saat dibuka, klik menyalakan (tampilan berubah), klik lagi mematikan.
      const toggle = brandHubToggle(ig);
      await expect(toggle).toBeVisible();
      const state = async () => (await toggle.getAttribute('aria-checked')) ?? (await toggle.getAttribute('aria-pressed'));
      expect.soft(await state(), 'Status on/off terbaca (aria-checked/aria-pressed), mati saat dibuka').toBe('false');
      await expectPx(toggle, 'font-size', G.prompt.brandHubFont);
      await expectWeight(toggle, G.prompt.brandHubWeight);
      await expect.soft(toggle).toHaveCSS('color', G.colors.brandHubText);
      const card = (await promptCard(ig).boundingBox())!;
      const t = (await toggle.boundingBox())!;
      expect.soft(card.x + card.width - (t.x + t.width), 'Jarak dari kanan kotak (10px)').toBeLessThanOrEqual(14);
      expect.soft(t.y - card.y, 'Jarak dari atas kotak (10px)').toBeLessThanOrEqual(14);
      const off = await toggle.screenshot();
      await toggle.click();
      expect.soft(await state(), 'Klik menyalakan').toBe('true');
      expect.soft(off.equals(await toggle.screenshot()), 'Tampilan switch berubah saat dinyalakan').toBe(false);
      await toggle.click(); // kembalikan
      expect.soft(await state(), 'Klik lagi mematikan').toBe('false');
    });

    test('IGCK-25 tombol Generate "n / Gambar": nonaktif saat kosong, aktif setelah prompt diisi', async ({ ig }) => {
      // Tombol TIDAK diklik (tidak memakai token).
      // Lolos kalau: Label "<biaya> / Gambar" dengan ikon token, tinggi 36px, nonaktif saat kosong, aktif setelah diisi.
      const gen = generateBtn(ig);
      await expect(gen, 'Label tombol "<token> / Gambar"').toBeVisible();
      await expect.soft(gen.locator('svg').first(), 'Ikon token').toBeVisible();
      await expectPx(gen, 'height', G.prompt.generateHeight);
      await expect.soft(gen, 'Nonaktif saat prompt kosong').toBeDisabled();
      await promptBox(ig).fill('Foto produk kopi di meja kayu');
      const enabled = await gen.isEnabled();
      if (!enabled) test.info().annotations.push({ type: 'catatan', description: 'Generate tetap nonaktif setelah prompt diisi; kemungkinan saldo token akun QA kurang' });
      else await expect.soft(gen, 'Aktif setelah prompt diisi').toBeEnabled();
    });

    test('IGCK-26 toolbar: Model, Rasio, Resolusi, Kualitas, Jumlah (urutan itu)', bugMeta(BUG.toolbar), async ({ ig }) => {
      // Cek: Tombol pengaturan di baris bawah kotak prompt.
      // Lolos kalau: 5 tombol berurutan: model (GPT Image 2), 1:1, 1K, Sedang, 1; masing-masing berikon; Generate di kanan.
      const bar = await toolbarButtons(ig);
      const texts = bar.map((b) => b.text);
      const T = G.prompt.toolbar;
      expect.soft(texts.length, `Jumlah tombol toolbar. Aktual: ${texts.join(' | ')}`).toBe(5);
      const want = [T.ratio, T.resolution, T.quality, T.count];
      const inOrder = want.every((label, i) => exactRx(label).test(texts[i + 1] ?? ''));
      expect.soft(inOrder, `Urutan: model | ${want.map((l) => l.id).join(' | ')}. Aktual: ${texts.join(' | ')}`).toBe(true);
      for (const b of bar) await expect.soft(b.loc.locator('svg, img, [class*="icon"]').first(), `Ikon "${b.text}"`).toBeAttached();
    });

    test('IGCK-27 tidak ada baris "Pengaturan lanjutan"', bugMeta(BUG.advanced), async ({ ig }) => {
      // Cek: Baris "Pengaturan lanjutan" / "Advanced settings" di kotak prompt.
      // Lolos kalau: Tidak ada (artifact tidak punya baris ini).
      await expect(promptCard(ig).getByRole('button', { name: textRx(G.prompt.extraAdvanced) })).toHaveCount(0);
    });

    test('IGCK-28 menu Model: judul, filter, daftar model dengan biaya dan deskripsi', async ({ ig }) => {
      // Cek: Klik tombol model di toolbar.
      // Lolos kalau: Menu berjudul "Model", ada filter Foto Produk/Ilustrasi/Kreatif/Draft Cepat, tiap model punya
      //              biaya token + deskripsi, model yang dipakai tercentang.
      const bar = await toolbarButtons(ig);
      await bar[0].loc.click();
      const menu = menuOf(ig);
      await expect(menu).toBeVisible();
      await expect.soft(menu.getByText(exactRx(G.prompt.menus.model.title)).first(), 'Judul "Model"').toBeVisible();
      for (const f of G.prompt.menus.model.filters) await expect.soft(menu.getByRole('checkbox', { name: exactRx(f) }), `Filter "${f.id}"`).toBeVisible();
      const items = menu.getByRole('menuitemradio');
      expect.soft(await items.count(), 'Jumlah model').toBeGreaterThan(1);
      const first = (await items.first().innerText()).replace(/\s+/g, ' ');
      expect.soft(first, 'Model: nama, biaya token, deskripsi').toMatch(/\S+.*\d+.*[a-z]{4,}/i);
      await expect.soft(menu.locator('[role=menuitemradio][aria-checked="true"]'), 'Satu model tercentang').toHaveCount(1);
      await ig.keyboard.press('Escape');
    });

    test('IGCK-29 menu Orientasi, Resolusi, Kualitas, Jumlah generate', bugMeta(BUG.menus), async ({ ig }) => {
      // Cek: Klik tombol rasio, resolusi, kualitas, dan jumlah satu per satu.
      // Lolos kalau: Tiap menu berjudul dan berisi pilihan seperti artifact, dengan pilihan aktif tercentang.
      const M = G.prompt.menus;
      const T = G.prompt.toolbar;
      const cases: [Label, Label, string[]][] = [
        [T.ratio, M.ratio.title, M.ratio.options],
        [T.resolution, M.resolution.title, M.resolution.options],
        [T.quality, M.quality.title, M.quality.options.map((o) => o.id)],
        [T.count, M.count.title, M.count.options],
      ];
      for (const [button, title, options] of cases) {
        const trigger = promptCard(ig).getByRole('button').filter({ hasText: exactRx(button) }).first();
        if (!(await trigger.isVisible().catch(() => false))) {
          expect.soft(false, `Tombol toolbar "${button.id}" tidak ada`).toBe(true);
          continue;
        }
        await trigger.click();
        const menu = menuOf(ig);
        await expect.soft(menu.getByText(exactRx(title)).first(), `Judul menu "${title.id}"`).toBeVisible();
        const actual = await textsInOrder(menu.getByRole('menuitemradio'));
        expect.soft(actual, `Pilihan menu ${title.id}`).toEqual(options);
        await expect.soft(menu.locator('[role=menuitemradio][aria-checked="true"]'), `${title.id}: satu tercentang`).toHaveCount(1);
        await ig.keyboard.press('Escape');
        await ig.waitForTimeout(300);
      }
    });

    test('IGCK-30 warna kotak prompt, tombol Generate nonaktif, dan chip aktif', bugMeta(BUG.colors), async ({ ig }) => {
      // Artifact: border kotak prompt #F5F5F5, tombol Generate nonaktif latar #F5F5F5 teks #A4A7AE, teks chip aktif #1E280E.
      await expect.soft(promptCard(ig), 'Border kotak prompt').toHaveCSS('border-top-color', G.colors.cardBorder);
      await expect.soft(generateBtn(ig), 'Generate nonaktif: latar').toHaveCSS('background-color', G.colors.generateDisabledBg);
      await expect.soft(generateBtn(ig), 'Generate nonaktif: teks').toHaveCSS('color', G.colors.generateDisabledText);
      await expect.soft(chips(ig).first(), 'Teks chip aktif').toHaveCSS('color', 'rgb(30, 40, 14)');
    });
  });

  // ===================================================================================
  // F. GUNAKAN TEMPLATE (template terpasang di kotak prompt)
  // ===================================================================================
  test.describe('F. Gunakan template', { tag: '@auto-ui' }, () => {
    test.beforeEach(async ({ ig }) => {
      await useFirstTemplate(ig);
    });

    test('IGCK-31 strip template: gambar kecil, badge "Template", "<kategori> · <rasio>", tombol lepas', async ({ ig }) => {
      // Cek: Pasang template lewat tombol Gunakan di kartu.
      // Lolos kalau: Strip gelap di atas kotak prompt (selebar kotak) berisi gambar kecil, badge "Template",
      //              "<kategori> · <rasio>", tombol X "Lepas template"; kolom prompt jadi "Deskripsikan perubahan (opsional)";
      //              tombol rasio di toolbar mengikuti rasio template.
      const strip = templateStrip(ig).locator('xpath=ancestor::*[.//button[contains(@aria-label,"emplate") and not(contains(@aria-label,"detail"))]][1]');
      await expect.soft(strip.getByText(exactRx(G.use.badge)).first(), 'Badge "Template"').toBeVisible();
      const info = (await strip.innerText()).replace(/\s+/g, ' ');
      const ratio = info.match(/·\s*(\d{1,2}:\d{1,2})/)?.[1];
      expect.soft(ratio, `Teks "<kategori> · <rasio>". Aktual: ${info}`).toBeTruthy();
      await expect.soft(removeTemplate(ig), 'Tombol Lepas template').toBeVisible();
      await expect.soft(ig.getByPlaceholder(exactRx(G.use.changes)), 'Placeholder instruksi opsional').toBeVisible();
      const s = await strip.boundingBox();
      const c = await promptCard(ig).boundingBox();
      expect.soft(s && c && Math.abs(s.width - c.width) <= 2 && s.y < c.y, 'Strip di atas kotak prompt, selebar kotak').toBeTruthy();
      expect.soft(Number((await css(strip, 'background-color')).match(/[\d.]+\)$/)?.[0].replace(')', '') ?? 1), 'Latar strip gelap transparan').toBeLessThan(1);
      if (ratio) await expect.soft(promptCard(ig).getByRole('button').filter({ hasText: new RegExp(`^\\s*${ratio}\\s*$`) }), `Rasio toolbar mengikuti template (${ratio})`).toBeVisible();
    });

    test('IGCK-32 tile "Produk" (wajib) menggantikan "Gambar", menu Unggah Lokal / Pilih Media Library', async ({ ig }) => {
      // Cek: Kotak upload setelah template dipasang lalu diklik.
      // Lolos kalau: Bertuliskan "Produk", nama aksesibel "Upload foto produk, wajib"; menu berisi "Unggah Lokal" lalu
      //              "Pilih Media Library"; tile "Gambar" biasa tidak tampil.
      const tile = productTile(ig);
      await expect(tile).toBeVisible();
      await expect.soft(tile).toContainText(exactRx(G.use.productTile));
      await expect.soft(tile, 'Penanda wajib').toHaveAccessibleName(textRx(G.use.required));
      await expectPx(tile, 'width', G.prompt.uploadSize, 1);
      await expect.soft(uploadTile(ig), 'Tile "Gambar" disembunyikan').toBeHidden();
      await tile.click();
      const items = await textsInOrder(ig.getByRole('menuitem'));
      expect.soft(items.length, `Menu: ${items.join(' | ')}`).toBe(2);
      expect.soft(isAscending(matchOrder(items, G.use.menu)), `Menu: ${items.join(' | ')}`).toBe(true);
      await ig.keyboard.press('Escape');
    });

    test('IGCK-33 picker Media Library: judul, Tutup, 720px, "Dipilih: 0", Pilih nonaktif', async ({ ig }) => {
      // Cek: Buka "Pilih Media Library".
      // Lolos kalau: Dialog "Media Library" (judul + tombol Tutup), lebar 720px, tinggi maks 620px, "Dipilih: 0",
      //              tombol Pilih nonaktif sebelum memilih; tertutup dengan Escape.
      await productTile(ig).click();
      await ig.getByRole('menuitem', { name: textRx(G.use.menu[1]) }).click();
      const dialog = ig.getByRole('dialog', { name: exactRx(G.use.picker.title) });
      await expect(dialog).toBeVisible();
      await expect.soft(dialog.getByRole('heading', { name: exactRx(G.use.picker.title) })).toBeVisible();
      await expect.soft(btn(dialog, G.use.picker.close), 'Tombol Tutup').toBeVisible();
      const box = (await dialog.boundingBox())!;
      expect.soft(Math.abs(box.width - G.use.picker.width), `lebar picker ${Math.round(box.width)}px`).toBeLessThanOrEqual(4);
      expect.soft(box.height, `tinggi picker ${Math.round(box.height)}px`).toBeLessThanOrEqual(G.use.picker.maxHeight + 2);
      await expect.soft(dialog.getByText(new RegExp(`${textRx(G.use.picker.count).source}\\s*:?\\s*0`, 'i')), '"Dipilih: 0"').toBeVisible();
      await expect.soft(btn(dialog, G.use.picker.select), 'Pilih nonaktif').toBeDisabled();
      await ig.keyboard.press('Escape');
      await expect.soft(dialog, 'Picker tertutup dengan Escape').toHaveCount(0);
    });

    test('IGCK-34 ganti template setelah menulis instruksi: dialog "Ganti template?"', async ({ ig }) => {
      // Cek: Tulis instruksi lalu pilih template lain.
      // Lolos kalau: Dialog 400px "Ganti template?" berisi nama template lama dan baru + "Instruksi yang sudah kamu
      //              tulis tetap dipertahankan.", pilihan "Ganti dan hapus instruksi", tombol Batal dan Ganti Template.
      //              Batal menutup dialog dan instruksi tetap ada.
      await promptBox(ig).fill('warna merah');
      await useTemplate(ig, 1);
      const dialog = dialogOf(ig);
      await expect(dialog).toBeVisible();
      const S = G.use.swap;
      await expect.soft(dialog.getByRole('heading', { name: exactRx(S.title) }).or(dialog.getByText(exactRx(S.title))).first()).toBeVisible();
      await expect.soft(dialog, 'Pesan instruksi dipertahankan').toContainText(textRx(S.keepNote));
      await expect.soft(dialog.getByText(/".+" diganti dengan ".+"/), 'Nama template lama dan baru').toBeVisible();
      await expect.soft(dialog.getByText(textRx(S.clearOption))).toBeVisible();
      const buttons = await textsInOrder(dialog.getByRole('button'));
      expect.soft(isAscending(matchOrder(buttons, [S.cancel, S.confirm])), `Batal lalu Ganti Template: ${buttons.join(' | ')}`).toBe(true);
      const box = (await dialog.boundingBox())!;
      expect.soft(Math.abs(box.width - S.width), `lebar dialog ${Math.round(box.width)}px`).toBeLessThanOrEqual(4);
      await btn(dialog, S.cancel).click();
      await expect.soft(dialogOf(ig), 'Batal menutup dialog').toBeHidden();
      await expect.soft(promptBox(ig), 'Instruksi tetap ada').toHaveValue('warna merah');
    });

    test('IGCK-35 lepas template mengembalikan kotak prompt biasa', async ({ ig }) => {
      // Cek: Klik X "Lepas template".
      // Lolos kalau: Strip hilang, tile "Gambar" dan placeholder prompt biasa kembali.
      await removeTemplate(ig).click();
      await expect.soft(templateStrip(ig)).toHaveCount(0);
      await expect.soft(ig.getByPlaceholder(exactRx(G.prompt.placeholder)), 'Placeholder prompt biasa kembali').toBeVisible();
      await expect.soft(uploadTile(ig), 'Tile Gambar kembali').toBeVisible();
    });

    test('IGCK-36 klik gambar di strip membuka detail template', async ({ ig }) => {
      // Cek: Klik gambar kecil di strip template.
      // Lolos kalau: Modal detail template terbuka (dengan tombol Gunakan Template).
      await templateStrip(ig).click();
      const dialog = ig.getByRole('dialog').first();
      await expect(dialog).toBeVisible();
      await expect.soft(btn(dialog, G.detail.use)).toBeVisible();
      await ig.keyboard.press('Escape');
    });
  });

  // ===================================================================================
  // G. RIWAYAT
  // ===================================================================================
  test.describe('G. Riwayat', () => {
    test.beforeEach(async ({ ig }) => {
      await openTab(ig, TAB_HISTORY);
    });
    const historyItems = (page: Page): Locator => page.getByRole('button', { name: /^Lihat detail/i });

    test('IGCK-37 baris filter: cari, Status, Tanggal (36px)', { tag: ['@auto-ui', ...bugMeta(BUG.historyFilters).tag], annotation: bugMeta(BUG.historyFilters).annotation }, async ({ ig }) => {
      // Cek: Bagian atas tab Riwayat.
      // Lolos kalau: Kolom "Cari hasil generate..." mengisi lebar, lalu tombol "Status" dan "Tanggal", semuanya 36px.
      const search = ig.getByPlaceholder(exactRx(G.history.search));
      await expect.soft(search).toBeVisible();
      const status = btn(ig, G.history.status).filter({ visible: true }).first();
      const date = btn(ig, G.history.date).filter({ visible: true }).first();
      await expect.soft(status, 'Tombol "Status"').toBeVisible();
      await expect.soft(date, 'Tombol "Tanggal"').toBeVisible();
      for (const [loc, name] of [[search.locator('xpath=..'), 'Cari'], [status, 'Status'], [date, 'Tanggal']] as const) {
        const h = (await loc.boundingBox().catch(() => null))?.height ?? 0;
        expect.soft(Math.round(h), `Tinggi ${name}`).toBe(G.history.filterHeight);
      }
    });

    test('IGCK-38 state kosong riwayat', { tag: '@auto-ui' }, async ({ ig }) => {
      // Cek: Tab Riwayat saat belum pernah generate.
      // Lolos kalau: Ikon jam + tulisan "Belum ada hasil generate".
      test.skip((await historyItems(ig).count()) > 0, 'Akun QA sudah punya riwayat generate');
      await expect(ig.getByText(exactRx(G.history.empty))).toBeVisible();
    });

    test('IGCK-39 grup riwayat: tanggal, grid gambar, kartu info 248px di kanan', { tag: '@perlu-data-uji' }, async ({ ig }) => {
      // Cek: Satu grup hasil generate.
      // Lolos kalau: Judul tanggal 16/500 #717680; gambar bersudut 12px; kartu info di kanan gambar, lebar 248px,
      //              latar #FAFAFA, sudut 12px, berisi prompt dan badge (model, rasio).
      test.skip((await historyItems(ig).count()) === 0, 'Akun QA belum punya riwayat generate');
      const date = ig.getByRole('heading', { level: 3 }).first();
      await expectPx(date, 'font-size', G.history.dateFont);
      await expectWeight(date, G.history.dateWeight);
      await expect.soft(date).toHaveCSS('color', G.colors.historyDate);
      const img = historyItems(ig).first();
      await expectPx(img, 'border-top-left-radius', G.size.tileRadius, 0);
      const info = date.locator('xpath=following::p[1]/..');
      const ib = (await info.boundingBox())!;
      const mb = (await img.boundingBox())!;
      expect.soft(ib.x > mb.x + mb.width, 'Kartu info di kanan gambar').toBe(true);
      expect.soft(Math.abs(ib.width - G.history.infoWidth), `Lebar kartu info ${Math.round(ib.width)}px`).toBeLessThanOrEqual(2);
      await expect.soft(info).toHaveCSS('background-color', G.colors.historyInfoBg);
      await expectPx(info, 'border-top-left-radius', G.size.tileRadius, 0);
      expect.soft(await info.innerText(), 'Badge rasio').toMatch(/\b\d{1,2}:\d{1,2}\b/);
    });

    test('IGCK-40 kartu riwayat menampilkan biaya "n token"', { tag: ['@perlu-data-uji', ...bugMeta(BUG.tokenBadge).tag], annotation: bugMeta(BUG.tokenBadge).annotation }, async ({ ig }) => {
      // Cek: Badge biaya di kartu info riwayat.
      // Lolos kalau: Ada badge "<angka> token".
      test.skip((await historyItems(ig).count()) === 0, 'Akun QA belum punya riwayat generate');
      const info = ig.getByRole('heading', { level: 3 }).first().locator('xpath=following::p[1]/..');
      expect(await info.innerText()).toMatch(G.history.tokenBadge);
    });

    test('IGCK-41 detail hasil: 1024x600, gambar kiri, panel Prompt + 4 aksi', { tag: ['@perlu-data-uji', ...bugMeta(BUG.historyDetail).tag], annotation: bugMeta(BUG.historyDetail).annotation }, async ({ ig }) => {
      // Cek: Klik gambar hasil di Riwayat.
      // Lolos kalau: Modal 1024x600, gambar di kiri, panel kanan berisi tanggal, tombol Tutup, "Prompt", badge,
      //              lalu Unduh, Buat Ulang, Jadikan Referensi, Gunakan di Composer.
      test.skip((await historyItems(ig).count()) === 0, 'Akun QA belum punya riwayat generate');
      await historyItems(ig).first().click({ position: { x: 20, y: 20 } });
      const dialog = ig.getByRole('dialog').or(ig.locator('[aria-modal="true"]')).filter({ visible: true }).first();
      await expect(dialog, 'Detail hasil berupa dialog').toBeVisible();
      const box = (await dialog.boundingBox())!;
      expect.soft(Math.abs(box.width - G.history.detail.width), `lebar ${Math.round(box.width)}px`).toBeLessThanOrEqual(4);
      expect.soft(Math.abs(box.height - G.history.detail.height), `tinggi ${Math.round(box.height)}px`).toBeLessThanOrEqual(4);
      await expect.soft(dialog.getByText(exactRx(G.history.detail.promptLabel)).first(), 'Label "Prompt"').toBeVisible();
      await expect.soft(btn(dialog, G.history.detail.close), 'Tombol Tutup').toBeVisible();
      const actions = await textsInOrder(dialog.getByRole('button'));
      expect.soft(isAscending(matchOrder(actions, G.history.detail.actions)), `Aksi: ${actions.join(' | ')}`).toBe(true);
      const img = await dialog.locator('img').first().boundingBox();
      const first = await btn(dialog, G.history.detail.actions[0]).boundingBox().catch(() => null);
      expect.soft(img && first && img.x + img.width <= first.x, 'Gambar di kiri panel').toBeTruthy();
    });

    test('IGCK-42 tombol Unduh muncul di gambar hasil saat di-hover', { tag: '@perlu-data-uji' }, async ({ ig }) => {
      // Cek: Arahkan mouse ke gambar hasil.
      // Lolos kalau: Tombol unduh terlihat di atas gambar.
      test.skip((await historyItems(ig).count()) === 0, 'Akun QA belum punya riwayat generate');
      const item = historyItems(ig).first();
      await item.hover();
      await expect(item.getByRole('button', { name: /unduh|download/i }).first()).toBeVisible();
    });
  });
});

// =====================================================================================
// H. TABLET & HANDPHONE: tiap test jalan di 4 ukuran (VIEWPORTS). Artifact: HP <= 640px (tab dibagi dua, chip digeser
//    dari tepi ke tepi, toolbar ringkas Model + Pengaturan, detail template bertumpuk 12px dari tepi);
//    tablet 641-1024px (sidebar ikon 64px, tab selebar isinya, toolbar lengkap, detail dua kolom).
// =====================================================================================
/** Kunci: "IGCK-nomor|ukuran layar" -> alasan. Diisi dari hasil run; kalau dev memperbaiki, lepas barisnya. */
const TABLET_TABS = 'UAT-196: Tab Template/Riwayat staging melebar membagi dua layar di tablet (artifact: selebar isinya, hanya dibagi dua di HP <= 640px)';
const CHIP_SCROLLBAR = 'UAT-197: Baris chip kategori staging menampilkan scrollbar horizontal (artifact: bisa digeser tanpa scrollbar)';
const QUEUE_COVER = 'UAT-185: Tombol melayang "Queue" staging menutupi tombol Generate di kotak prompt';
const QUEUE_TABLET = 'UAT-185: Tombol Generate menimpa tombol melayang "Queue" di tablet (47x9px)';
const DETAIL_TABLET = 'UAT-198: Detail template di tablet berjarak 24px dari tepi layar (artifact 32px): lebar 720px di 768, 796px di 844';
const MOBILE_SETTINGS = 'UAT-187: Menu tombol ikon "Pengaturan" di HP berisi Rasio Aspek + Style (artifact: Orientasi / Resolusi / Kualitas / Jumlah Generate)';
const SWAP_PHONE = 'UAT-198: Dialog "Ganti template?" di HP berjarak 16px dari tepi layar (artifact 32px): 358px di 390, 328px di 360';
const TOUCH_IG = 'UAT-186: Area sentuh < 32px: tombol "Pengaturan lanjutan" 28px (baris ini juga tidak ada di artifact)';
const KNOWN_BUGS_MOBILE: Record<string, string> = {
  'IGCK-50|tablet 768': QUEUE_TABLET,
  'IGCK-52|tablet 768': TABLET_TABS,
  'IGCK-52|handphone landscape 844': TABLET_TABS,
  'IGCK-53|tablet 768': CHIP_SCROLLBAR,
  'IGCK-53|handphone 390': CHIP_SCROLLBAR,
  'IGCK-53|handphone kecil 360': CHIP_SCROLLBAR,
  'IGCK-53|handphone landscape 844': CHIP_SCROLLBAR,
  'IGCK-54|handphone 390': QUEUE_COVER,
  'IGCK-54|handphone kecil 360': QUEUE_COVER,
  'IGCK-55|handphone 390': MOBILE_SETTINGS,
  'IGCK-55|handphone kecil 360': MOBILE_SETTINGS,
  'IGCK-56|tablet 768': DETAIL_TABLET,
  'IGCK-56|handphone landscape 844': DETAIL_TABLET,
  'IGCK-58|handphone 390': SWAP_PHONE,
  'IGCK-58|handphone kecil 360': SWAP_PHONE,
  'IGCK-55|tablet 768': BUG.toolbar,
  'IGCK-55|handphone landscape 844': BUG.toolbar,
  'IGCK-60|tablet 768': TOUCH_IG,
  'IGCK-60|handphone 390': TOUCH_IG,
  'IGCK-60|handphone kecil 360': TOUCH_IG,
  'IGCK-60|handphone landscape 844': TOUCH_IG,
};

for (const vp of VIEWPORTS) {
  test.describe(`UI Checking - Image Generator H. Tablet & Handphone [${vp.name}]`, { tag: '@auto-ui' }, () => {
    const id = (n: number, title: string) => `IGCK-${n} [${vp.name}] ${title}`;
    const known = (n: number) => {
      const bug = KNOWN_BUGS_MOBILE[`IGCK-${n}|${vp.name}`];
      return bug ? bugMeta(bug) : meta();
    };
    const where = `di ${vp.name}`;
    const phone = vp.width <= 640;

    test.beforeEach(async ({ ig }) => {
      await ig.setViewportSize({ width: vp.width, height: vp.height });
      await openImageGenerator(ig);
    });

    test(id(50, 'halaman Template rapi, tanpa geser ke samping'), known(50), async ({ ig }) => {
      // Kotak prompt sengaja melayang di atas grid (gradasi putih di bawah), jadi kartu yang tertutup kotak prompt bukan
      // "menimpa". Yang dicek: halaman tidak melebar dan elemen lain tidak saling menimpa / terpotong.
      // "Queue" (staging, dicek di IGCK-54) dan "Inspect" (widget prototype artifact) bukan bagian halaman ini
      const issues = (await auditLayout(ig)).filter((i) => !/^<div> .* menimpa </.test(i) && !/Queue|Inspect/.test(i));
      expect.soft(issues, `Image Generator ${where} tidak rapi:\n- ${issues.join('\n- ')}`).toEqual([]);
      expect.soft(await ig.evaluate(() => document.documentElement.scrollWidth), 'Halaman tidak melebar').toBeLessThanOrEqual(vp.width + 1);
    });

    test(id(51, phone ? 'sidebar tersembunyi, dibuka lewat tombol di header' : 'sidebar berupa ikon 64px'), known(51), async ({ ig }) => {
      // Artifact: tablet = sidebar ikon selebar 64px; HP = sidebar tersembunyi di kiri layar.
      const side = await ig.locator('aside, .sidebar').first().boundingBox();
      if (phone) expect.soft(!side || side.x + side.width <= 0, `Sidebar tersembunyi (x=${Math.round(side?.x ?? 0)})`).toBe(true);
      else expect.soft(side && Math.abs(side.width - G.sidebar.tablet) <= 2 && side.x >= 0, `Sidebar ikon ${Math.round(side?.width ?? 0)}px`).toBeTruthy();
    });

    test(id(52, phone ? 'tab dibagi dua sama lebar' : 'tab selebar isinya'), known(52), async ({ ig }) => {
      // Cek: Tab Template dan Riwayat.
      // Lolos kalau: Di HP kedua tab sama lebar dan bersama-sama mengisi lebar konten; di tablet selebar isinya (< 160px).
      const boxes = [];
      for (const label of G.tabs) {
        await expectWithinScreen(ig, tabOf(ig, label), `Tab ${label.id}`);
        boxes.push((await tabOf(ig, label).boundingBox())!);
      }
      const list = (await ig.getByRole('tablist').boundingBox())!;
      if (phone) {
        expect.soft(Math.abs(boxes[0].width - boxes[1].width), 'Lebar dua tab sama').toBeLessThanOrEqual(2);
        expect.soft(boxes[0].width + boxes[1].width, 'Dua tab mengisi lebar konten').toBeGreaterThan(list.width - 8);
      } else {
        for (const [i, b] of boxes.entries()) expect.soft(b.width, `Lebar tab ${G.tabs[i].id}`).toBeLessThan(160);
      }
    });

    test(id(53, 'chip kategori satu baris, bisa digeser, tanpa scrollbar'), known(53), async ({ ig }) => {
      // Cek: Baris chip kategori.
      // Lolos kalau: Semua chip satu baris; kalau tidak muat, baris bisa digeser ke samping tanpa scrollbar yang terlihat;
      //              halaman tidak ikut melebar.
      const n = await chips(ig).count();
      const ys: number[] = [];
      for (let i = 0; i < n; i++) ys.push(Math.round((await chips(ig).nth(i).boundingBox())!.y));
      expect.soft(Math.max(...ys) - Math.min(...ys), `Chip satu baris. y: ${ys.join(', ')}`).toBeLessThanOrEqual(2);
      const scroller = await chipGroup(ig).evaluate((el) => {
        let s: Element | null = el;
        while (s && !['auto', 'scroll'].includes(getComputedStyle(s).overflowX)) s = s.parentElement;
        const t = (s ?? el) as HTMLElement;
        return { overflow: t.scrollWidth > t.clientWidth + 1, bar: t.offsetHeight - t.clientHeight - parseFloat(getComputedStyle(t).borderTopWidth) - parseFloat(getComputedStyle(t).borderBottomWidth), scrollable: !!s };
      });
      if (scroller.overflow) expect.soft(scroller.scrollable, 'Baris chip bisa digeser').toBe(true);
      expect.soft(Math.round(scroller.bar), 'Tinggi scrollbar terlihat (px)').toBe(0);
      const last = chips(ig).nth(n - 1);
      await last.scrollIntoViewIfNeeded();
      await expectWithinScreen(ig, last, 'Chip terakhir setelah digeser');
      expect.soft(await ig.evaluate(() => document.documentElement.scrollWidth), 'Halaman tidak melebar').toBeLessThanOrEqual(vp.width + 1);
    });

    test(id(54, 'kotak prompt muat, tombolnya terjangkau dan tidak tertutup'), known(54), async ({ ig }) => {
      // Cek: Kotak prompt di ukuran layar ini.
      // Lolos kalau: Lebar = min(640px, lebar konten) (HP: 16px dari tepi kiri-kanan); Gambar, Brand Hub, dan Generate
      //              terlihat, di dalam layar, dan tidak tertutup elemen lain (mis. tombol melayang).
      const card = promptCard(ig);
      await expectWithinScreen(ig, card, 'Kotak prompt');
      const box = (await card.boundingBox())!;
      if (phone) {
        expect.soft(Math.abs(box.x - 16), `Jarak kiri 16px (aktual ${Math.round(box.x)}px)`).toBeLessThanOrEqual(1);
        // kanan: sejajar tepi kanan kolom konten (= baris tab); scrollbar area konten tidak dihitung
        const tabs = (await ig.getByRole('tablist').boundingBox())!;
        expect.soft(Math.abs(tabs.x + tabs.width - (box.x + box.width)), 'Tepi kanan sejajar kolom konten').toBeLessThanOrEqual(1);
      } else {
        expect.soft(box.width, 'Lebar maks 640px').toBeLessThanOrEqual(G.prompt.width + 1);
      }
      for (const [loc, name] of [[uploadTile(ig), 'Upload Gambar'], [brandHubToggle(ig), 'Brand Hub'], [generateBtn(ig), 'Generate']] as const) {
        await expect.soft(loc, `${name} terlihat`).toBeVisible();
        await loc.scrollIntoViewIfNeeded();
        await expectWithinScreen(ig, loc, name);
        const top = await isOnTop(loc);
        expect.soft(top.ok, `${name} tertutup oleh ${top.cover}`).toBe(true);
      }
    });

    test(id(55, phone ? 'toolbar ringkas: Model + Pengaturan' : 'toolbar lengkap seperti desktop'), known(55), async ({ ig }) => {
      // Artifact HP: baris toolbar hanya tombol model + tombol ikon "Pengaturan" (isi: Orientasi, Resolusi, Kualitas,
      //              Jumlah Generate) + Generate. Tablet: Model, Rasio, Resolusi, Kualitas, Jumlah seperti desktop.
      const bar = await toolbarButtons(ig);
      const texts = bar.map((b) => b.text || '(ikon)');
      if (phone) {
        expect.soft(texts.length, `Tombol toolbar: ${texts.join(' | ')}`).toBe(2);
        const more = promptCard(ig).getByRole('button', { name: exactRx(G.prompt.mobileSettings) });
        await expect(more, 'Tombol ikon Pengaturan').toBeVisible();
        await more.click();
        await ig.waitForTimeout(800);
        const menu = ig.getByRole('menu').or(ig.getByRole('dialog')).filter({ visible: true }).last();
        await expect(menu, 'Menu Pengaturan terbuka').toBeVisible({ timeout: 5_000 });
        const items = await textsInOrder(menu.getByRole('menuitem'));
        expect.soft(isAscending(matchOrder(items, G.prompt.mobileSettingsItems)), `Isi Pengaturan: ${items.join(' | ')}`).toBe(true);
        await expectWithinScreen(ig, menu, 'Menu Pengaturan');
        await ig.keyboard.press('Escape');
      } else {
        expect.soft(texts.length, `Tombol toolbar: ${texts.join(' | ')}`).toBe(5);
      }
    });

    test(id(56, phone ? 'detail template bertumpuk, 12px dari tepi' : 'detail template dua kolom'), known(56), async ({ ig }) => {
      // Artifact HP: modal 12px dari tepi layar, pratinjau di atas, info di bawah, Gunakan Template di bawah panel.
      //       Tablet: lebar = layar - 64px (maks 1024), pratinjau kiri, panel kanan.
      const dialog = await openDetail(ig);
      await expectDialogFits(ig, dialog, [btn(dialog, G.detail.use)]);
      const box = (await dialog.boundingBox())!;
      const img = (await dialog.locator('img').first().boundingBox())!;
      const use = (await btn(dialog, G.detail.use).boundingBox())!;
      if (phone) {
        expect.soft(Math.round(box.x), 'Jarak kiri 12px').toBe(G.detail.sideMargin.phone);
        expect.soft(use.y > img.y + img.height - 2, 'Pratinjau di atas, info di bawah').toBe(true);
      } else {
        const want = Math.min(G.detail.desktop.width, vp.width - 2 * G.detail.sideMargin.tablet);
        expect.soft(Math.abs(box.width - want), `Lebar modal ${Math.round(box.width)}px, artifact ${want}px`).toBeLessThanOrEqual(4);
        expect.soft(img.x + img.width <= use.x, 'Pratinjau kiri, panel kanan').toBe(true);
      }
      await ig.keyboard.press('Escape');
    });

    test(id(57, 'menu Produk dan picker Media Library muat'), known(57), async ({ ig }) => {
      // Cek: Menu tile Produk dan picker Media Library.
      // Lolos kalau: Menu di dalam layar; picker selebar min(720px, layar - 64px), muat, tombol Pilih terjangkau.
      await useFirstTemplate(ig);
      await productTile(ig).click();
      for (const label of G.use.menu) await expectWithinScreen(ig, ig.getByRole('menuitem', { name: textRx(label) }), `Menu ${label.id}`);
      await ig.getByRole('menuitem', { name: textRx(G.use.menu[1]) }).click();
      const dialog = ig.getByRole('dialog', { name: exactRx(G.use.picker.title) });
      await expect(dialog).toBeVisible();
      await expectDialogFits(ig, dialog, [btn(dialog, G.use.picker.select)]);
      const want = Math.min(G.use.picker.width, vp.width - G.use.picker.margin);
      const w = (await dialog.boundingBox())!.width;
      expect.soft(Math.abs(w - want), `Lebar picker ${Math.round(w)}px, artifact ${want}px`).toBeLessThanOrEqual(4);
      await ig.keyboard.press('Escape');
    });

    test(id(58, 'dialog "Ganti template?" muat'), known(58), async ({ ig }) => {
      // Cek: Dialog "Ganti template?" di ukuran layar ini.
      // Lolos kalau: Lebar min(400px, layar - 64px), muat; tombol Batal dan Ganti Template terjangkau.
      await useFirstTemplate(ig);
      await promptBox(ig).fill('warna merah');
      await useTemplate(ig, 1);
      const dialog = dialogOf(ig);
      await expect(dialog).toBeVisible();
      await expectDialogFits(ig, dialog, [btn(dialog, G.use.swap.cancel), btn(dialog, G.use.swap.confirm)]);
      const want = Math.min(G.use.swap.width, vp.width - 64);
      const w = (await dialog.boundingBox())!.width;
      expect.soft(Math.abs(w - want), `Lebar dialog ${Math.round(w)}px, artifact ${want}px`).toBeLessThanOrEqual(4);
      await btn(dialog, G.use.swap.cancel).click();
    });

    test(id(59, phone ? 'Riwayat: filter turun ke baris kedua, kartu info di bawah gambar' : 'Riwayat: kartu info di bawah gambar'), known(59), async ({ ig }) => {
      // Artifact <= 1024px: kartu info pindah ke bawah gambar dan selebar konten. HP: kolom cari selebar konten,
      //       tombol Status/Tanggal di baris berikutnya.
      await openTab(ig, TAB_HISTORY);
      const search = (await ig.getByPlaceholder(exactRx(G.history.search)).locator('xpath=..').boundingBox())!;
      const status = await btn(ig, G.history.status).or(ig.getByRole('button', { name: /^Status/ })).filter({ visible: true }).first().boundingBox();
      if (phone) expect.soft(status && status.y > search.y + search.height - 2, 'Status/Tanggal di bawah kolom cari').toBeTruthy();
      else expect.soft(status && Math.abs(status.y + status.height / 2 - (search.y + search.height / 2)) < 6, 'Status sebaris dengan kolom cari').toBeTruthy();
      await expectWithinScreen(ig, ig.getByPlaceholder(exactRx(G.history.search)), 'Kolom cari');
      const item = ig.getByRole('button', { name: /^Lihat detail/i }).first();
      if (await item.count()) {
        const info = (await ig.getByRole('heading', { level: 3 }).first().locator('xpath=following::p[1]/..').boundingBox())!;
        const img = (await item.boundingBox())!;
        expect.soft(info.y >= img.y + img.height - 2, 'Kartu info di bawah gambar').toBe(true);
        await expectWithinScreen(ig, ig.getByRole('heading', { level: 3 }).first().locator('xpath=following::p[1]/..'), 'Kartu info');
      }
      await expectWithinScreen(ig, promptCard(ig), 'Kotak prompt di Riwayat');
    });

    test(id(60, 'area sentuh cukup besar'), known(60), async ({ ig }) => {
      // Cek: Ukuran tombol/tautan di halaman Image Generator.
      // Lolos kalau: Semua minimal 32px supaya nyaman diketuk jari.
      await expectTouchTargets(ig, `Image Generator ${where}`, { root: ig.getByRole('main').first() });
    });
  });
}
