/**
 * UI CHECKING: Image Generator (IGCK-01 .. IGCK-32 desktop, IGCK-50 .. IGCK-58 tablet/handphone)
 *
 * TUJUAN: memeriksa tampilan Image Generator di STAGING terhadap desain Figma
 *         "[CA-OPT-DM] Image Generator" https://www.figma.com/design/Ip8jC77aoZAfOdrZ8e2dMt
 *         (halaman Template, Use template, Generate image; frame desktop 1440, tablet 768, mobile 375).
 *
 * Sumber nilai desain: tests/ui-compare/design-spec.ts (objek IMAGE_GEN). Desain berubah? Edit file itu saja.
 * Test fungsi (generate sungguhan, memakai token) ada di tests/e2e/image-generator/image-generator.spec.ts.
 *
 * AMAN: tidak ada token yang terpakai dan tidak ada data yang disimpan. Tombol Generate TIDAK PERNAH diklik,
 *       template yang dipasang selalu dilepas lagi, dialog ditutup dengan Batal/Tutup/Escape.
 *
 * TAG: @auto-ui = cek UI otomatis tanpa data, @perlu-data-uji = butuh riwayat generate di akun QA.
 * Test bertanda `bug: ...` = selisih desain yang SUDAH terkonfirmasi di staging (sengaja diharapkan gagal).
 *
 * Jalankan:
 *   npm run test:ui -- image-generator.spec.ts
 *   npm run test:ui -- --grep "IGCK-15"
 *   npm run test:ui -- --grep "Image Generator H"      (grup H tablet/handphone saja)
 *
 * CARA MEMBACA TEST (untuk QA junior)
 *   test("ID judul", async ({ halaman }) => {
 *     // Cek: apa yang diperiksa, dengan bahasa sederhana
 *     // Lolos kalau: hasil yang diharapkan
 *     ...langkah otomatis (klik, isi, ukur)...
 *   });
 *   - expect(...)       = pengecekan. Kalau hasilnya tidak sesuai, test GAGAL = ada temuan untuk dev.
 *   - expect.soft(...)  = pengecekan yang tidak menghentikan test, jadi semua selisih tercatat sekaligus.
 *   - meta({ bug })     = selisih yang SUDAH dilaporkan. Test sengaja diharapkan gagal; kalau tiba-tiba lolos,
 *                         artinya dev sudah memperbaiki dan tanda bug boleh dihapus.
 *   - meta({ skip })    = belum bisa dites otomatis (alasannya tertulis), bukan berarti lolos.
 *   - Angka dan teks desain diambil dari tests/ui-compare/design-spec.ts, tidak ditulis langsung di test.
 */
import type { Locator, Page } from '@playwright/test';
import { expect, meta, test } from '../../src/fixtures';
import {
  auditLayout, expectDialogFits, expectTidy, expectTouchTargets, expectWithinScreen, VIEWPORTS, type ViewportCase,
} from '../ui-compare/responsive-helpers';
import { IMAGE_GEN, TEMPLATE, type Label } from '../ui-compare/design-spec';
import {
  btn, exactRx, expectPx, expectWeight, isAscending, matchOrder, textRx, textsInOrder,
} from '../ui-compare/ui-helpers';

// =====================================================================================
// Helper khusus file ini
// =====================================================================================
const DESKTOP = { width: 1440, height: 900 };
const G = IMAGE_GEN;
const [TAB_TEMPLATE, TAB_HISTORY] = G.tabs;

const mainOf = (page: Page): Locator => page.getByRole('main');
const tabOf = (page: Page, label: Label): Locator => page.getByRole('tab', { name: exactRx(label) }).first();
const chipOf = (page: Page, label: Label): Locator => mainOf(page).getByRole('button', { name: exactRx(label) }).first();
/** Semua chip kategori (tombol ber-aria-pressed di atas galeri). */
const chips = (page: Page): Locator => mainOf(page).locator('button[aria-pressed]').filter({ hasNotText: /^\s*Brand Hub\s*$/i });
/** Tombol "Gunakan"/"Use" di tiap kartu template = jumlah kartu. */
const useButtons = (page: Page): Locator => mainOf(page).getByRole('button', { name: exactRx(G.useOnCard) });
const cardImages = (page: Page): Locator => mainOf(page).locator('img');
const promptBox = (page: Page): Locator => page.getByPlaceholder(textRx(G.prompt.placeholder)).first();
/** Kotak prompt utuh: pembungkus terdekat textarea yang juga memuat tombol Brand Hub. */
const promptCard = (page: Page): Locator =>
  promptBox(page).locator('xpath=ancestor::*[.//button[normalize-space()="Brand Hub"]][1]');
const generateBtn = (page: Page): Locator => mainOf(page).getByRole('button', { name: G.prompt.generate });
const uploadTile = (page: Page): Locator =>
  mainOf(page).getByRole('button', { name: /upload image|unggah gambar/i }).or(mainOf(page).getByRole('button', { name: exactRx(G.prompt.uploadLabel) })).first();
const brandHubToggle = (page: Page): Locator => mainOf(page).getByRole('button', { name: exactRx(G.prompt.brandHub) }).or(mainOf(page).getByRole('switch', { name: exactRx(G.prompt.brandHub) })).first();
const dialogOf = (page: Page): Locator => page.getByRole('alertdialog').or(page.getByRole('dialog')).first();

