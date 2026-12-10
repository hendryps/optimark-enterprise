/**
 * Helper SANITY PROD (tests/prod/sanity/): cek domain prod, data sebelum vs sesudah migrasi,
 * deteksi hasil generate baru, dan aksi UI yang dipakai beberapa file test.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { env, ROOT } from '../config/env';
import { firstInt, rx, rxExact } from './text';

// ==================================================================== domain prod
/** Host aplikasi prod, mis. 'app.optimark.ai'. */
export const PROD_HOST = new URL(env.baseUrl).host;

/** Link (email reset, verifikasi, undangan, dll.) harus mengarah ke host aplikasi prod. */
export function expectProdLink(link: string, what: string): void {
  test.info().annotations.push({ type: 'link', description: `${what}: ${link.slice(0, 160)}` });
  expect(new URL(link).host, `${what} harus mengarah ke ${PROD_HOST}`).toBe(PROD_HOST);
}

/**
 * Ambil redirect_uri dari URL OAuth (Facebook / TikTok). Facebook yang belum login membungkus URL dialog OAuth
 * di parameter `next`, jadi dicari bertingkat.
 */
export function oauthRedirectUri(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  for (const key of ['redirect_uri', 'redirect_url']) {
    const value = parsed.searchParams.get(key);
    if (value) return value;
  }
  for (const key of ['next', 'continue', 'url']) {
    const value = parsed.searchParams.get(key);
    const nested = value ? oauthRedirectUri(value.startsWith('http') ? value : `https://${parsed.host}${value}`) : null;
    if (nested) return nested;
  }
  return null;
}

/** redirect_uri OAuth harus ke domain Optimark prod (bukan staging / server lama / localhost). */
export function expectProdOAuthRedirect(oauthUrl: string, platform: string): void {
  const redirect = oauthRedirectUri(oauthUrl);
  test.info().annotations.push({ type: 'oauth', description: `${platform} redirect_uri: ${redirect ?? '(tidak ditemukan)'}` });
  expect(redirect, `redirect_uri ${platform} tidak ditemukan di URL OAuth: ${oauthUrl.slice(0, 200)}`).not.toBeNull();
  const host = new URL(redirect as string).hostname;
  expect(host === 'optimark.ai' || host.endsWith('.optimark.ai'), `redirect_uri ${platform} bukan domain Optimark: ${redirect}`).toBe(true);
  expect(host, `redirect_uri ${platform} masih mengarah ke staging: ${redirect}`).not.toMatch(/staging|localhost|dev\./i);
}

// ==================================================================== data sebelum vs sesudah migrasi
/** File baseline data (folder test-data/ tidak di-commit). */
export const BASELINE_FILE = path.join(ROOT, 'test-data', 'prod-migration-baseline.json');

type Baseline = Record<string, { value: string | number; at: string }>;

