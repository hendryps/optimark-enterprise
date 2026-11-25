/**
 * Konfigurasi Playwright KHUSUS sanity test (folder tests/sanity/).
 *
 * Test case diambil dari Google Sheet "Sanity Test — Optimark & PBO" (before vs after deployment):
 *   tests/sanity/optimark/  -> tab "Sanity Test - Optimark" (SAN-001 s/d SAN-074), staging-app.optimark.ai
 *   tests/sanity/pbo/       -> tab "Sanity Test - PBO"      (PBO-001 s/d PBO-069), staging-pbo.optimark.ai
 *
 * Cara menjalankan:
 *   npm run test:sanity                    -> semua sanity (aman: tanpa test token & tanpa ubah data)
 *   npm run test:sanity:optimark           -> hanya Optimark
 *   npm run test:sanity:pbo                -> hanya PBO
 *   npm run test:sanity -- --grep @high    -> hanya prioritas High
 *   npm run test:sanity:all                -> semuanya, termasuk @tokens dan @destructive
 *   npm run report:sanity                  -> buka laporan HTML
 */
import { defineConfig } from '@playwright/test';
import { env } from './src/config/env';

/** INCLUDE=tokens | destructive | all menentukan test "berat" mana yang ikut dijalankan (sama dengan E2E). */
const include = (process.env.INCLUDE ?? '').toLowerCase();
const excluded: string[] = [];
if (include !== 'tokens' && include !== 'all') excluded.push('@tokens');
if (include !== 'destructive' && include !== 'all') excluded.push('@destructive');

const chrome = { browserName: 'chromium' as const, channel: 'chrome' };

export default defineConfig({
  testDir: './tests/sanity',
  globalSetup: './src/config/global-setup.ts',
  workers: 1, // akun QA dipakai bersama + rate limit staging
  fullyParallel: false,
  retries: 0,
  timeout: 5 * 60_000, // test generate AI bisa lama
  expect: { timeout: env.defaultTimeoutMs },
  grepInvert: excluded.length ? new RegExp(excluded.join('|')) : undefined,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report-sanity', open: 'never' }]],
  outputDir: 'test-results-sanity',
  use: {
    headless: env.headless,
    launchOptions: { slowMo: env.slowMo },
    actionTimeout: env.defaultTimeoutMs,
    navigationTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'optimark', testDir: './tests/sanity/optimark', use: { ...chrome, baseURL: env.baseUrl } },
    { name: 'pbo', testDir: './tests/sanity/pbo', use: { ...chrome, baseURL: env.pboUrl } },
  ],
});
