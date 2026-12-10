/**
 * Buka Chrome ASLI (bukan Chrome Playwright) dengan port debugging untuk test PROD.
 *   npm run prod:chrome            -> port 9222 (atau PROD_CHROME_PORT)
 * Centang Cloudflare "Verify you are human" di jendela ini sekali, lalu jalankan test prod di terminal lain.
 * Profil terpisah di auth/prod/chrome-profile (Chrome menolak port debugging di profil utama).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const port = process.env.PROD_CHROME_PORT ?? '9222';
const profile = path.join(root, 'auth', 'prod', 'chrome-profile');
const url = process.argv[2] ?? 'https://app.optimark.ai/login';

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  path.join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].filter(Boolean);
const chrome = candidates.find((p) => fs.existsSync(p));
if (!chrome) {
  console.error('Chrome tidak ditemukan. Isi CHROME_PATH dengan lokasi chrome.exe.');
  process.exit(1);
}

fs.mkdirSync(profile, { recursive: true });
const child = spawn(
  chrome,
  [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', url],
  { detached: true, stdio: 'ignore' },
);
child.unref();
console.log(
  [
    `Chrome dibuka (port debugging ${port}, profil ${profile}).`,
    '1. Centang "Verify you are human" di jendela Chrome sampai halaman login Optimark muncul.',
    `2. Pastikan .env.prod berisi PROD_CHROME_CDP=http://127.0.0.1:${port}`,
    '3. Jalankan test prod di terminal ini, mis. npm run test:prod:positive:all atau npm run test:sanity:prod (Chrome jangan ditutup).',
  ].join('\n'),
);
