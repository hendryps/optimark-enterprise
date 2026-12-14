/**
 * Page object Builder website (/my-website/builder/:id).
 *
 * Susunan layar (dipelajari dari staging):
 *   Header : kembali, pemilih halaman "Home (index.html)", Desktop/Tablet/Mobile, status Draft/Published,
 *            Preview, Publish  (setelah publish: View live site, Unpublish, Publish changes)
 *   Kiri   : Studio Tools -> Add Elements, Layer Tree, Pages, Design Tokens, Asset Library, Submissions, AI Assistant
 *   Tengah : Component Library (cari blok) + canvas; toolbar Undo, Redo, Zoom out, Reset zoom (100%), Zoom in, "Autosaved"
 *   Kanan  : properti komponen terpilih -> Layout (stack/grid/split), Add To Component (Text/Button/Image),
 *            Typography; mode Mobile menambah "Mobile Overrides" (Auto/Stack/Grid/Split, Pad X/Y)
 */
import { expect, type Locator } from '@playwright/test';
import { escapeRegex } from '../utils/text';
import { BasePage } from './base-page';

/** Studio Tools sesuai urutan di layar. */
export const STUDIO_TOOLS = [
  'Add Elements', 'Layer Tree', 'Pages', 'Design Tokens', 'Asset Library', 'Submissions', 'AI Assistant',
] as const;
export type StudioTool = (typeof STUDIO_TOOLS)[number];

/** Blok di Component Library sesuai urutan di layar. */
export const LIBRARY_BLOCKS = [
  'Hero Banner', 'Feature Bento Grid', 'Pricing Matrix', 'Testimonial Slider', 'Lead Capture Form',
  'FAQ Accordion', 'Text', 'Button', 'Image',
];

/** Nilai default Design Tokens website baru (Scratch). */
export const DEFAULT_TOKENS = {
  colors: ['#3b82f6', '#8b5cf6', '#10b981', '#ffffff', '#1f2937'], // Primary, Secondary, Accent, Background, Text
  numbers: ['16', '1200', '8'], // Base Font Size, Max Width, Radius
  fonts: ['Default', 'Inter', 'Plus Jakarta Sans', 'Poppins', 'Roboto', 'Georgia', 'Merriweather', 'Courier New'],
  spacing: ['Default', 'Compact', 'Comfortable', 'Spacious'],
};

export class WebsiteBuilderPage extends BasePage {
  /** Buka builder sebuah website dan tunggu sampai siap. */
  async open(id: string): Promise<this> {
    await this.goto(`/my-website/builder/${id}`);
    await this.waitReady();
    return this;
  }

  /** Builder siap = tombol Preview tampil (ada di status Draft maupun Published). */
  async waitReady(): Promise<void> {
    await expect(this.previewButton).toBeVisible({ timeout: 30_000 });
  }

  /** Reload lalu tunggu siap lagi (untuk cek autosave/data tersimpan). */
  async reload(): Promise<void> {
    await this.page.reload();
    await this.waitReady();
  }

  // ---------------------------------------------------------------- header
  get previewButton(): Locator {
    return this.buttonExact('Preview');
  }

  /** Tombol "Publish" (website belum pernah dipublikasikan). */
  get publishButton(): Locator {
    return this.buttonExact('Publish');
  }

  /** Tombol "Publish changes" (website sudah live, ada perubahan baru). */
  get publishChangesButton(): Locator {
    return this.page.getByRole('button', { name: /Publish changes/ });
  }

  /** Tombol "Unpublish" (menurunkan website dari internet). */
  get unpublishButton(): Locator {
    return this.buttonExact('Unpublish');
  }

  /** Link "View live site" (membuka website yang sudah live). */
  get viewLiveLink(): Locator {
    return this.page.getByRole('link', { name: /View live site/ });
  }

  /** Label status di header: "Draft" atau "Published". */
  status(value: 'Draft' | 'Published'): Locator {
    return this.page.getByText(value, { exact: true }).filter({ visible: true }).first();
  }

  /** Tombol mode tampilan perangkat. */
  device(name: 'Desktop' | 'Tablet' | 'Mobile'): Locator {
    return this.buttonExact(name);
  }

  /** Tombol pemilih halaman di header, mis. "Home (index.html)". */
  pageSelector(slugFile: string): Locator {
    return this.page.getByRole('button', { name: new RegExp(`\\(${escapeRegex(slugFile)}\\)`) });
  }

  // ---------------------------------------------------------------- studio tools
  tool(name: StudioTool): Locator {
    return this.buttonExact(name);
  }

