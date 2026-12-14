/**
 * Page object menu My Website (/my-website): daftar website, form pembuatan (AI / Template / Scratch),
 * halaman Settings (subdomain + custom domain), dan live site (/sites/{subdomain}.optimark.app).
 *
 * Builder (editor halaman) ada di file terpisah: website-builder-page.ts.
 *
 * Catatan staging (dipelajari langsung dari UI):
 * - Daftar kosong menampilkan "Create your first website" + 3 tombol cara membuat.
 * - Scratch = 1 langkah; Template dan AI = 2 langkah.
 * - Ketersediaan subdomain dicek saat kolom subdomain kehilangan fokus (blur).
 * - UI TIDAK punya tombol hapus website; pembersihan data uji memakai API DELETE /api/websites/:id.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { env } from '../config/env';
import { escapeRegex, rx } from '../utils/text';
import { BasePage } from './base-page';

/** Cara membuat website (nilai query `mode` di URL). */
export type CreateMode = 'ai' | 'template' | 'blank';

/** Gaya template di langkah 2 mode Template, sesuai urutan di layar. */
export const TEMPLATE_STYLES = ['Modern', 'Minimal', 'Bold', 'Elegant', 'Fresh'] as const;
export type TemplateStyle = (typeof TEMPLATE_STYLES)[number];

/** Palet warna tiap gaya template (Primary, Secondary, Accent) yang terlihat di Design Tokens. */
export const STYLE_PALETTE: Partial<Record<TemplateStyle, string[]>> = {
  Bold: ['#ef4444', '#f97316', '#facc15'],
};

/** Pilihan Business Type di mode AI. */
export const BUSINESS_TYPES = ['Restaurant', 'Retail', 'Service', 'Portfolio', 'Blog', 'E-commerce'];

/** Pesan validasi subdomain yang tampil di bawah kolom. */
export const SUBDOMAIN_MSG = {
  invalid: 'Use lowercase letters, numbers, and hyphens only.',
  available: 'Subdomain is available.',
  taken: 'Subdomain is already taken.',
};

/** Akhiran unik pendek supaya nama/subdomain data uji tidak bentrok antar run. */
export function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/** Data website uji yang unik: nama + subdomain. */
export function uniqueSite(prefix = 'QA Web'): { name: string; subdomain: string } {
  const suffix = uniqueSuffix();
  return { name: `${prefix} ${suffix}`, subdomain: `qa-web-${suffix}` };
}

/** Alamat live site (path di domain aplikasi), mis. /sites/toko-saya.optimark.app. */
export function livePath(subdomain: string): string {
  return `/sites/${subdomain}.optimark.app`;
}

/** Ringkasan satu website dari API daftar. */
export interface WebsiteSummary {
  id: string;
  name: string;
  subdomain: string;
}

export class MyWebsitePage extends BasePage {
  // ---------------------------------------------------------------- navigasi
  /** Buka daftar website dan tunggu judul "My Websites" (staging kadang lama di layar Loading). */
  async open(): Promise<this> {
    await this.goto('/my-website');
    await expect(this.heading).toBeVisible({ timeout: 30_000 });
    return this;
  }

  /** Buka halaman "Choose how you want to start" (3 pilihan cara membuat). */
  async openChooser(): Promise<this> {
    await this.goto('/my-website/create');
    await expect(this.page.getByText('Choose how you want to start')).toBeVisible({ timeout: 30_000 });
    return this;
  }

  /** Buka form pembuatan sesuai mode. */
  async openCreate(mode: CreateMode): Promise<this> {
    await this.goto(`/my-website/create?mode=${mode}`);
    await expect(this.nameInput).toBeVisible({ timeout: 30_000 });
    return this;
  }

  /** Buka halaman Settings sebuah website. */
  async openSettings(id: string): Promise<this> {
    await this.goto(`/my-website/${id}/settings`);
    await expect(this.page.getByRole('heading', { name: 'Website Settings' })).toBeVisible({ timeout: 30_000 });
    return this;
  }

  // ---------------------------------------------------------------- daftar
  get heading(): Locator {
    return this.page.getByRole('heading', { name: 'My Websites', level: 1 });
  }

  /** Tombol "Create Website" di kanan atas daftar (hanya tampil kalau sudah ada website). */
  get headerCreateButton(): Locator {
    return this.page.getByRole('main').getByRole('button', { name: 'Create Website', exact: true });
  }

  /** Judul empty state. */
  get emptyTitle(): Locator {
    return this.page.getByText('Create your first website');
  }

  /**
   * Tombol / kartu pilihan cara membuat (di empty state dan di halaman chooser).
   * Catatan: dari chooser, form dibuka di halaman yang sama; URL tetap /my-website/create (tanpa ?mode=).
   */
  modeButton(mode: CreateMode): Locator {
    const label = { ai: 'Build with AI', template: 'Choose Template', blank: 'Start from Scratch' }[mode];
    return this.page.getByRole('main').getByRole('button', { name: new RegExp(`^\\s*${label}`) }).first();
  }

