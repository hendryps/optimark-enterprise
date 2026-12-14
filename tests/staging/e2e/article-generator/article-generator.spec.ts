/**
 * Article Generator (TC-AG-001 .. TC-AG-138) — Google Sheet "Article Generator" (gid 810030).
 * ID test sama persis dengan kolom "Test Case ID" di sheet, jadi bisa dicari dengan --grep "TC-AG-042".
 * Daftar lengkap + status otomasi: docs/article-generator-test-cases.md
 *
 * Alur fitur: Brief (tab Settings) -> Create Outline (GRATIS) -> edit Outline -> "5 / Article" (5 token)
 *   -> editor artikel (blok, Edit with AI 1 token/request, Copy/Download, Media Library)
 *   -> panel kanan SEO / Version / History.
 *
 * Kondisi akun QA saat eksplorasi (23-11-2026): saldo token 0 dan History kosong. Karena itu:
 *   - test Brief/Outline/validasi/error jalan di `npm run test:staging:e2e` (outline gratis, tidak memotong token);
 *   - test yang butuh artikel jadi ditandai `tokens` dan hanya jalan lewat `npm run test:staging:e2e:tokens`.
 *     Fixture `article` membuka artikel terakhir dari History (gratis) dan baru generate kalau History
 *     kosong, supaya tidak setiap test menghabiskan 5 token. Test di-skip kalau saldo < 5 dan History kosong.
 *   - error server/koneksi disimulasikan dengan `page.route` (mock), jadi tidak memotong token.
 *
 * Penanda:
 *   tokens      -> memakai token AI asli (artikel 5 token, Edit with AI 1 token)
 *   destructive -> membuat folder / memindahkan artikel di Media Library
 *   bug         -> bug yang ditemukan saat eksplorasi / dicatat di kolom Note sheet; test DIHARAPKAN gagal
 */
import path from 'node:path';
import type { Page, Request } from '@playwright/test';
import { ROOT } from '../../../../src/config/env';
import { expect, meta, test as base } from '../../../../src/fixtures';
import {
  AG_API,
  ArticleGeneratorPage,
  TONES,
  uniqueTopic,
} from '../../../../src/pages/article-generator-page';
import { rx } from '../../../../src/utils/text';

// ------------------------------------------------------------------ bug yang diketahui
const BUG = {
  // ditemukan saat eksplorasi staging 23-11-2026
  eightKeywords: 'Tepat 8 supporting keyword muncul error Maximum of 8',
  wordCountNoMessage: 'Word count di luar 300-3000 tanpa pesan validasi',
  wordCountDecimal: 'Word count desimal diterima',
  wordCountStep: 'Word count bukan kelipatan 50 diterima',
  emptyPoint: 'Point kosong tidak menonaktifkan tombol Article',
  deleteSection: 'Hapus section tanpa konfirmasi atau undo',
  regenerate: 'Regenerate Outline menghapus editan tanpa konfirmasi',
  tokenConfirm: 'Token dipotong tanpa konfirmasi',
  // dicatat di kolom Note Google Sheet (belum bisa diulang: akun QA saldo 0)
  wordCountMismatch: 'Word count editor beda dengan History/Version',
  seoKeyword: 'Primary Keyword di tab SEO kosong padahal diisi di brief',
  fillMeta: 'Fill from opening paragraph tidak dipotong 160 karakter',
  checklistNoKeyword: 'Checklist keyword hijau padahal keyword kosong',
  restoreLabel: 'Label versi Restore berbahasa Indonesia di UI English',
  saveVersion: 'Save Version tidak membuat versi baru',
};

const T = meta({ tokens: true });
const TB = (bug: string) => meta({ tokens: true, bug });
const TD = meta({ tokens: true, destructive: true });

/** Biaya generate artikel (sesuai label tombol "5 / Article" dan /api/credits/action-costs). */
const ARTICLE_COST = 5;
const TOPIC = 'Tips merawat tanaman hias di rumah';

/**
 * `article` = halaman Article Generator dengan artikel sudah terbuka di editor (dari History atau generate baru).
 * `fresh`   = generate artikel BARU (5 token) untuk test yang memang menguji hasil generate.
 */
const test = base.extend<{ article: ArticleGeneratorPage; canGenerate: number }>({
  canGenerate: async ({ app }, use, testInfo) => {
    const balance = await ArticleGeneratorPage.apiBalance(app);
    testInfo.skip(balance < ARTICLE_COST, `Saldo token akun QA ${balance}, butuh minimal ${ARTICLE_COST} untuk generate artikel`);
    await use(balance);
  },
  article: async ({ articleGen }, use, testInfo) => {
    if (!(await articleGen.hasHistory())) {
      const balance = await ArticleGeneratorPage.apiBalance(articleGen.page);
      testInfo.skip(balance < ARTICLE_COST, `History kosong dan saldo token ${balance} < ${ARTICLE_COST}: tidak ada artikel untuk diuji`);
    }
    await articleGen.openOrGenerateArticle();
    await use(articleGen);
  },
});

/** Kata penanda bahasa, untuk menebak bahasa teks hasil AI. */
function languageScore(text: string): { id: number; en: number } {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const count = (list: string[]) => words.filter((w) => list.includes(w)).length;
  return {
    id: count(['yang', 'dan', 'untuk', 'dengan', 'ini', 'di', 'agar', 'tidak', 'bisa', 'cara', 'kamu', 'anda']),
    en: count(['the', 'and', 'to', 'with', 'of', 'your', 'for', 'is', 'how', 'you', 'are', 'this']),
  };
}

/** Regex angka dengan pemisah ribuan opsional (staging menulis "1.500"), mis. 1500 -> '1[.,]?500'. */
const thousands = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '[.,]?');

/** Catat request POST ke sebuah endpoint (untuk memastikan berapa kali dipanggil). */
function recordPosts(page: Page, urlPart: string): Request[] {
  const calls: Request[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().includes(urlPart)) calls.push(req);
  });
  return calls;
}

/** Mock endpoint generate artikel supaya TIDAK memotong token (balas 409 seperti saldo kurang). */
async function blockGenerate(page: Page): Promise<void> {
  await page.route(AG_API.generate, (route) =>
    route.fulfill({
      status: 409,
      contentType: 'application/json',
      body: JSON.stringify({ data: null, error: { type: 'INSUFFICIENT_CLIENT_TOKENS', message: 'Insufficient tokens' }, meta: { success: false, statusCode: 409 } }),
    }),
  );
}

const serverError = (message = 'Internal server error') => ({
  status: 500,
  contentType: 'application/json',
  body: JSON.stringify({ data: null, error: { type: 'INTERNAL', message }, meta: { success: false, statusCode: 500 } }),
});

