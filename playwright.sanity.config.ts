/**
 * CONFIG: SANITY (STAGING atau PROD)  ->  folder tests/staging/sanity/ ATAU tests/prod/sanity/
 *
 * Untuk apa?  Checklist cepat sebelum & sesudah deploy, diambil dari Google Sheet
 *             "Sanity Test — Optimark & PBO". ID & judul test sama dengan sheet (SAN-xxx, PBO-xxx).
 *
 * Satu config untuk DUA lingkungan, dipilih lewat TEST_ENV (sudah diisi oleh script npm):
 *   TEST_ENV=staging -> tests/staging/sanity/  + akun dari .env       Laporan: reports/staging-sanity/html/
 *   TEST_ENV=prod    -> tests/prod/sanity/     + akun dari .env.prod  Laporan: reports/prod-sanity/html/
 *
 * Tiap lingkungan punya 2 bagian (project): `optimark` (aplikasi client) dan `pbo` (back office).
 *
 * Cara menjalankan di terminal:
 *   npm run test:staging:sanity             -> staging, test aman (tanpa token & tanpa ubah data)
 *   npm run test:staging:sanity:optimark    -> staging, hanya Optimark
 *   npm run test:staging:sanity:pbo         -> staging, hanya PBO
 *   npm run test:staging:sanity:all         -> staging, termasuk @tokens dan @destructive
 *   npm run test:prod:sanity                -> prod (SELALU tanpa @tokens & @destructive)
 *   npm run test:prod:sanity:optimark / test:prod:sanity:pbo
 *   npm run test:staging:sanity -- --grep @high    -> hanya prioritas High
 *   npm run report:staging:sanity / report:prod:sanity
 */
import { defineConfig } from '@playwright/test';
import { env, TEST_ENV } from './src/config/env';

// Test "berat": @tokens (memakai token AI) dan @destructive (membuat/mengubah/menghapus data).
// Staging: ikut hanya kalau INCLUDE=tokens | destructive | all.
// Prod: SELALU dilewati, apa pun nilai INCLUDE (pengaman supaya data & token prod tidak tersentuh).
const include = TEST_ENV === 'prod' ? '' : (process.env.INCLUDE ?? '').toLowerCase();
const excluded: string[] = [];
if (include !== 'tokens' && include !== 'all') excluded.push('@tokens');
if (include !== 'destructive' && include !== 'all') excluded.push('@destructive');

// Memakai Google Chrome yang terpasang di komputer.
const chrome = { browserName: 'chromium' as const, channel: 'chrome' };
const folder = `./tests/${TEST_ENV}/sanity`; // tests/staging/sanity atau tests/prod/sanity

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
    ['html', { outputFolder: `reports/${TEST_ENV}-sanity/html`, open: 'never' }],
  ],
  outputDir: `reports/${TEST_ENV}-sanity/results`,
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
