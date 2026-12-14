/**
 * CONFIG: FLOW POSITIF PROD  ->  folder tests/prod/positive/
 *
 * Untuk apa?  Memastikan semua fitur utama JALAN di prod (app.optimark.ai).
 *             Isi test-nya ada di src/positive/ (dipakai bersama versi staging).
 * Akun:       file .env.prod (BUKAN .env, supaya akun staging tidak pernah terpakai di prod).
 * Laporan:    reports/prod-positive/html/
 *
 * PENTING: prod dilindungi Cloudflare. Test otomatis membuka Chrome asli; kalau muncul
 * "Verify you are human", centang sekali lalu biarkan jendelanya terbuka.
 *
 * Cara menjalankan di terminal:
 *   npm run test:prod:positive               -> test AMAN saja (tidak pakai token, tidak ubah data)
 *   npm run test:prod:positive:destructive   -> + test yang membuat/mengubah/menghapus data prod
 *   npm run test:prod:positive:tokens        -> + test yang memakai token AI asli
 *   npm run test:prod:positive:all           -> semuanya
 *   npm run test:prod:positive -- --grep "IMG-01"   -> satu test case
 *   npm run report:prod:positive             -> buka laporan HTML
 */
import { defineConfig } from '@playwright/test';
import { env, ENV_FILE_NAME, TEST_ENV } from './src/config/env';

/** Alamat aplikasi Optimark PROD. Satu-satunya alamat yang diizinkan config ini (pengaman salah tembak). */
export const PROD_APP_URL = 'https://app.optimark.ai';

// Pengaman 1: config ini khusus prod.
if (TEST_ENV !== 'prod') {
  throw new Error('playwright.prod.positive.config.ts hanya untuk prod. Jalankan lewat: npm run test:prod:positive');
}
// Pengaman 2: alamat di .env.prod harus benar-benar alamat prod.
if (env.baseUrl !== PROD_APP_URL) {
  throw new Error(`BASE_URL di ${ENV_FILE_NAME} = '${env.baseUrl}', seharusnya ${PROD_APP_URL}. Perbaiki dulu supaya test tidak salah tembak.`);
}

// Test "berat" (@tokens / @destructive) dilewati kecuali diminta lewat PROD_INCLUDE (diisi oleh script npm).
// Sengaja BUKAN variabel INCLUDE milik staging, supaya nilai INCLUDE yang tertinggal di terminal
// tidak ikut menyentuh data prod.
const include = (process.env.PROD_INCLUDE ?? '').toLowerCase();
const excluded: string[] = [];
if (include !== 'tokens' && include !== 'all') excluded.push('@tokens');
if (include !== 'destructive' && include !== 'all') excluded.push('@destructive');

export default defineConfig({
  testDir: './tests/prod/positive',
  globalSetup: './src/config/global-setup-prod.ts', // cek awal: berhenti cepat kalau prod diblokir Cloudflare
  workers: 1, // akun QA dipakai bersama, jalan satu per satu
  fullyParallel: false,
  retries: 0,
  timeout: 5 * 60_000, // test generate AI bisa lama
  expect: { timeout: env.defaultTimeoutMs },
  grepInvert: excluded.length ? new RegExp(excluded.join('|')) : undefined,
  reporter: [['list'], ['html', { outputFolder: 'reports/prod-positive/html', open: 'never' }]],
  outputDir: 'reports/prod-positive/results',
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
  projects: [{ name: 'prod-positive', testDir: './tests/prod/positive', use: { browserName: 'chromium', channel: 'chrome' } }],
});
