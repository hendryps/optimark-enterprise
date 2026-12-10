/**
 * Helper flow positif untuk suite flow positif (tests/prod/positive/ dan tests/staging/positive/).
 *
 * Dipelajari langsung dari app.optimark.ai (Des 2026):
 * - Image/Video Generator: setelah Generate, layar pindah ke tab History. Hasil sukses = <img>/<video> baru;
 *   hasil gagal = teks error di kartu History (mis. "AI service did not accept the request").
 * - Template generator meminta aset di slot "Upload ..., Required". Tiap slot punya <input type=file> sendiri,
 *   selalu yang paling akhir di DOM (sebelumnya ada satu input upload umum).
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../config/env';
import { firstInt, rx } from './text';

// ==================================================================== header & media
/** Saldo token di tombol "Token balance" pada header. */
export async function headerBalance(page: Page): Promise<number> {
  const button = page.getByRole('button', { name: rx('Token balance', 'Saldo token') }).first();
  await expect(button).toHaveText(/\d/, { timeout: 20_000 });
  return firstInt(await button.innerText());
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

// ==================================================================== konteks brand
/** Data brand akun QA dari Brand Hub > Brand Profile. */
export interface BrandContext {
  name: string;
  industry: string;
  description: string;
  /** true kalau industri kuliner / F&B. */
  food: boolean;
}

/** Baca nama, industri, dan deskripsi brand dari Brand Hub supaya prompt generate sesuai brand. */
export async function brandContext(page: Page): Promise<BrandContext> {
  await page.goto('/brand-hub/brand-profile');
  const form = page.getByRole('form', { name: 'Brand Profile' });
  const nameBox = form.getByRole('textbox', { name: /Company \/ Business Name/ });
  await expect(nameBox).toBeVisible({ timeout: 20_000 });
  const name = (await nameBox.inputValue()).trim() || 'brand kami';
  const industry = ((await form.getByRole('button', { name: /Industry/ }).first().innerText().catch(() => '')) || '').trim();
  const description = (await form.getByRole('textbox', { name: /Description/ }).inputValue().catch(() => '')).trim();
  const food = /food|beverage|kuliner|restoran|restaurant|cafe|kafe|kopi|coffee|makan/i.test(`${industry} ${description}`);
  test.info().annotations.push({ type: 'brand', description: `${name} · ${industry || '-'}` });
  return { name, industry, description, food };
}

/** Prompt generate yang sesuai brand. */
export const brandPrompt = {
  image: (b: BrandContext) =>
    b.food
      ? `Foto promosi menu andalan ${b.name}: sepiring nasi goreng spesial dengan telur mata sapi dan kerupuk di meja kayu, pencahayaan hangat, gaya fotografi makanan profesional, tanpa teks`
      : `Foto promosi produk unggulan ${b.name} (${b.industry}) di atas meja minimalis, pencahayaan studio lembut, gaya fotografi produk profesional, tanpa teks`,
  imageTemplate: (b: BrandContext) =>
    b.food ? `Tampilkan sebagai menu andalan ${b.name}, suasana hangat dan menggugah selera` : `Tampilkan sebagai produk unggulan ${b.name}, kesan bersih dan premium`,
  video: (b: BrandContext) =>
    b.food
      ? `Video promosi pendek ${b.name}: close-up nasi goreng spesial panas di atas piring, uap mengepul, kamera bergerak perlahan, suasana restoran hangat`
      : `Video promosi pendek produk unggulan ${b.name}, kamera berputar perlahan mengelilingi produk, pencahayaan studio lembut`,
  videoTemplate: (b: BrandContext) =>
    b.food ? `Promosikan menu andalan ${b.name} dengan suasana hangat dan ramah` : `Promosikan produk unggulan ${b.name} dengan kesan modern`,
  article: (b: BrandContext) =>
    b.food ? `Tips memilih menu makan siang praktis dan mengenyangkan di ${b.name}` : `Tips memilih ${b.industry || 'produk'} yang tepat untuk kebutuhan sehari-hari`,
  caption: (b: BrandContext) =>
    b.food
      ? `Promo menu andalan ${b.name} diskon 20% untuk makan siang, target pekerja kantoran`
      : `Promo produk unggulan ${b.name} diskon 20% minggu ini, target pelanggan baru`,
  bestTime: (b: BrandContext) => (b.food ? 'promo makan siang kuliner' : `promo ${b.industry || 'produk'}`),
  website: (b: BrandContext) =>
    b.food
      ? `Tambahkan section promo di halaman Beranda: menu andalan ${b.name} diskon 20% setiap makan siang`
      : `Tambahkan section promo di halaman Beranda: produk unggulan ${b.name} diskon 20% minggu ini`,
};

// ==================================================================== aset upload
const ASSET_DIR = path.join(ROOT, 'test-data', 'prod-assets');
const FALLBACK_IMAGE = path.join(ROOT, 'test-data', 'sample-image.jpg');
const FALLBACK_VIDEO = path.join(ROOT, 'test-data', 'sample-video.mp4');

/**
 * Aset untuk slot template. Isi folder test-data/prod-assets/ dengan foto asli supaya hasil AI layak:
 *   product.jpg (foto produk/menu), talent.jpg (foto orang/model), logo.png, video.mp4
 * Kalau file tidak ada, dipakai test-data/sample-image.jpg / sample-video.mp4.
 */
export function prodAsset(kind: 'product' | 'talent' | 'logo' | 'video'): string {
  const exts = kind === 'video' ? ['mp4', 'mov', 'webm'] : ['jpg', 'jpeg', 'png', 'webp'];
  for (const ext of exts) {
    const file = path.join(ASSET_DIR, `${kind}.${ext}`);
    if (fs.existsSync(file)) return file;
  }
  return kind === 'video' ? FALLBACK_VIDEO : FALLBACK_IMAGE;
}

/** Jenis aset yang cocok untuk label slot template, mis. "Upload avatar, Required". */
function assetForSlot(label: string, accept: string): string {
  if (/video/i.test(label) || (/video/.test(accept) && !/image/.test(accept))) return prodAsset('video');
  if (/avatar|talent|model|person|people|reviewer|face|wajah|orang/i.test(label)) return prodAsset('talent');
  if (/logo/i.test(label)) return prodAsset('logo');
  return prodAsset('product');
}

// ==================================================================== template generator
/** Kartu template (button yang berisi tombol "Use"). */
function templateCards(page: Page): Locator {
  return page.getByRole('main').getByRole('button').filter({ has: page.getByRole('button', { name: 'Use', exact: true }) });
}

/** Pakai satu template acak dari tab Templates. Mengembalikan nama template. */
export async function useRandomTemplate(page: Page): Promise<string> {
  const cards = templateCards(page);
  await expect(cards.first(), 'Daftar template tampil').toBeVisible({ timeout: 20_000 });
  const count = await cards.count();
  const card = cards.nth(Math.floor(Math.random() * count));
  const name = ((await card.getAttribute('aria-label')) ?? (await card.innerText()).split('\n')[0]).trim();
  await card.hover();
  await card.getByRole('button', { name: 'Use', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove template' }), 'Template terpasang').toBeVisible();
  test.info().annotations.push({ type: 'template', description: name });
  return name;
}

/** Isi semua slot aset wajib template yang sedang terpasang. Mengembalikan label slot yang diisi. */
export async function fillTemplateSlots(page: Page): Promise<string[]> {
  const main = page.getByRole('main');
  const slots = main.getByRole('button', { name: /, Required$/ });
  const labels = await slots.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
  // Input slot template selalu yang PALING AKHIR di DOM (sebelumnya ada input upload umum, 1 buah).
  const inputs = main.locator('input[type=file]');
  const total = await inputs.count();
  expect(total, 'Ada input file untuk setiap slot template').toBeGreaterThanOrEqual(labels.length);
  for (let i = 0; i < labels.length; i++) {
    const input = inputs.nth(total - labels.length + i);
    const accept = (await input.getAttribute('accept')) ?? '';
    const file = assetForSlot(labels[i], accept);
    await input.setInputFiles(file);
    test.info().annotations.push({ type: 'aset', description: `${labels[i]} <- ${path.relative(ROOT, file)}` });
  }
  // Slot terisi: label "Required" hilang dari slot.
  await expect(slots, 'Semua slot template terisi').toHaveCount(0, { timeout: 30_000 });
  return labels;
}

// ==================================================================== hasil generate
/** Teks error generate di kartu History. */
export function historyErrors(page: Page): Locator {
  return page
    .getByRole('main')
    .getByText(/did not accept|returned 500|internal server error|INTERNAL_ERROR|generation failed|failed to generate|gagal membuat|gagal generate/i)
    .filter({ visible: true });
}

/** Biaya di tombol Generate, mis. "70 / Image" -> 70. */
export async function generateCost(button: Locator): Promise<number> {
  return Number(((await button.innerText()).match(/[\d.,]+/)?.[0] ?? '0').replace(/[.,]/g, ''));
}

/** Snapshot src media + jumlah error di tab History SEBELUM generate. */
export async function historySnapshot(page: Page, tag: 'img' | 'video'): Promise<{ sources: Set<string>; errors: number }> {
  const main = page.getByRole('main');
  const history = main.getByRole('tab', { name: 'History' });
  const templates = main.getByRole('tab', { name: 'Templates' });
  await history.click();
  await page.waitForTimeout(2_000); // daftar History dimuat
  const sources = await mediaSources(page, tag);
  const errors = await historyErrors(page).count();
  await templates.click();
  await page.waitForTimeout(1_000);
  for (const src of await mediaSources(page, tag)) sources.add(src); // thumbnail template bukan hasil
  return { sources, errors };
}

/**
 * Tunggu hasil generate di tab History: lolos kalau muncul <img>/<video> BARU dan tidak ada proses berjalan;
 * gagal cepat kalau muncul teks error baru (mis. "AI service did not accept the request").
 */
export async function waitGenerated(
  page: Page,
  tag: 'img' | 'video',
  before: { sources: Set<string>; errors: number },
  timeoutMs: number,
): Promise<Locator> {
  const main = page.getByRole('main');
  const history = main.getByRole('tab', { name: 'History' });
  if ((await history.getAttribute('aria-selected')) !== 'true') await history.click();
  const started = Date.now();
  let found = '';
  await expect
    .poll(
      async () => {
        const errors = historyErrors(page);
        if ((await errors.count()) > before.errors) {
          const text = (await errors.first().innerText()).trim();
          throw new Error(`Generate GAGAL di prod setelah ${Math.round((Date.now() - started) / 1000)} detik: "${text}"`);
        }
        found = [...(await mediaSources(page, tag))].find((src) => !before.sources.has(src)) ?? '';
        const busy = await main.getByRole('progressbar').count();
        return found && !busy ? 'selesai' : `menunggu (progress: ${busy})`;
      },
      { timeout: timeoutMs, intervals: [5_000], message: `Hasil ${tag === 'img' ? 'gambar' : 'video'} tidak muncul dalam ${Math.round(timeoutMs / 60_000)} menit` },
    )
    .toBe('selesai');
  test.info().annotations.push({ type: 'durasi', description: `Hasil muncul setelah ${Math.round((Date.now() - started) / 1000)} detik` });
  const all = main.locator(tag);
  const sources = await all.evaluateAll((els) =>
    els.map((el) => {
      const media = el as HTMLImageElement & HTMLVideoElement;
      return media.currentSrc || media.src || el.querySelector('source')?.getAttribute('src') || '';
    }),
  );
  return all.nth(Math.max(0, sources.indexOf(found)));
}
