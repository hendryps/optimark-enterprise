/**
 * Konfigurasi Playwright: suite FLOW POSITIF di STAGING -> folder tests/staging/positive/.
 *
 * Versi prod ada di tests/prod/positive/ (playwright.prod.config.ts). Di staging semua test ikut jalan
 * (termasuk generate AI dan CRUD), karena data & token staging aman dipakai.
 * Akun dibaca dari file `.env` (USER_EMAIL / USER_PASSWORD).
 *
 * Cara menjalankan:
 *   npm run test:staging:positive                       -> semua test
 *   npm run test:staging:positive -- --grep "IMG-|VID-" -> sebagian test
 *   npm run report:staging:positive                     -> buka laporan HTML
 */
import { defineConfig } from '@playwright/test';
import { env, TEST_ENV } from './src/config/env';

if (TEST_ENV !== 'staging') {
  throw new Error('playwright.positive.staging.config.ts hanya untuk staging. Jalankan lewat: npm run test:staging:positive');
}

export default defineConfig({
  testDir: './tests/staging/positive',
  globalSetup: './src/config/global-setup.ts',
  workers: 1, // akun QA dipakai bersama, jalan satu per satu
  fullyParallel: false,
  retries: 0,
  timeout: 5 * 60_000,
  expect: { timeout: env.defaultTimeoutMs },
  reporter: [['list'], ['html', { outputFolder: 'reports/positive-staging/html', open: 'never' }]],
  outputDir: 'reports/positive-staging/results',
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
