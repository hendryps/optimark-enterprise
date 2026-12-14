/**
 * Page object PBO / Back Office untuk sanity test PBO (staging-pbo.optimark.ai dan pbo.optimark.ai;
 * alamatnya dari PBO_URL di file env).
 *
 * PBO memakai bahasa Indonesia dan login lewat SSO organisasi (sso.usahakreatif.co.id).
 * Semua halaman PBO punya pola sama: heading, kartu ringkasan yang bisa diklik sebagai filter,
 * dropdown filter ("Semua status", ...), tabel, teks "Menampilkan x–y dari N data", dan dialog form.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { env } from '../config/env';
import { dropdown, expectHealthy, pick } from '../utils/sanity';
import { rx, rxExact } from '../utils/text';
import { BasePage } from './base-page';

/** Menu sidebar PBO -> path (sesuai PBO-068). */
export const PBO_SIDEBAR: Record<string, string> = {
  Dashboard: '/dashboard',
  'Executive Summary': '/executive-summary',
  Client: '/client',
  Transactions: '/finance/transactions',
  Billing: '/finance/billing',
  'Billing Logs': '/finance/billing-logs',
  'Subscription Tiers': '/finance/subscription-tiers',
  'Token Packs': '/finance/token-packs',
  Refund: '/finance/refunds',
  'Financial Audit': '/finance/financial-audit',
  'AI Providers': '/ai-providers',
  'AI Models': '/ai-models',
  'AI Templates': '/ai-templates',
};

/** Login PBO lewat SSO: /login -> "Login with SSO" -> form SSO (email + password) -> kembali ke PBO. */
export async function pboSsoLogin(page: Page, email: string, password: string, path = '/login'): Promise<void> {
  await page.goto(`${env.pboUrl}${path}`);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Login with SSO' }).click();
  await expect(page).toHaveURL(/sso\.usahakreatif\.co\.id/, { timeout: 20_000 });
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const pbo = new URL(env.pboUrl).host;
  await page.waitForURL((u) => u.host === pbo && !u.pathname.startsWith('/login'), { timeout: 30_000 });
}

export class PboPage extends BasePage {
  /** Buka alamat PBO = pboUrl + path. */
  override async goto(path = '/'): Promise<void> {
    await this.page.goto(`${env.pboUrl}${path}`);
  }

  /** Buka halaman, tunggu heading-nya (kalau diberikan), dan pastikan tidak ada layar error. */
  async open(path: string, heading?: string | RegExp): Promise<this> {
    await this.goto(path);
    if (heading) await expect(this.heading(heading)).toBeVisible({ timeout: 20_000 });
    await expectHealthy(this.page);
    return this;
  }

  // ---------------------------------------------------------------- elemen umum
  get main(): Locator {
    return this.page.getByRole('main');
  }

  /** Judul (heading) di halaman PBO yang cocok dengan `name` (teks sebagian atau RegExp). */
  heading(name: string | RegExp): Locator {
    return this.page.getByRole('heading', { name: typeof name === 'string' ? rx(name) : name }).first();
  }

  /** Link/tombol menu sidebar. */
  sidebarItem(name: string): Locator {
    const nav = this.page.getByRole('navigation').or(this.page.getByRole('complementary'));
    return nav
      .getByRole('link', { name: rxExact(name) })
      .or(nav.getByRole('button', { name: rxExact(name) }))
      .first();
  }

  /** Kartu profil di bawah sidebar (berisi "Super Admin"). */
  get profileCard(): Locator {
    return this.page.getByRole('button', { name: rx('Super Admin') }).last();
  }

  /** Dropdown filter yang saat ini bertuliskan `current`, mis. "Semua status". */
  dropdown(current: string): Locator {
    return dropdown(this.main, current);
  }

  /** Pilih opsi di dropdown filter. */
  async filter(current: string, option: string | RegExp): Promise<void> {
    await pick(this.page, this.dropdown(current), option);
  }

  /** Kartu ringkasan (mis. "Gagal", "Belum selesai") yang bisa diklik sebagai filter. */
  summaryCard(label: string): Locator {
    return this.main
      .getByRole('button', { name: rx(label) })
      .or(this.main.getByRole('link', { name: rx(label) }))
      .filter({ visible: true })
      .first();
  }

  /** Teks paginasi "Menampilkan x–y dari N data" (atau versi Inggris "Showing x-y of N"). */
  get rangeText(): Locator {
    return this.page.getByText(/(Menampilkan|Showing)\s.*\d/i).first();
  }

