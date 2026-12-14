/**
 * CONFIG: UI CHECKING STAGING  ->  folder tests/staging/ui-checking/
 *
 * Untuk apa?  Membandingkan TAMPILAN staging dengan desain (Figma / artifact), termasuk tablet & HP.
 *             Nilai desain ada di src/ui-compare/design-spec.ts.
 * Akun:       file .env (USER_EMAIL / USER_PASSWORD).
 * Laporan:    reports/staging-ui/html/
 *
 * Cara menjalankan di terminal:
 *   npm run test:staging:ui                        -> semua cek UI (tanpa test yang mengubah data)
 *   npm run test:staging:ui:destructive            -> + test @destructive (upload/buat/hapus data staging)
 *   npm run test:staging:ui -- --grep MLCK         -> sebagian saja (contoh: Media Library)
 *   npm run report:staging:ui                      -> buka laporan HTML
 */
import { defineConfig } from '@playwright/test';
import { assertStaging, env } from './src/config/env';

// Pengaman: cek UI ada yang membuat & menghapus data, jadi DILARANG jalan ke prod.
assertStaging('playwright.staging.ui.config.ts');

// Test @destructive (mengubah data staging) dilewati kecuali INCLUDE=destructive atau INCLUDE=all.
const include = (process.env.INCLUDE ?? '').toLowerCase();
const runDestructive = include === 'destructive' || include === 'all';

export default defineConfig({
  testDir: './tests/staging/ui-checking',
  grepInvert: runDestructive ? undefined : /@destructive/,
  globalSetup: './src/config/global-setup.ts', // dijalankan sekali di awal: reset akun dummy
  workers: 1, // satu per satu: akun QA dipakai bersama
  fullyParallel: false,
  retries: 0,
  timeout: 2 * 60_000,
  expect: { timeout: env.defaultTimeoutMs },
  reporter: [['list'], ['html', { outputFolder: 'reports/staging-ui/html', open: 'never' }]],
  outputDir: 'reports/staging-ui/results',
  use: {
    baseURL: env.baseUrl,
    headless: env.headless,
    launchOptions: { slowMo: env.slowMo },
    actionTimeout: env.defaultTimeoutMs,
    navigationTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chrome', use: { browserName: 'chromium', channel: 'chrome' } }],
});
