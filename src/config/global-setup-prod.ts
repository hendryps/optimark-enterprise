/**
 * Global setup KHUSUS test prod (playwright.prod.positive.config.ts dan playwright.sanity.config.ts saat TEST_ENV=prod):
 * setup biasa + PREFLIGHT Cloudflare.
 *
 * Preflight membuka halaman login prod sekali di Chrome:
 *   1. Form login langsung tampil (header bypass / cookie tersimpan masih berlaku) -> lanjut.
 *   2. Muncul Cloudflare "Verify you are human" -> centang diklik otomatis; kalau belum lolos dan browser
 *        TAMPIL (HEADLESS=false), QA mencentang manual (batas waktu CF_MANUAL_TIMEOUT_SEC, default 180 detik),
 *        lalu cookie Cloudflare disimpan ke auth/prod/cloudflare.json dan dipakai semua test di run ini.
 *   3. Selain itu run dihentikan dengan pesan jelas (daripada puluhan test gagal karena timeout).
 *
 * Lewati preflight: SKIP_PROD_PREFLIGHT=true.
 */
import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { env, ENV_FILE_NAME } from './env';
import globalSetup from './global-setup';
import { connectProdChrome, PROD_CHROME_CDP } from './prod-chrome';
import { applyProdAccess, CHALLENGE_TEXT, isCloudflareChallenge, CLOUDFLARE_STATE_FILE, passCloudflare, prodExtraHeaders, saveCloudflareCookies } from './prod-access';

/** Kotak "Email or username" di halaman login (tanda halaman login sudah terbuka, bukan halaman Cloudflare). */
function loginField(page: Page) {
  return page.getByRole('textbox', { name: /Email or username|Email atau username/i });
}

export default async function prodGlobalSetup(): Promise<void> {
  await globalSetup();
  if ((process.env.SKIP_PROD_PREFLIGHT ?? '').toLowerCase() === 'true') return;

  // Mode Chrome asli: pakai profil utama Chrome itu (tempat QA mencentang Cloudflare) untuk mengambil cookie-nya.
  const browser = PROD_CHROME_CDP ? await connectProdChrome() : await chromium.launch({ channel: 'chrome', headless: env.headless });
  let page: Page | undefined;
  try {
    const context: BrowserContext = PROD_CHROME_CDP ? browser.contexts()[0] : await browser.newContext({ baseURL: env.baseUrl });
    if (!PROD_CHROME_CDP) await applyProdAccess(context);
    page = await context.newPage();
    const response = await page.goto(`${env.baseUrl}/login`, { timeout: 30_000 }).catch(() => null);
    // Challenge Cloudflare kadang lolos sendiri dalam beberapa detik, jadi tunggu form login dulu.
    if (await loginField(page).waitFor({ timeout: 15_000 }).then(() => true, () => false)) {
      await saveCloudflareCookies(context); // perbarui cookie supaya masa berlakunya panjang
      return;
    }

    // Chrome asli yang sudah login dialihkan dari /login ke dashboard: cukup pastikan bukan halaman Cloudflare.
    if (PROD_CHROME_CDP && !(await isCloudflareChallenge(page))) {
      await saveCloudflareCookies(context);
      return;
    }

    const challenge = (await page.getByText(CHALLENGE_TEXT).count()) > 0 || response?.status() === 403;
    if (!challenge) {
      throw new Error(`PREFLIGHT GAGAL: halaman login ${env.baseUrl}/login tidak tampil (HTTP ${response?.status() ?? 'tidak ada respons'}).`);
    }

    // Klik centang otomatis dulu; kalau belum lolos dan browser tampil, tunggu centang manual.
    const seconds = Number(process.env.CF_MANUAL_TIMEOUT_SEC ?? 180);
    if (await passCloudflare(page, seconds * 1000)) {
      if (await loginField(page).waitFor({ timeout: 20_000 }).then(() => true, () => false)) {
        const saved = await saveCloudflareCookies(context);
        console.log(`Cloudflare lolos. ${saved} cookie disimpan ke ${CLOUDFLARE_STATE_FILE}.
`);
        return;
      }
    }

    const headers = Object.keys(prodExtraHeaders());
    throw new Error(
      [
        `PREFLIGHT GAGAL: ${env.baseUrl} menampilkan Cloudflare "Performing security verification" (HTTP ${response?.status() ?? '-'}).`,
        env.headless
          ? `Jalankan dengan HEADLESS=false di ${ENV_FILE_NAME} supaya centang Cloudflare bisa diklik manual.`
          : 'Centang Cloudflare tidak diselesaikan dalam batas waktu, atau Cloudflare terus mengulang verifikasi untuk browser otomatis.',
        headers.length
          ? `Header PROD_EXTRA_HEADERS (${headers.join(', ')}) sudah dikirim tetapi belum diterima Cloudflare; cek aturan WAF-nya.`
          : `Solusi permanen: minta tim DevOps membuat pengecualian Cloudflare untuk QA, lalu isi PROD_EXTRA_HEADERS di ${ENV_FILE_NAME} (lihat src/config/prod-access.ts).`,
      ].join('\n'),
    );
  } finally {
    if (PROD_CHROME_CDP) await page?.close().catch(() => undefined); // Chrome asli jangan ditutup
    await browser.close();
  }
}
