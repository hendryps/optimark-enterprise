/**
 * Helper khusus SANITY TEST (tests/sanity/optimark dan tests/sanity/pbo).
 *
 * Test case sanity ditarik dari Google Sheet "Sanity Test — Optimark & PBO" (tab "Sanity Test - Optimark"
 * ID SAN-xxx, tab "Sanity Test - PBO" ID PBO-xxx). ID dan judul test sama dengan kolom ID + Test Scenario
 * di sheet, prioritas sheet (High/Medium/Low) menjadi tag `@high` / `@medium` / `@low`:
 *
 *   test('SAN-001 Login dengan email & password valid', tc('High'), async ({ anon }) => { ... });
 *   npm run test:sanity -- --grep @high        -> hanya test prioritas High
 */
import { expect, type Download, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import { meta, type CaseDetails, type CaseOptions } from './case-info';
import { escapeRegex, rx } from './text';

export type Priority = 'High' | 'Medium' | 'Low';

/** Detail test sanity: prioritas sheet sebagai tag + opsi `meta()` biasa (skip, bug, tokens, destructive). */
export function tc(priority: Priority, options: CaseOptions = {}): CaseDetails {
  const details = meta(options);
  return { ...details, tag: [`@${priority.toLowerCase()}`, ...details.tag] };
}

/** Penanda unik untuk data uji, mis. "QA Sanity 1764059000123". */
export const stamp = (): string => String(Date.now());

/** Teks halaman error/crash yang tidak boleh muncul di halaman mana pun. */
const CRASH = rx(
  'Application error',
  'client-side exception',
  'Something went wrong',
  'Internal Server Error',
  'Terjadi kesalahan',
  '404 | This page could not be found',
);

/** Pastikan halaman tidak menampilkan layar error/crash. */
export async function expectHealthy(page: Page): Promise<void> {
  await expect(page.getByText(CRASH).filter({ visible: true })).toHaveCount(0);
}

/**
 * Catat error console halaman sejak dipanggil. Error dari pihak ketiga (analytics, favicon) diabaikan.
 * Pakai: `const errors = trackConsoleErrors(page); ...; expect.soft(errors).toEqual([]);`
 */
export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  const noise = /favicon|google-analytics|googletagmanager|hotjar|clarity|sentry|ERR_BLOCKED_BY_CLIENT/i;
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !noise.test(msg.text())) errors.push(msg.text().slice(0, 200));
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message.slice(0, 200)}`));
  return errors;
}

/** Item menu / opsi dropdown yang tampil (option, menuitem, menuitemradio, menuitemcheckbox). */
export function menuOption(page: Page, name: string | RegExp): Locator {
  const n = typeof name === 'string' ? rx(name) : name;
  return page
    .getByRole('option', { name: n })
    .or(page.getByRole('menuitem', { name: n }))
    .or(page.getByRole('menuitemradio', { name: n }))
    .or(page.getByRole('menuitemcheckbox', { name: n }))
    .filter({ visible: true })
    .first();
}

/**
 * Dropdown yang SAAT INI menampilkan teks `current` (mis. "Semua status"): <select> native,
 * combobox (Radix/shadcn), atau tombol ber-popup.
 */
export function dropdown(scope: Page | Locator, current: string): Locator {
  const name = rx(current);
  return scope
    .getByRole('combobox')
    .filter({ hasText: name })
    .or(scope.getByRole('combobox', { name }))
    .or(scope.getByRole('button', { name }).and(scope.locator('[aria-haspopup]')))
    .first();
}

/** Pilih `option` pada dropdown (native <select> atau custom). `option` dicocokkan sebagian, tidak peka huruf. */
export async function pick(page: Page, trigger: Locator, option: string | RegExp): Promise<void> {
  const re = typeof option === 'string' ? rx(option) : option;
  if ((await trigger.evaluate((el) => el.tagName.toLowerCase())) === 'select') {
    const labels = (await trigger.locator('option').allInnerTexts()).map((t) => t.trim());
    const label = labels.find((t) => re.test(t));
    if (!label) throw new Error(`Opsi ${re} tidak ada. Opsi tersedia: ${labels.join(' | ')}`);
    await trigger.selectOption({ label });
    return;
  }
  await trigger.click();
  await menuOption(page, re).click();
}

/** Semua opsi sebuah dropdown (native <select> atau custom); dropdown custom ditutup lagi dengan Escape. */
export async function optionsOf(page: Page, trigger: Locator): Promise<string[]> {
  if ((await trigger.evaluate((el) => el.tagName.toLowerCase())) === 'select') {
    return (await trigger.locator('option').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  }
  await trigger.click();
  const items = page.getByRole('option').or(page.getByRole('menuitem')).or(page.getByRole('menuitemradio'));
  await items.first().waitFor();
  const texts = (await items.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  await page.keyboard.press('Escape');
  return texts;
}

/** Klik `trigger` lalu tunggu event download; mengembalikan nama file + ukuran (byte). */
export async function expectDownload(
  page: Page,
  trigger: () => Promise<unknown>,
  extension: RegExp,
): Promise<{ name: string; size: number; path: string; download: Download }> {
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), trigger()]);
  const name = download.suggestedFilename();
  expect(name, `Nama file unduhan '${name}' tidak sesuai ${extension}`).toMatch(extension);
  const path = await download.path();
  const size = fs.statSync(path).size;
  expect(size, `File unduhan '${name}' kosong`).toBeGreaterThan(0);
  return { name, size, path, download };
}

/** Pesan validasi "wajib diisi" (berbagai variasi bahasa) di dalam `scope`. */
export function requiredMessage(scope: Page | Locator): Locator {
  return scope
    .getByText(rx('wajib', 'required', 'harus diisi', 'tidak boleh kosong', 'must not be empty', 'cannot be empty', 'is required'))
    .filter({ visible: true })
    .first();
}

/** Apakah field menolak isian kosong: pesan wajib isi tampil ATAU field bertanda aria-invalid / :invalid. */
export async function expectFieldRequired(scope: Page | Locator, field: Locator): Promise<void> {
  const invalid = await field
    .evaluate((el) => el.getAttribute('aria-invalid') === 'true' || (el as HTMLInputElement).validity?.valueMissing === true)
    .catch(() => false);
  if (!invalid) await expect(requiredMessage(scope)).toBeVisible();
}

/** Angka di dalam teks dicocokkan longgar (boleh pemisah ribuan titik/koma), mis. 1000 -> /1[.,]?000/. */
export function numberPattern(value: number): RegExp {
  const digits = String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u0000');
  return new RegExp(`(^|\\D)${escapeRegex(digits).replace(/\u0000/g, '[.,\\s]?')}(\\D|$)`);
}

/** Nilai kolom tabel berdasarkan judul kolom (mis. 'TOKEN'). Tabel pertama di `scope` dipakai. */
export async function columnValues(scope: Page | Locator, header: string | RegExp): Promise<string[]> {
  const table = scope.getByRole('table').first();
  await expect(table).toBeVisible();
  const headers = (await table.getByRole('columnheader').allInnerTexts()).map((t) => t.trim());
  const re = typeof header === 'string' ? new RegExp(`^\\s*${escapeRegex(header)}\\s*$`, 'i') : header;
  const index = headers.findIndex((h) => re.test(h));
  if (index < 0) throw new Error(`Kolom ${re} tidak ada. Kolom tersedia: ${headers.join(' | ')}`);
  const rows = table.getByRole('row').filter({ has: scope.getByRole('cell') });
  const values: string[] = [];
  for (let i = 0; i < (await rows.count()); i++) {
    values.push((await rows.nth(i).getByRole('cell').nth(index).innerText()).trim());
  }
  return values;
}