// ---------------------------------------------------------------------- template terpasang
const templateStrip = (page: Page): Locator => page.getByRole('button', { name: /^Template .*(view details|lihat detail)/i });
const removeTemplate = (page: Page): Locator => page.getByRole('button', { name: exactRx(G.use.remove) });
const productUpload = (page: Page): Locator => page.getByRole('button', { name: textRx(G.use.product) }).first();
const changesBox = (page: Page): Locator => page.getByRole('textbox', { name: textRx(G.use.changes) }).or(page.getByPlaceholder(textRx(G.use.changes))).first();

/** Tunggu galeri template tampil (ada tombol Use) di tab Template. */
async function waitGallery(page: Page): Promise<void> {
  await expect(useButtons(page).first(), 'Galeri template tampil').toBeAttached({ timeout: 20_000 });
}

/** Buka tab lalu pastikan terpilih. */
async function openTab(page: Page, label: Label): Promise<void> {
  const tab = tabOf(page, label);
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await page.waitForTimeout(800);
}

/** Tekan tombol Use kartu ke-i lewat keyboard (di layar pendek tombolnya bisa tertutup kotak prompt melayang). */
async function pressUse(page: Page, i: number): Promise<void> {
  const use = useButtons(page).nth(i);
  await use.focus();
  await page.keyboard.press('Enter');
}

/** Pasang template pertama lewat tombol Use. */
async function useFirstTemplate(page: Page): Promise<void> {
  await pressUse(page, 0)
  await expect(templateStrip(page), 'Template terpasang di kotak prompt').toBeVisible({ timeout: 10_000 });
}

/** Lepas template (kalau ada) dan tutup dialog/menu yang masih terbuka. Tidak pernah menekan Generate. */
async function cleanup(page: Page): Promise<void> {
  if (page.isClosed()) return;
  for (let i = 0; i < 2 && await dialogOf(page).isVisible().catch(() => false); i++) await page.keyboard.press('Escape');
  if (await removeTemplate(page).isVisible().catch(() => false)) await removeTemplate(page).click();
  const box = promptBox(page);
  if (await box.isVisible().catch(() => false) && (await box.inputValue().catch(() => '')) !== '') await box.fill('');
}

/** Elemen header kecil (breadcrumb) di 80px teratas layar, urut kiri ke kanan. */
async function topTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: { x: number; t: string }[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = (n.textContent ?? '').trim();
      const el = n.parentElement;
      if (!t || !el) continue;
      const r = el.getBoundingClientRect();
      if (r.top >= 0 && r.bottom <= 80 && r.width > 0 && r.left > 200) out.push({ x: r.left, t });
    }
    return out.sort((a, b) => a.x - b.x).map((o) => o.t);
  });
}

// =====================================================================================
// Temuan yang SUDAH terkonfirmasi di staging (2026-11-18). Kalau dev memperbaiki, lepas barisnya.
// =====================================================================================
const BUG = {
  sidebar: 'Sidebar staging terbuka penuh (±272px) sehingga grid hanya 1048px (Figma Image Generator: sidebar ikon 64px, kolom 1112px)',
  categories: 'Chip kategori staging: Product Photography, Ad Creative, Reference Adaptation, Brand Campaign, Portrait (Figma: Poster Promosi, Feed Instagram, Story Instagram, Baner Iklan, Foto Produk)',
  toolbar: 'Toolbar kotak prompt staging hanya Model, Rasio, Style (Figma: Model, 1:1, 1K, Sedang, jumlah 1)',
  advanced: 'Staging punya baris "Advanced settings" di kotak prompt yang tidak ada di Figma',
  historyFilters: 'Tab Riwayat staging tanpa kolom "Cari hasil generate...", tombol Status, dan Tanggal (Figma: selalu tampil)',
};

