/**
 * CONFIG: FLOW POSITIF STAGING  ->  folder tests/staging/positive/
 *
 * Untuk apa?  Memastikan semua fitur utama JALAN (generate sampai jadi, CRUD, top-up) di staging.
 *             Isi test-nya ada di src/positive/ (dipakai bersama versi prod).
 * Akun:       file .env (USER_EMAIL / USER_PASSWORD).
 * Laporan:    reports/staging-positive/html/
 *
 * Di staging SEMUA test langsung jalan, termasuk yang memakai token dan mengubah data (data staging aman).
 *
 * Cara menjalankan di terminal:
 *   npm run test:staging:positive                         -> semua test (17)
 *   npm run test:staging:positive -- --grep "IMG-|VID-"   -> sebagian test
 *   npm run report:staging:positive                       -> buka laporan HTML
 */
import { defineConfig } from '@playwright/test';
import { env, TEST_ENV } from './src/config/env';

// Pengaman: config ini khusus staging.
if (TEST_ENV !== 'staging') {
  throw new Error('playwright.staging.positive.config.ts hanya untuk staging. Jalankan lewat: npm run test:staging:positive');
}

export default defineConfig({
  testDir: './tests/staging/positive',
  globalSetup: './src/config/global-setup.ts', // dijalankan sekali di awal: reset akun dummy
  workers: 1, // satu per satu: akun QA dipakai bersama
  fullyParallel: false,
  retries: 0,
  timeout: 5 * 60_000,
  expect: { timeout: env.defaultTimeoutMs },
  reporter: [['list'], ['html', { outputFolder: 'reports/staging-positive/html', open: 'never' }]],
  outputDir: 'reports/staging-positive/results',
  metadata: { environment: 'staging', app: env.baseUrl },
  use: {
    baseURL: env.baseUrl,
    headless: env.headless,
    launchOptions: { slowMo: 0 }, // flow positif: tanpa jeda supaya cepat
    actionTimeout: env.defaultTimeoutMs,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'staging-positive', use: { browserName: 'chromium', channel: 'chrome' } }],
});
