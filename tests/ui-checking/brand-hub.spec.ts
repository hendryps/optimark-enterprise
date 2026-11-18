/**
 * UI CHECKING: Brand Hub (BHCK-01 .. BHCK-54 desktop, BHCK-60 .. BHCK-71 tablet/handphone)
 *
 * TUJUAN: memeriksa tampilan Brand Hub di STAGING terhadap desain Figma
 *         "[CA-OPT-DM] Brand Hub" https://www.figma.com/design/e4nIDyITffNKlmeUeaSEfL
 *         (halaman Overview, Brand profile, Visual identity, Customer persona, Guardrails, Content themes;
 *          masing-masing punya frame desktop 1440, tablet 768, dan mobile 375 + state Empty/Error).
 *
 * Sumber nilai desain: tests/ui-compare/design-spec.ts (objek BRAND_HUB). Desain berubah? Edit file itu saja.
 * Test fungsi (simpan sungguhan, upload logo) ada di tests/e2e/brand-hub/brand-hub.spec.ts.
 *
 * AMAN: tidak ada data yang disimpan. Setiap perubahan form dibatalkan dengan Batal, dialog ditutup dengan
 *       Batal/Escape, dan konfirmasi Reset/Hapus tidak pernah dikonfirmasi. Test logo (BHCK-36/37) hanya
 *       memilih file yang SEHARUSNYA ditolak dan tidak pernah menekan Simpan.
 *
 * TAG: @auto-ui = cek UI otomatis tanpa data, @perlu-data-uji = butuh data di akun QA (mis. persona).
 * Test bertanda `bug: ...` = selisih desain yang SUDAH terkonfirmasi di staging (sengaja diharapkan gagal;
 * kalau dev memperbaikinya test akan lolos dan ditandai gagal supaya tanda `bug` dilepas).
 *
 * Jalankan:
 *   npm run test:ui -- brand-hub.spec.ts
 *   npm run test:ui -- --grep "BHCK-23"
 *   npm run test:ui -- --grep "handphone 390"     (grup J, satu ukuran layar)
 *   STRICT_LANGUAGE=true npm run test:ui -- brand-hub.spec.ts   (teks wajib Indonesia seperti Figma)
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
  expectDialogFits, expectTidy, expectTouchTargets, expectWithinScreen, VIEWPORTS, type ViewportCase,
} from '../ui-compare/responsive-helpers';
import { BRAND_HUB, TOKENS, type Label } from '../ui-compare/design-spec';
import {
  btn, byText, exactRx, expectPx, expectWeight, isAscending, matchOrder, textRx, textsInOrder,
} from '../ui-compare/ui-helpers';

// =====================================================================================
// Helper khusus file ini
// =====================================================================================
const DESKTOP = { width: 1440, height: 900 };
const B = BRAND_HUB;
const P = B.profile;
const V = B.visual;

/** Overview + 5 tab Figma, urut kiri ke kanan. */
const ALL_TABS: Label[] = [B.overviewTab, ...B.tabs];
const TAB = {
  overview: ALL_TABS[0], profile: ALL_TABS[1], visual: ALL_TABS[2], persona: ALL_TABS[3], guardrails: ALL_TABS[4], themes: ALL_TABS[5],
};

const mainOf = (page: Page): Locator => page.getByRole('main');
const tabOf = (page: Page, label: Label): Locator => page.getByRole('tab', { name: exactRx(label) }).first();
/** Tombol titik-tiga di kanan judul: tombol pertama setelah h1. */
const kebabOf = (page: Page): Locator => page.getByRole('heading', { level: 1 }).locator('xpath=following::button[1]');
/** Dialog apa pun yang sedang terbuka (alertdialog atau dialog). */
const dialogOf = (page: Page): Locator => page.getByRole('alertdialog').or(page.getByRole('dialog')).first();
/** Tulisan staging untuk bagian yang belum dikerjakan. */
const notReadyOf = (page: Page): Locator => mainOf(page).getByText(B.notReady);

/** Tunggu isi tab tampil (staging kadang tertahan di "Loading..." beberapa detik). */
async function waitContent(page: Page): Promise<void> {
  await expect(page.getByText(/^\s*Loading\.{0,3}\s*$/), 'Halaman masih "Loading..." setelah 20 detik').toHaveCount(0, { timeout: 20_000 });
  await page.waitForTimeout(500); // isi tab dimuat bertahap
}

/** Buka tab (di layar sempit daftar tab bisa di-scroll, jadi digulirkan dulu) lalu pastikan terpilih. */
async function openTab(page: Page, label: Label): Promise<void> {
  const tab = tabOf(page, label);
  await tab.scrollIntoViewIfNeeded();
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await waitContent(page);
}

/** Kartu Overview: pembungkus terdekat dari judul kartu (h2) yang berisi tombol aksi. */
const cardOf = (page: Page, label: Label): Locator =>
  mainOf(page).getByRole('heading', { level: 2, name: exactRx(label) }).locator('xpath=ancestor::*[.//button][1]');

// ---------------------------------------------------------------------- Brand Profile
const nameInput = (page: Page): Locator => mainOf(page).getByLabel(textRx(P.name)).first();
const taglineInput = (page: Page): Locator => mainOf(page).getByLabel(textRx(P.tagline)).first();
const descInput = (page: Page): Locator => mainOf(page).getByLabel(textRx(P.description)).first();
const cancelBtn = (page: Page): Locator => btn(mainOf(page), P.cancel).last();
const saveBtn = (page: Page): Locator => btn(mainOf(page), P.save).last();
/** Dropdown Industri: tombol tepat setelah label "Industry"/"Industri" (isinya industri terpilih). */
const industryDropdown = (page: Page): Locator =>
  mainOf(page).getByText(/^\s*Industr(y|i)/i).first().locator('xpath=following::button[1]');
/** Penanda error pada field: aria-invalid, role=alert, atau teks error di bawah field. */
const fieldError = (scope: Locator): Locator =>
  scope.locator('[aria-invalid="true"]').or(scope.getByRole('alert')).first();

/** Kembalikan form ke data tersimpan (tanpa menyimpan) kalau tombol Batal aktif. */
async function revertForm(page: Page): Promise<void> {
  const dialog = dialogOf(page);
  if (await dialog.isVisible().catch(() => false)) await page.keyboard.press('Escape');
  const cancel = cancelBtn(page);
  if (await cancel.isVisible().catch(() => false) && await cancel.isEnabled().catch(() => false)) await cancel.click();
}

// ---------------------------------------------------------------------- Visual Identity
const hexInputs = (page: Page): Locator => mainOf(page).getByLabel(/color hex code|kode hex/i);
const addColorBtn = (page: Page): Locator => btn(mainOf(page), V.colorsSection.add);

/** Klik Tambah Warna sampai tombolnya hilang (maks 6 kali). Mengembalikan jumlah kartu warna. */
async function fillColorsToMax(page: Page): Promise<number> {
  for (let i = 0; i < 6 && await addColorBtn(page).isVisible().catch(() => false); i++) await addColorBtn(page).click();
  return hexInputs(page).count();
}

// ---------------------------------------------------------------------- Customer Persona
const personaOpenBtn = (page: Page): Locator =>
  mainOf(page).getByRole('button', { name: exactRx(B.persona.add, B.persona.manual) }).first();

/** Kolom isian & tombol yang terlihat di area utama (dipakai cek "di dalam layar"). */
async function expectFieldsWithinScreen(page: Page): Promise<void> {
  const fields = mainOf(page).locator('input:visible:not([type=color]):not([type=file]), textarea:visible');
  const n = Math.min(await fields.count(), 12);
  for (let i = 0; i < n; i++) await expectWithinScreen(page, fields.nth(i), `Kolom form ke-${i + 1}`);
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
      const s = getComputedStyle(el);
      if (r.top >= 0 && r.bottom <= 80 && r.width > 0 && s.visibility !== 'hidden' && s.display !== 'none') out.push({ x: r.left, t });
    }
    return out.sort((a, b) => a.x - b.x).map((o) => o.t);
  });
}

