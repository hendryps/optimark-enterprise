/**
 * Page object Article Generator (/article-generator): Brief -> Outline -> Article, panel kanan
 * Settings / SEO / Version / History, editor artikel, Copy / Download, dan Edit with AI.
 *
 * Locator Brief, Outline, tab kosong, dan state error diverifikasi langsung di staging (23-11-2026).
 * Locator editor/SEO/Version/Copy/Download BELUM bisa diverifikasi karena akun QA bersaldo 0 dan belum
 * pernah membuat artikel; namanya diambil dari Google Sheet dan ditulis longgar (beberapa kemungkinan
 * nama) supaya mudah disesuaikan di SATU tempat ini kalau ternyata berbeda.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { env } from '../config/env';
import { firstInt, rx, rxExact } from '../utils/text';
import { BasePage } from './base-page';

/** Endpoint API yang dipakai halaman ini (untuk mock error dan menghitung request). */
export const AG_API = {
  outline: '**/api/optimark-ai/article/outline',
  generate: '**/api/optimark-ai/article/generate',
};

/** Grup (accordion <details>) di tab Settings, sesuai urutan di layar. */
export const BRIEF_GROUPS = [
  'Primary Keyword', 'Supporting Keywords', 'Target Audience', 'Language', 'Tone', 'Article Length', 'Brand Kit',
] as const;
export type BriefGroup = (typeof BRIEF_GROUPS)[number];

export const TONES = ['Professional', 'Casual', 'Persuasive', 'Educational'] as const;
export const LENGTHS = ['Short', 'Medium', 'Long', 'Custom'] as const;

/** Isi Brief yang bisa diisi sekaligus lewat `fillBrief()`. */
export interface Brief {
  topic: string;
  primaryKeyword?: string;
  supportingKeywords?: string;
  targetAudience?: string;
  language?: 'Indonesian' | 'English';
  tone?: (typeof TONES)[number];
  length?: (typeof LENGTHS)[number];
  wordCount?: number;
  brandKit?: boolean;
}

/** Judul unik untuk data uji, supaya mudah dikenali (dan dibersihkan) di History/Media Library. */
export const uniqueTopic = (base = 'QA AG'): string => `${base} ${Date.now().toString(36)}`;

export class ArticleGeneratorPage extends BasePage {
  static readonly PATH = '/article-generator';

  /**
   * Buka halaman dan tunggu kolom Article Topic tampil. Staging kadang macet di layar "Loading...",
   * jadi halaman dimuat ulang sekali sebelum dianggap gagal.
   */
  async open(): Promise<this> {
    await this.goto(ArticleGeneratorPage.PATH);
    try {
      await this.topic.waitFor({ timeout: 30_000 });
    } catch {
      await this.page.reload();
    }
    await expect(this.topic).toBeVisible({ timeout: 30_000 });
    return this;
  }

  /** Area konten utama halaman (semua locator di bawah dicari di dalam area ini). */
  get main(): Locator {
    return this.page.getByRole('main');
  }

  // ================================================================ header
  /** Breadcrumb (jejak navigasi) di atas halaman. */
  get breadcrumb(): Locator {
    return this.page.getByRole('navigation', { name: 'Breadcrumb' });
  }

  /** Tombol saldo token di header (aria-label 'Token balance'). */
  get headerBalance(): Locator {
    return this.main.getByRole('button', { name: 'Token balance' });
  }

  /** Saldo token yang tampil di header. */
  async balance(): Promise<number> {
    await expect(this.headerBalance).toHaveText(/\d/);
    return firstInt(await this.headerBalance.innerText());
  }

  /** Saldo token langsung dari API (sumber kebenaran untuk membandingkan tampilan). */
  static async apiBalance(page: Page): Promise<number> {
    const res = await page.request.get(`${env.baseUrl}/api/billing/subscription`);
    expect(res.ok(), `GET /api/billing/subscription gagal: ${res.status()}`).toBeTruthy();
    const body = (await res.json()) as { content: { token_balance: number } };
    return body.content.token_balance;
  }

