/**
 * Mode "Chrome asli" untuk PROD yang dilindungi Cloudflare.
 *
 * Chrome yang DIJALANKAN Playwright membawa penanda otomasi, sehingga Cloudflare menolak centang
 * "Verify you are human" (verifikasi berulang terus). Di mode ini Chrome dibuka NORMAL oleh QA
 * (npm run prod:chrome, profil khusus di auth/prod/chrome-profile), QA mencentang Cloudflare di sana,
 * lalu Playwright hanya MENUMPANG ke Chrome itu lewat port debugging (connectOverCDP).
 *
 * Aktif kalau TEST_ENV=prod dan PROD_CHROME_CDP diisi di .env.prod, mis. PROD_CHROME_CDP=http://127.0.0.1:9222
 */
import { chromium, type Browser } from '@playwright/test';
import path from 'node:path';
import { AUTH_DIR, env, ENV_FILE_NAME, TEST_ENV } from './env';

/** Alamat port debugging Chrome asli. Kosong = mode biasa (Playwright menjalankan Chrome sendiri). */
export const PROD_CHROME_CDP = TEST_ENV === 'prod' ? (process.env.PROD_CHROME_CDP ?? '').trim() : '';

/** Folder profil Chrome khusus QA prod (cookie Cloudflare & login tersimpan di sini). */
export const PROD_CHROME_PROFILE = path.join(AUTH_DIR, 'chrome-profile');

/** Sambungkan Playwright ke Chrome asli yang sudah dibuka lewat `npm run prod:chrome`. */
export async function connectProdChrome(): Promise<Browser> {
  try {
    return await chromium.connectOverCDP(PROD_CHROME_CDP, { slowMo: env.slowMo, timeout: 15_000 });
  } catch (error) {
    throw new Error(
      [
        `Tidak bisa tersambung ke Chrome di ${PROD_CHROME_CDP} (PROD_CHROME_CDP di ${ENV_FILE_NAME}).`,
        'Buka dulu Chrome-nya dengan: npm run prod:chrome   (biarkan jendelanya tetap terbuka selama test).',
        `Detail: ${(error as Error).message.split('\n')[0]}`,
      ].join('\n'),
    );
  }
}