// =====================================================================================
// Temuan yang SUDAH terkonfirmasi di staging (2026-11-18). Kalau dev memperbaiki, lepas barisnya.
// =====================================================================================
const NOT_READY_GUARDRAILS = 'Tab Guardrails di staging masih "This section is being prepared" (Figma: daftar Do/Don\'t + Edit sudah didesain)';
const NOT_READY_THEMES = 'Tab Content Themes di staging masih "This section is being prepared" (Figma: daftar tema + Tambah Tema sudah didesain)';
const BUG = {
  kebab: 'Tombol titik-tiga tanpa nama aksesibel "Opsi Brand Kit"; teks menu "Reset Brand Hub" (Figma: "Reset Brand Kit")',
  socialLinks: 'Tab Social Links masih tampil di staging (Figma: dihapus sejak 2026-10-23)',
  sticky: 'Saat halaman di-scroll, daftar tab ikut tergulir keluar layar (Figma: tab menempel di atas seperti toolbar Media Library)',
  industries: 'Daftar industri staging (E-Commerce & Retail, Event & Entertainment, Fashion & Pakaian, Finance & Fintech, Jasa & Profesional, ...) berbeda dari Figma',
  colorsDesc: 'Deskripsi Warna staging "Primary is required. Secondary and up to 3 Neutral colors are optional." (Figma: semua warna opsional, "Tambahkan hingga 5 warna.")',
  colorRemove: 'Kartu warna Primary dan Secondary tidak punya tombol hapus (Figma: semua warna opsional, setiap kartu punya tombol hapus)',
  personaMax: 'Batas karakter Nama Persona di staging 80 (Figma: 60)',
};