  /** Ringkasan Brand Hub akun (nama brand + status guardrails), untuk test Brand Kit. */
  static async brandHub(page: Page): Promise<{ name: string; guardrails: string; profile: string }> {
    const res = await page.request.get(`${env.baseUrl}/api/brand-hub`);
    expect(res.ok(), `GET /api/brand-hub gagal: ${res.status()}`).toBeTruthy();
    const body = (await res.json()) as {
      content: { sections: Record<string, { status: string }>; profile?: { name?: string } };
    };
    return {
      name: (body.content.profile?.name ?? '').trim(),
      guardrails: body.content.sections.guardrails?.status ?? 'empty',
      profile: body.content.sections.profile?.status ?? 'empty',
    };
  }

  /** Link "Upgrade" / "Top up" yang muncul saat saldo token tidak cukup. */
  get upgradeLink(): Locator {
    return this.main.getByRole('link', { name: rx('Upgrade', 'Top up') });
  }

  // ================================================================ stepper
  /** Tombol step: 'Brief' / 'Outline' / 'Article' (angka di depannya berganti ikon centang setelah selesai). */
  step(name: 'Brief' | 'Outline' | 'Article'): Locator {
    return this.main.getByRole('button', { name: new RegExp(`^\\s*(\\d\\s*)?${name}\\s*$`, 'i') });
  }

  // ================================================================ panel kanan
  /** Tombol tab kanan: Settings / SEO / Version / History. */
  tab(name: 'Settings' | 'SEO' | 'Version' | 'History'): Locator {
    return this.page.getByRole('tablist', { name: 'Article brief panel' }).getByRole('tab', { name, exact: true });
  }

  /** Isi panel tab kanan (Settings / SEO / Version / History). Belum mengklik tab-nya. */
  tabPanel(name: 'Settings' | 'SEO' | 'Version' | 'History'): Locator {
    return this.page.getByRole('tabpanel', { name });
  }

  /** Klik tab kanan, pastikan tab itu aktif, lalu kembalikan isi panelnya. */
  async openTab(name: 'Settings' | 'SEO' | 'Version' | 'History'): Promise<Locator> {
    await this.tab(name).click();
    await expect(this.tab(name)).toHaveAttribute('aria-selected', 'true');
    return this.tabPanel(name);
  }

  // ================================================================ Brief (tab Settings)
  /** Isi tab Settings (tempat form Brief). */
  get settings(): Locator {
    return this.tabPanel('Settings');
  }

  /** Kotak isian "Article Topic" (wajib diisi) di Brief. */
  get topic(): Locator {
    return this.page.getByRole('textbox', { name: 'Article Topic *' });
  }

  /** Penghitung karakter topic, mis. '25/300'. */
  get topicCounter(): Locator {
    return this.settings.getByText(/^\d+\/300$/);
  }

  /** Teks bantuan "Minimum 5 characters." di bawah kotak topik. */
  get topicHelper(): Locator {
    return this.settings.getByText('Minimum 5 characters.');
  }

  /** Tombol "Create Outline": membuat kerangka artikel dari Brief. */
  get createOutlineButton(): Locator {
    return this.main.getByRole('button', { name: 'Create Outline', exact: true });
  }

  /** Tombol "Reset Brief": mengosongkan semua isian Brief. */
  get resetBriefButton(): Locator {
    return this.main.getByRole('button', { name: 'Reset Brief', exact: true });
  }

  /** Label "Free outline" (membuat outline tidak memakai token). */
  get freeOutlineLabel(): Locator {
    return this.main.getByText('Free outline', { exact: true });
  }

  /** Satu grup accordion di Brief (elemen <details>). */
  group(name: BriefGroup): Locator {
    return this.settings.locator('details').filter({ has: this.page.locator('summary', { hasText: name }) });
  }

  /** Badge ringkasan di judul grup saat tertutup, mis. 'Empty', 'Casual', 'Medium - 900 words', 'Inactive'. */
  summary(name: BriefGroup): Locator {
    return this.group(name).locator('summary');
  }

  /** Buka grup accordion (klik hanya kalau masih tertutup, karena klik = toggle). */
  async expand(name: BriefGroup): Promise<Locator> {
    const group = this.group(name);
    if ((await group.getAttribute('open')) === null) await group.locator('summary').click();
    await expect(group).toHaveAttribute('open', '');
    return group;
  }