function readBaseline(): Baseline {
  return fs.existsSync(BASELINE_FILE) ? (JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')) as Baseline) : {};
}

/**
 * Data yang seharusnya SAMA sebelum dan sesudah migrasi (saldo token, jumlah folder, dll.).
 *
 * - `npm run test:prod:sanity:baseline` (MIGRATION_SNAPSHOT=record), dijalankan di server LAMA sebelum
 *   migrasi: nilai disimpan ke test-data/prod-migration-baseline.json.
 * - Run biasa sesudah migrasi: nilai dibandingkan dengan baseline (expect.soft, test lain tetap jalan).
 *   Kalau baseline belum ada, nilai hanya dicatat di laporan supaya bisa dibandingkan manual.
 */
export function migrationCheck(key: string, value: string | number): void {
  const info = test.info();
  info.annotations.push({ type: 'data', description: `${key} = ${value}` });
  const data = readBaseline();
  if ((process.env.MIGRATION_SNAPSHOT ?? '').toLowerCase() === 'record') {
    data[key] = { value, at: new Date().toISOString() };
    fs.mkdirSync(path.dirname(BASELINE_FILE), { recursive: true });
    fs.writeFileSync(BASELINE_FILE, JSON.stringify(data, null, 2), 'utf8');
    return;
  }
  const base = data[key];
  if (!base) {
    info.annotations.push({ type: 'baseline', description: `Belum ada baseline '${key}' (jalankan npm run test:prod:sanity:baseline sebelum migrasi)` });
    return;
  }
  expect.soft(value, `'${key}' berbeda dengan sebelum migrasi (baseline ${base.at.slice(0, 16)})`).toBe(base.value);
}

// ==================================================================== token & media
/** Saldo token di tombol "Token balance" pada header. */
export async function headerBalance(page: Page): Promise<number> {
  const button = page.getByRole('button', { name: rx('Token balance', 'Saldo token') }).first();
  await expect(button).toHaveText(/\d/, { timeout: 20_000 });
  return firstInt(await button.innerText());
}

/** Gambar yang SUDAH selesai dimuat tetapi rusak (naturalWidth 0). Gambar lazy-load yang belum dimuat diabaikan. */
export async function brokenImages(scope: Locator): Promise<string[]> {
  return scope.locator('img').evaluateAll((imgs) =>
    (imgs as HTMLImageElement[])
      .filter((img) => img.complete && img.naturalWidth === 0 && img.getAttribute('src'))
      .map((img) => (img.getAttribute('src') ?? '').slice(0, 120)),
  );
}

/** Semua src <img> / <video> di area utama saat ini. */
export async function mediaSources(page: Page, tag: 'img' | 'video'): Promise<Set<string>> {
  const sources = await page.getByRole('main').locator(tag).evaluateAll((els) =>
    els.map((el) => {
      const media = el as HTMLImageElement & HTMLVideoElement;
      return media.currentSrc || media.src || el.querySelector('source')?.getAttribute('src') || '';
    }),
  );
  return new Set(sources.filter(Boolean));
}

/**
 * Tunggu hasil generate BARU: <img>/<video> dengan src yang belum ada sebelum tombol Generate ditekan.
 * Mengembalikan locator elemen itu. Ambil `before` tepat sebelum klik Generate.
 */
export async function waitNewMedia(page: Page, tag: 'img' | 'video', before: Set<string>, timeout = env.generateTimeoutMs): Promise<Locator> {
  let found = '';
  await expect
    .poll(
      async () => {
        found = [...(await mediaSources(page, tag))].find((src) => !before.has(src)) ?? '';
        return found;
      },
      { timeout, intervals: [3_000], message: `Hasil generate (${tag} baru) tidak muncul` },
    )
    .not.toBe('');
  const all = page.getByRole('main').locator(tag);
  const sources = await all.evaluateAll((els) =>
    els.map((el) => {
      const media = el as HTMLImageElement & HTMLVideoElement;
      return media.currentSrc || media.src || el.querySelector('source')?.getAttribute('src') || '';
    }),
  );
  return all.nth(Math.max(0, sources.indexOf(found)));
}

/** Pesan gagal generate yang tampil di layar. */
export function generateError(page: Page): Locator {
  return page.getByText(rx('generation failed', 'failed to generate', 'gagal membuat', 'gagal generate', 'something went wrong')).filter({ visible: true });
}

// ==================================================================== AI Marketing Studio
/** Grup tool AI Marketing Studio -> nama tool (sesuai panel kiri All Tools). */
export const STUDIO_TOOLS: Record<string, string[]> = {
  'AI Image': ['Image Generator', 'Image Enhancer', 'Remove Background'],
  'AI Video': ['Video Generator'],
  'AI Writing': ['Article Generator'],
};

/** Buka satu tool di AI Marketing Studio (grup dibuka dulu kalau tool belum terlihat). */
export async function openStudioTool(page: Page, group: string, tool: string): Promise<void> {
  if (!/\/ai-marketing-studio/.test(page.url())) await page.goto('/ai-marketing-studio');
  const panel = page.getByRole('main').getByRole('complementary').first();
  const toolButton = panel.getByRole('button', { name: new RegExp(`^${tool}\\b`, 'i') }).first();
  if (!(await toolButton.isVisible().catch(() => false))) {
    await panel.getByRole('button', { name: new RegExp(`^${group}\\b`, 'i') }).first().click();
  }
  await toolButton.click();
  await expect(page.getByRole('heading', { name: rxExact(tool), level: 2 }).first(), `Tool '${tool}'`).toBeVisible();
}

/** Pilih media pertama dari dialog Media Library (tombol "Pilih dari Media Library" / "Media Library"). */
export async function pickFromMediaLibrary(page: Page, scope: Locator = page.getByRole('main')): Promise<void> {
  await scope.getByRole('button', { name: rx('Pilih dari Media Library', 'Choose from Media Library', 'Media Library') }).first().click();
  const dialog = page.getByRole('dialog').filter({ visible: true }).last();
  await expect(dialog).toBeVisible();
  const media = dialog.locator('img').filter({ visible: true }).first();
  await dialog.getByRole('button').nth(1).waitFor({ timeout: 20_000 }).catch(() => {});
  // Media bisa ada di dalam folder: buka folder satu per satu sampai ada gambar.
  if (!(await media.waitFor({ timeout: 3_000 }).then(() => true, () => false))) {
    const skip = /^(Close|Tutup|Select|Pilih|All|Semua|Uploaded|AI Generated|Back|Kembali|Media Library)$/i;
    const folders = (await dialog.getByRole('button').allInnerTexts()).map((t) => t.trim()).filter((t) => t && !skip.test(t));
    for (const folder of folders) {
      await dialog.getByRole('button', { name: rxExact(folder) }).first().click();
      if (await media.waitFor({ timeout: 5_000 }).then(() => true, () => false)) break;
      // Kembali ke daftar folder lewat breadcrumb "Media Library" / tombol Back.
      await dialog.getByRole('button', { name: rxExact('Media Library', 'Back', 'Kembali') }).first().click();
    }
  }
  await expect(media, 'Media Library di dialog tidak berisi gambar').toBeVisible();
  await media.click();
  const confirm = dialog.getByRole('button', { name: rx('Select', 'Pilih', 'Confirm', 'Use', 'Gunakan', 'Add', 'Insert') }).last();
  if (await confirm.isVisible().catch(() => false)) await confirm.click();
  await expect(dialog).toBeHidden({ timeout: 10_000 });
}

// ==================================================================== menu profil
/** Menu profil di kiri bawah sidebar: buka, ambil item, pilih bahasa. */
export function profileMenu(page: Page) {
  const profile = page.getByRole('complementary').getByRole('button').filter({ hasText: /@/ }).first();
  const menu = () => page.getByRole('complementary').getByRole('navigation').last();
  return {
    async open(): Promise<void> {
      if ((await profile.getAttribute('aria-expanded')) !== 'true') await profile.click();
    },
    item(...names: string[]): Locator {
      return menu().getByRole('link', { name: rx(...names) }).or(menu().getByRole('button', { name: rx(...names) })).first();
    },
    language(): Locator {
      return menu().getByRole('combobox').first();
    },
  };
}

// ==================================================================== Content Composer
/** Coba pilih tab (klik diulang sampai benar-benar terpilih). Mengembalikan true kalau berhasil. */
async function selectTab(page: Page, name: RegExp): Promise<boolean> {
  const tab = page.getByRole('tab', { name }).first();
  if (!(await tab.count())) return false;
  return expect(async () => {
    await tab.click({ timeout: 3_000 });
    await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 2_000 });
  })
    .toPass({ timeout: 10_000 })
    .then(() => true, () => false);
}

