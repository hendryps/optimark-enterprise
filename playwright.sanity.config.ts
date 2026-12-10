/**
 * Konfigurasi Playwright KHUSUS sanity test (folder tests/<staging|prod>/sanity/), untuk DUA lingkungan:
 *
 *   TEST_ENV=staging (default) -> tests/staging/sanity/  + file .env       (staging-app / staging-pbo)
 *   TEST_ENV=prod              -> tests/prod/sanity/     + file .env.prod  (app.optimark.ai / pbo.optimark.ai)
 *
 * Tiap lingkungan punya 2 project: `optimark` (aplikasi client) dan `pbo` (back office).
 * Test case diambil dari Google Sheet "Sanity Test — Optimark & PBO" (before vs after deployment).
 *
 * Cara menjalankan (TEST_ENV sudah diatur oleh script):
 *   npm run test:sanity:staging            -> staging, test aman (tanpa token & tanpa ubah data)
 *   npm run test:sanity:staging:optimark   -> staging, hanya Optimark
 *   npm run test:sanity:staging:pbo        -> staging, hanya PBO
 *   npm run test:sanity:staging:all        -> staging, termasuk @tokens dan @destructive
 *   npm run test:sanity:prod               -> prod (selalu tanpa @tokens & @destructive)
 *   npm run test:sanity:prod:optimark / test:sanity:prod:pbo
 *   npm run report:sanity:staging / report:sanity:prod
 */
import { defineConfig } from '@playwright/test';
import { env, TEST_ENV } from './src/config/env';

/**
 * Test "berat": @tokens (memakai token AI) dan @destructive (membuat/mengubah/menghapus data).
 * Staging: ikut hanya kalau INCLUDE=tokens | destructive | all.
 * Prod: SELALU dikecualikan, apa pun nilai INCLUDE (pengaman supaya data & token prod tidak tersentuh).
 */
const include = TEST_ENV === 'prod' ? '' : (process.env.INCLUDE ?? '').toLowerCase();
const excluded: string[] = [];
if (include !== 'tokens' && include !== 'all') excluded.push('@tokens');
if (include !== 'destructive' && include !== 'all') excluded.push('@destructive');

const chrome = { browserName: 'chromium' as const, channel: 'chrome' };
const folder = `./tests/${TEST_ENV}/sanity`;

export default defineConfig({
  testDir: folder,
  // Prod: preflight Cloudflare (centang manual sekali bila diminta, lihat src/config/global-setup-prod.ts).
  globalSetup: TEST_ENV === 'prod' ? './src/config/global-setup-prod.ts' : './src/config/global-setup.ts',
  workers: 1, // akun QA dipakai bersama + rate limit server
  fullyParallel: false,
  retries: 0,
  timeout: 5 * 60_000, // test generate AI bisa lama
  expect: { timeout: env.defaultTimeoutMs },
  grepInvert: excluded.length ? new RegExp(excluded.join('|')) : undefined,
  reporter: [
    ['list'],
    ['html', { outputFolder: `reports/sanity-${TEST_ENV}/html`, open: 'never' }],
  ],
  outputDir: `reports/sanity-${TEST_ENV}/results`,
  metadata: { environment: TEST_ENV, app: env.baseUrl, pbo: env.pboUrl },
  use: {
    headless: env.headless,
    launchOptions: { slowMo: env.slowMo },
    actionTimeout: env.defaultTimeoutMs,
    navigationTimeout: 20_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'optimark', testDir: `${folder}/optimark`, use: { ...chrome, baseURL: env.baseUrl } },
    { name: 'pbo', testDir: `${folder}/pbo`, use: { ...chrome, baseURL: env.pboUrl } },
  ],
});