  /** Kotak isian di dalam bagian Brief yang bisa dibuka-tutup (bagiannya dibuka dulu otomatis). */
  async field(name: 'Primary Keyword' | 'Supporting Keywords' | 'Target Audience'): Promise<Locator> {
    return (await this.expand(name)).getByRole('textbox');
  }

  /** Pilihan radio di grup Language / Tone / Article Length (grupnya dibuka dulu otomatis). */
  async radio(groupName: 'Language' | 'Tone' | 'Article Length', option: string): Promise<Locator> {
    return (await this.expand(groupName)).getByRole('radio', { name: option, exact: true });
  }

  /** Pilih opsi radio (input radio disembunyikan, jadi klik dipaksa). */
  async choose(groupName: 'Language' | 'Tone' | 'Article Length', option: string): Promise<void> {
    const radio = await this.radio(groupName, option);
    await radio.check({ force: true });
    await expect(radio).toBeChecked();
  }

  /** Teks keterangan panjang artikel, mis. 'About 900 words, ±5 min read.' */
  get lengthHint(): Locator {
    return this.group('Article Length').getByText(/^About .* words/);
  }

  /** Kolom angka Word Count (muncul saat Article Length = Custom). */
  get wordCountInput(): Locator {
    return this.page.getByRole('spinbutton', { name: 'Word Count' });
  }

  /** Pilih panjang artikel "Custom" lalu isi jumlah katanya. */
  async setCustomWords(value: string): Promise<void> {
    await this.choose('Article Length', 'Custom');
    await this.wordCountInput.fill(value);
    await this.wordCountInput.blur();
  }

  /** Saklar "Use Brand Kit" (memakai data Brand Hub saat menulis artikel). */
  get brandKitSwitch(): Locator {
    return this.page.getByRole('switch', { name: /Use Brand Kit/ });
  }

  /** Nyalakan (true) atau matikan (false) saklar Brand Kit; tidak diklik kalau sudah sesuai. */
  async setBrandKit(on: boolean): Promise<void> {
    await this.expand('Brand Kit');
    if ((await this.brandKitSwitch.isChecked()) !== on) await this.brandKitSwitch.click({ force: true });
    if (on) await expect(this.brandKitSwitch).toBeChecked();
    else await expect(this.brandKitSwitch).not.toBeChecked();
  }

  /** Isi Brief sekaligus. Field yang tidak diberikan dibiarkan default. */
  async fillBrief(brief: Brief): Promise<void> {
    await this.topic.fill(brief.topic);
    if (brief.primaryKeyword !== undefined) await (await this.field('Primary Keyword')).fill(brief.primaryKeyword);
    if (brief.supportingKeywords !== undefined) await (await this.field('Supporting Keywords')).fill(brief.supportingKeywords);
    if (brief.targetAudience !== undefined) await (await this.field('Target Audience')).fill(brief.targetAudience);
    if (brief.language) await this.choose('Language', brief.language);
    if (brief.tone) await this.choose('Tone', brief.tone);
    if (brief.wordCount !== undefined) await this.setCustomWords(String(brief.wordCount));
    else if (brief.length) await this.choose('Article Length', brief.length);
    if (brief.brandKit !== undefined) await this.setBrandKit(brief.brandKit);
  }

  // ================================================================ Outline
  /** Teks "No outline yet" (Outline masih kosong). */
  get emptyOutline(): Locator {
    return this.main.getByText('No outline yet', { exact: true });
  }

  /** Teks loading saat AI menyusun outline. */
  get outlineLoading(): Locator {
    return this.main.getByText('AI is composing the outline...');
  }

  /** Kotak judul artikel di langkah Outline. */
  get articleTitle(): Locator {
    return this.page.getByRole('textbox', { name: 'Article title' });
  }

  /** Semua kotak judul section di Outline. */
  get sectionTitles(): Locator {
    return this.page.getByRole('textbox', { name: /^Section \d+ title$/ });
  }

  /** Kotak judul section ke-`index` (mulai dari 1). */
  sectionTitle(index: number): Locator {
    return this.page.getByRole('textbox', { name: `Section ${index} title`, exact: true });
  }

  /** Kartu section ke-`index` (mulai 1). */
  section(index: number): Locator {
    return this.main.getByRole('listitem').filter({ has: this.sectionTitle(index) });
  }