  /** Kartu website di daftar berdasarkan nama (elemen terdalam yang memuat nama + tombol Edit). */
  card(name: string): Locator {
    return this.page
      .getByRole('main')
      .locator('div')
      .filter({ hasText: name })
      .filter({ has: this.page.getByRole('button', { name: 'Edit', exact: true }) })
      .last();
  }

  /** Tombol pada kartu website: Edit / Settings, atau link View live site. */
  cardAction(name: string, action: 'Edit' | 'Settings' | 'View live site'): Locator {
    const card = this.card(name);
    return action === 'View live site'
      ? card.getByRole('link', { name: 'View live site' })
      : card.getByRole('button', { name: action, exact: true });
  }

  // ---------------------------------------------------------------- form pembuatan
  get nameInput(): Locator {
    return this.page.getByRole('textbox', { name: /Website Name/ });
  }

  /** Kotak "Description" di form buat website. */
  get descriptionInput(): Locator {
    return this.page.getByRole('textbox', { name: /^Description/ });
  }

  /** Kotak subdomain (placeholder "my-store"). */
  get subdomainInput(): Locator {
    return this.page.getByPlaceholder('my-store');
  }

  /** Label "Step x of y". */
  get stepLabel(): Locator {
    return this.page.getByText(/^Step \d of \d$/);
  }

  /** Tombol "Create Website". */
  get createButton(): Locator {
    return this.buttonExact('Create Website');
  }

  /** Tombol "Choose Template Style" (alur buat website dari template). */
  get chooseStyleButton(): Locator {
    return this.buttonExact('Choose Template Style');
  }

  /** Tombol "Generate Template". */
  get generateTemplateButton(): Locator {
    return this.buttonExact('Generate Template');
  }

  /** Tombol "Continue to AI Prompt" (alur buat website dengan AI). */
  get continueAiButton(): Locator {
    return this.buttonExact('Continue to AI Prompt');
  }

  /** Tombol "Generate with AI". */
  get generateAiButton(): Locator {
    return this.buttonExact('Generate with AI');
  }

  /** Tombol "Cancel" di form. */
  get cancelButton(): Locator {
    return this.page.getByRole('main').getByRole('button', { name: 'Cancel', exact: true });
  }

  /** Tombol "Back" di form. */
  get backButton(): Locator {
    return this.page.getByRole('main').getByRole('button', { name: 'Back', exact: true });
  }

  /** Textarea prompt di langkah 2 mode AI. */
  get aiPrompt(): Locator {
    return this.page.getByRole('main').locator('textarea').first();
  }

  /** Tombol dropdown Business Type (mode AI). */
  get businessTypeButton(): Locator {
    return this.page.getByRole('button', { name: /Business Type/ });
  }

  /** Pilih Business Type lewat dropdown. */
  async selectBusinessType(type: string): Promise<void> {
    await this.businessTypeButton.click();
    await this.page.getByRole('listbox').getByText(type, { exact: true }).click();
  }

  /** Kartu gaya template di langkah 2 (button; gaya terpilih ber-aria-pressed="true"). */
  styleOption(style: TemplateStyle): Locator {
    return this.page.getByRole('main').getByRole('button').filter({ has: this.page.getByText(style, { exact: true }) });
  }

  /** Teks pilihan cara membuat di chooser/empty state ("Choose how you want to start"). */
  get chooserTitle(): Locator {
    return this.page.getByText('Choose how you want to start');
  }

  /** Isi subdomain lalu pindah fokus supaya pengecekan ketersediaan berjalan. */
  async fillSubdomain(value: string): Promise<void> {
    await this.subdomainInput.fill(value);
    await this.subdomainInput.press('Tab');
  }

  /** Pesan di bawah kolom subdomain. */
  subdomainMessage(text: string): Locator {
    return this.page.getByText(text, { exact: true });
  }

  /** Isi form langkah 1 (nama wajib; deskripsi dan subdomain opsional). Menunggu subdomain "available". */
  async fillDetails(data: { name: string; description?: string; subdomain?: string }): Promise<void> {
    await this.nameInput.fill(data.name);
    if (data.description) await this.descriptionInput.fill(data.description);
    if (data.subdomain) {
      await this.fillSubdomain(data.subdomain);
      await expect(this.subdomainMessage(SUBDOMAIN_MSG.available)).toBeVisible({ timeout: 15_000 });
    }
  }

