/**
 * Konfigurasi Playwright KHUSUS pengecekan UI/UX (folder tests/staging/ui-checking/).
 *
 * Terpisah dari playwright.config.ts (yang untuk test E2E di folder tests/staging/e2e/) karena ini bukan test alur
 * pengguna, melainkan membandingkan tampilan staging dengan desain Figma.
 *
 * Cara menjalankan:
 *   npm run test:ui                 -> semua cek UI
 *   npm run test:ui -- --grep MLCK  -> hanya sebagian (contoh: Media Library)
 *   npm run report:ui               -> buka laporan HTML
 *   npm run test:ui:destructive     -> ikut menjalankan test @destructive (upload/buat/hapus data di staging)
 */
import { defineConfig } from '@playwright/test';
import { assertStaging, env } from './src/config/env';

// Test E2E / cek UI membuat & menghapus data, jadi tidak boleh diarahkan ke prod.
assertStaging('playwright.ui.config.ts (cek UI)');

/** Test @destructive (mengubah data staging) dilewati kecuali INCLUDE=destructive atau INCLUDE=all. */
const include = (process.env.INCLUDE ?? '').toLowerCase();
const runDestructive = include === 'destructive' || include === 'all';

export default defineConfig({
  testDir: './tests/staging', // membaca folder cek UI saja (lihat testMatch), bukan tests/staging/e2e
  testMatch: ['ui-compare/**/*.spec.ts', 'ui-checking/**/*.spec.ts'],
  grepInvert: runDestructive ? undefined : /@destructive/,
  globalSetup: './src/config/global-setup.ts',
  workers: 1, // akun QA dipakai bersama, jalan satu per satu
  fullyParallel: false,
  retries: 0,
  timeout: 2 * 60_000,
  expect: { timeout: env.defaultTimeoutMs },
  reporter: [['list'], ['html', { outputFolder: 'reports/ui-checking/html', open: 'never' }]],
  outputDir: 'reports/ui-checking/results', // hasil terpisah dari test E2E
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