test.describe('UI Checking - Brand Hub', () => {
  test.beforeEach(async ({ brandHub }) => {
    await brandHub.page.setViewportSize(DESKTOP);
    await waitContent(brandHub.page);
  });

  // ===================================================================================
  // A. HEADER & NAVIGASI
  // ===================================================================================
  test.describe('A. Header & navigasi', { tag: '@auto-ui' }, () => {
    test('BHCK-01 judul halaman 24px/500 warna text-secondary', async ({ brandHub }) => {
      // Figma: "Brand Hub", Inter Medium 24/32, warna #535862.
      const h1 = brandHub.page.getByRole('heading', { level: 1, name: exactRx(B.title) });
      await expect(h1).toBeVisible();
      await expectPx(h1, 'font-size', TOKENS.h1.fontSize);
      await expectWeight(h1, TOKENS.h1.fontWeight);
      await expect.soft(h1).toHaveCSS('color', B.colors.title);
    });

    test('BHCK-02 breadcrumb "Brand Hub / <tab aktif>"', async ({ brandHub }) => {
      // Figma: breadcrumb "Brand Hub / Brand Profile" (bagian terakhir = tab yang sedang dibuka).
      const page = brandHub.page;
      for (const label of [TAB.profile, TAB.visual]) {
        await openTab(page, label);
        const texts = (await topTexts(page)).filter((t) => t !== '/');
        const hub = texts.findIndex((t) => exactRx(B.title).test(t));
        const current = texts.findIndex((t) => exactRx(label).test(t));
        expect.soft(hub >= 0 && current > hub, `Breadcrumb harus "Brand Hub / ${label.id}". Aktual: ${texts.join(' / ')}`).toBe(true);
      }
    });

    test('BHCK-03 menu titik-tiga berisi Reset Brand Kit', meta({ bug: BUG.kebab }), async ({ brandHub }) => {
      // Figma: tombol ikon titik-tiga di kanan judul, nama aksesibel "Opsi Brand Kit", satu aksi "Reset Brand Kit".
      const page = brandHub.page;
      await expect(kebabOf(page)).toBeVisible();
      await expect.soft(page.getByRole('button', { name: textRx(B.kebabAriaLabel) }), 'Tombol titik-tiga belum punya nama aksesibel "Opsi Brand Kit"').toBeVisible();
      await kebabOf(page).click();
      await expect(page.getByRole('menuitem', { name: /reset/i })).toBeVisible();
      await expect.soft(page.getByRole('menuitem', { name: textRx(B.resetMenu) }), 'Teks menu berbeda dari Figma ("Reset Brand Kit")').toBeVisible();
      await page.keyboard.press('Escape');
    });

    test('BHCK-04 konfirmasi reset bisa dibatalkan', async ({ brandHub }) => {
      // Figma: Reset membuka konfirmasi "Tindakan ini tidak dapat dibatalkan." + Batal. Kita HANYA membatalkan.
      const page = brandHub.page;
      await kebabOf(page).click();
      await page.getByRole('menuitem', { name: /reset/i }).click();
      const dialog = dialogOf(page);
      await expect(dialog).toBeVisible();
      await expect.soft(dialog.getByText(textRx(B.resetConfirmText))).toBeVisible();
      await btn(dialog, B.discardDialog.cancel).first().click();
      await expect(dialog).toHaveCount(0);
    });

    test('BHCK-05 tiap tab punya URL sendiri dan bisa dibuka langsung', async ({ brandHub }) => {
      // Figma: optimark.ai/client-area/brand-hub/<tab> (mis. /brand-hub/brand-profile).
      const page = brandHub.page;
      for (const [i, label] of ALL_TABS.entries()) {
        if (i === 0) continue;
        await openTab(page, label);
        await expect.soft(page, `URL tab ${label.id}`).toHaveURL(new RegExp(`/brand-hub/${B.slugs[i]}`));
      }
      // Buka URL tab secara langsung: tab yang sesuai langsung aktif.
      await brandHub.goto(`/brand-hub/${B.slugs[2]}`);
      await expect(tabOf(page, TAB.visual), 'Buka /brand-hub/visual-identity langsung').toHaveAttribute('aria-selected', 'true', { timeout: 20_000 });
    });
  });

  // ===================================================================================
  // B. TAB
  // ===================================================================================
  test.describe('B. Tab', { tag: '@auto-ui' }, () => {
    test('BHCK-06 tab sesuai Figma dan urutannya benar', async ({ brandHub }) => {
      // Figma: Overview, Brand Profile, Visual Identity, Customer Persona, Guardrails, Content Themes.
      const page = brandHub.page;
      for (const label of ALL_TABS) await expect.soft(tabOf(page, label), `Tab "${label.id}" harus ada`).toHaveCount(1);
      const actual = await textsInOrder(page.getByRole('tab'));
      expect.soft(isAscending(matchOrder(actual, ALL_TABS)), `Urutan aktual: ${actual.join(' | ')}`).toBe(true);
    });

    test('BHCK-07 tab Social Links sudah dihapus', meta({ bug: BUG.socialLinks }), async ({ brandHub }) => {
      // Cek: Tab 'Social Links' (sudah dihapus dari desain).
      // Lolos kalau: Tab Social Links tidak ada lagi di daftar tab.
      for (const label of B.removedTabs) {
        await expect(brandHub.page.getByRole('tab', { name: exactRx(label) }), `Tab "${label.id}" seharusnya sudah tidak ada`).toHaveCount(0);
      }
    });

    test('BHCK-08 tab Overview aktif saat Brand Hub dibuka, hanya satu tab aktif', async ({ brandHub }) => {
      // Cek: Tab yang aktif saat Brand Hub pertama kali dibuka.
      // Lolos kalau: Tab Overview aktif, dan hanya satu tab yang aktif.
      const page = brandHub.page;
      await expect(tabOf(page, TAB.overview)).toHaveAttribute('aria-selected', 'true');
      await expect.soft(page.locator('[role=tab][aria-selected="true"]'), 'Hanya satu tab yang aktif').toHaveCount(1);
    });

    test('BHCK-09 ukuran, font, dan warna tab aktif/tidak aktif', async ({ brandHub }) => {
      // Figma: tab tinggi 36px, Inter Semi Bold 14/20. Aktif: teks #535862 + latar #FAFAFA. Tidak aktif: #717680.
      const page = brandHub.page;
      for (const label of ALL_TABS) {
        const tab = tabOf(page, label);
        await expectPx(tab, 'height', TOKENS.controlHeight);
        await expectPx(tab, 'font-size', B.size.tabFont);
        await expectWeight(tab, B.size.tabWeight);
      }
      const active = tabOf(page, TAB.overview);
      await expect.soft(active, 'Warna teks tab aktif').toHaveCSS('color', B.colors.tabActive);
      await expect.soft(active, 'Latar tab aktif').toHaveCSS('background-color', B.colors.tabActiveBg);
      await expect.soft(tabOf(page, TAB.profile), 'Warna teks tab tidak aktif').toHaveCSS('color', B.colors.tabInactive);
    });

    test('BHCK-10 setiap tab punya ikon 20px', async ({ brandHub }) => {
      // Figma: ikon grid-01, building-07, brush-02, users-01, shield-tick, contrast-02 (20x20) di kiri label.
      for (const label of ALL_TABS) {
        const icon = tabOf(brandHub.page, label).locator('svg').first();
        await expect.soft(icon, `Ikon tab ${label.id}`).toBeVisible();
        if (await icon.count()) await expectPx(icon, 'width', B.size.tabIcon);
      }
    });

    test('BHCK-11 lebar kolom konten 768px dan terpusat', async ({ brandHub }) => {
      // Figma: kolom konten 768px di tengah container (section 1176px).
      const page = brandHub.page;
      await page.setViewportSize({ width: 1600, height: 900 });
      const box = await page.getByRole('tablist').first().boundingBox();
      expect(box, 'Daftar tab tidak ditemukan').not.toBeNull();
      expect.soft(Math.abs(box!.width - B.columnWidth), `lebar kolom ${box!.width}px, desain ${B.columnWidth}px`).toBeLessThanOrEqual(2);
    });

    test('BHCK-12 tab menempel di atas saat halaman di-scroll', meta({ bug: BUG.sticky }), async ({ brandHub }) => {
      // Figma (annotation Visual Identity): saat di-scroll, judul Brand Hub tergeser keluar dan tabs menempel di atas.
      const page = brandHub.page;
      await page.setViewportSize({ width: 1280, height: 700 });
      await openTab(page, TAB.visual);
      await mainOf(page).hover();
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(800);
      const box = await page.getByRole('tablist').first().boundingBox();
      expect(box !== null && box.y >= 0 && box.y < 200, `Posisi tab setelah scroll: y=${box ? Math.round(box.y) : 'tidak terlihat'}`).toBe(true);
    });
  });

  // ===================================================================================
  // C. OVERVIEW: kartu ringkasan per bagian
  // ===================================================================================
  test.describe('C. Overview', { tag: '@auto-ui' }, () => {
    test('BHCK-13 satu kartu untuk setiap bagian Brand Hub', async ({ brandHub }) => {
      // Figma: kartu Brand Profile, Visual Identity, Customer Persona/Profiles, Guardrails, Content Themes.
      for (const label of B.overview.cards) {
        await expect.soft(mainOf(brandHub.page).getByRole('heading', { level: 2, name: exactRx(label) }), `Kartu "${label.id}"`).toBeVisible();
      }
    });

    test('BHCK-14 kartu tersusun 2 kolom di desktop', async ({ brandHub }) => {
      // Figma desktop: grid 2 kolom (kartu 402px).
      const xs = new Set<number>();
      for (const label of B.overview.cards) {
        const box = await mainOf(brandHub.page).getByRole('heading', { level: 2, name: exactRx(label) }).boundingBox();
        if (box) xs.add(Math.round(box.x / 10));
      }
      expect.soft(xs.size, `Jumlah kolom kartu: ${xs.size}`).toBe(2);
    });

    test('BHCK-15 judul kartu 16px/600', async ({ brandHub }) => {
      // Cek: Ukuran dan ketebalan judul tiap kartu Overview.
      // Lolos kalau: Judul kartu 16px, tebal 600 (Semi Bold) seperti Figma.
      for (const label of B.overview.cards) {
        const h = mainOf(brandHub.page).getByRole('heading', { level: 2, name: exactRx(label) });
        await expectPx(h, 'font-size', B.size.cardTitleFont);
        await expectWeight(h, B.size.cardTitleWeight);
      }
    });

    test('BHCK-16 setiap kartu punya badge status', async ({ brandHub }) => {
      // Figma: badge "Lengkap" (hijau), "Belum Lengkap" (oranye), atau "Belum Diisi" (abu-abu).
      for (const label of B.overview.cards) {
        await expect.soft(cardOf(brandHub.page, label).getByText(exactRx(...B.overview.statuses)).first(), `Badge status kartu "${label.id}"`).toBeVisible();
      }
    });

    test('BHCK-17 teks kartu kosong Visual Identity dan Guardrails', async ({ brandHub }) => {
      // Figma: "Belum ada visual identity / Tambahkan logo, warna, dan font brand-mu." dan
      //        "Belum Ada Guardrails / Tentukan aturan wajib serta hal yang boleh dan perlu dihindari."
      // Hanya kartu berstatus "Belum Diisi" yang dicek (kartu yang sudah terisi menampilkan ringkasan data).
      const page = brandHub.page;
      let checked = 0;
      for (const [label, empty] of [[TAB.visual, B.overview.emptyVisual], [TAB.guardrails, B.overview.emptyGuardrails]] as const) {
        const card = cardOf(page, label);
        const status = (await card.getByText(exactRx(...B.overview.statuses)).first().innerText().catch(() => '')).trim();
        if (!exactRx(B.overview.statuses[2]).test(status)) continue;
        checked++;
        await expect.soft(card.getByText(exactRx(empty.title)), `Judul kosong kartu ${label.id}`).toBeVisible();
        await expect.soft(card.getByText(textRx(empty.body)), `Deskripsi kosong kartu ${label.id}`).toBeVisible();
      }
      test.skip(checked === 0, 'Kartu Visual Identity dan Guardrails sudah terisi di akun QA (tidak ada state kosong untuk dicek)');
    });

    test('BHCK-18 setiap kartu punya tombol aksi Edit/Tambah', async ({ brandHub }) => {
      // Cek: Tombol aksi di bawah tiap kartu Overview.
      // Lolos kalau: Setiap kartu punya tepat satu tombol Edit atau Tambah.
      for (const label of B.overview.cards) {
        await expect.soft(cardOf(brandHub.page, label).getByRole('button', { name: exactRx(...B.overview.actions) }), `Tombol aksi kartu "${label.id}"`).toHaveCount(1);
      }
    });

    test('BHCK-19 tombol aksi kartu membuka tab yang sesuai', async ({ brandHub }) => {
      // Cek: Klik tombol aksi di kartu Brand Profile, Visual Identity, Customer Persona.
      // Lolos kalau: Masing-masing membuka tab yang sesuai.
      const page = brandHub.page;
      for (const [label, tab] of [[B.overview.cards[0], TAB.profile], [B.overview.cards[1], TAB.visual], [B.overview.cards[2], TAB.persona]] as const) {
        await openTab(page, TAB.overview);
        await cardOf(page, label).getByRole('button', { name: exactRx(...B.overview.actions) }).click();
        await expect.soft(tabOf(page, tab), `Aksi kartu ${label.id} membuka tab ${tab.id}`).toHaveAttribute('aria-selected', 'true');
      }
    });
  });

  // ===================================================================================
  // D. STATE: gagal memuat (Figma: Error States)
  // ===================================================================================
  test.describe('D. State error', { tag: '@auto-ui' }, () => {
    test('BHCK-20 gagal memuat: pesan + tombol Coba Lagi', async ({ brandHub }) => {
      // Figma: ikon alert, "Gagal Memuat Brand Hub", "Periksa koneksimu dan coba lagi.", tombol "Coba Lagi".
      const page = brandHub.page;
      await page.route('**/api/brand-hub', (route) => route.abort());
      await page.reload();
      await expect.soft(page.getByText(textRx(B.errorState.title)).first(), 'Judul state error').toBeVisible({ timeout: 20_000 });
      await expect.soft(page.getByText(textRx(B.errorState.body)).first(), 'Deskripsi state error').toBeVisible();
      await expect.soft(btn(page, B.errorState.retry), 'Tombol Coba Lagi').toBeVisible();
      await page.unroute('**/api/brand-hub');
    });

    test('BHCK-21 Coba Lagi memuat ulang Brand Hub', async ({ brandHub }) => {
      // Cek: Simulasikan gagal memuat, lalu klik Coba Lagi setelah koneksi pulih.
      // Lolos kalau: Kartu Overview tampil lagi.
      const page = brandHub.page;
      await page.route('**/api/brand-hub', (route) => route.abort());
      await page.reload();
      const retry = btn(page, B.errorState.retry);
      await expect(retry, 'Tombol Coba Lagi').toBeVisible({ timeout: 20_000 });
      await page.unroute('**/api/brand-hub');
      await retry.click();
      await expect(mainOf(page).getByRole('heading', { level: 2, name: exactRx(B.overview.cards[0]) }), 'Kartu Overview tampil lagi').toBeVisible({ timeout: 20_000 });
    });
  });

  // ===================================================================================
  // E. BRAND PROFILE
  // ===================================================================================
  test.describe('E. Brand Profile', { tag: '@auto-ui' }, () => {
    test.beforeEach(async ({ brandHub }) => {
      await openTab(brandHub.page, TAB.profile);
      await expect(saveBtn(brandHub.page)).toBeVisible({ timeout: 20_000 });
    });
    test.afterEach(async ({ brandHub }) => {
      await revertForm(brandHub.page); // jangan pernah meninggalkan perubahan
    });

    test('BHCK-22 label field, tanda wajib, dan Tagline opsional', async ({ brandHub }) => {
      // Figma: "Nama Perusahaan / Bisnis *", "Industri *", "Tagline (opsional)", "Deskripsi *".
      // Teks label dicek apa adanya ("Industry *" di staging berupa teks, bukan elemen <label>).
      const main = mainOf(brandHub.page);
      const withSuffix = (label: Label, suffix: string) => new RegExp(exactRx(label).source.replace(/\\s\*\$$/, `\\s*${suffix}\\s*$`), 'i');
      for (const label of [P.name, P.industry, P.description]) {
        await expect.soft(main.getByText(withSuffix(label, '\\*')).first(), `Label "${label.id} *" (wajib)`).toBeVisible();
      }
      await expect.soft(main.getByText(exactRx(P.tagline)).or(main.getByText(withSuffix(P.tagline, '.*'))).first(), 'Label "Tagline"').toBeVisible();
      await expect.soft(main.getByText(textRx(P.optional)).first(), 'Tagline bertanda "(opsional)"').toBeVisible();
      await expect.soft(taglineInput(brandHub.page), 'Kolom Tagline terhubung ke labelnya').toBeVisible();
    });

    test('BHCK-23 Nama dan Industri sebaris di desktop, Deskripsi setinggi 128px', async ({ brandHub }) => {
      // Cek: Tata letak form Brand Profile di desktop.
      // Lolos kalau: Nama dan Industri sebaris (2 kolom); kotak Deskripsi tingginya 128px.
      const page = brandHub.page;
      const name = await nameInput(page).boundingBox();
      const industry = await industryDropdown(page).boundingBox();
      expect.soft(name && industry && Math.abs(name.y - industry.y) < 6 && industry.x > name.x, 'Nama dan Industri harus sebaris (2 kolom)').toBeTruthy();
      await expectPx(descInput(page), 'height', P.descriptionHeight, 2);
    });

    test('BHCK-24 hint "Minimal 20 karakter." dan penghitung n/200', async ({ brandHub }) => {
      // Cek: Teks bantuan dan penghitung karakter Deskripsi.
      // Lolos kalau: Ada 'Minimal 20 karakter.' dan penghitung 'n/200' yang ikut berubah saat mengetik.
      const page = brandHub.page;
      await expect.soft(mainOf(page).getByText(textRx(P.descriptionHint)), 'Hint deskripsi').toBeVisible();
      const len = (await descInput(page).inputValue()).length;
      await expect.soft(mainOf(page).getByText(`${len}/${P.descriptionMax}`), 'Penghitung karakter').toBeVisible();
      await descInput(page).fill('Dua puluh karakter pas!');
      await expect.soft(mainOf(page).getByText(`23/${P.descriptionMax}`), 'Penghitung ikut berubah saat mengetik').toBeVisible();
    });

    test('BHCK-25 Deskripsi dibatasi 200 karakter', async ({ brandHub }) => {
      // Cek: Ketik lebih dari 200 karakter di Deskripsi.
      // Lolos kalau: Isi terpotong di 200 karakter.
      const page = brandHub.page;
      await expect.soft(descInput(page)).toHaveAttribute('maxlength', String(P.descriptionMax));
      await descInput(page).fill('a'.repeat(P.descriptionMax + 30));
      expect.soft((await descInput(page).inputValue()).length, 'Isi terpotong di 200').toBeLessThanOrEqual(P.descriptionMax);
    });

    test('BHCK-26 Batal dan Simpan nonaktif sebelum ada perubahan', async ({ brandHub }) => {
      // Figma: footer abu-abu, Batal dan Simpan disabled sampai ada field yang berubah.
      await expect.soft(cancelBtn(brandHub.page)).toBeDisabled();
      await expect.soft(saveBtn(brandHub.page)).toBeDisabled();
    });

    test('BHCK-27 perubahan mengaktifkan tombol; Batal mengembalikan data tersimpan', async ({ brandHub }) => {
      // Figma: begitu ada field berubah, Batal dan Simpan aktif. Batal mengembalikan isi ke data tersimpan.
      const page = brandHub.page;
      const before = await taglineInput(page).inputValue();
      await taglineInput(page).fill(`${before} QA`);
      await expect.soft(cancelBtn(page)).toBeEnabled();
      await expect.soft(saveBtn(page)).toBeEnabled();
      await cancelBtn(page).click();
      await expect.soft(taglineInput(page), 'Isi kembali ke data tersimpan').toHaveValue(before);
      await expect.soft(saveBtn(page), 'Simpan nonaktif lagi').toBeDisabled();
    });

    test('BHCK-28 Nama kosong ditolak saat Simpan', async ({ brandHub }) => {
      // Figma: Nama, Industri, Deskripsi wajib. Error muncul di bawah field. Tidak ada yang tersimpan.
      const page = brandHub.page;
      await nameInput(page).fill('');
      await descInput(page).fill('Deskripsi uji yang cukup panjang untuk lolos.');
      await saveBtn(page).click();
      const invalid = await nameInput(page).evaluate((el: HTMLInputElement) => el.getAttribute('aria-invalid') === 'true' || !el.checkValidity());
      expect.soft(invalid, 'Kolom Nama ditandai tidak valid').toBe(true);
      await expect.soft(page.getByText(textRx(P.savedToast)), 'Tidak boleh tersimpan').toHaveCount(0);
    });

    test('BHCK-29 Deskripsi kurang dari 20 karakter ditolak saat Simpan', async ({ brandHub }) => {
      // Figma: deskripsi terisi tapi < 20 karakter ditolak; error di bawah field dan hilang saat jumlahnya cukup.
      const page = brandHub.page;
      await descInput(page).fill('Pendek');
      await saveBtn(page).click();
      await expect.soft(fieldError(mainOf(page)), 'Error di field Deskripsi').toBeVisible();
      await expect.soft(page.getByText(textRx(P.savedToast)), 'Tidak boleh tersimpan').toHaveCount(0);
      await descInput(page).fill('Deskripsi uji yang sudah lebih dari dua puluh karakter.');
      await expect.soft(descInput(page), 'Error hilang setelah jumlah karakter cukup').not.toHaveAttribute('aria-invalid', 'true');
    });

    test('BHCK-30 pindah tab saat ada perubahan memunculkan "Buang Perubahan?"', async ({ brandHub }) => {
      // Figma: judul "Buang Perubahan?", "Perubahan di Brand Profile belum disimpan.",
      //        "Tindakan ini tidak dapat dibatalkan.", tombol Batal dan Buang Perubahan (merah).
      const page = brandHub.page;
      const before = await taglineInput(page).inputValue();
      await taglineInput(page).fill(`${before} QA`);
      await tabOf(page, TAB.visual).click();
      const dialog = dialogOf(page);
      await expect(dialog).toBeVisible();
      const D = B.discardDialog;
      await expect.soft(dialog.getByText(exactRx(D.title))).toBeVisible();
      await expect.soft(dialog.getByText(textRx(D.body))).toBeVisible();
      await expect.soft(dialog.getByText(textRx(D.note))).toBeVisible();
      await expect.soft(btn(dialog, D.cancel)).toBeVisible();
      await expect.soft(btn(dialog, D.confirm)).toBeVisible();
      // Buang Perubahan: isian lokal dibuang lalu pindah tab (tidak ada yang disimpan).
      await btn(dialog, D.confirm).click();
      await expect.soft(tabOf(page, TAB.visual)).toHaveAttribute('aria-selected', 'true');
      await openTab(page, TAB.profile);
      await expect.soft(taglineInput(page), 'Perubahan dibuang').toHaveValue(before);
    });

    test('BHCK-31 Batal / Escape di "Buang Perubahan?" mempertahankan isian', async ({ brandHub }) => {
      // Cek: Ubah form, pindah tab, lalu tutup dialog 'Buang Perubahan?' dengan Escape dan dengan Batal.
      // Lolos kalau: Dialog tertutup, tetap di Brand Profile, dan isian yang sudah diketik tidak hilang.
      const page = brandHub.page;
      const edited = `${await taglineInput(page).inputValue()} QA`;
      await taglineInput(page).fill(edited);
      for (const close of ['Escape', 'Batal'] as const) {
        await tabOf(page, TAB.visual).click();
        const dialog = dialogOf(page);
        await expect(dialog).toBeVisible();
        if (close === 'Escape') await page.keyboard.press('Escape');
        else await btn(dialog, B.discardDialog.cancel).click();
        await expect.soft(dialog, `Dialog tertutup dengan ${close}`).toHaveCount(0);
        await expect.soft(tabOf(page, TAB.profile), 'Tetap di Brand Profile').toHaveAttribute('aria-selected', 'true');
        await expect.soft(taglineInput(page), 'Isian tetap ada').toHaveValue(edited);
      }
    });

    test('BHCK-32 daftar industri sesuai Figma', meta({ bug: BUG.industries }), async ({ brandHub }) => {
      // Cek: Isi dropdown Industri.
      // Lolos kalau: Pilihan industri sama dengan daftar di Figma.
      const page = brandHub.page;
      await industryDropdown(page).click();
      for (const industry of B.industries) await expect.soft(byText(page, industry), `Industri "${industry.id}"`).toBeVisible();
      await page.keyboard.press('Escape');
    });
  });

  // ===================================================================================
  // F. VISUAL IDENTITY: logo, warna, tipografi
  // ===================================================================================
  test.describe('F. Visual Identity', { tag: '@auto-ui' }, () => {
    test.beforeEach(async ({ brandHub }) => {
      await openTab(brandHub.page, TAB.visual);
      await expect(mainOf(brandHub.page).getByRole('heading', { name: exactRx(V.logo.title) })).toBeVisible({ timeout: 20_000 });
    });
    test.afterEach(async ({ brandHub }) => {
      await revertForm(brandHub.page);
    });

    test('BHCK-33 tiga bagian: Logo, Warna, Tipografi beserta deskripsinya', async ({ brandHub }) => {
      // Cek: Bagian di tab Visual Identity.
      // Lolos kalau: Ada Logo, Warna, Tipografi (urut dari atas) lengkap dengan deskripsinya.
      const main = mainOf(brandHub.page);
      for (const sec of [V.logo, V.typography]) {
        await expect.soft(main.getByRole('heading', { name: exactRx(sec.title) }), `Judul ${sec.title.id}`).toBeVisible();
        await expect.soft(main.getByText(textRx(sec.body)), `Deskripsi ${sec.title.id}`).toBeVisible();
      }
      await expect.soft(main.getByRole('heading', { name: exactRx(V.colorsSection.title) }), 'Judul Warna').toBeVisible();
      const order = await textsInOrder(main.getByRole('heading', { level: 3 }));
      expect.soft(isAscending(matchOrder(order, [V.logo.title, V.colorsSection.title, V.typography.title])), `Urutan bagian: ${order.join(' | ')}`).toBe(true);
    });

    test('BHCK-34 deskripsi Warna: semua opsional, hingga 5 warna', meta({ bug: BUG.colorsDesc }), async ({ brandHub }) => {
      // Cek: Teks deskripsi bagian Warna.
      // Lolos kalau: Bunyinya 'Tambahkan hingga 5 warna.' (semua warna opsional) seperti Figma.
      await expect(mainOf(brandHub.page).getByText(textRx(V.colorsSection.body))).toBeVisible();
    });

    test('BHCK-35 area unggah logo menyebut format dan batas 2 MB', async ({ brandHub }) => {
      // Cek: Teks petunjuk di area unggah logo.
      // Lolos kalau: Menyebut format PNG, JPG, SVG, WebP dan batas 2 MB.
      const main = mainOf(brandHub.page);
      await expect.soft(main.getByText(new RegExp(`${B.logo.maxMegabytes}\\s?MB`, 'i')).first()).toBeVisible();
      await expect.soft(main.getByText(/PNG,\s*JPG,\s*SVG,?\s*(or|atau)?\s*WebP/i).first()).toBeVisible();
    });

    test('BHCK-36 logo format tidak didukung ditolak', async ({ brandHub }) => {
      // Figma: format di luar PNG/JPG/SVG/WebP ditolak dengan pesan di bawah area unggah; logo lama tidak berubah.
      const page = brandHub.page;
      await mainOf(page).locator('input[type=file]').first().setInputFiles({ name: 'qa-logo.txt', mimeType: 'text/plain', buffer: Buffer.from('bukan gambar') });
      // Hint "PNG, JPG, SVG, or WebP" selalu tampil, jadi yang dicari adalah PESAN penolakan / tanda error.
      await expect.soft(fieldError(mainOf(page)).or(mainOf(page).getByText(/tidak didukung|not supported|unsupported|invalid file|format (file )?(tidak|not)/i)).first(), 'Pesan format ditolak').toBeVisible();
      await expect.soft(saveBtn(page), 'Logo ditolak: tidak ada perubahan untuk disimpan').toBeDisabled();
    });

    test('BHCK-37 logo lebih dari 2 MB ditolak', async ({ brandHub }) => {
      // Figma: "Ukuran logo lebih dari 2 MB…" di bawah area unggah.
      const page = brandHub.page;
      const big = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(2.2 * 1024 * 1024)]);
      await mainOf(page).locator('input[type=file]').first().setInputFiles({ name: 'qa-logo-besar.png', mimeType: 'image/png', buffer: big });
      await expect.soft(saveBtn(page), 'Logo > 2 MB ditolak: tidak ada perubahan untuk disimpan').toBeDisabled();
      await expect.soft(fieldError(mainOf(page)).or(mainOf(page).getByText(/lebih dari 2 MB|larger than 2 ?MB|exceeds|too large|terlalu besar/i)).first(), 'Pesan ukuran ditolak').toBeVisible();
    });

    test('BHCK-38 maksimal 5 warna: Tambah Warna hilang di warna ke-5', async ({ brandHub }) => {
      // Figma: maksimal 5 warna; begitu 5, tombol Tambah Warna disembunyikan.
      const page = brandHub.page;
      const count = await fillColorsToMax(page);
      expect.soft(count, 'Jumlah kartu warna maksimal').toBe(V.colorsSection.max);
      await expect.soft(addColorBtn(page), 'Tambah Warna disembunyikan di 5 warna').toBeHidden();
    });

    test('BHCK-39 peran warna mengikuti urutan: Primary, Secondary, Neutral', async ({ brandHub }) => {
      // Cek: Isi warna sampai 5, lalu lihat label peran tiap kartu.
      // Lolos kalau: Urutannya Primary, Secondary, lalu Neutral.
      const page = brandHub.page;
      await fillColorsToMax(page);
      const roles = (await hexInputs(page).evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') ?? '').split(' ')[0])));
      expect.soft(roles, 'Peran per kartu').toEqual(V.colorsSection.roles.slice(0, roles.length));
    });

    test('BHCK-40 hex otomatis diberi "#" dan valid 6 digit', async ({ brandHub }) => {
      // Figma: hex dicek saat field ditinggalkan; hanya #RRGGBB yang valid, # ditambahkan otomatis.
      const hex = hexInputs(brandHub.page).first();
      await hex.fill('f3bd2b');
      await hex.blur();
      await expect.soft(hex).toHaveValue(/^#f3bd2b$/i);
      await expect.soft(mainOf(brandHub.page).getByText(textRx(V.colorsSection.invalidHex)), 'Tidak ada error untuk hex valid').toHaveCount(0);
    });

    test('BHCK-41 hex tidak valid menampilkan error', async ({ brandHub }) => {
      // Cek: Ketik hex tidak valid (mis. '12') lalu pindah kolom.
      // Lolos kalau: Muncul pesan 'kode hex tidak valid'.
      const hex = hexInputs(brandHub.page).first();
      await hex.fill('12');
      await hex.blur();
      await expect.soft(mainOf(brandHub.page).getByText(textRx(V.colorsSection.invalidHex)), 'Pesan hex tidak valid').toBeVisible();
    });

    test('BHCK-42 setiap kartu warna punya tombol hapus', meta({ bug: BUG.colorRemove }), async ({ brandHub }) => {
      // Figma: semua warna opsional; ikon tempat sampah (abu-abu, merah saat hover) di setiap kartu.
      const page = brandHub.page;
      const cards = await hexInputs(page).count();
      const removes = await mainOf(page).getByRole('button', { name: /clear .*color|remove .*color|hapus warna/i }).count();
      expect(removes, `Tombol hapus: ${removes}, kartu warna: ${cards}`).toBe(cards);
    });

    test('BHCK-43 Tipografi: Headline dan Body membuka daftar font', async ({ brandHub }) => {
      // Cek: Klik pemilih font Headline dan Body.
      // Lolos kalau: Masing-masing membuka daftar font.
      const page = brandHub.page;
      for (const label of [V.typography.headline, V.typography.bodyFont]) {
        const input = mainOf(page).getByRole('combobox', { name: exactRx(label) });
        await expect.soft(input, `Pemilih font ${label.id}`).toBeVisible();
        await input.click();
        await expect.soft(page.getByRole('option').or(page.getByRole('listbox')).filter({ visible: true }).first(), `Daftar font ${label.id}`).toBeVisible();
        await page.keyboard.press('Escape');
      }
    });

    test('BHCK-44 Batal dan Simpan nonaktif sebelum ada perubahan', async ({ brandHub }) => {
      // Cek: Tombol Batal dan Simpan di Visual Identity sebelum ada perubahan.
      // Lolos kalau: Keduanya nonaktif (abu-abu).
      await expect.soft(cancelBtn(brandHub.page)).toBeDisabled();
      await expect.soft(saveBtn(brandHub.page)).toBeDisabled();
    });
  });

  // ===================================================================================
  // G. CUSTOMER PERSONA
  // ===================================================================================
  test.describe('G. Customer Persona', () => {
    test.beforeEach(async ({ brandHub }) => {
      await openTab(brandHub.page, TAB.persona);
    });

    test('BHCK-45 judul dan deskripsi bagian', { tag: '@auto-ui' }, async ({ brandHub }) => {
      // Cek: Judul dan deskripsi tab Customer Persona.
      // Lolos kalau: Judul 'Customer Persona' dan deskripsinya tampil.
      const main = mainOf(brandHub.page);
      await expect.soft(main.getByRole('heading', { name: exactRx(B.persona.title) })).toBeVisible();
      await expect.soft(main.getByText(textRx(B.persona.body))).toBeVisible();
    });

    test('BHCK-46 ada jalur tambah persona (Tambah Persona / Isi Manual)', { tag: '@auto-ui' }, async ({ brandHub }) => {
      // Figma: header punya "Tambah Persona" (+ "Generate Ulang" kalau brand punya website);
      // brand tanpa website hanya punya jalur manual.
      await expect(personaOpenBtn(brandHub.page)).toBeVisible({ timeout: 10_000 });
    });

    const personaMaxBug = meta({ bug: BUG.personaMax });
    test('BHCK-47 dialog Persona: kolom wajib dan opsional', { tag: ['@auto-ui', ...personaMaxBug.tag], annotation: personaMaxBug.annotation }, async ({ brandHub }) => {
      // Cek: Buka dialog Tambah Persona / Isi Manual.
      // Lolos kalau: Semua kolom wajib & opsional ada, dan Nama Persona dibatasi 60 karakter.
      const page = brandHub.page;
      const d = B.personaDialog;
      await personaOpenBtn(page).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      for (const label of [...d.required, ...d.optional]) await expect.soft(dialog.getByLabel(textRx(label)), `Kolom "${label.id}"`).toBeVisible();
      await expect.soft(dialog.getByLabel(textRx(d.required[0]))).toHaveAttribute('maxlength', String(d.nameMax));
      await btn(dialog, d.cancel).last().click();
      await expect(dialog).toHaveCount(0);
    });

    test('BHCK-48 dialog Persona: kolom wajib kosong tidak bisa disimpan', { tag: '@auto-ui' }, async ({ brandHub }) => {
      // Cek: Klik Simpan di dialog Persona tanpa mengisi apa pun.
      // Lolos kalau: Muncul pesan error di kolom wajib dan dialog tetap terbuka (tidak tersimpan).
      const page = brandHub.page;
      const d = B.personaDialog;
      await personaOpenBtn(page).click();
      const dialog = page.getByRole('dialog');
      const save = btn(dialog, d.save);
      if (await save.isEnabled()) {
        await save.click();
        await expect.soft(fieldError(dialog), 'Pesan error di kolom wajib').toBeVisible();
      }
      await expect(dialog, 'Dialog tetap terbuka = tidak tersimpan').toBeVisible();
      await btn(dialog, d.cancel).last().click();
    });

    test('BHCK-49 kartu persona: field, aksi Edit dan Hapus', { tag: '@perlu-data-uji' }, async ({ brandHub }) => {
      // Figma: tiap kartu punya avatar, nama, Edit + Hapus, lalu Profil Customer, Masalah/Kebutuhan,
      //        Budget, Lokasi, Pertimbangan Membeli.
      const page = brandHub.page;
      const hasCards = await mainOf(page).getByText(textRx(B.persona.fields[1])).count();
      test.skip(hasCards === 0, 'Akun QA belum punya persona di staging (isi dulu agar test ini jalan)');
      for (const f of B.persona.fields) await expect.soft(mainOf(page).getByText(textRx(f)).first(), `Field "${f.id}"`).toBeVisible();
      await expect.soft(mainOf(page).getByRole('button', { name: /edit/i }).first()).toBeVisible();
      await expect.soft(mainOf(page).getByRole('button', { name: /hapus|delete/i }).first()).toBeVisible();
    });
  });

  // ===================================================================================
  // H. GUARDRAILS
  // ===================================================================================
  test.describe('H. Guardrails', { tag: '@auto-ui' }, () => {
    test.beforeEach(async ({ brandHub }) => {
      await openTab(brandHub.page, TAB.guardrails);
    });

    test('BHCK-50 judul, deskripsi, dan tombol Edit', meta({ bug: NOT_READY_GUARDRAILS }), async ({ brandHub }) => {
      // Figma: "Guardrails" / "Arahan yang diikuti AI setiap kali membuat konten untuk brand-mu." + tombol Edit.
      const main = mainOf(brandHub.page);
      await expect.soft(notReadyOf(brandHub.page), 'Bagian belum "being prepared"').toHaveCount(0);
      await expect.soft(main.getByText(textRx(B.guardrails.body))).toBeVisible();
      await expect(btn(main, B.guardrails.edit)).toBeVisible();
    });

    test('BHCK-51 daftar Do dan Don\'t', meta({ bug: NOT_READY_GUARDRAILS }), async ({ brandHub }) => {
      // Figma: dua daftar: Do (ikon centang hijau) dan Don't (ikon larangan merah). Daftar kosong: "Belum ada Do.".
      const main = mainOf(brandHub.page);
      await expect.soft(main.getByText(exactRx(B.guardrails.do)).first()).toBeVisible();
      await expect(main.getByText(exactRx(B.guardrails.dont)).first()).toBeVisible();
    });
  });

  // ===================================================================================
  // I. CONTENT THEMES
  // ===================================================================================
  test.describe('I. Content Themes', { tag: '@auto-ui' }, () => {
    test.beforeEach(async ({ brandHub }) => {
      await openTab(brandHub.page, TAB.themes);
    });

    test('BHCK-52 judul, deskripsi, dan tombol Tambah Tema', meta({ bug: NOT_READY_THEMES }), async ({ brandHub }) => {
      // Cek: Isi tab Content Themes.
      // Lolos kalau: Ada judul, deskripsi, dan tombol 'Tambah Tema' (bukan tulisan 'being prepared').
      const main = mainOf(brandHub.page);
      await expect.soft(notReadyOf(brandHub.page), 'Bagian belum "being prepared"').toHaveCount(0);
      await expect.soft(main.getByText(textRx(B.themes.body))).toBeVisible();
      await expect(btn(main, B.themes.add)).toBeVisible();
    });

    test('BHCK-53 dialog Tambah Tema sesuai Figma', meta({ bug: NOT_READY_THEMES }), async ({ brandHub }) => {
      // Figma: judul "Tambah Tema", Nama Tema* (maks 40), Ringkasan* (maks 200, counter 0/200,
      // hint "Minimal 20 karakter."), tombol Batal dan Simpan.
      const page = brandHub.page;
      const d = B.themeDialog;
      await btn(mainOf(page), B.themes.add).click({ timeout: 5_000 });
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect.soft(dialog.getByText(textRx(d.description))).toBeVisible();
      await expect.soft(dialog.getByLabel(textRx(d.nameLabel))).toHaveAttribute('maxlength', String(d.nameMax));
      await expect.soft(dialog.getByLabel(textRx(d.summaryLabel))).toHaveAttribute('maxlength', String(d.summaryMax));
      await expect.soft(dialog.getByText(textRx(d.summaryHint))).toBeVisible();
      await expect.soft(dialog.getByText(d.counterEmpty)).toBeVisible();
      await btn(dialog, d.cancel).click();
      await expect(dialog).toHaveCount(0);
    });

    test('BHCK-54 validasi dialog Tambah Tema', meta({ bug: NOT_READY_THEMES }), async ({ brandHub }) => {
      // Figma: Simpan kosong -> "harus diisi"; Ringkasan < 20 karakter -> "minimal 20"; counter bertambah.
      const page = brandHub.page;
      const d = B.themeDialog;
      await btn(mainOf(page), B.themes.add).click({ timeout: 5_000 });
      const dialog = page.getByRole('dialog');
      await btn(dialog, d.save).click();
      await expect.soft(dialog.getByText(textRx(d.errorNameRequired))).toBeVisible();
      await expect.soft(dialog.getByText(textRx(d.errorSummaryRequired))).toBeVisible();
      await dialog.getByLabel(textRx(d.nameLabel)).fill('Tips');
      await dialog.getByLabel(textRx(d.summaryLabel)).fill('Pendek');
      await expect.soft(dialog.getByText('6/200')).toBeVisible();
      await btn(dialog, d.save).click();
      await expect.soft(dialog.getByText(textRx(d.errorSummaryShort))).toBeVisible();
      await btn(dialog, d.cancel).click();
      await expect(dialog).toHaveCount(0);
    });
  });
});