  /** Buka salah satu panel alat di builder (klik ikonnya). */
  async openTool(name: StudioTool): Promise<void> {
    await this.tool(name).click();
  }

  // ---------------------------------------------------------------- toolbar canvas
  get undoButton(): Locator {
    return this.buttonExact('Undo');
  }

  /** Tombol "Redo" (ulangi perubahan yang dibatalkan). */
  get redoButton(): Locator {
    return this.buttonExact('Redo');
  }

  /** Tombol "Zoom in" kanvas. */
  get zoomInButton(): Locator {
    return this.buttonExact('Zoom in');
  }

  /** Tombol "Zoom out" kanvas. */
  get zoomOutButton(): Locator {
    return this.buttonExact('Zoom out');
  }

  /** Tombol "Reset zoom" kanvas. */
  get resetZoomButton(): Locator {
    return this.buttonExact('Reset zoom');
  }

  /** Teks "Autosaved" (tanda perubahan tersimpan otomatis). */
  get autosaved(): Locator {
    return this.page.getByText(/Autosaved/);
  }

  /** Teks di canvas. */
  canvasText(text: string): Locator {
    return this.page.getByText(text, { exact: true }).filter({ visible: true });
  }

  // ---------------------------------------------------------------- component library
  get librarySearch(): Locator {
    return this.page.getByPlaceholder('Search blocks...');
  }

  /** Panel Component Library. */
  get library(): Locator {
    return this.page.getByRole('heading', { name: 'Component Library' }).locator('xpath=../..');
  }

  /** Tombol blok di Component Library, mis. block('FAQ Accordion'). */
  block(name: string): Locator {
    return this.library.getByRole('button', { name: new RegExp(`^${escapeRegex(name)}\\s+\\S`) });
  }

  /** Tambahkan satu blok ke canvas lewat Component Library. */
  async addBlock(name: string): Promise<void> {
    await this.openTool('Add Elements');
    await this.librarySearch.fill(name);
    await this.block(name).click();
    await expect(this.undoButton).toBeEnabled();
  }

  // ---------------------------------------------------------------- panel kanan
  /** Panel properti komponen terpilih (complementary terakhir; yang pertama sidebar aplikasi). */
  get properties(): Locator {
    return this.page.getByRole('complementary').last();
  }

  /** Tombol layout desktop: 'stack' | 'grid' | 'split' (nama aksesibel huruf kecil). */
  layout(name: 'stack' | 'grid' | 'split'): Locator {
    return this.properties.getByRole('button', { name, exact: true });
  }

  /**
   * Tombol Add To Component (aktif untuk section tambahan, bukan Hero bawaan).
   * Text -> "New text content", Button -> "New Button", Image -> membuka pemilih file.
   */
  addToComponent(name: 'Text' | 'Button' | 'Image'): Locator {
    return this.properties.getByRole('button', { name, exact: true });
  }

  // ---------------------------------------------------------------- Pages
  get addPageInput(): Locator {
    return this.page.getByPlaceholder('Add page...');
  }

  /** Semua baris halaman di panel Pages (baris pertama selalu Home). */
  get pageRows(): Locator {
    return this.page.locator('div.group').filter({ has: this.page.locator('[title="Rename page"]') });
  }

  /** Baris halaman berdasarkan nama persis (teks baris menempel dengan slug, mis. "About Us/about-us"). */
  pageRow(name: string): Locator {
    return this.pageRows.filter({ has: this.page.getByText(name, { exact: true }) });
  }

  /** Tombol aksi baris halaman (muncul saat hover). */
  async pageAction(name: string, action: 'Rename page' | 'Duplicate page' | 'Delete page'): Promise<Locator> {
    const row = this.pageRow(name).first();
    await row.hover();
    return row.locator(`[title="${action}"]`);
  }

  /** Input rename inline (menggantikan teks nama di baris yang sedang di-rename). */
  get renameInput(): Locator {
    return this.page.locator('div.group input').first();
  }

  /** Tambah halaman lewat kolom "Add page..." + Enter. */
  async addPage(name: string): Promise<void> {
    await this.openTool('Pages');
    await this.addPageInput.fill(name);
    await this.addPageInput.press('Enter');
  }

  /** Kotak Page Settings (Name, Slug, Status, SEO, ...). */
  get pageSettingsBox(): Locator {
    return this.page.getByText('Page Settings', { exact: true }).locator('xpath=ancestor::div[2]');
  }

  /** Kolom pada Page Settings: Name = input ke-1, Slug = input ke-2. */
  pageSetting(label: 'Name' | 'Slug'): Locator {
    return this.pageSettingsBox.locator('input').nth(label === 'Name' ? 0 : 1);
  }

