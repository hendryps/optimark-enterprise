/**
 * Mode "Chrome asli" untuk PROD yang dilindungi Cloudflare.
 *
 * Chrome yang DIJALANKAN Playwright membawa penanda otomasi, sehingga Cloudflare menolak centang
 * "Verify you are human" (verifikasi berulang terus). Di mode ini Chrome dibuka NORMAL (profil khusus di
 * auth/prod/chrome-profile), QA mencentang Cloudflare di sana, lalu Playwright hanya MENUMPANG ke Chrome itu
 * lewat port debugging (connectOverCDP).
 *
 * Kalau Chrome-nya belum terbuka, test MEMBUKANYA OTOMATIS (sama seperti `npm run prod:chrome`).
 * Aktif kalau TEST_ENV=prod dan PROD_CHROME_CDP diisi di .env.prod, mis. PROD_CHROME_CDP=http://127.0.0.1:9222
 */
import { chromium, type Browser } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AUTH_DIR, env, ENV_FILE_NAME, TEST_ENV } from './env';

/** Alamat port debugging Chrome asli. Kosong = mode biasa (Playwright menjalankan Chrome sendiri). */
export const PROD_CHROME_CDP = TEST_ENV === 'prod' ? (process.env.PROD_CHROME_CDP ?? '').trim() : '';

/** Lokasi chrome.exe / Google Chrome yang umum (bisa ditimpa CHROME_PATH). */
function chromeExecutable(): string | undefined {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    path.join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ];
  return candidates.find((p): p is string => Boolean(p) && fs.existsSync(p as string));
}

/** Apakah port debugging Chrome sudah menjawab. */
async function chromeReady(): Promise<boolean> {
  try {
    const res = await fetch(`${PROD_CHROME_CDP.replace(/\/$/, '')}/json/version`, { signal: AbortSignal.timeout(2_000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Buka Chrome asli dengan port debugging (profil auth/prod/chrome-profile), lalu tunggu sampai siap. */
async function launchProdChrome(): Promise<void> {
  const exe = chromeExecutable();
  if (!exe) throw new Error('Google Chrome tidak ditemukan. Pasang Chrome atau isi CHROME_PATH dengan lokasi chrome.exe.');
  const port = new URL(PROD_CHROME_CDP).port || '9222';
  const profile = path.join(AUTH_DIR, 'chrome-profile');
  fs.mkdirSync(profile, { recursive: true });
  const child = spawn(exe, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', `${env.baseUrl}/login`], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  console.log(`\n[prod] Chrome belum terbuka -> dibuka otomatis (port ${port}). Centang Cloudflare di jendela itu kalau diminta.\n`);
  const until = Date.now() + 30_000;
  while (Date.now() < until) {
    if (await chromeReady()) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Chrome sudah dibuka tetapi port debugging ${port} tidak menjawab dalam 30 detik.`);
}

/** Sambungkan Playwright ke Chrome asli; buka Chrome-nya dulu kalau belum terbuka. */
export async function connectProdChrome(): Promise<Browser> {
  if (!(await chromeReady())) await launchProdChrome();
  try {
    return await chromium.connectOverCDP(PROD_CHROME_CDP, { slowMo: env.slowMo, timeout: 15_000 });
  } catch (error) {
    throw new Error(
      [
        `Tidak bisa tersambung ke Chrome di ${PROD_CHROME_CDP} (PROD_CHROME_CDP di ${ENV_FILE_NAME}).`,
        'Tutup semua jendela Chrome profil QA prod, lalu jalankan ulang test (atau buka manual: npm run prod:chrome).',
        `Detail: ${(error as Error).message.split('\n')[0]}`,
      ].join('\n'),
    );
  }
}