  /** Semua poin di section ke-`sectionIndex`. */
  points(sectionIndex: number): Locator {
    return this.page.getByRole('textbox', { name: new RegExp(`^Point \\d+ of section ${sectionIndex}$`) });
  }

  /** Satu poin: poin ke-`pointIndex` di section ke-`sectionIndex` (keduanya mulai dari 1). */
  point(sectionIndex: number, pointIndex: number): Locator {
    return this.page.getByRole('textbox', { name: `Point ${pointIndex} of section ${sectionIndex}`, exact: true });
  }

  /** Tombol aksi di sebuah section: tambah poin, geser naik/turun, atau hapus. */
  sectionButton(index: number, name: 'Add Point' | 'Move up' | 'Move down' | 'Delete section' | 'Delete point'): Locator {
    return this.section(index).getByRole('button', { name, exact: true });
  }

  /** Pegangan untuk drag-and-drop section ke-`index`. */
  dragHandle(index: number): Locator {
    return this.main.getByRole('button', { name: `Drag section ${index}`, exact: true });
  }

  /** Tombol "Add Section": menambah section baru di Outline. */
  get addSectionButton(): Locator {
    return this.main.getByRole('button', { name: 'Add Section', exact: true });
  }

  /** Tombol "Regenerate Outline": membuat ulang kerangka artikel. */
  get regenerateButton(): Locator {
    return this.main.getByRole('button', { name: 'Regenerate Outline', exact: true });
  }

  /** Tombol generate artikel berlabel biaya, mis. '5 / Article'. */
  get generateArticleButton(): Locator {
    return this.main.getByRole('button', { name: /^\s*\d+\s*\/\s*Article\s*$/ });
  }

  /** Footer outline, mis. '4 sections · about 900 words · 5 tokens'. */
  get outlineFooter(): Locator {
    return this.main.getByText(/\d+ sections? · about/);
  }

  /** Jumlah section di Outline (dibaca dari teks di bagian bawah Outline). */
  async sectionCount(): Promise<number> {
    return firstInt(await this.outlineFooter.innerText());
  }

  /** Tunggu outline selesai dibuat (AI bisa butuh beberapa puluh detik). */
  async waitOutline(): Promise<void> {
    await expect(this.sectionTitle(1)).toBeVisible({ timeout: env.generateTimeoutMs });
    await expect(this.articleTitle).not.toHaveValue('');
  }

  /**
   * Isi Brief lalu Create Outline dan tunggu sampai outline tampil (gratis, tidak memakai token).
   *
   * Di staging, job outline kadang tidak pernah selesai di UI walaupun request diterima (201).
   * Kalau outline belum tampil setelah 90 detik, halaman dimuat ulang dan Create Outline diklik
   * sekali lagi. Percobaan ulang ini dicatat sebagai anotasi 'peringatan' di laporan.
   */
  async createOutline(brief: Brief | string = 'Tips merawat tanaman hias di rumah'): Promise<void> {
    const data = typeof brief === 'string' ? { topic: brief } : brief;
    await this.fillBrief(data);
    await this.createOutlineButton.click();
    try {
      await this.sectionTitle(1).waitFor({ timeout: 90_000 });
    } catch {
      test.info().annotations.push({
        type: 'peringatan',
        description: 'Outline tidak muncul dalam 90 detik (job outline macet di staging); halaman dimuat ulang dan Create Outline diulang.',
      });
      await this.page.reload();
      await expect(this.topic).toBeVisible({ timeout: 30_000 });
      if ((await this.topic.inputValue()) !== data.topic) await this.fillBrief(data);
      if (!(await this.sectionTitle(1).count())) await this.createOutlineButton.click();
    }
    await this.waitOutline();
  }

  /** Judul semua section, berurutan. */
  async sectionTitleValues(): Promise<string[]> {
    const boxes = this.sectionTitles;
    const out: string[] = [];
    for (let i = 0; i < (await boxes.count()); i++) out.push(await boxes.nth(i).inputValue());
    return out;
  }

  /** Seluruh isi outline (judul, section, point) sebagai satu teks; dipakai untuk mendeteksi perubahan. */
  async outlineText(): Promise<string> {
    const boxes = this.main.getByRole('textbox', { name: /^(Article title|Section \d+ title|Point \d+ of section \d+)$/ });
    const values: string[] = [];
    for (let i = 0; i < (await boxes.count()); i++) values.push(await boxes.nth(i).inputValue());
    return values.join('\n');
  }