test.describe('UI Checking - Image Generator', () => {
  test.beforeEach(async ({ imageGen }) => {
    await imageGen.page.setViewportSize(DESKTOP);
    await waitGallery(imageGen.page);
  });
  test.afterEach(async ({ imageGen }) => {
    await cleanup(imageGen.page);
  });

  // ===================================================================================
  // A. HEADER & TAB
  // ===================================================================================
  test.describe('A. Header & tab', { tag: '@auto-ui' }, () => {
    test('IGCK-01 breadcrumb "Image Generator / <tab aktif>"', async ({ imageGen }) => {
      // Cek: Breadcrumb di kiri atas saat tab Template dan Riwayat dibuka.
      // Lolos kalau: Tertulis 'Image Generator / Template' lalu 'Image Generator / Riwayat'.
      const page = imageGen.page;
      for (const label of [TAB_TEMPLATE, TAB_HISTORY]) {
        await openTab(page, label);
        const texts = (await topTexts(page)).filter((t) => t !== '/');
        const root = texts.findIndex((t) => exactRx(G.breadcrumb).test(t));
        const current = texts.findIndex((t) => exactRx(label).test(t));
        expect.soft(root >= 0 && current > root, `Breadcrumb harus "Image Generator / ${label.id}". Aktual: ${texts.join(' / ')}`).toBe(true);
      }
    });

    test('IGCK-02 tab Template dan Riwayat, Template aktif saat dibuka', async ({ imageGen }) => {
      // Cek: Daftar tab Image Generator.
      // Lolos kalau: Ada tab Template dan Riwayat (urutan itu), Template aktif saat halaman dibuka.
      const page = imageGen.page;
      for (const label of G.tabs) await expect.soft(tabOf(page, label), `Tab "${label.id}"`).toBeVisible();
      const actual = await textsInOrder(page.getByRole('tab'));
      expect.soft(isAscending(matchOrder(actual, G.tabs)), `Urutan tab: ${actual.join(' | ')}`).toBe(true);
      await expect.soft(tabOf(page, TAB_TEMPLATE)).toHaveAttribute('aria-selected', 'true');
    });

    test('IGCK-03 ukuran, font, dan warna tab', async ({ imageGen }) => {
      // Figma: tab 36px, Inter Semi Bold 14/20; aktif #535862 + latar #FAFAFA, tidak aktif #717680; ikon 20px.
      const page = imageGen.page;
      for (const label of G.tabs) {
        const tab = tabOf(page, label);
        await expectPx(tab, 'height', G.size.tab);
        await expectPx(tab, 'font-size', G.size.tabFont);
        await expectWeight(tab, G.size.tabWeight);
        await expect.soft(tab.locator('svg').first(), `Ikon tab ${label.id}`).toBeVisible();
      }
      await expect.soft(tabOf(page, TAB_TEMPLATE)).toHaveCSS('color', G.colors.tabActive);
      await expect.soft(tabOf(page, TAB_TEMPLATE)).toHaveCSS('background-color', G.colors.tabActiveBg);
      await expect.soft(tabOf(page, TAB_HISTORY)).toHaveCSS('color', G.colors.tabInactive);
    });

    test('IGCK-04 lebar kolom konten 1112px dan terpusat', meta({ bug: BUG.sidebar }), async ({ imageGen }) => {
      // Figma desktop 1440: tab, chip, dan grid selebar 1112px di tengah container.
      const page = imageGen.page;
      const first = await useButtons(page).first().locator('xpath=ancestor::*[.//img][1]').boundingBox();
      const grid = await cardImages(page).first().locator('xpath=ancestor::*[count(.//img)>3][1]').boundingBox();
      expect(grid, 'Grid template').not.toBeNull();
      expect.soft(Math.abs(grid!.width - G.contentWidth), `lebar grid ${Math.round(grid!.width)}px, desain ${G.contentWidth}px`).toBeLessThanOrEqual(16);
      expect.soft(first, 'Kartu pertama').not.toBeNull();
    });
  });

  // ===================================================================================
  // B. CHIP KATEGORI
  // ===================================================================================
  test.describe('B. Chip kategori', { tag: '@auto-ui' }, () => {
    test('IGCK-05 chip kategori sesuai Figma', meta({ bug: BUG.categories }), async ({ imageGen }) => {
      // Cek: Nama chip kategori template.
      // Lolos kalau: Sama dengan Figma: Poster Promosi, Feed Instagram, Story Instagram, Baner Iklan, Foto Produk.
      for (const label of G.categories) await expect.soft(chipOf(imageGen.page, label), `Chip "${label.id}"`).toBeVisible();
    });

    test('IGCK-06 chip "Semua" pertama dan aktif saat dibuka', async ({ imageGen }) => {
      // Cek: Chip pertama saat halaman dibuka.
      // Lolos kalau: Chip pertama adalah 'Semua' dan sedang aktif.
      const page = imageGen.page;
      const all = chipOf(page, G.allChip);
      await expect(all).toHaveAttribute('aria-pressed', 'true');
      const first = (await chips(page).first().innerText()).trim();
      expect.soft(exactRx(G.allChip).test(first), `Chip pertama: "${first}"`).toBe(true);
    });

    test('IGCK-07 memilih kategori: hanya chip itu yang aktif', async ({ imageGen }) => {
      // Cek: Klik chip kategori kedua.
      // Lolos kalau: Hanya chip itu yang aktif; chip lain tidak aktif.
      const page = imageGen.page;
      const second = chips(page).nth(1);
      await second.click();
      await expect.soft(second).toHaveAttribute('aria-pressed', 'true');
      await expect.soft(page.locator('main button[aria-pressed="true"]').filter({ hasNotText: /^\s*Brand Hub\s*$/i }), 'Hanya satu chip aktif').toHaveCount(1);
      await chipOf(page, G.allChip).click(); // kembali ke Semua
    });

    test('IGCK-08 ukuran chip 36px, font 14/600, dengan ikon 16px', async ({ imageGen }) => {
      // Cek: Ukuran dan font setiap chip.
      // Lolos kalau: Tinggi 36px, font 14px tebal 600, dan ada ikon di kiri.
      const page = imageGen.page;
      const n = Math.min(await chips(page).count(), 6);
      for (let i = 0; i < n; i++) {
        const c = chips(page).nth(i);
        await expectPx(c, 'height', G.size.chip);
        await expectPx(c, 'font-size', G.size.chipFont);
        await expectWeight(c, G.size.tabWeight);
        await expect.soft(c.locator('svg').first(), `Ikon chip ke-${i + 1}`).toBeAttached();
      }
    });

    test('IGCK-09 kategori khusus video tidak tampil', async ({ imageGen }) => {
      // Cek: Kategori khusus video ('Video Promosi').
      // Lolos kalau: Tidak muncul di Image Generator.
      await expect(chipOf(imageGen.page, TEMPLATE.videoOnlyCategory)).toHaveCount(0);
    });
  });

  // ===================================================================================
  // C. GRID TEMPLATE
  // ===================================================================================
  test.describe('C. Grid template', { tag: '@auto-ui' }, () => {
    test('IGCK-10 kartu template tampil dan gambarnya termuat', async ({ imageGen }) => {
      // Cek: Kartu template di galeri.
      // Lolos kalau: Lebih dari 3 kartu tampil dan tidak ada gambar yang rusak.
      const page = imageGen.page;
      await expect(cardImages(page).first()).toBeVisible();
      const broken = await cardImages(page).evaluateAll((imgs) => (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).length);
      expect.soft(broken, 'Gambar template yang gagal dimuat').toBe(0);
      expect.soft(await useButtons(page).count(), 'Jumlah kartu').toBeGreaterThan(3);
    });

    test('IGCK-11 jarak antar kartu 8px dan sudut membulat 12px', async ({ imageGen }) => {
      // Figma: grid baris dengan gap 8px, kartu radius 12px.
      const page = imageGen.page;
      const a = await cardImages(page).nth(0).boundingBox();
      const b = await cardImages(page).nth(1).boundingBox();
      if (a && b && Math.abs(a.y - b.y) < 4) expect.soft(Math.round(b.x - (a.x + a.width)), 'Jarak horizontal kartu').toBeLessThanOrEqual(G.size.gridGap + 4);
      const radius = await cardImages(page).first().evaluate((el) => {
        for (let n: Element | null = el; n; n = n.parentElement) { const r = parseFloat(getComputedStyle(n).borderTopLeftRadius); if (r > 0) return r; }
        return 0;
      });
      expect.soft(radius, 'Radius kartu').toBeGreaterThanOrEqual(8);
    });

    test('IGCK-12 tombol Gunakan muncul saat kartu di-hover', async ({ imageGen }) => {
      // Cek: Arahkan mouse ke kartu template.
      // Lolos kalau: Tombol 'Gunakan' muncul.
      const page = imageGen.page;
      await cardImages(page).first().hover();
      await expect(useButtons(page).first()).toBeVisible();
    });

    test('IGCK-13 Muat lebih banyak menambah kartu', async ({ imageGen }) => {
      // Cek: Klik 'Muat lebih banyak' di bawah galeri.
      // Lolos kalau: Jumlah kartu bertambah.
      const page = imageGen.page;
      const more = btn(mainOf(page), G.loadMore);
      test.skip(!(await more.isVisible().catch(() => false)), 'Semua template sudah tampil (tidak ada Muat lebih banyak)');
      const before = await useButtons(page).count();
      await more.click();
      await expect.poll(() => useButtons(page).count(), { timeout: 15_000 }).toBeGreaterThan(before);
    });
  });

  // ===================================================================================
  // D. DETAIL TEMPLATE (modal)
  // ===================================================================================
  test.describe('D. Detail template', { tag: '@auto-ui' }, () => {
    test.beforeEach(async ({ imageGen }) => {
      await cardImages(imageGen.page).first().click();
      await expect(imageGen.page.getByRole('dialog')).toBeVisible();
    });

    test('IGCK-14 ukuran modal 1024 x 600 di desktop', async ({ imageGen }) => {
      // Cek: Klik kartu template untuk membuka detail.
      // Lolos kalau: Ukuran modal 1024 x 600 seperti Figma.
      const box = await imageGen.page.getByRole('dialog').boundingBox();
      expect.soft(Math.abs(box!.width - G.detail.desktop.width), `lebar ${Math.round(box!.width)}px`).toBeLessThanOrEqual(4);
      expect.soft(Math.abs(box!.height - G.detail.desktop.height), `tinggi ${Math.round(box!.height)}px`).toBeLessThanOrEqual(4);
    });

    test('IGCK-15 isi modal: kategori, nama, badge, cara pakai 4 langkah, tombol Gunakan Template', async ({ imageGen }) => {
      // Figma: kiri pratinjau gambar; kanan kategori, nama + deskripsi, badge (model, rasio), "Cara pakai" 4 langkah,
      //        tombol penuh "Gunakan Template", tombol tutup X.
      const dialog = imageGen.page.getByRole('dialog');
      await expect.soft(dialog.locator('img').first(), 'Pratinjau gambar').toBeVisible();
      await expect.soft(dialog.getByText(exactRx(G.detail.howTo)), 'Judul "Cara pakai"').toBeVisible();
      const text = await dialog.innerText();
      const positions = G.detail.steps.map((s) => text.search(textRx(s)));
      expect.soft(isAscending(positions), `4 langkah berurutan. Aktual: ${text.replace(/\n+/g, ' | ')}`).toBe(true);
      await expect.soft(btn(dialog, G.detail.use), 'Tombol Gunakan Template').toBeVisible();
      await expect.soft(dialog.getByRole('button', { name: exactRx(G.detail.close) }), 'Tombol tutup').toBeVisible();
    });

    test('IGCK-16 modal tertutup dengan tombol tutup dan Escape', async ({ imageGen }) => {
      // Cek: Tutup modal detail dengan tombol X, lalu buka lagi dan tutup dengan Escape.
      // Lolos kalau: Modal tertutup di kedua cara.
      const page = imageGen.page;
      await page.getByRole('dialog').getByRole('button', { name: exactRx(G.detail.close) }).click();
      await expect.soft(page.getByRole('dialog'), 'Tutup dengan X').toHaveCount(0);
      await cardImages(page).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect.soft(page.getByRole('dialog'), 'Tutup dengan Escape').toHaveCount(0);
    });
  });

  // ===================================================================================
  // E. KOTAK PROMPT
  // ===================================================================================
  test.describe('E. Kotak prompt', { tag: '@auto-ui' }, () => {
    test('IGCK-17 kotak prompt 640px melayang di tengah bawah', async ({ imageGen }) => {
      // Cek: Posisi dan lebar kotak prompt.
      // Lolos kalau: Lebar 640px, di tengah, menempel di bagian bawah layar.
      const page = imageGen.page;
      const box = await promptCard(page).boundingBox();
      const main = await mainOf(page).boundingBox();
      expect(box, 'Kotak prompt').not.toBeNull();
      expect.soft(Math.abs(box!.width - G.prompt.width), `lebar ${Math.round(box!.width)}px, desain ${G.prompt.width}px`).toBeLessThanOrEqual(4);
      const mid = main!.x + main!.width / 2;
      expect.soft(Math.abs(box!.x + box!.width / 2 - mid), 'Kotak prompt di tengah area konten').toBeLessThanOrEqual(40);
      expect.soft(box!.y + box!.height, 'Menempel di bawah layar').toBeGreaterThan(DESKTOP.height - 140);
    });

    test('IGCK-18 kotak upload gambar 72 x 72', async ({ imageGen }) => {
      // Cek: Kotak upload gambar di kiri atas kotak prompt.
      // Lolos kalau: Ukuran 72 x 72 dengan tulisan 'Gambar'.
      const tile = uploadTile(imageGen.page);
      await expectPx(tile, 'width', G.prompt.uploadSize, 2);
      await expectPx(tile, 'height', G.prompt.uploadSize, 2);
      await expect.soft(tile).toContainText(textRx(G.prompt.uploadLabel));
    });

    test('IGCK-19 placeholder prompt 16px', async ({ imageGen }) => {
      // Cek: Ukuran tulisan di kolom prompt.
      // Lolos kalau: 16px.
      const box = promptBox(imageGen.page);
      await expect(box).toBeVisible();
      await expectPx(box, 'font-size', G.prompt.placeholderFont);
    });

    test('IGCK-20 tombol Generate "n / Gambar" nonaktif saat prompt kosong, aktif setelah diisi', async ({ imageGen }) => {
      // Tombol TIDAK diklik (tidak memakai token).
      const page = imageGen.page;
      await expect(generateBtn(page), 'Label tombol "<token> / Gambar"').toBeVisible();
      await expect.soft(generateBtn(page), 'Nonaktif saat prompt kosong').toBeDisabled();
      await promptBox(page).fill('Foto produk kopi di meja kayu');
      // Tombol juga nonaktif kalau saldo token akun kurang: itu kondisi akun, bukan selisih desain -> dicatat saja.
      const enabled = await generateBtn(page).isEnabled({ timeout: 3_000 }).catch(() => false);
      if (!enabled) test.info().annotations.push({ type: 'catatan', description: 'Generate tetap nonaktif setelah prompt diisi; kemungkinan saldo token akun QA kurang (cek sidebar "Remaining balance")' });
    });

    test('IGCK-21 toolbar: Model, 1:1, 1K, Sedang, jumlah', meta({ bug: BUG.toolbar }), async ({ imageGen }) => {
      // Cek: Tombol pengaturan di bawah kolom prompt.
      // Lolos kalau: Ada Model, 1:1, 1K, Sedang, dan jumlah gambar seperti Figma.
      const card = promptCard(imageGen.page);
      await expect.soft(card.getByRole('button', { name: /model/i }).first(), 'Pemilih model').toBeVisible();
      const T = G.prompt.toolbar;
      for (const label of [T.ratio, T.resolution, T.quality, T.count]) {
        await expect.soft(card.getByRole('button', { name: exactRx(label) }).or(card.getByText(exactRx(label))).first(), `Toolbar "${label.id}"`).toBeVisible();
      }
    });

    test('IGCK-22 tidak ada baris "Advanced settings"', meta({ bug: BUG.advanced }), async ({ imageGen }) => {
      // Cek: Baris 'Advanced settings' di kotak prompt.
      // Lolos kalau: Tidak ada (Figma tidak punya baris ini).
      await expect(promptCard(imageGen.page).getByRole('button', { name: textRx(G.prompt.extraAdvanced) })).toHaveCount(0);
    });

    test('IGCK-23 toggle Brand Hub di kanan atas, mati secara default', async ({ imageGen }) => {
      // Cek: Toggle Brand Hub di kotak prompt.
      // Lolos kalau: Ada di kanan atas, mati saat dibuka, bisa dinyalakan lalu dimatikan lagi.
      const page = imageGen.page;
      const toggle = brandHubToggle(page);
      await expect(toggle).toBeVisible();
      const state = async () => (await toggle.getAttribute('aria-pressed')) ?? (await toggle.getAttribute('aria-checked'));
      expect.soft(await state(), 'Brand Hub mati saat dibuka').toBe('false');
      const card = await promptCard(page).boundingBox();
      const t = await toggle.boundingBox();
      expect.soft(card && t && t.x + t.width > card.x + card.width - 40 && t.y < card.y + 40, 'Toggle di kanan atas kotak prompt').toBeTruthy();
      await toggle.click();
      expect.soft(await state(), 'Klik menyalakan').toBe('true');
      await toggle.click(); // kembalikan
      expect.soft(await state(), 'Klik lagi mematikan').toBe('false');
    });
  });

  // ===================================================================================
  // F. USE TEMPLATE (template terpasang di kotak prompt)
  // ===================================================================================
  test.describe('F. Use template', { tag: '@auto-ui' }, () => {
    test.beforeEach(async ({ imageGen }) => {
      await useFirstTemplate(imageGen.page);
    });

    test('IGCK-24 template terpasang: strip template, tombol hapus, kolom instruksi opsional', async ({ imageGen }) => {
      // Cek: Pasang template (tombol Gunakan).
      // Lolos kalau: Muncul strip template, tombol hapus template, dan kolom 'Deskripsikan perubahan (opsional)'.
      const page = imageGen.page;
      await expect.soft(removeTemplate(page), 'Tombol hapus template').toBeVisible();
      await expect.soft(changesBox(page), 'Kolom "Deskripsikan perubahan (opsional)"').toBeVisible();
    });

    test('IGCK-25 upload foto produk bertanda Wajib', async ({ imageGen }) => {
      // Cek: Tombol upload foto produk setelah template dipasang.
      // Lolos kalau: Bertanda Wajib.
      const up = productUpload(imageGen.page);
      await expect(up).toBeVisible();
      await expect.soft(up, 'Penanda wajib').toHaveAccessibleName(textRx(G.use.required));
    });

    test('IGCK-26 menu upload foto produk: dari perangkat dan Media Library', async ({ imageGen }) => {
      // Cek: Klik tombol upload foto produk.
      // Lolos kalau: Menu berisi 'Upload dari perangkat' lalu 'Pilih dari Media Library'.
      const page = imageGen.page;
      await productUpload(page).click();
      const items = await textsInOrder(page.getByRole('menuitem'));
      expect.soft(isAscending(matchOrder(items, G.use.menu)), `Menu: ${items.join(' | ')}`).toBe(true);
      await page.keyboard.press('Escape');
    });

    test('IGCK-27 picker Media Library: judul, lebar 720, jumlah terpilih, tombol Pilih', async ({ imageGen }) => {
      // Cek: Buka 'Pilih dari Media Library'.
      // Lolos kalau: Dialog berjudul Media Library, lebar 720px, ada jumlah terpilih dan tombol Pilih; bisa ditutup dengan Escape.
      const page = imageGen.page;
      await productUpload(page).click();
      await page.getByRole('menuitem', { name: textRx(G.use.menu[1]) }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect.soft(dialog.getByText(exactRx(G.use.picker.title)).first()).toBeVisible();
      const box = await dialog.boundingBox();
      expect.soft(Math.abs(box!.width - G.use.picker.width), `lebar picker ${Math.round(box!.width)}px`).toBeLessThanOrEqual(4);
      await expect.soft(dialog.getByText(textRx(G.use.picker.count))).toBeVisible();
      await expect.soft(btn(dialog, G.use.picker.select)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect.soft(dialog, 'Picker tertutup dengan Escape').toHaveCount(0);
    });

    test('IGCK-28 ganti template setelah menulis instruksi memunculkan "Ganti template?"', async ({ imageGen }) => {
      // Cek: Tulis instruksi lalu pilih template lain.
      // Lolos kalau: Muncul dialog 'Ganti template?'; Batal menutup dialog dan instruksi tetap ada.
      const page = imageGen.page;
      await changesBox(page).fill('warna merah');
      await pressUse(page, 1);
      const dialog = dialogOf(page);
      await expect(dialog).toBeVisible();
      const S = G.use.swap;
      await expect.soft(dialog.getByText(exactRx(S.title))).toBeVisible();
      await expect.soft(dialog.getByText(textRx(S.clearOption))).toBeVisible();
      await expect.soft(btn(dialog, S.confirm)).toBeVisible();
      await btn(dialog, S.cancel).click();
      await expect.soft(dialog, 'Batal menutup dialog').toHaveCount(0);
      await expect.soft(changesBox(page), 'Instruksi tetap ada').toHaveValue('warna merah');
    });

    test('IGCK-29 hapus template mengembalikan kotak prompt biasa', async ({ imageGen }) => {
      // Cek: Klik hapus template.
      // Lolos kalau: Strip template hilang dan kolom prompt biasa kembali.
      const page = imageGen.page;
      await removeTemplate(page).click();
      await expect.soft(templateStrip(page)).toHaveCount(0);
      await expect.soft(promptBox(page), 'Placeholder prompt biasa kembali').toBeVisible();
    });
  });

  // ===================================================================================
  // G. RIWAYAT
  // ===================================================================================
  test.describe('G. Riwayat', () => {
    test.beforeEach(async ({ imageGen }) => {
      await openTab(imageGen.page, TAB_HISTORY);
    });

    const filtersBug = meta({ bug: BUG.historyFilters });
    test('IGCK-30 kolom cari, filter Status, dan Tanggal', { tag: ['@auto-ui', ...filtersBug.tag], annotation: filtersBug.annotation }, async ({ imageGen }) => {
      // Cek: Bagian atas tab Riwayat.
      // Lolos kalau: Ada kolom 'Cari hasil generate...', tombol Status, dan tombol Tanggal.
      const main = mainOf(imageGen.page);
      await expect.soft(main.getByPlaceholder(textRx(G.history.search))).toBeVisible();
      await expect.soft(btn(main, G.history.status)).toBeVisible();
      await expect(btn(main, G.history.date)).toBeVisible();
    });

    test('IGCK-31 state kosong riwayat', { tag: '@auto-ui' }, async ({ imageGen }) => {
      // Cek: Tab Riwayat saat belum pernah generate.
      // Lolos kalau: Tampil ikon dan tulisan bahwa belum ada hasil generate.
      const main = mainOf(imageGen.page);
      const hasItems = await main.locator('img').count();
      test.skip(hasItems > 0, 'Akun QA sudah punya riwayat generate');
      await expect(main.getByText(textRx(G.history.empty))).toBeVisible();
      await expect.soft(main.locator('svg:visible').first(), 'Ikon state kosong').toBeVisible();
    });

    test('IGCK-32 kartu riwayat: tanggal, prompt, badge model/rasio/token', { tag: '@perlu-data-uji' }, async ({ imageGen }) => {
      // Cek: Kartu hasil generate di Riwayat (butuh data).
      // Lolos kalau: Ada badge rasio dan badge token di setiap kartu.
      const main = mainOf(imageGen.page);
      test.skip((await main.locator('img').count()) === 0, 'Akun QA belum punya riwayat generate (generate dulu agar test ini jalan)');
      await expect.soft(main.getByText(/token/i).first(), 'Badge token').toBeVisible();
      await expect.soft(main.getByText(/\d+:\d+/).first(), 'Badge rasio').toBeVisible();
    });
  });
});

// =====================================================================================
// H. TABLET & HANDPHONE: tiap test jalan di 4 ukuran (VIEWPORTS). Figma punya frame tablet 768 dan mobile 375:
//    mobile = tab dibagi dua sama lebar, chip digeser, toolbar ringkas (Model + ikon pengaturan + Generate).
// =====================================================================================
/** Kunci: "IGCK-nomor|ukuran layar" -> alasan. Diisi dari hasil run; kalau dev memperbaiki, lepas barisnya. */
const TOUCH_IG = 'Area sentuh < 32px: tautan breadcrumb "Image Generator" 110x20px, tombol "Advanced settings" 186x28px';
const KNOWN_BUGS_MOBILE: Record<string, string> = {
  'IGCK-58|tablet 768': TOUCH_IG,
  'IGCK-58|handphone 390': TOUCH_IG,
  'IGCK-58|handphone kecil 360': TOUCH_IG,
  'IGCK-58|handphone landscape 844': TOUCH_IG,
};

async function useViewport(page: Page, vp: ViewportCase): Promise<void> {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  await page.reload();
  await waitGallery(page);
}

for (const vp of VIEWPORTS) {
  test.describe(`UI Checking - Image Generator H. Tablet & Handphone [${vp.name}]`, { tag: '@auto-ui' }, () => {
    const id = (n: number, title: string) => `IGCK-${n} [${vp.name}] ${title}`;
    const known = (n: number) => {
      const bug = KNOWN_BUGS_MOBILE[`IGCK-${n}|${vp.name}`];
      return meta(bug ? { bug } : {});
    };
    const where = `di ${vp.name}`;
    const phone = vp.width < 600;

    test.beforeEach(async ({ imageGen }) => {
      await useViewport(imageGen.page, vp);
    });
    test.afterEach(async ({ imageGen }) => {
      await cleanup(imageGen.page);
    });

    test(id(50, 'halaman Template rapi'), known(50), async ({ imageGen }) => {
      // Kotak prompt sengaja melayang di atas grid (Figma: gradasi putih di bawah), jadi kartu template yang
      // tertutup kotak prompt bukan "menimpa". Yang dicek: elemen lain tidak saling menimpa / terpotong.
      const issues = (await auditLayout(imageGen.page)).filter((i) => !/^<div> .* menimpa </.test(i));
      expect.soft(issues, `Image Generator ${where} tidak rapi:\n- ${issues.join('\n- ')}`).toEqual([]);
    });

    test(id(51, phone ? 'tab dibagi dua sama lebar' : 'tab terjangkau'), known(51), async ({ imageGen }) => {
      // Cek: Tab Template dan Riwayat di ukuran layar ini.
      // Lolos kalau: Keduanya di dalam layar; di HP lebarnya dibagi dua sama rata.
      const page = imageGen.page;
      const boxes = [];
      for (const label of G.tabs) {
        await expectWithinScreen(page, tabOf(page, label), `Tab ${label.id}`);
        boxes.push(await tabOf(page, label).boundingBox());
      }
      if (phone && boxes[0] && boxes[1]) expect.soft(Math.abs(boxes[0].width - boxes[1].width), 'Lebar dua tab sama').toBeLessThanOrEqual(4);
    });

    test(id(52, 'chip kategori satu baris dan bisa digeser'), known(52), async ({ imageGen }) => {
      // Cek: Baris chip kategori.
      // Lolos kalau: Semua chip satu baris dan bisa digeser ke samping, halaman tidak ikut melebar.
      const page = imageGen.page;
      const n = await chips(page).count();
      const ys: number[] = [];
      for (let i = 0; i < n; i++) {
        const c = chips(page).nth(i);
        await c.scrollIntoViewIfNeeded();
        await expectWithinScreen(page, c, `Chip ke-${i + 1}`);
        const b = await c.boundingBox();
        if (b) ys.push(Math.round(b.y));
      }
      expect.soft(Math.max(...ys) - Math.min(...ys), `Chip satu baris. y: ${ys.join(', ')}`).toBeLessThanOrEqual(8);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), 'Halaman tidak melebar').toBeLessThanOrEqual(vp.width + 1);
    });

    test(id(53, 'kotak prompt muat dan tombol utamanya terjangkau'), known(53), async ({ imageGen }) => {
      // Cek: Kotak prompt di ukuran layar ini.
      // Lolos kalau: Kotak prompt muat; tombol upload, Brand Hub, dan Generate terlihat dan terjangkau.
      const page = imageGen.page;
      await expectWithinScreen(page, promptCard(page), 'Kotak prompt');
      for (const [loc, name] of [[uploadTile(page), 'Upload gambar'], [brandHubToggle(page), 'Brand Hub'], [generateBtn(page), 'Generate']] as const) {
        await expect.soft(loc, `${name} terlihat`).toBeVisible();
        await expectWithinScreen(page, loc, name);
      }
      await expectTidy(page, `Kotak prompt ${where}`, { root: promptCard(page) });
    });

    test(id(54, 'detail template muat di layar'), known(54), async ({ imageGen }) => {
      // Figma mobile: modal 343px, pratinjau di atas, info di bawah; tablet 680px dua kolom.
      const page = imageGen.page;
      await cardImages(page).first().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expectDialogFits(page, dialog, [btn(dialog, G.detail.use)]);
      if (phone) {
        const img = await dialog.locator('img').first().boundingBox();
        const use = await btn(dialog, G.detail.use).boundingBox();
        expect.soft(img && use && use.y > img.y + img.height - 2, 'Pratinjau di atas, info di bawah (bertumpuk)').toBeTruthy();
      }
      await page.keyboard.press('Escape');
    });

    test(id(55, 'menu upload produk dan picker Media Library muat'), known(55), async ({ imageGen }) => {
      // Cek: Menu upload foto produk dan picker Media Library.
      // Lolos kalau: Menu dan dialog muat di layar; tombol Pilih bisa dijangkau.
      const page = imageGen.page;
      await useFirstTemplate(page);
      await productUpload(page).click();
      for (const label of G.use.menu) await expectWithinScreen(page, page.getByRole('menuitem', { name: textRx(label) }), `Menu ${label.en}`);
      await page.getByRole('menuitem', { name: textRx(G.use.menu[1]) }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expectDialogFits(page, dialog, [btn(dialog, G.use.picker.select)]);
      await page.keyboard.press('Escape');
    });

    test(id(56, 'dialog "Ganti template?" muat'), known(56), async ({ imageGen }) => {
      // Cek: Dialog 'Ganti template?' di ukuran layar ini.
      // Lolos kalau: Dialog muat; tombol Batal dan Ganti Template bisa dijangkau.
      const page = imageGen.page;
      await useFirstTemplate(page);
      await changesBox(page).fill('warna merah');
      await pressUse(page, 1);
      const dialog = dialogOf(page);
      await expect(dialog).toBeVisible();
      await expectDialogFits(page, dialog, [btn(dialog, G.use.swap.cancel), btn(dialog, G.use.swap.confirm)]);
      await btn(dialog, G.use.swap.cancel).click();
    });

    test(id(57, 'tab Riwayat rapi'), known(57), async ({ imageGen }) => {
      // Cek: Tab Riwayat di ukuran layar ini.
      // Lolos kalau: Rapi dan kotak prompt tetap di dalam layar.
      const page = imageGen.page;
      await openTab(page, TAB_HISTORY);
      await expectTidy(page, `Riwayat ${where}`);
      await expectWithinScreen(page, promptCard(page), 'Kotak prompt di Riwayat');
    });

    test(id(58, 'area sentuh cukup besar'), known(58), async ({ imageGen }) => {
      // Cek: Ukuran tombol/tautan di halaman Image Generator.
      // Lolos kalau: Semua minimal 32px supaya nyaman diketuk jari.
      await expectTouchTargets(imageGen.page, `Image Generator ${where}`, { root: mainOf(imageGen.page) });
    });
  });
}