test.describe('Article Generator', () => {
  // ================================================================ A. Akses
  test.describe('A. Akses', () => {
    test('TC-AG-001 buka Article Generator dari sidebar', async ({ dashboard }) => {
      // Menu sidebar membuka /article-generator, breadcrumb "AI Article / Create Article", stepper dan tab panel kanan tampil.
      const { page } = dashboard;
      const menu = page.getByRole('navigation').getByRole('link', { name: rx('AI Article', 'Article Generator') }).first();
      await menu.click();
      const ag = new ArticleGeneratorPage(page);
      await expect(page).toHaveURL(/\/article-generator$/);
      await expect(ag.topic).toBeVisible({ timeout: 30_000 });
      await expect(ag.breadcrumb).toContainText('AI Article');
      await expect(ag.breadcrumb).toContainText('Create Article');
      for (const s of ['Brief', 'Outline', 'Article'] as const) await expect(ag.step(s)).toBeVisible();
      for (const t of ['Settings', 'SEO', 'Version', 'History'] as const) await expect(ag.tab(t)).toBeVisible();
      // Menu aktif: aria-current="page" atau class aktif.
      const active = await menu.evaluate(
        (el) => el.getAttribute('aria-current') === 'page' || /(^|\s)(active|bg-active|bg-brand-\S+|bg-primary_hover|bg-secondary)(\s|$)/.test(el.className),
      );
      expect(active, 'Menu Article Generator tidak ditandai aktif di sidebar').toBe(true);
    });

    test('TC-AG-002 tanpa login diarahkan ke Login', async ({ anon }) => {
      // Buka /article-generator tanpa login -> halaman Login, halaman Article Generator tidak tampil.
      await new ArticleGeneratorPage(anon).goto(ArticleGeneratorPage.PATH);
      await expect(anon).toHaveURL(/\/login/, { timeout: 30_000 });
      await expect(anon.getByRole('textbox', { name: 'Article Topic *' })).toHaveCount(0);
    });

    test('TC-AG-003 session expired saat Create Outline', async ({ articleGen }) => {
      // Session dihapus lalu klik Create Outline -> diarahkan ke Login tanpa error teknis.
      await articleGen.topic.fill(TOPIC);
      await articleGen.page.context().clearCookies();
      await articleGen.createOutlineButton.click();
      await expect(articleGen.page).toHaveURL(/\/login/, { timeout: 30_000 });
      await expect(articleGen.page.getByText(rx('Unhandled', 'TypeError', 'stack trace', 'Internal server error'))).toHaveCount(0);
    });
  });

  // ================================================================ B. Layout
  test.describe('B. Layout', () => {
    test('TC-AG-004 state awal halaman', async ({ articleGen: ag }) => {
      // Settings aktif, Brief kosong, default Indonesian/Casual/Medium/Brand Kit off, tombol utama disabled.
      await expect(ag.tab('Settings')).toHaveAttribute('aria-selected', 'true');
      await expect(ag.topic).toHaveValue('');
      for (const g of ['Primary Keyword', 'Supporting Keywords', 'Target Audience'] as const) await expect(ag.summary(g)).toContainText('Empty');
      await expect(ag.summary('Language')).toContainText('Indonesian');
      await expect(ag.summary('Tone')).toContainText('Casual');
      await expect(ag.summary('Article Length')).toContainText('Medium');
      await expect(ag.summary('Brand Kit')).toContainText('Inactive');
      await expect(ag.createOutlineButton).toBeDisabled();
      await expect(ag.resetBriefButton).toBeDisabled();
      await expect(ag.copyButton).toBeDisabled();
      await expect(ag.downloadButton).toBeDisabled();
      await expect(ag.step('Article')).toBeDisabled();
      await expect(ag.freeOutlineLabel).toBeVisible();
      await expect(ag.emptyOutline).toBeVisible();
    });

    test('TC-AG-005 step Article disabled sebelum outline', async ({ articleGen: ag }) => {
      // Step "3 Article" disabled dan tidak berpindah halaman.
      await expect(ag.step('Article')).toBeDisabled();
      await ag.step('Article').click({ force: true });
      await expect(ag.page).toHaveURL(/\/article-generator$/);
      await expect(ag.emptyOutline).toBeVisible();
    });

    test('TC-AG-006 saldo token tampil di header', async ({ articleGen: ag }) => {
      // Saldo di header sama dengan saldo akun (API) dan memakai format ribuan (contoh 92,462).
      const balance = await ArticleGeneratorPage.apiBalance(ag.page);
      await expect(ag.headerBalance).toBeVisible();
      const shown = (await ag.headerBalance.innerText()).trim();
      expect(shown.replace(/[.,]/g, '')).toBe(String(balance));
      if (balance >= 1000) expect(shown).toMatch(/^\d{1,3}([.,]\d{3})+$/);
    });

    for (const [width, height] of [[768, 1024], [375, 812]] as const) {
      test(`TC-AG-007 responsive ${width}px`, async ({ articleGen: ag }) => {
        // Layout menyesuaikan: tidak ada scroll horizontal, Brief dan tombol utama tetap bisa diakses.
        await ag.page.setViewportSize({ width, height });
        await ag.page.reload();
        await expect(ag.topic).toBeVisible({ timeout: 30_000 });
        const [scroll, client] = await ag.page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        expect(scroll, 'Halaman bisa di-scroll horizontal (ada elemen terpotong/overlap)').toBeLessThanOrEqual(client);
        await ag.topic.fill(TOPIC);
        for (const el of [ag.createOutlineButton, ag.resetBriefButton, ag.tab('SEO'), ag.tab('History')]) {
          await el.scrollIntoViewIfNeeded();
          await expect(el).toBeInViewport();
        }
      });
    }
  });

  // ================================================================ C. Brief
  test.describe('C. Brief', () => {
    test('TC-AG-008 topic tepat 5 karakter', async ({ articleGen: ag }) => {
      // Create Outline enabled dan counter 5/300.
      await ag.topic.fill('Kopi1');
      await expect(ag.createOutlineButton).toBeEnabled();
      await expect(ag.topicCounter).toHaveText('5/300');
    });

    test('TC-AG-009 topic kosong', async ({ articleGen: ag }) => {
      // Create Outline disabled dan helper "Minimum 5 characters." tampil.
      await expect(ag.topic).toHaveValue('');
      await expect(ag.createOutlineButton).toBeDisabled();
      await expect(ag.topicHelper).toBeVisible();
    });

    test('TC-AG-010 topic 4 karakter', async ({ articleGen: ag }) => {
      // Create Outline tetap disabled, helper minimum 5 karakter tampil.
      await ag.topic.fill('Kopi');
      await expect(ag.createOutlineButton).toBeDisabled();
      await expect(ag.topicHelper).toBeVisible();
    });

    test('TC-AG-011 topic hanya spasi', async ({ articleGen: ag }) => {
      // Spasi di-trim: Create Outline tetap disabled.
      await ag.topic.fill('     ');
      await expect(ag.createOutlineButton).toBeDisabled();
      await ag.topic.fill('  Kop  ');
      await expect(ag.createOutlineButton).toBeDisabled();
    });

    test('TC-AG-012 topic 300 karakter', async ({ articleGen: ag }) => {
      // Teks 300 karakter diterima penuh, counter 300/300, Create Outline enabled.
      await ag.topic.fill('a'.repeat(300));
      await expect(ag.topic).toHaveValue('a'.repeat(300));
      await expect(ag.topicCounter).toHaveText('300/300');
      await expect(ag.createOutlineButton).toBeEnabled();
    });

    test('TC-AG-013 topic lebih dari 300 karakter', async ({ articleGen: ag }) => {
      // Input dipotong di 300 karakter, counter tidak melebihi 300/300.
      await ag.topic.fill('b'.repeat(350));
      expect((await ag.topic.inputValue()).length).toBe(300);
      await expect(ag.topicCounter).toHaveText('300/300');
    });

    test('TC-AG-014 topic karakter spesial & emoji', async ({ articleGen: ag }) => {
      // Topic diterima, outline berhasil dibuat, karakter tampil benar.
      const topic = 'Tips Kopi ☕ & Teh 100% <Murah>';
      await ag.createOutline(topic);
      await expect(ag.topic).toHaveValue(topic);
      await expect(ag.toast.filter({ hasText: rx('error', 'failed', 'gagal') })).toHaveCount(0);
    });

    test('TC-AG-015 script injection di topic & keyword', async ({ articleGen: ag }) => {
      // Tidak ada popup/script yang tereksekusi, teks tampil sebagai teks biasa.
      const payload = '<script>alert(1)</script>';
      const dialogs: string[] = [];
      ag.page.on('dialog', async (d) => {
        dialogs.push(d.message());
        await d.dismiss();
      });
      await ag.createOutline({ topic: `Skincare ${payload}`, primaryKeyword: payload });
      expect(dialogs, 'Script tereksekusi (muncul dialog alert)').toEqual([]);
      await expect(ag.topic).toHaveValue(`Skincare ${payload}`);
      expect(await ag.page.locator('script', { hasText: 'alert(1)' }).count()).toBe(0);
    });

    test('TC-AG-016 primary keyword valid', async ({ articleGen: ag }) => {
      // Keyword tersimpan di field tanpa error, ringkasan grup ikut terisi.
      const field = await ag.field('Primary Keyword');
      await field.fill('minimalist skincare');
      await expect(field).toHaveValue('minimalist skincare');
      await expect(field).not.toHaveAttribute('aria-invalid', 'true');
    });

    test('TC-AG-017 primary keyword maksimal 80 karakter', async ({ articleGen: ag }) => {
      // 100 karakter dipotong menjadi 80.
      const field = await ag.field('Primary Keyword');
      await field.fill('k'.repeat(100));
      expect((await field.inputValue()).length).toBe(80);
    });

    test('TC-AG-018 supporting keywords 8 keyword', meta({ bug: BUG.eightKeywords }), async ({ articleGen: ag }) => {
      // 8 keyword (batas maksimal): tidak ada error, Create Outline enabled.
      await ag.topic.fill(TOPIC);
      const field = await ag.field('Supporting Keywords');
      await field.fill('a,b,c,d,e,f,g,h');
      await expect(ag.createOutlineButton).toBeEnabled();
      await expect(ag.page.getByText('Maximum of 8 supporting keywords'), 'Tepat 8 keyword sudah dianggap melebihi batas').toHaveCount(0);
      await expect(field).not.toHaveAttribute('aria-invalid', 'true');
    });

    test('TC-AG-019 supporting keywords lebih dari 8', async ({ articleGen: ag }) => {
      // 9 keyword: error "Maximum of 8 supporting keywords" dan Create Outline disabled.
      await ag.topic.fill(TOPIC);
      const field = await ag.field('Supporting Keywords');
      await field.fill('a,b,c,d,e,f,g,h,i');
      await expect(ag.page.getByText('Maximum of 8 supporting keywords')).toBeVisible();
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expect(ag.createOutlineButton).toBeDisabled();
    });

    test('TC-AG-020 supporting keywords koma tidak rapi', async ({ articleGen: ag }) => {
      // Keyword kosong diabaikan (dihitung 3), tidak ada error palsu.
      await ag.topic.fill(TOPIC);
      const field = await ag.field('Supporting Keywords');
      await field.fill('kopi,, teh , ,susu');
      await expect(field).not.toHaveAttribute('aria-invalid', 'true');
      await expect(ag.page.getByText('Maximum of 8 supporting keywords')).toHaveCount(0);
      await expect(ag.createOutlineButton).toBeEnabled();
    });

    test('TC-AG-021 target audience maksimal 120 karakter', async ({ articleGen: ag }) => {
      // 150 karakter dipotong menjadi 120.
      const field = await ag.field('Target Audience');
      await field.fill('t'.repeat(150));
      expect((await field.inputValue()).length).toBe(120);
    });

    test('TC-AG-022 field opsional dikosongkan', async ({ articleGen: ag }) => {
      // Outline tetap dibuat walau Primary/Supporting Keywords dan Target Audience kosong.
      await ag.createOutline('Tips merawat tanaman hias');
      expect(await ag.sectionTitles.count()).toBeGreaterThan(0);
    });

    for (const [id, language] of [['023', 'Indonesian'], ['024', 'English']] as const) {
      test(`TC-AG-${id} language ${language}`, T, async ({ articleGen: ag, canGenerate }) => {
        // Outline dan artikel ditulis dalam bahasa yang dipilih.
        void canGenerate;
        await ag.createOutline({ topic: language === 'English' ? 'Tips for caring for houseplants' : TOPIC, language });
        const outline = languageScore(await ag.outlineText());
        await ag.generateArticle();
        const body = languageScore(await ag.editor.innerText());
        if (language === 'Indonesian') {
          expect(outline.id, 'Outline tidak berbahasa Indonesia').toBeGreaterThan(outline.en);
          expect(body.id, 'Artikel tidak berbahasa Indonesia').toBeGreaterThan(body.en);
        } else {
          expect(outline.en, 'Outline tidak berbahasa Inggris').toBeGreaterThan(outline.id);
          expect(body.en, 'Artikel tidak berbahasa Inggris').toBeGreaterThan(body.id);
        }
      });
    }

    test('TC-AG-025 tone hanya satu yang aktif', async ({ articleGen: ag }) => {
      // Hanya satu Tone aktif dalam satu waktu. (Kesesuaian gaya bahasa hasil AI perlu dinilai manual.)
      test.info().annotations.push({ type: 'manual', description: 'Gaya bahasa hasil tiap Tone dinilai manual oleh QA.' });
      for (const tone of TONES) {
        await ag.choose('Tone', tone);
        const group = await ag.expand('Tone');
        await expect(group.getByRole('radio', { checked: true })).toHaveCount(1);
        await expect(group.getByRole('radio', { name: tone, exact: true })).toBeChecked();
      }
    });

    const lengthCases = [
      { id: '026', length: 'Short', hint: /About 500 words, ±3 min read/, target: 500 },
      { id: '027', length: 'Medium', hint: /About 900 words, ±5 min read/, target: 900 },
      { id: '028', length: 'Long', hint: /About 1[.,]500 words, ±8 min read/, target: 1500 },
    ] as const;
    for (const c of lengthCases) {
      test(`TC-AG-${c.id} article length ${c.length}`, T, async ({ articleGen: ag, canGenerate }) => {
        // Label panjang sesuai, footer outline "about N words", artikel sekitar N kata (toleransi 35%).
        void canGenerate;
        await ag.choose('Article Length', c.length);
        await expect(ag.lengthHint).toHaveText(c.hint);
        await ag.createOutline({ topic: TOPIC });
        await expect(ag.outlineFooter).toContainText(new RegExp(`about ${thousands(c.target)} words`));
        await ag.generateArticle();
        const words = await ag.editorWordCount();
        expect(words).toBeGreaterThan(c.target * 0.65);
        expect(words).toBeLessThan(c.target * 1.35);
      });
    }

    test('TC-AG-029 article length custom 1200', T, async ({ articleGen: ag, canGenerate }) => {
      // Word Count 1200 diterima, footer outline sekitar 1200 kata, artikel mendekati 1200 kata.
      void canGenerate;
      await ag.setCustomWords('1200');
      await expect(ag.lengthHint).toHaveText(/About 1[.,]200 words/);
      await ag.createOutline({ topic: TOPIC });
      await expect(ag.outlineFooter).toContainText(new RegExp(`about ${thousands(1200)}`));
      await ag.generateArticle();
      const words = await ag.editorWordCount();
      expect(words).toBeGreaterThan(1200 * 0.65);
      expect(words).toBeLessThan(1200 * 1.35);
    });

    for (const [id, value] of [['030', '300'], ['031', '3000']] as const) {
      test(`TC-AG-${id} custom word count batas ${value}`, async ({ articleGen: ag }) => {
        // Nilai batas diterima tanpa error, Create Outline enabled.
        await ag.topic.fill(TOPIC);
        await ag.setCustomWords(value);
        await expect(ag.wordCountInput).toHaveValue(value);
        await expect(ag.wordCountInput).not.toHaveAttribute('aria-invalid', 'true');
        await expect(ag.createOutlineButton).toBeEnabled();
        await expect(ag.lengthHint).toHaveText(new RegExp(`About ${thousands(Number(value))} words`));
      });
    }

    for (const [id, values, limit] of [['032', ['299', '0', '-100'], 300], ['033', ['3001', '10000'], 3000]] as const) {
      test(`TC-AG-${id} custom word count di luar batas (${values.join(', ')})`, meta({ bug: BUG.wordCountNoMessage }), async ({ articleGen: ag }) => {
        // Create Outline disabled DAN muncul pesan validasi (min 300 / max 3000), atau nilai dikoreksi ke batas.
        await ag.topic.fill(TOPIC);
        for (const value of values) {
          await ag.setCustomWords(value);
          const corrected = (await ag.wordCountInput.inputValue()) === String(limit);
          if (corrected) continue;
          await expect(ag.createOutlineButton).toBeDisabled();
          await expect(
            ag.group('Article Length').getByText(rx(String(limit), 'minimum', 'maximum', 'at least', 'at most', 'between')).filter({ hasNotText: /^About/ }),
            `Tidak ada pesan validasi untuk word count ${value}`,
          ).toBeVisible({ timeout: 3_000 });
        }
      });
    }

    test('TC-AG-034 custom word count kosong / huruf / desimal', meta({ bug: BUG.wordCountDecimal }), async ({ articleGen: ag }) => {
      // Huruf tidak bisa diketik; kosong dan desimal memunculkan validasi dan Create Outline disabled.
      await ag.topic.fill(TOPIC);
      await ag.setCustomWords('500');
      await ag.wordCountInput.pressSequentially('abc');
      await expect(ag.wordCountInput).toHaveValue('500');
      await ag.setCustomWords('');
      await expect(ag.createOutlineButton).toBeDisabled();
      await ag.setCustomWords('450.5');
      await expect(ag.createOutlineButton, 'Word count desimal 450.5 tetap bisa Create Outline').toBeDisabled();
    });

    test('TC-AG-035 custom word count bukan kelipatan 50', meta({ bug: BUG.wordCountStep }), async ({ articleGen: ag }) => {
      // 333: muncul validasi step 50 (Create Outline disabled) atau dibulatkan ke kelipatan 50 terdekat (350).
      await ag.topic.fill(TOPIC);
      await ag.setCustomWords('333');
      const value = await ag.wordCountInput.inputValue();
      if (value === '333') {
        await expect(ag.createOutlineButton, 'Nilai 333 diterima tanpa validasi kelipatan 50').toBeDisabled();
      } else {
        expect(Number(value) % 50).toBe(0);
      }
    });

    test('TC-AG-036 brand kit ON', async ({ articleGen: ag }) => {
      // Switch aktif, ringkasan "Active", info brand (nama · industri · status Guardrails) tampil.
      // (Kesesuaian brand voice/guardrails di artikel dinilai manual.)
      const brand = await ArticleGeneratorPage.brandHub(ag.page);
      await ag.setBrandKit(true);
      await expect(ag.brandKitSwitch).toHaveAccessibleName(/·.*·\s*Guardrails/);
      if (brand.name) await expect(ag.brandKitSwitch).toHaveAccessibleName(new RegExp(brand.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      await ag.group('Brand Kit').locator('summary').click(); // tutup grup supaya badge ringkasan tampil
      await expect(ag.summary('Brand Kit')).toContainText('Active');
    });

    test('TC-AG-037 brand kit OFF', async ({ articleGen: ag }) => {
      // Teks "AI writes without brand context." tampil saat switch off.
      await ag.setBrandKit(false);
      await expect(ag.brandKitSwitch).toHaveAccessibleName(/AI writes without brand context\./);
    });

    test('TC-AG-038 brand kit belum disetup', async ({ articleGen: ag }) => {
      // Brand Hub belum lengkap: switch disabled, atau muncul arahan untuk melengkapi Brand Hub. Tidak ada error.
      const brand = await ArticleGeneratorPage.brandHub(ag.page);
      test.skip(brand.guardrails === 'complete' && brand.profile === 'complete', 'Brand Hub akun QA sudah lengkap; butuh akun yang belum mengisi Brand Hub');
      await ag.expand('Brand Kit');
      if (await ag.brandKitSwitch.isDisabled()) return;
      await ag.setBrandKit(true);
      await expect(ag.group('Brand Kit').getByRole('link', { name: rx('Brand Hub') })).toBeVisible();
      await expect(ag.group('Brand Kit').getByRole('link', { name: rx('Brand Hub') })).toHaveAttribute('href', /\/brand-hub/);
    });

    test('TC-AG-039 Reset Brief mengosongkan brief', async ({ articleGen: ag }) => {
      // Semua field kembali kosong/default, Create Outline dan Reset Brief disabled.
      await ag.fillBrief({
        topic: TOPIC,
        primaryKeyword: 'tanaman hias',
        supportingKeywords: 'monstera, pupuk',
        targetAudience: 'Pemula',
        language: 'English',
        tone: 'Professional',
        length: 'Long',
        brandKit: true,
      });
      await ag.resetBriefButton.click();
      await expect(ag.topic).toHaveValue('');
      for (const f of ['Primary Keyword', 'Supporting Keywords', 'Target Audience'] as const) await expect(await ag.field(f)).toHaveValue('');
      await expect(await ag.radio('Language', 'Indonesian')).toBeChecked();
      await expect(await ag.radio('Tone', 'Casual')).toBeChecked();
      await expect(await ag.radio('Article Length', 'Medium')).toBeChecked();
      await ag.expand('Brand Kit');
      await expect(ag.brandKitSwitch).not.toBeChecked();
      await expect(ag.createOutlineButton).toBeDisabled();
      await expect(ag.resetBriefButton).toBeDisabled();
    });

    test('TC-AG-040 Reset Brief disabled saat brief kosong', async ({ articleGen: ag }) => {
      // Tanpa isian apa pun, Reset Brief disabled.
      await expect(ag.resetBriefButton).toBeDisabled();
    });

    test('TC-AG-041 Reset Brief setelah artikel dibuat', T, async ({ articleGen: ag, canGenerate }) => {
      // Ada konfirmasi bila reset memengaruhi outline/artikel; artikel di History tidak hilang.
      void canGenerate;
      const topic = uniqueTopic('Reset brief artikel');
      const title = await ag.generateArticle(topic);
      await ag.topic.fill(`${topic} revisi`);
      await ag.resetBriefButton.click();
      const confirm = ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog'));
      if (await confirm.isVisible().catch(() => false)) {
        await confirm.getByRole('button', { name: rx('Reset', 'Confirm', 'Yes', 'Continue') }).click();
      } else {
        await expect(ag.editor, 'Artikel hilang dari editor setelah Reset Brief tanpa konfirmasi').toBeVisible();
      }
      await ag.openTab('History');
      await expect(ag.tabPanel('History').getByText(title).first()).toBeVisible({ timeout: 20_000 });
    });
  });

  // ================================================================ D. Outline (gratis)
  test.describe('D. Outline', () => {
    test('TC-AG-042 Create Outline berhasil', async ({ articleGen: ag }) => {
      // Loading "AI is composing the outline..." tampil, lalu outline berisi judul, section, dan point.
      await ag.topic.fill('Skincare minimalis untuk kulit sensitif');
      await ag.createOutlineButton.click();
      await expect(ag.outlineLoading).toBeVisible();
      await ag.waitOutline();
      await expect(ag.articleTitle).not.toHaveValue('');
      expect(await ag.sectionTitles.count()).toBeGreaterThanOrEqual(1);
      expect(await ag.points(1).count()).toBeGreaterThanOrEqual(1);
      await expect(ag.generateArticleButton).toBeVisible();
    });

    test('TC-AG-043 Create Outline gratis', async ({ articleGen: ag }) => {
      // Saldo token tidak berubah setelah Create Outline (label "Free outline").
      await expect(ag.freeOutlineLabel).toBeVisible();
      const before = await ArticleGeneratorPage.apiBalance(ag.page);
      await ag.createOutline(TOPIC);
      expect(await ArticleGeneratorPage.apiBalance(ag.page)).toBe(before);
      expect(await ag.balance()).toBe(before);
    });

    test('TC-AG-044 edit judul dipakai sebagai H1', T, async ({ articleGen: ag, canGenerate }) => {
      // Judul yang diubah dipakai sebagai H1 artikel.
      void canGenerate;
      await ag.createOutline(TOPIC);
      const title = `Panduan Tanaman Hias QA ${Date.now().toString(36)}`;
      await ag.articleTitle.fill(title);
      await ag.generateArticle();
      expect(await ag.editorHeadings(1)).toContain(title);
    });

    test('TC-AG-045 judul artikel kosong', async ({ articleGen: ag }) => {
      // Judul kosong atau spasi saja -> tombol "5 / Article" disabled.
      await ag.createOutline(TOPIC);
      await ag.articleTitle.fill('');
      await expect(ag.generateArticleButton).toBeDisabled();
      await ag.articleTitle.fill('   ');
      await expect(ag.generateArticleButton).toBeDisabled();
    });

    test('TC-AG-046 judul artikel maksimal 150 karakter', async ({ articleGen: ag }) => {
      // 200 karakter dipotong menjadi 150.
      await ag.createOutline(TOPIC);
      await ag.articleTitle.fill('j'.repeat(200));
      expect((await ag.articleTitle.inputValue()).length).toBe(150);
    });

    test('TC-AG-047 edit section & point dipakai saat generate', T, async ({ articleGen: ag, canGenerate }) => {
      // Perubahan judul section dan point tersimpan dan dipakai di artikel.
      void canGenerate;
      await ag.createOutline(TOPIC);
      const heading = `Perawatan Monstera Khusus QA ${Date.now().toString(36)}`;
      await ag.sectionTitle(1).fill(heading);
      await ag.point(1, 1).fill('Jelaskan cara menyiram monstera seminggu sekali');
      await expect(ag.sectionTitle(1)).toHaveValue(heading);
      await ag.generateArticle();
      expect(await ag.editorHeadings(2)).toContain(heading);
      await expect(ag.editor).toContainText(/monstera/i);
    });

    test('TC-AG-048 judul section / point kosong', meta({ bug: BUG.emptyPoint }), async ({ articleGen: ag }) => {
      // Section atau point kosong -> "5 / Article" disabled sampai diisi kembali.
      await ag.createOutline(TOPIC);
      const sectionValue = await ag.sectionTitle(1).inputValue();
      await ag.sectionTitle(1).fill('');
      await expect(ag.generateArticleButton).toBeDisabled();
      await ag.sectionTitle(1).fill(sectionValue);
      await expect(ag.generateArticleButton).toBeEnabled();
      await ag.point(1, 1).fill('');
      await expect(ag.generateArticleButton, 'Point kosong tetap bisa generate artikel').toBeDisabled();
    });

    test('TC-AG-049 batas karakter section 120 & point 200', async ({ articleGen: ag }) => {
      // Section dipotong di 120 karakter, point di 200 karakter.
      await ag.createOutline(TOPIC);
      await ag.sectionTitle(1).fill('s'.repeat(150));
      expect((await ag.sectionTitle(1).inputValue()).length).toBe(120);
      await ag.point(1, 1).fill('p'.repeat(250));
      expect((await ag.point(1, 1).inputValue()).length).toBe(200);
    });

    test('TC-AG-050 Add Point', async ({ articleGen: ag }) => {
      // Point kosong baru muncul di section tersebut.
      await ag.createOutline(TOPIC);
      const before = await ag.points(1).count();
      await ag.sectionButton(1, 'Add Point').click();
      await expect(ag.points(1)).toHaveCount(before + 1);
      await expect(ag.point(1, before + 1)).toHaveValue('');
    });

    test('TC-AG-051 maksimal 6 point per section', async ({ articleGen: ag }) => {
      // Setelah 6 point, Add Point disabled.
      await ag.createOutline(TOPIC);
      const add = ag.sectionButton(1, 'Add Point');
      while ((await ag.points(1).count()) < 6) await add.click();
      await expect(ag.points(1)).toHaveCount(6);
      await expect(add).toBeDisabled();
    });

    test('TC-AG-052 Delete Point', async ({ articleGen: ag }) => {
      // Point terhapus dari section.
      await ag.createOutline(TOPIC);
      const before = await ag.points(1).count();
      const removed = await ag.point(1, 1).inputValue();
      await ag.sectionButton(1, 'Delete point').first().click();
      await expect(ag.points(1)).toHaveCount(before - 1);
      if (before > 1) await expect(ag.point(1, 1)).not.toHaveValue(removed);
    });

    test('TC-AG-053 section tanpa point', async ({ articleGen: ag }) => {
      // Semua point dihapus: section tetap ada, "5 / Article" tetap enabled.
      await ag.createOutline(TOPIC);
      while (await ag.sectionButton(1, 'Delete point').count()) await ag.sectionButton(1, 'Delete point').first().click();
      await expect(ag.points(1)).toHaveCount(0);
      await expect(ag.sectionTitle(1)).toBeVisible();
      await expect(ag.generateArticleButton).toBeEnabled();
    });

    test('TC-AG-054 Add Section', async ({ articleGen: ag }) => {
      // Section kosong baru muncul di akhir outline, jumlah section di footer bertambah.
      await ag.createOutline(TOPIC);
      const before = await ag.sectionCount();
      await ag.addSectionButton.click();
      await expect(ag.sectionTitles).toHaveCount(before + 1);
      await expect(ag.sectionTitle(before + 1)).toHaveValue('');
      await expect(ag.outlineFooter).toContainText(`${before + 1} sections`);
    });

    test('TC-AG-055 maksimal 12 section', async ({ articleGen: ag }) => {
      // Setelah 12 section, Add Section disabled.
      await ag.createOutline(TOPIC);
      while ((await ag.sectionTitles.count()) < 12) await ag.addSectionButton.click();
      await expect(ag.sectionTitles).toHaveCount(12);
      await expect(ag.addSectionButton).toBeDisabled();
    });

    test('TC-AG-056 Delete Section', async ({ articleGen: ag }) => {
      // Section terhapus, jumlah section di footer berkurang.
      await ag.createOutline(TOPIC);
      const before = await ag.sectionCount();
      const removed = await ag.sectionTitle(1).inputValue();
      await ag.sectionButton(1, 'Delete section').click();
      // Kalau ada konfirmasi (perbaikan TC-AG-057), setujui.
      const confirm = ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog'));
      if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button', { name: rx('Delete', 'Hapus', 'Confirm') }).click();
      await expect(ag.sectionTitles).toHaveCount(before - 1);
      await expect(ag.outlineFooter).toContainText(`${before - 1} section`);
      expect(await ag.sectionTitleValues()).not.toContain(removed);
    });

    test('TC-AG-057 Delete Section perlu konfirmasi', meta({ bug: BUG.deleteSection }), async ({ articleGen: ag }) => {
      // Section berisi point: muncul konfirmasi atau opsi undo sebelum terhapus permanen.
      await ag.createOutline(TOPIC);
      const before = await ag.sectionTitles.count();
      await ag.sectionButton(1, 'Delete section').click();
      const guard = ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog')).or(ag.page.getByRole('button', { name: rx('Undo', 'Urungkan') }));
      await expect(guard.first(), 'Section langsung terhapus tanpa konfirmasi/undo').toBeVisible({ timeout: 3_000 });
      expect(await ag.sectionTitles.count()).toBeGreaterThanOrEqual(before - 1);
    });

    test('TC-AG-058 hapus semua section', async ({ articleGen: ag }) => {
      // "5 / Article" disabled dan footer "0 sections".
      await ag.createOutline(TOPIC);
      while (await ag.sectionTitles.count()) {
        await ag.main.getByRole('button', { name: 'Delete section', exact: true }).first().click();
        const confirm = ag.page.getByRole('alertdialog');
        if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button', { name: rx('Delete', 'Confirm') }).click();
      }
      await expect(ag.generateArticleButton).toBeDisabled();
      await expect(ag.outlineFooter).toContainText('0 sections');
    });

    test('TC-AG-059 Move up / Move down section', async ({ articleGen: ag }) => {
      // Urutan berubah sesuai aksi; Move up disabled di section pertama, Move down disabled di section terakhir.
      await ag.createOutline(TOPIC);
      const order = await ag.sectionTitleValues();
      const last = order.length;
      await expect(ag.sectionButton(1, 'Move up')).toBeDisabled();
      await expect(ag.sectionButton(last, 'Move down')).toBeDisabled();
      await ag.sectionButton(1, 'Move down').click();
      await expect(ag.sectionTitle(1)).toHaveValue(order[1]);
      await expect(ag.sectionTitle(2)).toHaveValue(order[0]);
      await ag.sectionButton(last, 'Move up').click();
      await expect(ag.sectionTitle(last - 1)).toHaveValue(order[last - 1]);
    });

    test('TC-AG-060 drag & drop section', async ({ articleGen: ag }) => {
      // Section 3 di-drag ke posisi 1 dan urutannya berubah.
      // (Pemakaian urutan baru saat generate artikel dicakup TC-AG-070.)
      await ag.createOutline(TOPIC);
      const order = await ag.sectionTitleValues();
      test.skip(order.length < 3, 'Outline kurang dari 3 section');
      await ag.dragSection(3, 1);
      await expect(ag.sectionTitle(1)).toHaveValue(order[2]);
    });

    test('TC-AG-061 footer ringkasan outline', async ({ articleGen: ag }) => {
      // Footer "N sections · about 900 words · 5 tokens" dan ter-update saat section ditambah/dihapus.
      await ag.createOutline(TOPIC);
      const n = await ag.sectionTitles.count();
      await expect(ag.outlineFooter).toHaveText(new RegExp(`^\\s*${n} sections? · about 900 words · ${ARTICLE_COST} tokens\\s*$`));
      await ag.addSectionButton.click();
      await expect(ag.outlineFooter).toContainText(`${n + 1} sections`);
      await ag.main.getByRole('button', { name: 'Delete section', exact: true }).last().click();
      await expect(ag.outlineFooter).toContainText(`${n} section`);
    });

    test('TC-AG-062 Regenerate Outline', async ({ articleGen: ag }) => {
      // Outline baru menggantikan outline lama, tanpa potong token.
      // AI bisa mengembalikan outline yang sama persis untuk brief yang sama, jadi outline ditandai dulu
      // dengan editan; setelah regenerate, editan itu harus tergantikan hasil dari server.
      await ag.createOutline(TOPIC);
      await ag.articleTitle.fill('PENANDA OUTLINE LAMA');
      await ag.sectionTitle(1).fill('PENANDA SECTION LAMA');
      const before = await ag.outlineText();
      const balance = await ArticleGeneratorPage.apiBalance(ag.page);
      const calls = recordPosts(ag.page, '/article/outline');
      await ag.regenerateButton.click();
      const confirm = ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog'));
      if (await confirm.isVisible().catch(() => false)) await confirm.getByRole('button', { name: rx('Regenerate', 'Confirm', 'Continue') }).click();
      await expect.poll(() => calls.length).toBe(1);
      await ag.waitOutline();
      await expect.poll(() => ag.outlineText(), { timeout: 60_000 }).not.toBe(before);
      await expect(ag.articleTitle).not.toHaveValue('PENANDA OUTLINE LAMA');
      expect(await ag.sectionTitleValues()).not.toContain('PENANDA SECTION LAMA');
      expect(await ArticleGeneratorPage.apiBalance(ag.page)).toBe(balance);
    });

    test('TC-AG-063 Regenerate perlu konfirmasi bila ada editan', meta({ bug: BUG.regenerate }), async ({ articleGen: ag }) => {
      // Outline yang sudah diedit: muncul konfirmasi sebelum diganti.
      await ag.createOutline(TOPIC);
      await ag.sectionTitle(1).fill('EDITAN QA JANGAN HILANG');
      await ag.regenerateButton.click();
      await expect(
        ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog')).first(),
        'Editan langsung diganti tanpa konfirmasi',
      ).toBeVisible({ timeout: 3_000 });
    });

    test('TC-AG-064 ubah brief setelah outline', T, async ({ articleGen: ag, canGenerate }) => {
      // Brief bisa diubah setelah outline; setting terbaru (Short) dipakai saat generate artikel.
      void canGenerate;
      await ag.createOutline(TOPIC);
      await ag.choose('Tone', 'Professional');
      await ag.choose('Article Length', 'Short');
      await expect(await ag.radio('Tone', 'Professional')).toBeChecked();
      await ag.generateArticle();
      expect(await ag.editorWordCount()).toBeLessThan(900 * 0.85);
    });

    test('TC-AG-065 Create Outline gagal (error server)', async ({ articleGen: ag }) => {
      // Error server: pesan error jelas, loading berhenti, brief tidak hilang, bisa coba lagi.
      await ag.page.route(AG_API.outline, (route) => route.fulfill(serverError()));
      await ag.topic.fill(TOPIC);
      await ag.createOutlineButton.click();
      await expect(ag.toast.filter({ hasText: /\S/ }).first()).toBeVisible();
      await expect(ag.outlineLoading).toBeHidden({ timeout: 20_000 });
      await expect(ag.topic).toHaveValue(TOPIC);
      await expect(ag.createOutlineButton.or(ag.tryAgainButton).first()).toBeEnabled();
    });
  });

  // ================================================================ E. Generate artikel
  test.describe('E. Generate artikel', () => {
    test('TC-AG-066 generate artikel berhasil', T, async ({ articleGen: ag, canGenerate }) => {
      // Loading "AI is writing the article..." tampil; artikel terbuka di editor dengan badge Media Library, Draft, v1;
      // footer menampilkan jumlah kata, estimasi baca, dan Saved.
      void canGenerate;
      await ag.createOutline(uniqueTopic(TOPIC));
      await ag.generateArticleButton.click();
      await expect(ag.articleLoading).toBeVisible();
      await ag.waitArticle();
      await expect(ag.mediaLibraryBadge).toBeVisible();
      await expect(ag.main.getByText('Draft', { exact: true }).first()).toBeVisible();
      await expect(ag.versionBadge(1)).toBeVisible();
      await expect(ag.wordCountLabel).toBeVisible();
      await expect(ag.main.getByText(/min read/).first()).toBeVisible();
      await expect(ag.savedLabel).toBeVisible();
    });

    test('TC-AG-067 generate memotong 5 token', T, async ({ articleGen: ag, canGenerate }) => {
      // Saldo berkurang tepat 5 token.
      await ag.createOutline(uniqueTopic(TOPIC));
      const before = await ArticleGeneratorPage.apiBalance(ag.page);
      expect(before).toBe(canGenerate);
      await ag.generateArticle();
      await expect.poll(() => ArticleGeneratorPage.apiBalance(ag.page), { timeout: 30_000 }).toBe(before - ARTICLE_COST);
      await expect.poll(() => ag.balance()).toBe(before - ARTICLE_COST);
    });

    test('TC-AG-068 konfirmasi sebelum potong token', meta({ bug: BUG.tokenConfirm }), async ({ articleGen: ag }) => {
      // Klik "5 / Article" -> muncul konfirmasi pemakaian 5 token SEBELUM request generate dikirim.
      // Endpoint generate di-mock supaya tidak ada token yang terpotong.
      await blockGenerate(ag.page);
      const calls = recordPosts(ag.page, '/article/generate');
      await ag.createOutline(TOPIC);
      await ag.generateArticleButton.click();
      await expect(
        ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog')).filter({ hasText: /token/i }).first(),
        'Tidak ada konfirmasi pemakaian token',
      ).toBeVisible({ timeout: 3_000 });
      expect(calls.length, 'Request generate terkirim sebelum dikonfirmasi').toBe(0);
    });

    test('TC-AG-069 token tidak cukup', async ({ articleGen: ag }) => {
      // Saldo < 5: generate ditolak, pesan saldo tidak cukup + arahan Upgrade/Top up, saldo tidak minus.
      // Saldo dibaca dari API (fixture `unfunded` membaca panel Dashboard yang tidak selalu tersedia).
      const before = await ArticleGeneratorPage.apiBalance(ag.page);
      test.skip(before >= ARTICLE_COST, `Saldo ${before} cukup untuk generate; butuh akun saldo 0-4`);
      await ag.createOutline(TOPIC);
      await ag.generateArticleButton.click();
      await expect(ag.articleError).toBeVisible({ timeout: 30_000 });
      await expect(ag.main.getByText(rx('Insufficient tokens', 'not enough', 'tidak cukup')).first()).toBeVisible();
      await expect(ag.upgradeLink).toBeVisible();
      const after = await ArticleGeneratorPage.apiBalance(ag.page);
      expect(after).toBe(before);
      expect(after).toBeGreaterThanOrEqual(0);
    });

    test('TC-AG-070 struktur artikel sesuai outline', T, async ({ articleGen: ag, canGenerate }) => {
      // H1 = judul outline, H2 = judul tiap section dengan urutan yang sama.
      void canGenerate;
      await ag.createOutline(uniqueTopic(TOPIC));
      const title = await ag.articleTitle.inputValue();
      const sections = await ag.sectionTitleValues();
      await ag.generateArticle();
      expect(await ag.editorHeadings(1)).toEqual([title]);
      expect(await ag.editorHeadings(2)).toEqual(sections);
    });

    test('TC-AG-071 keyword dipakai di artikel', T, async ({ articleGen: ag, canGenerate }) => {
      // Primary keyword muncul di judul/paragraf pembuka, supporting keyword muncul di isi artikel.
      void canGenerate;
      const supporting = ['kulit sensitif', 'pelembap'];
      await ag.createOutline({ topic: 'Rutinitas skincare sederhana', primaryKeyword: 'skincare minimalis', supportingKeywords: supporting.join(', ') });
      await ag.generateArticle();
      const h1 = (await ag.editorHeadings(1)).join(' ').toLowerCase();
      const opening = (await ag.firstParagraph.innerText()).toLowerCase();
      expect(`${h1} ${opening}`).toContain('skincare minimalis');
      const body = (await ag.editor.innerText()).toLowerCase();
      for (const kw of supporting) expect(body, `Supporting keyword "${kw}" tidak muncul`).toContain(kw);
    });

    test('TC-AG-072 double click generate', async ({ articleGen: ag }) => {
      // Double click cepat: hanya 1 request generate (token hanya terpotong sekali).
      // Endpoint generate di-mock supaya tidak memotong token.
      await blockGenerate(ag.page);
      await ag.createOutline(TOPIC);
      const calls = recordPosts(ag.page, '/article/generate');
      await ag.generateArticleButton.dblclick();
      await ag.page.waitForTimeout(3_000);
      expect(calls.length).toBe(1);
    });

    test('TC-AG-073 refresh saat generate berjalan', T, async ({ articleGen: ag, canGenerate }) => {
      // Proses tetap selesai di background (muncul di History) atau token dikembalikan. Token tidak hilang tanpa hasil.
      await ag.createOutline(uniqueTopic(TOPIC));
      const title = await ag.articleTitle.inputValue();
      await ag.generateArticleButton.click();
      await expect(ag.articleLoading).toBeVisible();
      await ag.page.reload();
      await expect(ag.topic).toBeVisible({ timeout: 30_000 });
      await expect
        .poll(
          async () => {
            const refunded = (await ArticleGeneratorPage.apiBalance(ag.page)) === canGenerate;
            await ag.openTab('History');
            const inHistory = (await ag.tabPanel('History').getByText(title).count()) > 0;
            return refunded || inHistory;
          },
          { timeout: 180_000, intervals: [10_000] },
        )
        .toBe(true);
    });

    test('TC-AG-074 koneksi putus saat generate', T, async ({ articleGen: ag, canGenerate }) => {
      // Muncul pesan error koneksi; artikel tetap ada di History bila selesai, atau token di-refund bila gagal.
      await ag.createOutline(uniqueTopic(TOPIC));
      const title = await ag.articleTitle.inputValue();
      await ag.generateArticleButton.click();
      await expect(ag.articleLoading).toBeVisible();
      await ag.page.context().setOffline(true);
      await expect(ag.page.getByText(rx('network', 'connection', 'offline', 'koneksi', 'Failed')).first()).toBeVisible({ timeout: 60_000 });
      await ag.page.context().setOffline(false);
      await ag.page.reload();
      await expect
        .poll(
          async () => {
            const refunded = (await ArticleGeneratorPage.apiBalance(ag.page)) === canGenerate;
            await ag.openTab('History');
            return refunded || (await ag.tabPanel('History').getByText(title).count()) > 0;
          },
          { timeout: 180_000, intervals: [10_000] },
        )
        .toBe(true);
    });

    test('TC-AG-075 generate gagal dari server', async ({ articleGen: ag }) => {
      // Error server: pesan error jelas + tombol Try Again; saldo tidak berkurang.
      await ag.page.route(AG_API.generate, (route) => route.fulfill(serverError('Internal server error')));
      const before = await ArticleGeneratorPage.apiBalance(ag.page);
      await ag.createOutline(TOPIC);
      await ag.generateArticleButton.click();
      await expect(ag.articleError).toBeVisible({ timeout: 30_000 });
      await expect(ag.tryAgainButton).toBeVisible();
      expect(await ArticleGeneratorPage.apiBalance(ag.page)).toBe(before);
    });
  });

  // ================================================================ F. AI Queue
  test.describe('F. AI Queue', () => {
    test('TC-AG-076 buka panel AI Queue', T, async ({ articleGen: ag, canGenerate }) => {
      // Panel "AI Queue" terbuka berisi job aktif; badge angka di tombol Queue sesuai jumlah job.
      void canGenerate;
      await ag.createOutline(uniqueTopic(TOPIC));
      await ag.generateArticleButton.click();
      await expect(ag.queueButton).toBeVisible({ timeout: 30_000 });
      const label = `${await ag.queueButton.getAttribute('aria-label')} ${await ag.queueButton.innerText()}`;
      await ag.queueButton.click();
      await expect(ag.queuePanel.first()).toBeVisible();
      const badge = label.match(/\d+/)?.[0];
      if (badge) expect(Number(badge)).toBeGreaterThanOrEqual(1);
      await ag.waitArticle();
    });

    test('TC-AG-077 job tampil di Queue saat generate', T, async ({ articleGen: ag, canGenerate }) => {
      // Job artikel tampil berstatus berjalan, lalu selesai setelah artikel jadi.
      void canGenerate;
      await ag.createOutline(uniqueTopic(TOPIC));
      await ag.generateArticleButton.click();
      await ag.queueButton.click();
      const panel = ag.queuePanel.first();
      await expect(panel).toBeVisible();
      await expect(ag.page.getByText(rx('Processing', 'Running', 'Queued', 'In progress', 'Generating')).first()).toBeVisible();
      await ag.waitArticle();
      await expect(ag.page.getByText(rx('Completed', 'Done', 'Finished', 'Selesai')).first().or(ag.page.getByText(rx('No active', 'empty')).first())).toBeVisible({
        timeout: 60_000,
      });
    });

    test('TC-AG-078 tutup panel Queue', T, async ({ articleGen: ag, canGenerate }) => {
      // Klik "Close AI queue" -> panel tertutup.
      void canGenerate;
      await ag.createOutline(uniqueTopic(TOPIC));
      await ag.generateArticleButton.click();
      await ag.queueButton.click();
      await expect(ag.queuePanel.first()).toBeVisible();
      await ag.page.getByRole('button', { name: rx('Close AI queue', 'Close queue') }).click();
      await expect(ag.page.getByRole('button', { name: rx('Close AI queue', 'Close queue') })).toBeHidden();
      await ag.waitArticle();
    });
  });

  // ================================================================ G. Editor
  test.describe('G. Editor', () => {
    /** Blok editor yang memuat teks tertentu (apa pun tipenya). */
    const blockWith = (ag: ArticleGeneratorPage, text: string) =>
      ag.editor.locator(':is(p, h1, h2, h3, li, blockquote)', { hasText: text }).first();
    /** Urutan blok tingkat atas di editor yang memuat teks tertentu. */
    const blockIndex = (ag: ArticleGeneratorPage, text: string) =>
      ag.editor.evaluate((root, t) => Array.from(root.children).findIndex((c) => (c as HTMLElement).innerText.includes(t)), text);
    const snippet = async (ag: ArticleGeneratorPage) => (await ag.firstParagraph.innerText()).trim().slice(0, 40);

    test('TC-AG-079 edit teks langsung', T, async ({ article: ag }) => {
      // Teks berubah, word count ter-update, status Saved diperbarui (auto save).
      const words = await ag.editorWordCount();
      const saved = await ag.savedLabel.innerText();
      await ag.firstParagraph.click();
      await ag.page.keyboard.press('End');
      await ag.page.keyboard.type(' tambahan kata uji otomatis QA');
      await expect(ag.firstParagraph).toContainText('tambahan kata uji otomatis QA');
      await expect.poll(() => ag.editorWordCount()).toBe(words + 5);
      await expect.poll(() => ag.savedLabel.innerText(), { timeout: 30_000 }).not.toBe(saved);
    });

    const turnInto = [
      ['Text', 'p'], ['Heading 1', 'h1'], ['Heading 2', 'h2'], ['Heading 3', 'h3'],
      ['Bulleted List', 'ul'], ['Numbered List', 'ol'], ['Quote', 'blockquote'],
    ] as const;
    test('TC-AG-080 Turn into (Text/H1/H2/H3/List/Quote)', T, async ({ article: ag }) => {
      // Block berubah sesuai tipe yang dipilih.
      const text = await snippet(ag);
      for (const [type, tag] of turnInto.slice(1).concat([turnInto[0]])) {
        await ag.openBlockMenu(blockWith(ag, text));
        await ag.menuItem('Turn into').hover();
        await ag.menuItem(type, type.replace('Heading ', 'H')).click();
        await expect(ag.editor.locator(tag, { hasText: text }).first(), `Block tidak berubah menjadi ${type}`).toBeVisible();
      }
    });

    test('TC-AG-081 Move up / Move down block (menu & shortcut)', T, async ({ article: ag }) => {
      // Block pindah posisi sesuai aksi dan shortcut Alt+Shift+↑/↓.
      const text = await snippet(ag);
      const start = await blockIndex(ag, text);
      await ag.openBlockMenu(blockWith(ag, text));
      await ag.menuItem('Move down').click();
      await expect.poll(() => blockIndex(ag, text)).toBe(start + 1);
      await ag.openBlockMenu(blockWith(ag, text));
      await ag.menuItem('Move up').click();
      await expect.poll(() => blockIndex(ag, text)).toBe(start);
      await blockWith(ag, text).click();
      await ag.page.keyboard.press('Alt+Shift+ArrowDown');
      await expect.poll(() => blockIndex(ag, text)).toBe(start + 1);
      await ag.page.keyboard.press('Alt+Shift+ArrowUp');
      await expect.poll(() => blockIndex(ag, text)).toBe(start);
    });

    test('TC-AG-082 Duplicate block', T, async ({ article: ag }) => {
      // Salinan block muncul tepat di bawah block asli.
      const text = await snippet(ag);
      const blocks = ag.editor.locator(':scope > *', { hasText: text });
      const before = await blocks.count();
      const index = await blockIndex(ag, text);
      await ag.openBlockMenu(blockWith(ag, text));
      await ag.menuItem('Duplicate').click();
      await expect(blocks).toHaveCount(before + 1);
      const next = await ag.editor.evaluate((root, i) => (root.children[i + 1] as HTMLElement).innerText, index);
      expect(next).toContain(text);
    });

    test('TC-AG-083 Delete block', T, async ({ article: ag }) => {
      // Block terhapus dan word count berkurang.
      const text = await snippet(ag);
      const words = await ag.editorWordCount();
      await ag.openBlockMenu(blockWith(ag, text));
      await ag.menuItem('Delete').click();
      await expect(ag.editor.locator(':scope > *', { hasText: text })).toHaveCount(0);
      await expect.poll(() => ag.editorWordCount()).toBeLessThan(words);
    });

    const addBlocks = [
      ['Text', 'p'], ['Heading 1', 'h1'], ['Heading 2', 'h2'], ['Heading 3', 'h3'], ['Bulleted List', 'ul'],
      ['Numbered List', 'ol'], ['Quote', 'blockquote'], ['Table', 'table'], ['Divider', 'hr'],
    ] as const;
    test('TC-AG-084 Add block', T, async ({ article: ag }) => {
      // Block baru sesuai tipe ditambahkan di posisi yang benar (tepat di bawah block yang dipilih).
      // Link, Image, dan Video dicakup TC-AG-085/087.
      for (const [type, tag] of addBlocks) {
        const before = await ag.editor.locator(tag).count();
        await ag.firstParagraph.hover();
        await ag.addBlockButton.click();
        await ag.menuItem(type, type.replace('Heading ', 'H')).click();
        await expect(ag.editor.locator(tag), `Block ${type} tidak ditambahkan`).toHaveCount(before + 1);
        await ag.page.keyboard.press('Escape');
      }
    });

    test('TC-AG-085 insert Image / Video', T, async ({ article: ag, files }) => {
      // Media (jpg/png, mp4) yang diupload tampil di artikel.
      for (const [type, file, tag] of [
        ['Image', files.png, 'img'],
        ['Video', path.join(ROOT, 'test-data', 'sample-video.mp4'), 'video, iframe'],
      ] as const) {
        const before = await ag.editor.locator(tag).count();
        await ag.firstParagraph.hover();
        await ag.addBlockButton.click();
        await ag.menuItem(type).click();
        await ag.page.locator('input[type=file]').last().setInputFiles(file);
        await expect(ag.editor.locator(tag)).toHaveCount(before + 1, { timeout: 60_000 });
      }
    });

    test('TC-AG-086 insert Image file tidak valid', T, async ({ article: ag, files }) => {
      // File .exe/.pdf/terlalu besar ditolak dengan pesan error, tidak tersisip.
      const exe = { name: 'virus.exe', mimeType: 'application/x-msdownload', buffer: Buffer.from('MZ fake exe') };
      for (const file of [exe, files.pdf, files.huge]) {
        const before = await ag.editor.locator('img').count();
        await ag.firstParagraph.hover();
        await ag.addBlockButton.click();
        await ag.menuItem('Image').click();
        await ag.page.locator('input[type=file]').last().setInputFiles(file);
        await expect(ag.page.getByText(rx('not supported', 'unsupported', 'invalid', 'too large', 'exceeds', 'tidak didukung', 'terlalu besar')).first()).toBeVisible();
        await expect(ag.editor.locator('img')).toHaveCount(before);
        await ag.page.keyboard.press('Escape');
      }
    });

    test('TC-AG-087 insert Link', T, async ({ article: ag }) => {
      // Link https://optimark.ai tampil dan bisa diklik.
      await ag.firstParagraph.hover();
      await ag.addBlockButton.click();
      await ag.menuItem('Link').click();
      const url = ag.page.getByRole('textbox', { name: rx('URL', 'Link', 'https') }).filter({ visible: true }).last();
      await url.fill('https://optimark.ai');
      await url.press('Enter');
      await expect(ag.editor.locator('a[href^="https://optimark.ai"]').first()).toBeVisible();
    });

    test('TC-AG-088 insert Link URL tidak valid', T, async ({ article: ag }) => {
      // "abc" dan "javascript:alert(1)" ditolak dengan validasi; link javascript: tidak tersimpan.
      for (const bad of ['abc', 'javascript:alert(1)']) {
        await ag.firstParagraph.hover();
        await ag.addBlockButton.click();
        await ag.menuItem('Link').click();
        const url = ag.page.getByRole('textbox', { name: rx('URL', 'Link', 'https') }).filter({ visible: true }).last();
        await url.fill(bad);
        await url.press('Enter');
        await expect(ag.page.getByText(rx('invalid', 'valid URL', 'tidak valid')).first()).toBeVisible();
        await ag.page.keyboard.press('Escape');
      }
      await expect(ag.editor.locator('a[href^="javascript:"]')).toHaveCount(0);
    });

    test('TC-AG-089 insert Table', T, async ({ article: ag }) => {
      // Tabel tampil dan isi sel tersimpan.
      const before = await ag.editor.locator('table').count();
      await ag.firstParagraph.hover();
      await ag.addBlockButton.click();
      await ag.menuItem('Table').click();
      const table = ag.editor.locator('table').nth(before);
      await expect(table).toBeVisible();
      await table.locator('td, th').first().click();
      await ag.page.keyboard.type('Sel A1 QA');
      await expect(table).toContainText('Sel A1 QA');
    });

    test('TC-AG-090 hapus semua isi artikel', T, async ({ articleGen: ag, canGenerate }) => {
      // Editor tetap stabil, word count 0, Copy/Download tetap aman tanpa error.
      // Memakai artikel BARU supaya artikel di History yang dipakai test lain tidak ikut kosong.
      void canGenerate;
      await ag.generateArticle(uniqueTopic(TOPIC));
      const errors: string[] = [];
      ag.page.on('pageerror', (e) => errors.push(e.message));
      await ag.editor.click();
      await ag.page.keyboard.press('Control+A');
      await ag.page.keyboard.press('Delete');
      await expect.poll(() => ag.editorWordCount()).toBe(0);
      await ag.copyButton.click();
      await ag.page.keyboard.press('Escape');
      await ag.downloadButton.click();
      await ag.page.keyboard.press('Escape');
      await expect(ag.editor).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('TC-AG-091 auto save', T, async ({ article: ag }) => {
      // Perubahan tetap ada setelah refresh / dibuka dari History; label "Saved HH.MM" ter-update.
      const marker = `autosave-${Date.now().toString(36)}`;
      await ag.firstParagraph.click();
      await ag.page.keyboard.press('End');
      await ag.page.keyboard.type(` ${marker}`);
      await expect(ag.savedLabel).toHaveText(/Saved\s*\d{1,2}[.:]\d{2}/, { timeout: 30_000 });
      await ag.page.waitForTimeout(3_000);
      await ag.page.reload();
      await expect(ag.topic).toBeVisible({ timeout: 30_000 });
      if (!(await ag.editor.isVisible())) await ag.openOrGenerateArticle();
      await expect(ag.editor).toContainText(marker);
    });

    test('TC-AG-092 word count konsisten', TB(BUG.wordCountMismatch), async ({ article: ag }) => {
      // Word count editor sama dengan yang tampil di History dan Version.
      const words = await ag.editorWordCount();
      const pattern = new RegExp(`\\b${thousands(words)}\\s+words`);
      await ag.openTab('History');
      await expect(ag.tabPanel('History').getByText(pattern).first()).toBeVisible();
      await ag.openTab('Version');
      await expect(ag.tabPanel('Version').getByText(pattern).first()).toBeVisible();
    });
  });

  // ================================================================ H. Edit with AI
  test.describe('H. Edit with AI', () => {
    test('TC-AG-093 buka popover Edit Section with AI', T, async ({ article: ag }) => {
      // Popover: "Section: <nama>", Rewrite/Shorten/Expand/Simplify, Change Tone, "1 token per request · <saldo> token balance".
      const heading = (await ag.editorHeadings(2))[0];
      await ag.openEditWithAI();
      await expect(ag.page.getByText(new RegExp(`Section:\\s*${heading.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))).toBeVisible();
      for (const a of ['Rewrite', 'Shorten', 'Expand', 'Simplify', 'Change Tone'] as const) await expect(ag.aiButton(a)).toBeVisible();
      await expect(ag.page.getByText(/1 token per request/)).toBeVisible();
      await expect(ag.page.getByText(/token balance/)).toBeVisible();
    });

    test('TC-AG-094 Rewrite', T, async ({ article: ag }) => {
      // Hasil "AI result · not applied yet" dengan Discard / Try Again / Apply; token -1.
      const before = await ArticleGeneratorPage.apiBalance(ag.page);
      test.skip(before < 1, 'Saldo token 0');
      await ag.openEditWithAI();
      await ag.runAI('Rewrite');
      for (const b of ['Discard', 'Try Again', 'Apply'] as const) await expect(ag.aiButton(b)).toBeVisible();
      await expect.poll(() => ArticleGeneratorPage.apiBalance(ag.page)).toBe(before - 1);
    });

    for (const [id, action, compare] of [
      ['095', 'Shorten', 'less'],
      ['096', 'Expand', 'more'],
      ['097', 'Simplify', 'changed'],
    ] as const) {
      test(`TC-AG-${id} ${action}`, T, async ({ article: ag }) => {
        // Apply hasil AI: section berubah (Shorten lebih pendek, Expand lebih panjang), token -1, versi baru dibuat.
        const balance = await ArticleGeneratorPage.apiBalance(ag.page);
        test.skip(balance < 1, 'Saldo token 0');
        const words = await ag.editorWordCount();
        const section = await ag.firstSectionText();
        await ag.openEditWithAI();
        await ag.runAI(action);
        await ag.aiButton('Apply').click();
        await expect.poll(() => ag.firstSectionText()).not.toBe(section);
        if (compare === 'less') await expect.poll(() => ag.editorWordCount()).toBeLessThan(words);
        if (compare === 'more') await expect.poll(() => ag.editorWordCount()).toBeGreaterThan(words);
        await expect.poll(() => ArticleGeneratorPage.apiBalance(ag.page)).toBe(balance - 1);
        if (action === 'Shorten') {
          await ag.openTab('Version');
          await expect(ag.tabPanel('Version').getByText('AI Edit: Shorten').first()).toBeVisible();
        }
      });
    }

    test('TC-AG-098 Change Tone', T, async ({ article: ag }) => {
      // Pilih tone lalu Apply: section berubah, token -1. (Kesesuaian gaya bahasa dinilai manual.)
      const balance = await ArticleGeneratorPage.apiBalance(ag.page);
      test.skip(balance < 1, 'Saldo token 0');
      const section = await ag.firstSectionText();
      await ag.openEditWithAI();
      await ag.aiButton('Change Tone').click();
      await ag.menuItem('Professional').or(ag.page.getByRole('button', { name: 'Professional', exact: true })).first().click();
      await expect(ag.aiResultLabel).toBeVisible({ timeout: 120_000 });
      await ag.aiButton('Apply').click();
      await expect.poll(() => ag.firstSectionText()).not.toBe(section);
      await expect.poll(() => ArticleGeneratorPage.apiBalance(ag.page)).toBe(balance - 1);
    });

    test('TC-AG-099 Discard', T, async ({ article: ag }) => {
      // Discard: section kembali seperti semula, tidak ada versi baru.
      await ag.openTab('Version');
      const versions = await ag.versions.count();
      const section = await ag.firstSectionText();
      await ag.openEditWithAI();
      await ag.runAI('Rewrite');
      await ag.aiButton('Discard').click();
      await expect(ag.aiResultLabel).toBeHidden();
      expect(await ag.firstSectionText()).toBe(section);
      await ag.openTab('Version');
      await expect(ag.versions).toHaveCount(versions);
    });

    test('TC-AG-100 Try Again', T, async ({ article: ag }) => {
      // Try Again: hasil AI baru muncul, token -1 lagi untuk request tambahan.
      const before = await ArticleGeneratorPage.apiBalance(ag.page);
      test.skip(before < 2, 'Butuh minimal 2 token');
      await ag.openEditWithAI();
      await ag.runAI('Rewrite');
      const resultBox = ag.aiResultLabel.locator('xpath=..');
      const first = await resultBox.innerText();
      await ag.aiButton('Try Again').click();
      await expect.poll(() => resultBox.innerText(), { timeout: 120_000 }).not.toBe(first);
      await expect.poll(() => ArticleGeneratorPage.apiBalance(ag.page)).toBe(before - 2);
    });

    test('TC-AG-101 Edit with AI token tidak cukup', async ({ articleGen: ag }) => {
      // Saldo 0: request ditolak dengan pesan saldo tidak cukup, saldo tidak minus.
      const balance = await ArticleGeneratorPage.apiBalance(ag.page);
      test.skip(balance > 0, `Akun QA masih punya ${balance} token; butuh akun saldo 0`);
      test.skip(!(await ag.hasHistory()), 'History kosong: tidak ada artikel untuk dibuka');
      await ag.historyItems.first().click();
      await ag.waitArticle();
      await ag.openEditWithAI();
      await ag.aiButton('Rewrite').click();
      await expect(ag.page.getByText(rx('Insufficient tokens', 'not enough', 'tidak cukup')).first()).toBeVisible({ timeout: 30_000 });
      await expect(ag.aiResultLabel).toBeHidden();
      expect(await ArticleGeneratorPage.apiBalance(ag.page)).toBe(0);
    });

    test('TC-AG-102 Edit with AI gagal (koneksi putus)', T, async ({ article: ag }) => {
      // Pesan error muncul, section tidak berubah, token tidak terpotong.
      const balance = await ArticleGeneratorPage.apiBalance(ag.page);
      const section = await ag.firstSectionText();
      await ag.openEditWithAI();
      await ag.page.context().setOffline(true);
      await ag.aiButton('Rewrite').click();
      await expect(ag.page.getByText(rx('network', 'connection', 'offline', 'failed', 'error', 'gagal')).first()).toBeVisible({ timeout: 60_000 });
      await ag.page.context().setOffline(false);
      expect(await ag.firstSectionText()).toBe(section);
      expect(await ArticleGeneratorPage.apiBalance(ag.page)).toBe(balance);
    });
  });

  // ================================================================ I. Copy & Download
  test.describe('I. Copy & Download', () => {
    test('TC-AG-103 Copy & Download disabled sebelum ada artikel', async ({ articleGen: ag }) => {
      // Kedua tombol disabled. Setelah outline dibuat (artikel belum ada) tombol disembunyikan,
      // jadi syaratnya: tidak ada tombol Copy/Download yang bisa diklik.
      await expect(ag.copyButton).toBeDisabled();
      await expect(ag.downloadButton).toBeDisabled();
      await ag.createOutline(TOPIC);
      for (const button of [ag.copyButton, ag.downloadButton]) {
        await expect(button.filter({ visible: true }).and(ag.page.locator(':enabled'))).toHaveCount(0);
      }
    });

    test('TC-AG-104 Copy formatted text', T, async ({ article: ag }) => {
      // Isi versi aktif ter-copy dengan format heading/list dan muncul notifikasi berhasil.
      const h1 = (await ag.editorHeadings(1))[0];
      const clip = await ag.copyAs('Formatted text');
      await expect(ag.toast.filter({ hasText: rx('Copied', 'copied', 'disalin') }).first()).toBeVisible();
      expect(clip.text).toContain(h1);
      expect(clip.html).toMatch(/<h[12][\s>]/i);
    });

    test('TC-AG-105 Copy HTML', T, async ({ article: ag }) => {
      // Clipboard berisi HTML valid (h1, h2, p) dari versi aktif.
      const clip = await ag.copyAs('HTML');
      expect(clip.text).toMatch(/<h1[\s>]/i);
      expect(clip.text).toMatch(/<h2[\s>]/i);
      expect(clip.text).toMatch(/<p[\s>]/i);
    });

    test('TC-AG-106 Copy Markdown', T, async ({ article: ag }) => {
      // Clipboard berisi Markdown valid (#, ##) dari versi aktif.
      const h1 = (await ag.editorHeadings(1))[0];
      const clip = await ag.copyAs('Markdown');
      expect(clip.text).toMatch(/^# .+/m);
      expect(clip.text).toMatch(/^## .+/m);
      expect(clip.text).toContain(h1);
      expect(clip.text).not.toMatch(/<h[12][\s>]/i);
    });

    test('TC-AG-107 Download PDF', T, async ({ article: ag }) => {
      // File .pdf terunduh dan valid.
      const file = await ag.downloadAs('PDF');
      expect(file.name).toMatch(/\.pdf$/i);
      expect(file.body.subarray(0, 4).toString()).toBe('%PDF');
    });

    test('TC-AG-108 Download Word', T, async ({ article: ag }) => {
      // File .docx terunduh (arsip zip Office yang valid).
      const file = await ag.downloadAs('Word');
      expect(file.name).toMatch(/\.docx$/i);
      expect(file.body.subarray(0, 2).toString()).toBe('PK');
      expect(file.body.includes(Buffer.from('word/document.xml'))).toBe(true);
    });

    test('TC-AG-109 Download Markdown', T, async ({ article: ag }) => {
      // File .md terunduh dan isinya sesuai versi aktif.
      const h1 = (await ag.editorHeadings(1))[0];
      const file = await ag.downloadAs('Markdown');
      expect(file.name).toMatch(/\.md$/i);
      const text = file.body.toString('utf8');
      expect(text).toMatch(/^# /m);
      expect(text).toContain(h1);
    });

    test('TC-AG-110 Copy/Download mengikuti versi aktif', T, async ({ article: ag }) => {
      // Setelah Edit with AI + Apply (versi baru), Copy/Download berisi konten versi baru.
      const balance = await ArticleGeneratorPage.apiBalance(ag.page);
      test.skip(balance < 1, 'Saldo token 0');
      await ag.openEditWithAI();
      await ag.runAI('Shorten');
      await ag.aiButton('Apply').click();
      const section = await ag.firstSectionText();
      const sentence = section.split('\n').filter((l) => l.trim().length > 30)[0]?.trim().slice(0, 30) ?? section.slice(0, 30);
      const clip = await ag.copyAs('Markdown');
      expect(clip.text).toContain(sentence);
      const file = await ag.downloadAs('Markdown');
      expect(file.body.toString('utf8')).toContain(sentence);
    });
  });

  // ================================================================ J. Media Library
  test.describe('J. Media Library', () => {
    test('TC-AG-111 artikel tersimpan otomatis di Media Library', T, async ({ articleGen: ag, canGenerate }) => {
      // Artikel yang baru dibuat tampil di Media Library dengan judul yang sesuai.
      void canGenerate;
      const title = await ag.generateArticle(uniqueTopic(TOPIC));
      await ag.goto('/media-library');
      await expect(ag.page.getByText(title).first()).toBeVisible({ timeout: 30_000 });
    });

    test('TC-AG-112 pindah folder', TD, async ({ article: ag }) => {
      // Dialog "Move media to…" tampil, artikel pindah ke folder terpilih.
      await ag.mediaLibraryBadge.click();
      await expect(ag.moveDialog).toBeVisible();
      const folders = ag.moveDialog.getByRole('button').or(ag.moveDialog.getByRole('option')).or(ag.moveDialog.getByRole('radio'))
        .filter({ hasNotText: rx('Move here', 'Cancel', 'New folder', 'Close') });
      test.skip(!(await folders.count()), 'Belum ada folder di Media Library');
      const folder = (await folders.first().innerText()).split('\n')[0].trim();
      await folders.first().click();
      await ag.moveDialog.getByRole('button', { name: 'Move here' }).click();
      await expect(ag.moveDialog).toBeHidden();
      await expect(ag.mediaLibraryBadge).toContainText(folder);
    });

    test('TC-AG-113 buat folder baru', TD, async ({ article: ag }) => {
      // Folder baru dibuat dan artikel masuk ke folder tersebut.
      const name = `Artikel Skincare QA ${Date.now().toString(36)}`;
      await ag.mediaLibraryBadge.click();
      await ag.moveDialog.getByRole('button', { name: rx('New folder') }).click();
      await ag.page.getByRole('textbox', { name: rx('Folder name', 'Name', 'folder') }).filter({ visible: true }).last().fill(name);
      await ag.page.keyboard.press('Enter');
      await expect(ag.moveDialog.getByText(name)).toBeVisible();
      await ag.moveDialog.getByText(name).click();
      await ag.moveDialog.getByRole('button', { name: 'Move here' }).click();
      await expect(ag.mediaLibraryBadge).toContainText(name);
    });

    test('TC-AG-114 nama folder kosong', T, async ({ article: ag }) => {
      // Nama kosong/spasi: validasi nama wajib diisi, folder tidak dibuat.
      await ag.mediaLibraryBadge.click();
      const folders = await ag.moveDialog.innerText();
      await ag.moveDialog.getByRole('button', { name: rx('New folder') }).click();
      const input = ag.page.getByRole('textbox', { name: rx('Folder name', 'Name', 'folder') }).filter({ visible: true }).last();
      await input.fill('   ');
      const create = ag.page.getByRole('button', { name: rx('Create', 'Save', 'Add') }).filter({ visible: true }).last();
      if (await create.isEnabled()) {
        await create.click();
        await expect(ag.page.getByText(rx('required', 'wajib', 'cannot be empty', 'enter a name')).first()).toBeVisible();
      } else {
        await expect(create).toBeDisabled();
      }
      await ag.page.keyboard.press('Escape');
      expect((await ag.moveDialog.innerText().catch(() => folders)).length).toBeLessThanOrEqual(folders.length + 20);
    });

    test('TC-AG-115 cancel pindah folder', T, async ({ article: ag }) => {
      // Cancel: dialog tertutup, artikel tetap di folder semula.
      const before = await ag.mediaLibraryBadge.innerText();
      await ag.mediaLibraryBadge.click();
      await expect(ag.moveDialog).toBeVisible();
      await ag.moveDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(ag.moveDialog).toBeHidden();
      await expect(ag.mediaLibraryBadge).toHaveText(before);
    });
  });

  // ================================================================ K. SEO
  test.describe('K. SEO', () => {
    test('TC-AG-116 tab SEO sebelum ada artikel', async ({ articleGen: ag }) => {
      // Tampil "No article yet — Generate the article first…".
      const panel = await ag.openTab('SEO');
      await expect(panel.getByRole('heading', { name: 'No article yet' })).toBeVisible();
      await expect(panel.getByText(/Generate the article first/)).toBeVisible();
    });

    test('TC-AG-117 Primary Keyword diambil dari brief', TB(BUG.seoKeyword), async ({ articleGen: ag, canGenerate }) => {
      // Field Primary Keyword di tab SEO otomatis terisi sesuai brief.
      void canGenerate;
      await ag.createOutline({ topic: 'Rutinitas skincare sederhana', primaryKeyword: 'skincare minimalis' });
      await ag.generateArticle();
      await ag.openTab('SEO');
      await expect(ag.seoField('Primary Keyword')).toHaveValue('skincare minimalis');
    });

    test('TC-AG-118 SEO Title & counter', T, async ({ article: ag }) => {
      // SEO Title = H1 artikel, counter x/60 tampil; peringatan bila > 60.
      const h1 = (await ag.editorHeadings(1))[0];
      await ag.openTab('SEO');
      await expect(ag.seoField('SEO Title')).toHaveValue(h1);
      await expect(ag.seo.getByText(new RegExp(`^\\s*${h1.length}\\s*/\\s*60\\s*$`))).toBeVisible();
      await ag.seoField('SEO Title').fill('x'.repeat(65));
      await expect(ag.seo.getByText(/^\s*65\s*\/\s*60\s*$/)).toBeVisible();
      expect(await ag.isChecked(ag.checklist(/Title 30–60|Title 30-60/))).toBe(false);
    });

    test('TC-AG-119 edit SEO Title 30-60 karakter', T, async ({ article: ag }) => {
      // Judul tersimpan, checklist "Title 30–60" hijau, Search Result Preview ter-update.
      const title = 'Panduan Lengkap Merawat Tanaman Hias di Rumah'; // 45 karakter
      await ag.openTab('SEO');
      await ag.seoField('SEO Title').fill(title);
      await expect(ag.seo.getByText(/Search Result Preview/i).locator('xpath=..')).toContainText(title);
      await expect.poll(() => ag.isChecked(ag.checklist(/Title 30–60|Title 30-60/))).toBe(true);
    });

    test('TC-AG-120 Meta Description 120-160 karakter', T, async ({ article: ag }) => {
      // Counter x/160 ter-update, checklist "Meta 120–160" hijau, preview ter-update.
      const meta = 'Panduan praktis merawat tanaman hias di rumah: cara menyiram, memilih pot, pencahayaan yang tepat, dan pupuk agar tetap subur.';
      expect(meta.length).toBeGreaterThanOrEqual(120);
      await ag.openTab('SEO');
      await ag.seoField('Meta Description').fill(meta);
      await expect(ag.seo.getByText(new RegExp(`^\\s*${meta.length}\\s*/\\s*160\\s*$`))).toBeVisible();
      await expect(ag.seo.getByText(/Search Result Preview/i).locator('xpath=..')).toContainText(meta.slice(0, 50));
      await expect.poll(() => ag.isChecked(ag.checklist(/Meta 120–160|Meta 120-160/))).toBe(true);
    });

    test('TC-AG-121 Fill from opening paragraph', TB(BUG.fillMeta), async ({ article: ag }) => {
      // Meta Description terisi dari paragraf pembuka dan dipotong maksimal 160 karakter.
      const opening = (await ag.firstParagraph.innerText()).trim();
      await ag.openTab('SEO');
      await ag.seoField('Meta Description').fill('');
      await ag.seo.getByRole('button', { name: rx('Fill from opening paragraph') }).click();
      const value = await ag.seoField('Meta Description').inputValue();
      expect(opening.startsWith(value.replace(/[.…]+$/, '').trim().slice(0, 40))).toBe(true);
      expect(value.length).toBeLessThanOrEqual(160);
    });

    test('TC-AG-122 Meta Description lebih dari 160', T, async ({ article: ag }) => {
      // 200 karakter: counter menandai melebihi batas, checklist Meta tidak hijau.
      await ag.openTab('SEO');
      await ag.seoField('Meta Description').fill('m'.repeat(200));
      const value = await ag.seoField('Meta Description').inputValue();
      await expect(ag.seo.getByText(new RegExp(`^\\s*${value.length}\\s*/\\s*160\\s*$`))).toBeVisible();
      expect(await ag.isChecked(ag.checklist(/Meta 120–160|Meta 120-160/))).toBe(false);
    });

    test('TC-AG-123 Guidance checklist 8 item', T, async ({ article: ag }) => {
      // 8 checklist tampil dan skor "x of 8" sesuai jumlah item yang hijau.
      await ag.openTab('SEO');
      const items = [
        /focus keyword/i, /Title 30.60/, /Meta 120.160/, /keyword in H1|H1/i, /opening/i, /H2/, /heading order/i, /alt text/i,
      ];
      let passed = 0;
      for (const item of items) {
        const el = ag.checklist(item);
        await expect(el, `Checklist ${item} tidak tampil`).toBeVisible();
        if (await ag.isChecked(el)) passed++;
      }
      expect(await ag.seoScoreValue()).toBe(passed);
    });

    test('TC-AG-124 checklist keyword saat keyword kosong', TB(BUG.checklistNoKeyword), async ({ article: ag }) => {
      // Focus keyword kosong: checklist keyword in H1/opening/H2 tidak boleh hijau.
      await ag.openTab('SEO');
      await ag.seoField('Primary Keyword').fill('');
      for (const item of [/keyword in H1|in H1/i, /keyword in .*opening|opening paragraph/i, /keyword in .*H2|in H2/i]) {
        expect(await ag.isChecked(ag.checklist(item)), `Checklist ${item} hijau padahal keyword kosong`).toBe(false);
      }
    });

    test('TC-AG-125 Fill in Keyword menaikkan skor', T, async ({ article: ag }) => {
      // Keyword terisi dan skor Guidance naik (contoh 5 of 8 -> 6 of 8).
      const h1 = (await ag.editorHeadings(1))[0];
      const keyword = h1.split(/\s+/).slice(0, 2).join(' ');
      await ag.openTab('SEO');
      await ag.seoField('Primary Keyword').fill('');
      const before = await ag.seoScoreValue();
      const fillBtn = ag.seo.getByRole('button', { name: rx('Fill in Keyword') });
      if (await fillBtn.count()) await fillBtn.click();
      await ag.seoField('Primary Keyword').fill(keyword);
      await expect.poll(() => ag.seoScoreValue()).toBeGreaterThan(before);
    });

    test('TC-AG-126 Open SEO Suite', T, async ({ article: ag }) => {
      // Halaman SEO Suite terbuka (tab baru atau tab yang sama).
      await ag.openTab('SEO');
      const link = ag.seo.getByRole('link', { name: rx('Open SEO Suite') }).or(ag.seo.getByRole('button', { name: rx('Open SEO Suite') }));
      const popup = ag.page.context().waitForEvent('page', { timeout: 5_000 }).catch(() => null);
      await link.first().click();
      const target = (await popup) ?? ag.page;
      await expect(target).toHaveURL(/\/seo/, { timeout: 30_000 });
    });
  });

  // ================================================================ L. Version
  test.describe('L. Version', () => {
    /** Pastikan artikel punya minimal 2 versi (buat v-baru lewat Shorten + Apply kalau perlu, 1 token). */
    async function ensureTwoVersions(ag: ArticleGeneratorPage): Promise<void> {
      await ag.openTab('Version');
      if ((await ag.versions.count()) >= 2) return;
      test.skip((await ArticleGeneratorPage.apiBalance(ag.page)) < 1, 'Butuh 1 token untuk membuat versi kedua');
      await ag.openEditWithAI();
      await ag.runAI('Shorten');
      await ag.aiButton('Apply').click();
      await ag.openTab('Version');
      await expect.poll(() => ag.versions.count()).toBeGreaterThanOrEqual(2);
    }

    test('TC-AG-127 v1 dibuat otomatis', T, async ({ articleGen: ag, canGenerate }) => {
      // Artikel baru: v1 (Active) dengan label draft dari AI, waktu, dan word count.
      void canGenerate;
      await ag.generateArticle(uniqueTopic(TOPIC));
      const panel = await ag.openTab('Version');
      await expect(ag.versions).toHaveCount(1);
      await expect(ag.version(1)).toBeVisible();
      await expect(panel).toContainText('Active');
      await expect(panel).toContainText(/AI|draft/i);
      await expect(panel).toContainText(/\d+\s+words/);
      await expect(panel).toContainText(/\d{1,2}[.:]\d{2}/);
    });

    test('TC-AG-128 versi baru setelah Apply AI', T, async ({ article: ag }) => {
      // Shorten + Apply: muncul versi "AI Edit: Shorten" sebagai Active, badge editor ikut naik.
      const balance = await ArticleGeneratorPage.apiBalance(ag.page);
      test.skip(balance < 1, 'Saldo token 0');
      await ag.openTab('Version');
      const count = await ag.versions.count();
      await ag.openEditWithAI();
      await ag.runAI('Shorten');
      await ag.aiButton('Apply').click();
      const panel = await ag.openTab('Version');
      await expect(ag.versions).toHaveCount(count + 1);
      await expect(panel.getByText('AI Edit: Shorten').first()).toBeVisible();
      await expect(ag.versionBadge(count + 1)).toBeVisible();
    });

    test('TC-AG-129 preview versi lama (read-only)', T, async ({ article: ag }) => {
      // Klik v1: "Preview v1 … Read-only", tombol Back to Active Version & Restore This Version, konten tidak bisa diedit.
      await ensureTwoVersions(ag);
      await ag.version(1).click();
      await expect(ag.main.getByText(/Preview v1/)).toBeVisible();
      await expect(ag.main.getByText(/Read-only/i)).toBeVisible();
      await expect(ag.main.getByRole('button', { name: 'Back to Active Version' })).toBeVisible();
      await expect(ag.main.getByRole('button', { name: 'Restore This Version' })).toBeVisible();
      await expect(ag.main.locator('[contenteditable="true"]')).toHaveCount(0);
    });

    test('TC-AG-130 Back to Active Version', T, async ({ article: ag }) => {
      // Editor kembali ke versi aktif dan bisa diedit.
      await ensureTwoVersions(ag);
      await ag.version(1).click();
      await ag.main.getByRole('button', { name: 'Back to Active Version' }).click();
      await expect(ag.main.getByText(/Preview v1/)).toBeHidden();
      await expect(ag.editor).toBeVisible();
    });

    test('TC-AG-131 Restore versi', TB(BUG.restoreLabel), async ({ article: ag }) => {
      // Dialog "Restore this version?"; setelah Restore muncul versi "Restored from v1" (Active) berisi konten v1; v1 & v2 tetap ada.
      await ensureTwoVersions(ag);
      const count = await ag.versions.count();
      await ag.version(1).click();
      await ag.main.getByRole('button', { name: 'Restore This Version' }).click();
      const dialog = ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog')).filter({ hasText: 'Restore this version?' });
      await expect(dialog).toBeVisible();
      await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
      const panel = await ag.openTab('Version');
      await expect(ag.versions).toHaveCount(count + 1);
      await expect(ag.version(1)).toBeVisible();
      await expect(ag.version(2)).toBeVisible();
      await expect(panel.getByText('Restored from v1').first()).toBeVisible();
    });

    test('TC-AG-132 cancel restore', T, async ({ article: ag }) => {
      // Cancel: dialog tertutup, versi aktif tidak berubah, tidak ada versi baru.
      await ensureTwoVersions(ag);
      const count = await ag.versions.count();
      await ag.version(1).click();
      await ag.main.getByRole('button', { name: 'Restore This Version' }).click();
      const dialog = ag.page.getByRole('alertdialog').or(ag.page.getByRole('dialog')).filter({ hasText: 'Restore this version?' });
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(dialog).toBeHidden();
      await ag.openTab('Version');
      await expect(ag.versions).toHaveCount(count);
    });

    test('TC-AG-133 Save Version manual', TB(BUG.saveVersion), async ({ article: ag }) => {
      // Edit teks lalu Save Version: versi baru muncul dengan waktu saat ini.
      await ag.openTab('Version');
      const count = await ag.versions.count();
      await ag.firstParagraph.click();
      await ag.page.keyboard.press('End');
      await ag.page.keyboard.type(` simpan versi ${Date.now().toString(36)}`);
      await ag.tabPanel('Version').getByRole('button', { name: 'Save Version' }).click();
      await expect(ag.versions).toHaveCount(count + 1);
    });

    test('TC-AG-134 Save Version tanpa perubahan', T, async ({ article: ag }) => {
      // Klik Save Version 2x tanpa edit: tidak membuat versi duplikat atau muncul info "No changes".
      const panel = await ag.openTab('Version');
      const save = panel.getByRole('button', { name: 'Save Version' });
      await save.click();
      await ag.page.waitForTimeout(1_500);
      const after1 = await ag.versions.count();
      await save.click();
      await ag.page.waitForTimeout(1_500);
      const noChanges = await ag.page.getByText(rx('No changes', 'nothing to save', 'tidak ada perubahan')).count();
      expect(noChanges > 0 || (await ag.versions.count()) === after1, 'Save Version tanpa perubahan membuat versi duplikat').toBe(true);
    });
  });

  // ================================================================ M. History
  test.describe('M. History', () => {
    test('TC-AG-135 History empty state', async ({ articleGen: ag }) => {
      // Akun yang belum pernah generate: "No history yet. Articles that finish generating will appear here."
      test.skip(await ag.hasHistory(), 'Akun QA sudah punya artikel di History; butuh akun yang belum pernah generate');
      const panel = ag.tabPanel('History');
      await expect(panel.getByRole('heading', { name: 'No history yet' })).toBeVisible();
      await expect(panel.getByText('Articles that finish generating will appear here.')).toBeVisible();
    });

    test('TC-AG-136 artikel tercatat di History', T, async ({ articleGen: ag, canGenerate }) => {
      // Artikel tampil dengan judul, word count, dan tanggal.
      void canGenerate;
      const title = await ag.generateArticle(uniqueTopic(TOPIC));
      await ag.openTab('History');
      const item = ag.historyItems.filter({ hasText: title }).first();
      await expect(item).toBeVisible({ timeout: 30_000 });
      await expect(item).toContainText(/\d+\s+words/);
      await expect(item).toContainText(/\d{1,2}\s+\w{3}|\d{4}|ago|today|yesterday/i);
    });

    test('TC-AG-137 buka artikel dari History', async ({ articleGen: ag }) => {
      // Artikel terbuka di editor dengan versi terakhir.
      test.skip(!(await ag.hasHistory()), 'History kosong: generate artikel dulu (npm run test:staging:e2e:tokens)');
      const label = (await ag.historyItems.first().innerText()).split('\n')[0].trim();
      await ag.historyItems.first().click();
      await ag.waitArticle();
      expect((await ag.editorHeadings(1)).join(' ')).toContain(label.slice(0, 20));
      await ag.openTab('Version');
      await expect(ag.tabPanel('Version')).toContainText('Active');
    });

    test('TC-AG-138 data History antar user terpisah', async ({ articleGen: ag, userB }) => {
      // Artikel akun A tidak tampil di History akun B, dan akses langsung ke URL artikel A ditolak.
      test.skip(!(await ag.hasHistory()), 'Akun A belum punya artikel di History');
      const titleA = (await ag.historyItems.first().innerText()).split('\n')[0].trim();
      await ag.historyItems.first().click();
      await ag.waitArticle();
      const urlA = ag.page.url();
      const b = await new ArticleGeneratorPage(userB).open();
      await b.openTab('History');
      await expect(b.tabPanel('History').getByText(titleA)).toHaveCount(0);
      // URL artikel punya ID sendiri? Coba buka langsung dengan akun B.
      if (!/\/article-generator\/?$/.test(urlA)) {
        await userB.goto(urlA);
        await userB.waitForTimeout(5_000);
        await expect(userB.getByText(titleA)).toHaveCount(0);
      }
    });
  });
});