  /**
   * Geser section `from` ke posisi `to`. Outline memakai drag & drop HTML5; `dragTo` gagal kalau kartu
   * sumber dan tujuan tidak muat dalam satu layar (viewport 1280x720), jadi event drag dikirim langsung
   * dengan satu DataTransfer yang sama (dragstart -> dragenter/over/drop di tujuan -> dragend).
   */
  async dragSection(from: number, to: number): Promise<void> {
    const handle = this.dragHandle(from);
    const target = this.section(to);
    const dataTransfer = await this.page.evaluateHandle(() => new DataTransfer());
    await handle.dispatchEvent('dragstart', { dataTransfer });
    for (const type of ['dragenter', 'dragover', 'drop']) await target.dispatchEvent(type, { dataTransfer });
    await handle.dispatchEvent('dragend', { dataTransfer });
  }

  // ================================================================ Article (hasil generate)
  /** Teks "AI is writing the article" (artikel sedang ditulis AI). */
  get articleLoading(): Locator {
    return this.main.getByText(rx('AI is writing the article'));
  }

  /** Pesan gagal membuat artikel (mis. saldo tidak cukup). */
  get articleError(): Locator {
    return this.main.getByText('Failed to create the article', { exact: true });
  }

  /** Tombol "Try Again" yang muncul kalau proses AI gagal. */
  get tryAgainButton(): Locator {
    return this.main.getByRole('button', { name: 'Try Again', exact: true });
  }

  /** Toast (role=status) di pojok layar. */
  get toast(): Locator {
    return this.page.getByRole('status');
  }

  /** Area editor artikel (contenteditable). */
  get editor(): Locator {
    return this.main.locator('[contenteditable="true"]').first();
  }

  /** Blok paragraf pertama di editor. */
  get firstParagraph(): Locator {
    return this.editor.locator('p').filter({ hasText: /\S/ }).first();
  }

  /** Footer editor: jumlah kata, estimasi baca, dan waktu 'Saved'. */
  get wordCountLabel(): Locator {
    return this.main.getByText(/^\s*[\d.,]+\s+words?\s*$/i).first();
  }

  /** Label "Saved" di editor (tanda artikel sudah tersimpan otomatis). */
  get savedLabel(): Locator {
    return this.main.getByText(/Saved/).first();
  }

  /** Jumlah kata artikel di editor (dibaca dari label penghitung kata). */
  async editorWordCount(): Promise<number> {
    await expect(this.wordCountLabel).toBeVisible();
    return firstInt(await this.wordCountLabel.innerText());
  }

  /** Badge di atas editor: 'Media Library', 'Draft', 'v1'. */
  get mediaLibraryBadge(): Locator {
    return this.main.getByRole('button', { name: /Media Library/ });
  }

  /** Label versi artikel, mis. "v2". Tanpa `n` = label versi mana pun. */
  versionBadge(n?: number): Locator {
    return this.main.getByText(n ? rxExact(`v${n}`) : /^\s*v\d+\s*$/).first();
  }

  /** Daftar teks judul (H1/H2/H3) di dalam editor artikel. */
  async editorHeadings(level: 1 | 2 | 3): Promise<string[]> {
    return (await this.editor.locator(`h${level}`).allInnerTexts()).map((t) => t.trim());
  }

  /** Tunggu artikel selesai ditulis dan terbuka di editor. */
  async waitArticle(): Promise<void> {
    await expect(this.editor).toBeVisible({ timeout: env.generateTimeoutMs });
    await expect(this.editor.locator('h1, h2').first()).toBeVisible({ timeout: env.generateTimeoutMs });
  }

  /**
   * Generate artikel dari outline yang sedang tampil (memakai token). Kalau outline belum ada,
   * Brief diisi lebih dulu. Mengembalikan judul outline (dipakai sebagai H1).
   */
  async generateArticle(brief?: Brief | string): Promise<string> {
    if (!(await this.sectionTitle(1).count())) await this.createOutline(brief ?? uniqueTopic('Tips merawat tanaman hias'));
    const title = await this.articleTitle.inputValue();
    await this.generateArticleButton.click();
    await this.waitArticle();
    return title;
  }