// =====================================================================================
// J. TABLET & HANDPHONE: tiap test jalan di 4 ukuran (VIEWPORTS): tablet 768, handphone 390,
//    handphone kecil 360, handphone landscape 844x390. Figma punya frame tablet 768 dan mobile 375.
//    "Rapi" = tidak scroll ke samping, tidak terpotong/menimpa, teks tidak pecah, dialog muat,
//    area sentuh >= 32px (lihat ui-compare/responsive-helpers.ts).
// =====================================================================================
/** Kunci: "BHCK-nomor|ukuran layar" -> alasan. Kalau dev memperbaiki, test lolos dan ditandai gagal: lepas barisnya. */
const TOUCH_BH = 'Area sentuh < 32px: tautan breadcrumb Dashboard/Brand Hub setinggi 20px, tombol "Clear input" 20x20px';
const PERSONA_TALL = 'Dialog Persona (±920px) lebih tinggi dari layar dan isinya tidak bisa di-scroll, sehingga tombol Simpan/Batal tak terjangkau';
const KNOWN_BUGS_MOBILE: Record<string, string> = {
  'BHCK-71|tablet 768': TOUCH_BH,
  'BHCK-71|handphone 390': TOUCH_BH,
  'BHCK-71|handphone kecil 360': TOUCH_BH,
  'BHCK-71|handphone landscape 844': TOUCH_BH,
  'BHCK-70|handphone 390': PERSONA_TALL,
  'BHCK-70|handphone kecil 360': PERSONA_TALL,
  'BHCK-70|handphone landscape 844': PERSONA_TALL,
};

