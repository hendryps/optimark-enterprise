/**
 * Akses otomatis ke PROD yang dilindungi Cloudflare.
 *
 * app.optimark.ai memasang Cloudflare bot challenge ("Performing security verification"), sehingga browser
 * Playwright tertahan di halaman itu (status 403) dan semua test prod gagal. Solusinya ada di sisi
 * Cloudflare (minta tim DevOps), lalu isi variabel ini di .env.prod:
 *
 *   PROD_EXTRA_HEADERS="X-QA-Bypass: <token-rahasia>"
 *     -> untuk aturan WAF "Skip" yang mengecek header rahasia, ATAU
 *   PROD_EXTRA_HEADERS="CF-Access-Client-Id: <id>; CF-Access-Client-Secret: <secret>"
 *     -> untuk Cloudflare Access service token.
 *   (Alternatif tanpa header: allowlist IP kantor/runner QA di Cloudflare.)
 *
 * Header HANYA ditambahkan ke request ke domain *.optimark.ai, tidak ke Google/Facebook/TikTok/Mailsac.
 *
 * Cara SEMENTARA (tanpa bantuan DevOps): centang manual sekali.
 *   Preflight (global-setup-prod.ts) membuka Chrome yang tampil di layar. Kalau muncul centang
 *   "Verify you are human", QA mencentangnya SENDIRI, lalu cookie Cloudflare (cf_clearance dkk.) disimpan ke
 *   auth/prod/cloudflare.json dan dipasang ke setiap konteks browser test lewat applyProdAccess().
 *   Cookie itu terikat ke IP + browser yang sama dan kedaluwarsa (biasanya 30 menit s/d beberapa jam);
 *   setelah kedaluwarsa preflight akan meminta centang lagi.
 *
 * Di staging (TEST_ENV=staging) fungsi ini tidak melakukan apa-apa.
 */
import type { BrowserContext, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { AUTH_DIR, env, TEST_ENV } from './env';

type Cookies = Parameters<BrowserContext['addCookies']>[0];

/** File cookie Cloudflare hasil centang manual. */
export const CLOUDFLARE_STATE_FILE = path.join(AUTH_DIR, 'cloudflare.json');

/** Cookie milik Cloudflare (bukan cookie sesi aplikasi). */
function isCloudflareCookie(name: string): boolean {
  return name === 'cf_clearance' || name.startsWith('__cf') || name.startsWith('cf_');
}

/** Cookie Cloudflare tersimpan yang belum kedaluwarsa. Kosong kalau belum pernah centang manual. */
export function savedCloudflareCookies(): Cookies {
  if (TEST_ENV !== 'prod' || !fs.existsSync(CLOUDFLARE_STATE_FILE)) return [];
  try {
    const cookies = JSON.parse(fs.readFileSync(CLOUDFLARE_STATE_FILE, 'utf-8')) as Cookies;
    const now = Date.now() / 1000;
    return cookies.filter((c) => c.expires === undefined || c.expires <= 0 || c.expires > now);
  } catch {
    return [];
  }
}

/** Simpan cookie Cloudflare dari konteks yang sudah lolos challenge. Mengembalikan jumlah cookie yang disimpan. */
export async function saveCloudflareCookies(context: BrowserContext): Promise<number> {
  const cookies = (await context.cookies()).filter((c) => isCloudflareCookie(c.name));
  if (!cookies.length) return 0;
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(CLOUDFLARE_STATE_FILE, JSON.stringify(cookies, null, 2));
  return cookies.length;
}

/** Header dari PROD_EXTRA_HEADERS ("Nama: nilai; Nama2: nilai2"). Kosong kalau tidak diisi. */
export function prodExtraHeaders(): Record<string, string> {
  if (TEST_ENV !== 'prod') return {};
  const headers: Record<string, string> = {};
  for (const part of (process.env.PROD_EXTRA_HEADERS ?? '').split(';')) {
    const index = part.indexOf(':');
    if (index <= 0) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (name && value) headers[name.toLowerCase()] = value;
  }
  return headers;
}

/** Apakah host termasuk domain Optimark (optimark.ai atau subdomainnya). */
function isOptimarkHost(url: URL): boolean {
  return url.hostname === 'optimark.ai' || url.hostname.endsWith('.optimark.ai');
}

/** Teks halaman challenge Cloudflare. */
export const CHALLENGE_TEXT = /Performing security verification|Verify you are human|Just a moment|Verifikasi bahwa Anda|security check/i;

/** Halaman sedang menampilkan challenge Cloudflare? */
export async function isCloudflareChallenge(page: Page): Promise<boolean> {
  if (page.isClosed()) return false;
  if (page.frames().some((f) => f.url().includes('challenges.cloudflare.com'))) return true;
  return (await page.getByText(CHALLENGE_TEXT).count().catch(() => 0)) > 0;
}

/** Klik centang Turnstile ("Verify you are human"). Kembali true kalau ada yang diklik. */
async function clickTurnstile(page: Page): Promise<boolean> {
  const frame = page.frames().find((f) => f.url().includes('challenges.cloudflare.com'));
  if (!frame) return false;
  // 1) Checkbox biasa di dalam iframe Turnstile.
  const checkbox = frame.locator('input[type="checkbox"]').first();
  if (await checkbox.isVisible().catch(() => false)) {
    return checkbox.click({ timeout: 3_000 }).then(() => true, () => false);
  }
  // 2) Checkbox di shadow DOM tertutup: klik koordinat kotak centang (sisi kiri iframe).
  const box = await (await frame.frameElement().catch(() => null))?.boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + 30, box.y + box.height / 2);
  return true;
}