  /**
   * Buka artikel terakhir dari tab History; kalau History masih kosong, generate artikel baru.
   * Dipakai test editor supaya tidak setiap test menghabiskan 5 token.
   */
  async openOrGenerateArticle(): Promise<void> {
    if (await this.hasHistory()) {
      await this.historyItems.first().click();
      await this.waitArticle();
    } else {
      await this.openTab('Settings');
      await this.generateArticle();
    }
  }

  /** Buka tab History dan cek apakah sudah ada artikel di sana. */
  async hasHistory(): Promise<boolean> {
    const panel = await this.openTab('History');
    // Tunggu salah satu: empty state atau daftar artikel termuat.
    await expect(panel.getByText('No history yet').or(this.historyItems.first())).toBeVisible({ timeout: 15_000 });
    return (await this.historyItems.count()) > 0;
  }

  // ================================================================ blok editor (handle & menu)
  /** Arahkan mouse ke sebuah blok supaya handle-nya muncul, lalu klik handle tersebut. */
  async openBlockMenu(block: Locator): Promise<void> {
    await block.hover();
    const handle = this.main.getByRole('button', { name: rx('Drag to move', 'Block menu', 'Open block menu', 'Drag handle', 'Block options') });
    await handle.filter({ visible: true }).first().click();
  }

  /** Item menu (menuitem / option / button) berdasarkan nama. */
  menuItem(...names: string[]): Locator {
    const name = rx(...names);
    return this.page
      .getByRole('menuitem', { name })
      .or(this.page.getByRole('menuitemradio', { name }))
      .or(this.page.getByRole('option', { name }))
      .filter({ visible: true })
      .first();
  }

  /** Tombol "Add block" di editor (menambah blok teks baru). */
  get addBlockButton(): Locator {
    return this.main.getByRole('button', { name: rx('Add block below', 'Add block') }).filter({ visible: true }).first();
  }

  // ================================================================ Edit with AI
  /** Label "AI result - not applied yet" (hasil AI belum diterapkan ke artikel). */
  get aiResultLabel(): Locator {
    return this.page.getByText(rx('AI result · not applied yet', 'not applied yet'));
  }

  /** Tombol di menu AI editor: Rewrite, Shorten, Expand, dll. (hanya yang sedang tampil). */
  aiButton(name: 'Rewrite' | 'Shorten' | 'Expand' | 'Simplify' | 'Change Tone' | 'Discard' | 'Try Again' | 'Apply'): Locator {
    return this.page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
  }

  /** Buka popover 'Edit Section with AI' dari heading H2 pertama. */
  async openEditWithAI(): Promise<void> {
    await this.openBlockMenu(this.editor.locator('h2').first());
    await this.menuItem('Edit Section with AI', 'Edit with AI').click();
    await expect(this.aiButton('Rewrite')).toBeVisible();
  }

  /** Jalankan satu aksi AI lalu tunggu hasilnya (belum di-Apply). */
  async runAI(action: 'Rewrite' | 'Shorten' | 'Expand' | 'Simplify'): Promise<void> {
    await this.aiButton(action).click();
    await expect(this.aiResultLabel).toBeVisible({ timeout: env.generateTimeoutMs });
  }

  /** Teks section H2 pertama sampai sebelum H2 berikutnya. */
  async firstSectionText(): Promise<string> {
    return this.editor.evaluate((root) => {
      const h2s = Array.from(root.querySelectorAll('h2'));
      if (!h2s.length) return '';
      const parts: string[] = [];
      let el: Element | null = h2s[0];
      while (el && (el === h2s[0] || el.tagName !== 'H2')) {
        parts.push((el as HTMLElement).innerText);
        el = el.nextElementSibling;
      }
      return parts.join('\n');
    });
  }

  // ================================================================ Copy & Download
  /** Tombol "Copy" artikel. */
  get copyButton(): Locator {
    return this.main.getByRole('button', { name: 'Copy', exact: true });
  }

  /** Tombol "Download" artikel. */
  get downloadButton(): Locator {
    return this.main.getByRole('button', { name: 'Download', exact: true });
  }