  /** Tunggu tabel atau empty state tampil dan request data selesai (maks. 5 detik menunggu jaringan tenang). */
  async waitForData(): Promise<void> {
    await this.expectTableOrEmpty('Belum ada', 'Tidak ada');
    await this.page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
  }

  /** Apakah tabel berisi data (menunggu data selesai dimuat lebih dulu). */
  async hasRows(): Promise<boolean> {
    await this.waitForData();
    return (await this.rows.count()) > 0;
  }

  /** Total N dari teks paginasi (0 kalau tidak ada teks paginasi). Menunggu data selesai dimuat. */
  async totalRows(): Promise<number> {
    await this.waitForData();
    if (!(await this.rangeText.count())) return 0;
    const m = (await this.rangeText.innerText()).match(/(?:dari|of)\s+([\d.,]+)/i);
    return m ? parseInt(m[1].replace(/[.,]/g, ''), 10) : 0;
  }

  /** Tabel utama halaman. */
  get table(): Locator {
    return this.main.getByRole('table').first();
  }

  /** Baris data tabel (tanpa baris header). */
  get rows(): Locator {
    return this.table.getByRole('row').filter({ has: this.page.getByRole('cell') });
  }

  /** Baris tabel yang memuat teks tertentu. */
  row(text: string | RegExp): Locator {
    return this.rows.filter({ hasText: text }).first();
  }

  /** Tabel ATAU empty state (mis. "Belum ada data") tampil. */
  async expectTableOrEmpty(...empty: string[]): Promise<void> {
    const emptyState = this.page.getByText(rx(...(empty.length ? empty : ['Belum ada']))).filter({ visible: true }).first();
    await expect(this.table.or(emptyState).first()).toBeVisible({ timeout: 20_000 });
  }

  /** Kolom header tabel tampil semua. */
  async expectColumns(...headers: string[]): Promise<void> {
    for (const h of headers) {
      await expect(this.table.getByRole('columnheader', { name: rx(h) }).first(), `Kolom '${h}' tidak ada`).toBeVisible();
    }
  }

  /** Teks tampil (beberapa sekaligus). */
  async expectTexts(...texts: string[]): Promise<void> {
    for (const t of texts) {
      await expect(this.page.getByText(rx(t)).filter({ visible: true }).first(), `Teks '${t}' tidak tampil`).toBeVisible();
    }
  }

  /** Dialog yang sedang terbuka. */
  get dialog(): Locator {
    return this.page.getByRole('dialog').or(this.page.getByRole('alertdialog')).filter({ visible: true }).first();
  }

  /** Field di dalam dialog berdasarkan label (atau placeholder). */
  field(label: string, scope: Locator = this.dialog): Locator {
    return scope.getByLabel(rx(label)).or(scope.getByPlaceholder(rx(label))).first();
  }

  /** Tombol di dalam dialog (nama persis). */
  dialogButton(name: string): Locator {
    return this.dialog.getByRole('button', { name: rxExact(name) });
  }

  /** Notifikasi toast (sonner / role=status / alert). */
  toast(text?: string | RegExp): Locator {
    const t = this.page.locator('[data-sonner-toast], [role=status], [role=alert]').filter({ visible: true });
    return (text ? t.filter({ hasText: text }) : t).first();
  }

  /** Toast sukses (berisi "berhasil"/"tersimpan"/"success"). */
  get successToast(): Locator {
    return this.toast(rx('berhasil', 'tersimpan', 'disimpan', 'success', 'saved'));
  }

  /** Klik tombol di baris tabel (atau menu aksi baris) berdasarkan nama. */
  async rowAction(row: Locator, action: string): Promise<void> {
    await expect(row).toBeVisible();
    const direct = row.getByRole('button', { name: rx(action) }).or(row.getByRole('link', { name: rx(action) })).first();
    if (await direct.count()) {
      await direct.click();
      return;
    }
    // Aksi tersembunyi di menu "..." baris.
    await row.getByRole('button').last().click();
    await this.page.getByRole('menuitem', { name: rx(action) }).filter({ visible: true }).first().click();
  }

  /** Tab (role=tab) berdasarkan nama. */
  tab(name: string): Locator {
    return this.page.getByRole('tab', { name: rxExact(name) });
  }

  /** Buka "Pilih rentang tanggal" lalu pastikan kalender tampil, kemudian tutup (Escape). */
  async openDateRange(): Promise<void> {
    await this.main
      .getByRole('button', { name: rx('Pilih rentang tanggal', 'Select dates', 'Pick a date') })
      .first()
      .click();
    await expect(this.page.getByRole('grid').or(this.page.getByRole('dialog')).filter({ visible: true }).first()).toBeVisible();
    await this.page.keyboard.press('Escape');
  }
}