/**
 * Lewati challenge Cloudflare di tab ini:
 *  1. tunggu sebentar (challenge kadang lolos sendiri),
 *  2. klik centang "Verify you are human" otomatis (dicoba beberapa kali),
 *  3. kalau browser tampil, tunggu QA mencentang manual sampai `manualMs`.
 * Setelah lolos, cookie Cloudflare disimpan supaya tab/konteks berikutnya tidak ditantang lagi.
 * Kembali true kalau challenge sudah hilang.
 */
export async function passCloudflare(page: Page, manualMs = 0): Promise<boolean> {
  const gone = async (ms: number) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      if (!(await isCloudflareChallenge(page))) return true;
      await page.waitForTimeout(500).catch(() => undefined);
    }
    return !(await isCloudflareChallenge(page));
  };

  if (await gone(3_000)) return true;
  for (let attempt = 0; attempt < 3; attempt++) {
    await clickTurnstile(page).catch(() => false);
    if (await gone(6_000)) break;
  }
  let passed = !(await isCloudflareChallenge(page));
  if (!passed && !env.headless && manualMs > 0) {
    console.log(`
[Cloudflare] Centang otomatis belum lolos. Centang "Verify you are human" di jendela Chrome (maks ${Math.round(manualMs / 1000)} detik).
`);
    await page.bringToFront().catch(() => undefined);
    passed = await gone(manualMs);
  }
  if (passed && !page.isClosed()) await saveCloudflareCookies(page.context()).catch(() => 0);
  return passed;
}

/** Batas tunggu centang manual saat challenge muncul di tengah test (detik). */
function manualTimeoutMs(): number {
  return Number(process.env.CF_MANUAL_TIMEOUT_SEC ?? 180) * 1000;
}

/** Setiap kali challenge Cloudflare muncul sebelum aksi/assert di tab ini, jalankan passCloudflare dulu. */
async function guardPage(page: Page): Promise<void> {
  await page
    .addLocatorHandler(page.getByText(CHALLENGE_TEXT).first(), async () => {
      await passCloudflare(page, manualTimeoutMs());
    }, { noWaitAfter: true })
    .catch(() => undefined);
}

/**
 * Pasang akses prod ke konteks browser ini:
 *  - cookie Cloudflare hasil centang sebelumnya (kalau ada),
 *  - centang Cloudflare otomatis di setiap tab baru (lalu manual kalau perlu), dan
 *  - header PROD_EXTRA_HEADERS di semua request ke *.optimark.ai (kalau diisi).
 */
export async function applyProdAccess(context: BrowserContext): Promise<void> {
  if (TEST_ENV !== 'prod') return;
  const cookies = savedCloudflareCookies();
  if (cookies.length) await context.addCookies(cookies);
  context.on('page', (page) => void guardPage(page));
  const extra = prodExtraHeaders();
  if (!Object.keys(extra).length) return;
  await context.route(isOptimarkHost, (route) => route.continue({ headers: { ...route.request().headers(), ...extra } }));
}