  /** Slug halaman Home: terkunci dengan placeholder "(homepage)". */
  get homeSlug(): Locator {
    return this.page.getByPlaceholder('(homepage)');
  }

  /** Kotak "SEO title" halaman. */
  get seoTitle(): Locator {
    return this.page.getByPlaceholder('Page title for search results');
  }

  /** Kotak "Meta description" halaman. */
  get metaDescription(): Locator {
    return this.page.getByPlaceholder('Summary shown in search results');
  }

  /** Social Image URL (kolom https://... pertama di Page Settings). */
  get socialImageUrl(): Locator {
    return this.page.getByPlaceholder('https://...').first();
  }

  /** Tombol "Save settings". */
  get saveSettingsButton(): Locator {
    return this.buttonExact('Save settings');
  }

  /** Tombol "Add link" di pengaturan navigasi. */
  get addLinkButton(): Locator {
    return this.buttonExact('Add link');
  }

  /** Kotak label link navigasi. */
  get navLabel(): Locator {
    return this.page.getByPlaceholder('Label');
  }

  /** Kotak alamat link navigasi ("/path" atau "https://..."). */
  get navPath(): Locator {
    return this.page.getByPlaceholder('/path or https://...');
  }

  /** Tombol "Save navigation". */
  get saveNavigationButton(): Locator {
    return this.buttonExact('Save navigation');
  }

  // ---------------------------------------------------------------- Design Tokens
  /** Kotak pemilih warna: 0 Primary, 1 Secondary, 2 Accent, 3 Background, 4 Text. */
  colorPicker(index: number): Locator {
    return this.page.locator('input[type=color]').nth(index);
  }

  /** Kolom teks hex di samping pemilih warna. */
  colorHex(index: number): Locator {
    return this.colorPicker(index).locator('xpath=following::input[1]');
  }

  /** Kolom angka: 0 Base Font Size, 1 Max Width, 2 Radius. */
  tokenNumber(index: number): Locator {
    return this.page.locator('input[type=number]').nth(index);
  }

  /** Dropdown font: 0 Heading Font, 1 Body Font. */
  fontSelect(index: number): Locator {
    return this.page.locator('select').filter({ has: this.page.locator('option', { hasText: 'Merriweather' }) }).nth(index);
  }

  /** Dropdown jarak antar elemen (opsi Compact / Spacious, dll.). */
  get spacingSelect(): Locator {
    return this.page.locator('select').filter({ has: this.page.locator('option', { hasText: 'Spacious' }) }).first();
  }

  /** Tombol Reset warna ke-n. */
  resetColor(index: number): Locator {
    return this.buttonExact('Reset').nth(index);
  }

  /** Tombol "Save tokens" (menyimpan warna/jarak desain). */
  get saveTokensButton(): Locator {
    return this.buttonExact('Save tokens');
  }

  // ---------------------------------------------------------------- Asset Library / Submissions / AI
  /** Input file Asset Library (input pertama; yang lain milik Component Library dan Add To Component > Image). */
  get assetInput(): Locator {
    return this.page.locator('input[type=file][accept="image/*"]').first();
  }

  /** Kotak perintah untuk AI ("Describe the page or section you want..."). */
  get aiPrompt(): Locator {
    return this.page.getByPlaceholder(/Describe the page or section you want/);
  }

  /** Tombol "Draft page sections" (AI membuat beberapa section sekaligus). */
  get draftSectionsButton(): Locator {
    return this.buttonExact('Draft page sections');
  }

  /** Tombol "Add one AI section" (AI menambah satu section). */
  get addAiSectionButton(): Locator {
    return this.buttonExact('Add one AI section');
  }

  /** Tombol "Rewrite selected section" (AI menulis ulang section terpilih). */
  get rewriteSectionButton(): Locator {
    return this.buttonExact('Rewrite selected section');
  }

  // ---------------------------------------------------------------- Preview
  get backToEditorButton(): Locator {
    return this.buttonExact('Back to editor');
  }

  /** Toast (notifikasi singkat), dicari dari teksnya. */
  toast(text: string | RegExp): Locator {
    return this.page.getByText(text).first();
  }

  // ---------------------------------------------------------------- aksi gabungan
  /** Publish website dan tunggu status Published. */
  async publish(): Promise<void> {
    await this.publishButton.click();
    await expect(this.unpublishButton).toBeVisible({ timeout: 30_000 });
  }

  /** Unpublish website dan tunggu tombol Publish kembali. */
  async unpublish(): Promise<void> {
    await this.unpublishButton.click();
    await expect(this.publishButton).toBeVisible({ timeout: 30_000 });
  }
}