/** Ubah ukuran layar lalu muat ulang supaya tata letak responsif dihitung dari awal. */
async function useViewport(page: Page, vp: ViewportCase): Promise<void> {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  await page.reload();
  await expect(tabOf(page, TAB.overview)).toBeVisible({ timeout: 20_000 });
  await waitContent(page);
}

for (const vp of VIEWPORTS) {
  test.describe(`UI Checking - Brand Hub J. Tablet & Handphone [${vp.name}]`, { tag: '@auto-ui' }, () => {
    const id = (n: number, title: string) => `BHCK-${n} [${vp.name}] ${title}`;
    const known = (n: number) => {
      const bug = KNOWN_BUGS_MOBILE[`BHCK-${n}|${vp.name}`];
      return meta(bug ? { bug } : {});
    };
    const where = `di ${vp.name}`;
    const phone = vp.width < 600;

    test.beforeEach(async ({ brandHub }) => {
      await useViewport(brandHub.page, vp);
    });
    test.afterEach(async ({ brandHub }) => {
      await revertForm(brandHub.page);
    });

    test(id(60, 'Overview rapi'), known(60), async ({ brandHub }) => {
      // Cek: Tab Overview di ukuran layar ini.
      // Lolos kalau: Tidak ada scroll ke samping, elemen tidak terpotong / menimpa, teks tidak pecah.
      await expectTidy(brandHub.page, `Overview ${where}`);
    });

    test(id(61, 'judul dan menu titik-tiga di dalam layar'), known(61), async ({ brandHub }) => {
      // Cek: Judul 'Brand Hub' dan tombol titik-tiga.
      // Lolos kalau: Keduanya terlihat utuh di dalam layar.
      const page = brandHub.page;
      const h1 = page.getByRole('heading', { level: 1, name: textRx(B.title) });
      await expect.soft(h1).toBeVisible();
      await expectWithinScreen(page, h1, 'Judul');
      await expectWithinScreen(page, kebabOf(page), 'Tombol titik-tiga');
    });

    test(id(62, 'semua tab terjangkau dalam satu baris yang bisa digeser'), known(62), async ({ brandHub }) => {
      // Figma tablet/mobile: tab satu baris, digeser ke samping DI DALAM daftar tab (halaman tidak ikut melebar).
      const page = brandHub.page;
      const ys: number[] = [];
      for (const label of ALL_TABS) {
        const tab = tabOf(page, label);
        await tab.scrollIntoViewIfNeeded();
        await expectWithinScreen(page, tab, `Tab "${label.id}"`);
        const box = await tab.boundingBox();
        if (box) ys.push(Math.round(box.y));
      }
      expect.soft(Math.max(...ys) - Math.min(...ys), `Semua tab harus satu baris. Posisi y: ${ys.join(', ')}`).toBeLessThanOrEqual(8);
      const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
      expect.soft(scrollW, 'Halaman tidak boleh melebar ke samping').toBeLessThanOrEqual(vp.width + 1);
    });

    test(id(63, 'tiap tab rapi saat dibuka'), known(63), async ({ brandHub }) => {
      // Cek: Buka satu per satu semua tab.
      // Lolos kalau: Isi setiap tab rapi di ukuran layar ini.
      const page = brandHub.page;
      for (const label of ALL_TABS) {
        await openTab(page, label);
        await expectTidy(page, `Tab ${label.id} ${where}`);
      }
    });

    test(id(64, phone ? 'kartu Overview satu kolom' : 'kartu Overview dua kolom'), known(64), async ({ brandHub }) => {
      // Figma: mobile 375 = 1 kolom, tablet 768 = 2 kolom.
      const xs = new Set<number>();
      for (const label of B.overview.cards) {
        const h = mainOf(brandHub.page).getByRole('heading', { level: 2, name: exactRx(label) });
        await expectWithinScreen(brandHub.page, h, `Kartu ${label.id}`);
        const box = await h.boundingBox();
        if (box) xs.add(Math.round(box.x / 10));
      }
      expect.soft(xs.size, `Jumlah kolom kartu ${where}`).toBe(phone ? 1 : 2);
    });

    test(id(65, 'menu Reset dan konfirmasinya muat'), known(65), async ({ brandHub }) => {
      // Cek: Buka menu titik-tiga lalu Reset (dibatalkan).
      // Lolos kalau: Menu dan dialog konfirmasi muat di layar, tombol Batal bisa dijangkau.
      const page = brandHub.page;
      await kebabOf(page).click();
      const reset = page.getByRole('menuitem', { name: /reset/i });
      await expect(reset).toBeVisible();
      await expectWithinScreen(page, reset, 'Menu Reset');
      await reset.click();
      const dialog = dialogOf(page);
      await expect(dialog).toBeVisible();
      await expectDialogFits(page, dialog, [btn(dialog, B.discardDialog.cancel).first()]);
      await btn(dialog, B.discardDialog.cancel).first().click(); // batal: data tidak berubah
    });

    test(id(66, phone ? 'form Brand Profile bertumpuk satu kolom' : 'form Brand Profile muat'), known(66), async ({ brandHub }) => {
      // Figma mobile: Nama dan Industri bertumpuk; tablet: sebaris. Semua kolom & dropdown industri di dalam layar.
      const page = brandHub.page;
      await openTab(page, TAB.profile);
      await expectFieldsWithinScreen(page);
      const name = await nameInput(page).boundingBox();
      const industry = await industryDropdown(page).boundingBox();
      if (phone) expect.soft(name && industry && industry.y > name.y + 10, 'Industri di bawah Nama (bertumpuk)').toBeTruthy();
      await industryDropdown(page).scrollIntoViewIfNeeded();
      await industryDropdown(page).click();
      const option = page.getByRole('option').or(page.getByRole('menuitem')).filter({ visible: true }).first();
      if (await option.count()) await expectWithinScreen(page, option, 'Opsi dropdown industri');
      await page.keyboard.press('Escape');
    });

    test(id(67, 'tombol Batal dan Simpan terjangkau'), known(67), async ({ brandHub }) => {
      // Cek: Tombol Batal dan Simpan di bawah form Brand Profile.
      // Lolos kalau: Keduanya bisa digulir ke dalam layar dan tidak saling menimpa.
      const page = brandHub.page;
      await openTab(page, TAB.profile);
      for (const [b, name] of [[cancelBtn(page), 'Batal'], [saveBtn(page), 'Simpan']] as const) {
        await b.scrollIntoViewIfNeeded();
        await expectWithinScreen(page, b, `Tombol ${name}`);
      }
      await expectTidy(page, `Footer Brand Profile ${where}`);
    });

    test(id(68, 'dialog "Buang Perubahan?" muat'), known(68), async ({ brandHub }) => {
      // Figma mobile: modal 320px, tombol Batal + Buang Perubahan sejajar di kanan.
      const page = brandHub.page;
      await openTab(page, TAB.profile);
      await taglineInput(page).fill(`${await taglineInput(page).inputValue()} QA`);
      const target = tabOf(page, TAB.visual);
      await target.scrollIntoViewIfNeeded();
      await target.click();
      const dialog = dialogOf(page);
      await expect(dialog).toBeVisible();
      await expectDialogFits(page, dialog, [btn(dialog, B.discardDialog.cancel), btn(dialog, B.discardDialog.confirm)]);
      await expectTidy(page, `Dialog Buang Perubahan ${where}`, { root: dialog });
      await btn(dialog, B.discardDialog.cancel).click();
    });

    test(id(69, 'Visual Identity rapi dengan 5 warna'), known(69), async ({ brandHub }) => {
      // Figma mobile: kartu warna bertumpuk satu kolom, tidak melebar keluar layar.
      const page = brandHub.page;
      await openTab(page, TAB.visual);
      await fillColorsToMax(page);
      const n = await hexInputs(page).count();
      for (let i = 0; i < n; i++) await expectWithinScreen(page, hexInputs(page).nth(i), `Kolom hex ke-${i + 1}`);
      // Gulir kembali ke atas: elemen yang tergulir di bawah header (terpotong oleh container) bukan "menimpa".
      await mainOf(page).getByRole('heading', { name: exactRx(V.logo.title) }).scrollIntoViewIfNeeded();
      await expectTidy(page, `Visual Identity ${where}`);
    });

    test(id(70, 'dialog Persona muat di layar'), known(70), async ({ brandHub }) => {
      // Cek: Buka dialog Persona di ukuran layar ini.
      // Lolos kalau: Dialog muat atau bisa di-scroll, dan tombol Batal/Simpan bisa dijangkau.
      const page = brandHub.page;
      const d = B.personaDialog;
      await openTab(page, TAB.persona);
      const open = personaOpenBtn(page);
      await open.waitFor({ timeout: 8_000 }).catch(() => undefined);
      test.skip((await open.count()) === 0, 'Tombol Tambah Persona / Isi Manual tidak ditemukan');
      await open.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expectDialogFits(page, dialog, [btn(dialog, d.cancel).last(), btn(dialog, d.save)]);
      await btn(dialog, d.cancel).last().click();
    });

    test(id(71, 'area sentuh cukup besar'), known(71), async ({ brandHub }) => {
      // Cek: Ukuran tombol/tautan/kolom di Overview, Brand Profile, Visual Identity.
      // Lolos kalau: Semua minimal 32px supaya nyaman diketuk jari.
      const page = brandHub.page;
      for (const label of [TAB.overview, TAB.profile, TAB.visual]) {
        await openTab(page, label);
        await expectTouchTargets(page, `Tab ${label.id} ${where}`);
      }
    });
  });
}