  /** Copy artikel dalam format tertentu lalu kembalikan isi clipboard (plain text + html bila ada). */
  async copyAs(format: 'Formatted text' | 'HTML' | 'Markdown'): Promise<{ text: string; html: string }> {
    await this.page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: env.baseUrl });
    await this.copyButton.click();
    await this.menuItem(format).click();
    await this.page.waitForTimeout(500);
    return this.page.evaluate(async () => {
      let html = '';
      try {
        for (const item of await navigator.clipboard.read()) {
          if (item.types.includes('text/html')) html = await (await item.getType('text/html')).text();
        }
      } catch {
        // sebagian browser hanya mengizinkan readText
      }
      return { text: await navigator.clipboard.readText(), html };
    });
  }

  /** Download artikel dan kembalikan nama file + isinya. */
  async downloadAs(format: 'PDF' | 'Word' | 'Markdown'): Promise<{ name: string; body: Buffer }> {
    await this.downloadButton.click();
    const [download] = await Promise.all([this.page.waitForEvent('download'), this.menuItem(format).click()]);
    const path = await download.path();
    const fs = await import('node:fs');
    return { name: download.suggestedFilename(), body: fs.readFileSync(path) };
  }

  // ================================================================ Media Library (badge)
  /** Dialog "Move media to..." (memindahkan file ke folder Media Library). */
  get moveDialog(): Locator {
    return this.page.getByRole('dialog').filter({ hasText: /Move media to/ });
  }

  // ================================================================ tab SEO
  /** Isi tab SEO. */
  get seo(): Locator {
    return this.tabPanel('SEO');
  }

  /** Kotak isian di tab SEO (Primary Keyword / SEO Title / Meta Description). */
  seoField(name: 'Primary Keyword' | 'SEO Title' | 'Meta Description'): Locator {
    return this.seo.getByRole('textbox', { name: rx(name) }).first();
  }

  /** Teks skor SEO, mis. "6 of 8". */
  get seoScore(): Locator {
    return this.seo.getByText(/\d+ of 8/).first();
  }

  /** Skor SEO sebagai angka (mis. 6 dari teks "6 of 8"). */
  async seoScoreValue(): Promise<number> {
    return firstInt(await this.seoScore.innerText());
  }

  /** Item checklist Guidance berdasarkan teksnya (mis. 'Title 30–60'). */
  checklist(text: string | RegExp): Locator {
    return this.seo.getByText(text).first();
  }

  /** Apakah item checklist tercentang (hijau)? Dicek dari ikon/class/aria pada baris item. */
  async isChecked(item: Locator): Promise<boolean> {
    return item.evaluate((el) => {
      const row = el.closest('li') ?? el.parentElement ?? el;
      const html = row.outerHTML;
      return (
        row.getAttribute('aria-checked') === 'true' ||
        row.getAttribute('data-state') === 'checked' ||
        /text-(success|green)|bg-(success|green)|check-circle|data-passed="true"|data-status="pass/i.test(html)
      );
    });
  }

  // ================================================================ tab Version
  /** Semua baris versi artikel di tab Version. */
  get versions(): Locator {
    return this.tabPanel('Version').getByRole('button', { name: /^\s*v\d+/ }).or(this.tabPanel('Version').getByRole('listitem'));
  }

  /** Baris versi ke-`n` di tab Version. */
  version(n: number): Locator {
    return this.tabPanel('Version').getByText(new RegExp(`^\\s*v${n}\\b`)).first();
  }

  // ================================================================ tab History
  /** Semua baris riwayat di tab History. */
  get historyItems(): Locator {
    const panel = this.tabPanel('History');
    return panel.getByRole('button').or(panel.getByRole('listitem')).or(panel.getByRole('link')).filter({ hasText: /\S/ });
  }

  // ================================================================ AI Queue
  /** Tombol untuk membuka antrian proses AI (AI Queue). */
  get queueButton(): Locator {
    return this.page.getByRole('button', { name: /queue/i }).filter({ visible: true }).first();
  }

  /** Panel "AI Queue" (antrian proses AI). */
  get queuePanel(): Locator {
    return this.page.getByRole('dialog', { name: /AI Queue/i }).or(this.page.getByText('AI Queue', { exact: true }));
  }
}