/**
 * Buka form Create Post. Platform dipilih sesuai urutan `platforms` (platform yang masih "coming soon" tidak bisa
 * dipilih, jadi dicoba yang berikutnya), lalu format yang menerima gambar (Feed / Post / Carousel).
 * Mengembalikan platform yang terpilih.
 */
export async function openCreatePost(page: Page, platforms = ['Instagram', 'Facebook', 'TikTok']): Promise<string> {
  await page.goto('/content-composer/create');
  await expect(page.getByRole('tablist', { name: rx('Select Platform', 'Pilih Platform') }).or(page.getByRole('tab').first()).first()).toBeVisible({ timeout: 20_000 });
  let chosen = '';
  for (const platform of platforms) {
    if (await selectTab(page, rxExact(platform))) {
      chosen = platform;
      break;
    }
  }
  expect(chosen, `Tidak ada platform yang bisa dipilih (${platforms.join(', ')})`).not.toBe('');
  await selectTab(page, rxExact('Feed', 'Post', 'Carousel'));
  test.info().annotations.push({ type: 'platform', description: `Create Post memakai platform ${chosen}` });
  return chosen;
}

/** Field form Create Post. Caption berupa <textarea> atau editor contenteditable. */
export const postForm = {
  name: (page: Page) => page.getByPlaceholder(rx('Example: Friday Flash Sale Promo')),
  caption: (page: Page) => page.getByRole('main').locator('textarea, [contenteditable="true"]').filter({ visible: true }).first(),
  finishLater: (page: Page) => page.getByRole('button', { name: rx('Finish Later', 'Selesaikan Nanti') }),
};

/** Isi caption saat ini (textarea atau contenteditable), tanpa teks placeholder "Say something...". */
export async function captionText(page: Page): Promise<string> {
  const field = postForm.caption(page);
  const value = await field.evaluate((el) => (el instanceof HTMLTextAreaElement ? el.value : (el as HTMLElement).innerText));
  return value.replace(/^\s*Say something\.*\s*$/i, '').trim();
}

/**
 * Hapus post berdasarkan nama di tab status tertentu (Draft / Scheduled / Published).
 * Mengembalikan true kalau post sudah tidak ada di daftar.
 */
export async function deletePost(page: Page, tab: string[], name: string): Promise<boolean> {
  await page.goto('/content-composer');
  await page.getByRole('tab', { name: rx(...tab) }).first().click();
  await page.getByRole('textbox', { name: rx('Search content') }).fill(name).catch(() => {});
  const item = page.getByRole('main').getByText(name).first();
  if (!(await item.waitFor({ timeout: 10_000 }).then(() => true, () => false))) return true;
  const row = item.locator('xpath=ancestor::*[.//button][1]');
  const direct = row.getByRole('button', { name: rx('Delete', 'Hapus') }).first();
  if (await direct.count()) {
    await direct.click();
  } else {
    await row.getByRole('button', { name: rx('More', 'Actions', 'Options', 'Menu', 'Aksi') }).or(row.getByRole('button').last()).first().click();
    await page.getByRole('menuitem', { name: rx('Delete', 'Hapus') }).first().click();
  }
  const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: rx('Delete', 'Hapus', 'Yes', 'Ya') }).last();
  if (await confirm.waitFor({ timeout: 5_000 }).then(() => true, () => false)) await confirm.click();
  return expect(page.getByRole('main').getByText(name)).toHaveCount(0, { timeout: 15_000 }).then(() => true, () => false);
}