  /** Tunggu sampai builder website baru terbuka, kembalikan ID website dari URL. */
  async waitForBuilder(): Promise<string> {
    await this.page.waitForURL(/\/my-website\/builder\/[^/?#]+/, { timeout: 60_000 });
    await expect(this.page.getByRole('button', { name: 'Preview', exact: true })).toBeVisible({ timeout: 30_000 });
    return MyWebsitePage.idFromUrl(this.page.url());
  }

  /** Ambil ID website dari URL builder. */
  static idFromUrl(url: string): string {
    const match = url.match(/\/builder\/([^/?#]+)/);
    if (!match) throw new Error(`Bukan URL builder: ${url}`);
    return match[1];
  }

  /** Buat website lewat Start from Scratch. Mengembalikan ID website. */
  async createScratch(data: { name: string; description?: string; subdomain?: string }): Promise<string> {
    await this.openCreate('blank');
    await this.fillDetails(data);
    await this.createButton.click();
    return this.waitForBuilder();
  }

  /** Buat website lewat Choose Template. Mengembalikan ID website. */
  async createFromTemplate(data: { name: string; subdomain?: string; style?: TemplateStyle }): Promise<string> {
    await this.openCreate('template');
    await this.fillDetails(data);
    await this.chooseStyleButton.click();
    await expect(this.page.getByText('Choose a style')).toBeVisible();
    if (data.style) await this.styleOption(data.style).click();
    await this.generateTemplateButton.click();
    return this.waitForBuilder();
  }

  /** Buat website lewat Build with AI. Mengembalikan ID website. */
  async createWithAi(data: { name: string; subdomain?: string; businessType?: string; prompt?: string }): Promise<string> {
    await this.openCreate('ai');
    await this.fillDetails(data);
    if (data.businessType) await this.selectBusinessType(data.businessType);
    await this.continueAiButton.click();
    await expect(this.aiPrompt).toBeVisible();
    if (data.prompt) await this.aiPrompt.fill(data.prompt);
    await this.generateAiButton.click();
    return this.waitForBuilder();
  }

  // ---------------------------------------------------------------- settings
  /** Kolom subdomain di halaman Settings (kolom teks pertama di area utama). */
  get settingsSubdomain(): Locator {
    return this.page.getByRole('main').getByRole('textbox').first();
  }

  /** Tombol "Save Subdomain" di Settings website. */
  get saveSubdomainButton(): Locator {
    return this.buttonExact('Save Subdomain');
  }

  /** Kotak custom domain (placeholder "www.example.com"). */
  get domainInput(): Locator {
    return this.page.getByPlaceholder('www.example.com');
  }

  /** Tombol "Add" untuk menambah custom domain. */
  get addDomainButton(): Locator {
    return this.page.getByRole('main').getByRole('button', { name: 'Add', exact: true });
  }

  /** Blok custom domain (nama domain + status + tabel DNS + Verify + Remove). */
  domainRow(domain: string): Locator {
    return this.page
      .getByRole('main')
      .locator('div')
      .filter({ hasText: domain })
      .filter({ has: this.page.getByRole('button', { name: 'Remove' }) })
      .filter({ has: this.page.getByRole('button', { name: 'Verify' }) })
      .last();
  }

  /** Dialog konfirmasi hapus domain. */
  get removeDomainDialog(): Locator {
    return this.page.getByRole('dialog', { name: 'Remove this domain?' });
  }

  // ---------------------------------------------------------------- umum
  /** Toast (notifikasi singkat), dicari dari teksnya. */
  toast(text: string | RegExp): Locator {
    return this.page.getByText(typeof text === 'string' ? rx(text) : text).first();
  }

  /** Teks yang tampil apa adanya (persis). */
  exact(text: string): Locator {
    return this.page.getByText(new RegExp(`^\\s*${escapeRegex(text)}\\s*$`));
  }

  // ---------------------------------------------------------------- API (persiapan & pembersihan data)
  /** Daftar website akun ini lewat API (tanpa membuka UI). */
  static async listWebsites(page: Page): Promise<WebsiteSummary[]> {
    const res = await page.request.get(`${env.baseUrl}/api/websites?limit=100`);
    expect(res.ok(), `GET /api/websites gagal: ${res.status()}`).toBeTruthy();
    const body = (await res.json()) as { content: WebsiteSummary[] };
    return body.content.map(({ id, name, subdomain }) => ({ id, name, subdomain }));
  }

  /** Hapus website lewat API. UI tidak menyediakan tombol hapus. */
  static async deleteWebsite(page: Page, id: string): Promise<void> {
    const res = await page.request.delete(`${env.baseUrl}/api/websites/${id}`);
    if (!res.ok() && res.status() !== 404) throw new Error(`DELETE /api/websites/${id} -> ${res.status()}`);
  }

  /**
   * Data publik sebuah live site (API yang dipakai halaman /sites/...). Panggil dengan tab `anon`
   * (tanpa login) supaya mewakili pengunjung umum. Mengembalikan status HTTP + isi mentah.
   */
  static async publicResolve(page: Page, subdomain: string): Promise<{ status: number; body: string }> {
    const res = await page.request.get(`${env.baseUrl}/api/public/websites/resolve?host=${subdomain}.optimark.app`);
    return { status: res.status(), body: await res.text() };
  }

  /** Cek ketersediaan subdomain langsung ke API. */
  static async subdomainAvailable(page: Page, subdomain: string): Promise<boolean> {
    const res = await page.request.get(`${env.baseUrl}/api/websites/subdomain-availability?subdomain=${subdomain}`);
    const body = (await res.json()) as { content?: { available?: boolean } };
    return Boolean(body.content?.available) && res.ok();
  }
}
