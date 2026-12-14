/**
 * CONFIG: E2E STAGING  ->  folder tests/staging/e2e/
 *
 * Untuk apa?  Test lengkap per menu (positif & negatif) di staging-app.optimark.ai.
 * Akun:       file .env (USER_EMAIL / USER_PASSWORD).
 * Laporan:    reports/staging-e2e/html/
 *
 * Cara menjalankan di terminal:
 *   npm run test:staging:e2e                          -> test AMAN saja (tidak pakai token, tidak ubah data)
 *   npm run test:staging:e2e:tokens                   -> + test yang MEMAKAI TOKEN AI asli
 *   npm run test:staging:e2e:destructive              -> + test yang MENYIMPAN / MENGHAPUS data
 *   npm run test:staging:e2e:all                      -> semuanya
 *   npm run test:staging:e2e -- --grep "DASH-10"      -> satu test (cari berdasarkan ID di judul)
 *   npm run test:staging:e2e -- tests/staging/e2e/dashboard   -> satu menu
 *   npm run report:staging:e2e                        -> buka laporan HTML
 */
import { defineConfig } from '@playwright/test';
import { assertStaging, env } from './src/config/env';

// Pengaman: test E2E membuat & menghapus data, jadi DILARANG jalan ke prod.
assertStaging('playwright.staging.e2e.config.ts');

// Variabel INCLUDE (diisi oleh script npm) menentukan test "berat" mana yang ikut jalan.
// Test bertanda @tokens / @destructive dilewati kalau tidak diminta.
const include = (process.env.INCLUDE ?? '').toLowerCase();
const excluded: string[] = [];
if (include !== 'tokens' && include !== 'all') excluded.push('@tokens');
if (include !== 'destructive' && include !== 'all') excluded.push('@destructive');

export default defineConfig({
  testDir: './tests/staging/e2e',
  globalSetup: './src/config/global-setup.ts', // dijalankan sekali di awal: reset akun dummy
  workers: 1, // satu per satu: akun QA dipakai bersama + server punya batas percobaan (rate limit)
  fullyParallel: false,
  retries: 0, // test gagal tidak diulang, supaya masalah tidak tersembunyi
  timeout: 5 * 60_000, // satu test maksimal 5 menit (AI generate bisa lama)
  expect: { timeout: env.defaultTimeoutMs },
  grepInvert: excluded.length ? new RegExp(excluded.join('|')) : undefined,
  reporter: [['list'], ['html', { outputFolder: 'reports/staging-e2e/html', open: 'never' }]],
  outputDir: 'reports/staging-e2e/results', // screenshot, video, trace test yang gagal
  use: {
    baseURL: env.baseUrl,
    headless: env.headless, // HEADLESS=false di .env -> browser terlihat di layar
    launchOptions: { slowMo: env.slowMo }, // jeda tiap aksi supaya mudah diikuti mata
    actionTimeout: env.defaultTimeoutMs,
    navigationTimeout: 20_000, // maksimal 20 detik menunggu halaman termuat
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Video diatur di src/fixtures/sessions.ts (dilampirkan hanya untuk test yang gagal).
  },
  // Memakai Google Chrome yang terpasang di komputer (bukan Chromium bawaan Playwright).
  projects: [{ name: 'chrome', use: { browserName: 'chromium', channel: 'chrome' } }],
});
