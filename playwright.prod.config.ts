/**
 * Konfigurasi Playwright KHUSUS test di lingkungan PROD (folder tests/prod/).
 *
 *   tests/prod/sanity/  -> Sanity test migrasi server, sumber Google Sheet "Optimark Digimart",
 *                          tab "Migrasi Server" (SAN-001 s/d SAN-066).
 *
 * Akun & URL dibaca dari file `.env.prod` (TEST_ENV=prod sudah diatur oleh script npm).
 * Config ini MENOLAK berjalan kalau alamat aplikasi bukan PROD_APP_URL di bawah, supaya test prod tidak
 * pernah salah tembak ke staging (atau sebaliknya akun prod terpakai di staging).
 *
 * Cara menjalankan:
 *   npm run test:prod:sanity               -> test AMAN saja (tanpa @destructive dan @tokens)
 *   npm run test:prod:sanity:destructive   -> + test yang membuat/mengubah/menghapus data prod
 *   npm run test:prod:sanity:tokens        -> + test yang memakai token AI asli
 *   npm run test:prod:sanity:all           -> semuanya
 *   npm run report:prod:sanity             -> buka laporan HTML
 *   npm run test:prod:sanity -- --grep @high        -> hanya prioritas High
 *   npm run test:prod:sanity -- --grep "SAN-015"    -> satu test case
 */
import { defineConfig } from '@playwright/test';
import { env, ENV_FILE_NAME, TEST_ENV } from './src/config/env';

/** Alamat aplikasi Optimark PROD. Satu-satunya alamat yang diizinkan config ini. */
export const PROD_APP_URL = 'https://app.optimark.ai';

if (TEST_ENV !== 'prod') {
  throw new Error('playwright.prod.config.ts hanya untuk prod. Jalankan lewat: npm run test:prod:sanity');
}
if (env.baseUrl !== PROD_APP_URL) {
  throw new Error(`BASE_URL di ${ENV_FILE_NAME} = '${env.baseUrl}', seharusnya ${PROD_APP_URL}. Perbaiki dulu supaya test tidak salah tembak.`);
}

/**
 * Test "berat" dilewati kecuali diminta lewat PROD_INCLUDE (sengaja BUKAN variabel INCLUDE milik staging,
 * supaya nilai INCLUDE yang tertinggal di terminal tidak ikut menyentuh data prod):
 *   PROD_INCLUDE=destructive | tokens | all
 */
const include = (process.env.PROD_INCLUDE ?? '').toLowerCase();
const excluded: string[] = [];
if (include !== 'tokens' && include !== 'all') excluded.push('@tokens');
if (include !== 'destructive' && include !== 'all') excluded.push('@destructive');

export default defineConfig({
  testDir: './tests/prod',
  // Setup biasa + preflight: berhenti cepat dengan pesan jelas kalau prod diblokir Cloudflare.
  globalSetup: './src/config/global-setup-prod.ts',
  workers: 1, // akun QA dipakai bersama, jalan satu per satu
  fullyParallel: false,
  retries: 0,
  timeout: 5 * 60_000, // test generate AI bisa lama
  expect: { timeout: env.defaultTimeoutMs },
  grepInvert: excluded.length ? new RegExp(excluded.join('|')) : undefined,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report-prod', open: 'never' }]],
  outputDir: 'test-results-prod',
  metadata: { environment: 'prod', app: env.baseUrl, include: include || 'aman saja' },
  use: {
    baseURL: env.baseUrl,
    headless: env.headless,
    launchOptions: { slowMo: env.slowMo },
    actionTimeout: env.defaultTimeoutMs,
    navigationTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'prod-sanity', testDir: './tests/prod/sanity', use: { browserName: 'chromium', channel: 'chrome' } }],
});
