/**
 * Pengaturan proyek: membaca file env (URL, akun QA, timeout) dan menyediakannya
 * sebagai konstanta TypeScript. Semua file lain cukup `import { env } from '../config/env'`.
 *
 * Dua lingkungan, dipilih lewat variabel TEST_ENV (script npm sudah mengaturnya):
 *   TEST_ENV=staging (default) -> file `.env`       (staging-app / staging-pbo)
 *   TEST_ENV=prod              -> file `.env.prod`  (app.optimark.ai / pbo.optimark.ai)
 * File prod dibaca SENDIRI (tanpa .env) supaya akun staging tidak pernah terpakai di prod.
 */
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

/** Folder root proyek (dua level di atas src/config). */
export const ROOT = path.resolve(__dirname, '..', '..');

/** Lingkungan yang didukung. */
type TestEnv = 'staging' | 'prod';

const rawEnv = (process.env.TEST_ENV ?? 'staging').toLowerCase();
if (rawEnv !== 'staging' && rawEnv !== 'prod') {
  throw new Error(`TEST_ENV='${process.env.TEST_ENV}' tidak dikenal. Pakai 'staging' atau 'prod'.`);
}
/** Lingkungan run ini. */
export const TEST_ENV: TestEnv = rawEnv;

/** File env per lingkungan. */
const ENV_FILE = path.join(ROOT, TEST_ENV === 'prod' ? '.env.prod' : '.env');
/** Nama file env saja ('.env' / '.env.prod'), untuk pesan skip. */
export const ENV_FILE_NAME = path.basename(ENV_FILE);

/** Alamat bawaan kalau URL di file env kosong. */
const DEFAULT_URLS: Record<TestEnv, { app: string; pbo: string }> = {
  staging: { app: 'https://staging-app.optimark.ai', pbo: 'https://staging-pbo.optimark.ai' },
  prod: { app: 'https://app.optimark.ai', pbo: 'https://pbo.optimark.ai' },
};

// Baca file env supaya isinya bisa diambil lewat process.env
dotenv.config({ path: ENV_FILE, quiet: true });
keepHashInPasswords(ENV_FILE);

/**
 * dotenv menganggap `#` pada nilai TANPA kutip sebagai awal komentar, jadi USER_PASSWORD=00Abc##1 terbaca "00Abc".
 * Untuk variabel *PASSWORD, ambil nilai mentah satu baris penuh supaya tanda baca (#, !, dll.) ikut terbaca.
 * Nilai yang diberi kutip ("..." / '...') tetap diurus dotenv. Variabel yang sudah diset dari terminal tidak ditimpa.
 */
function keepHashInPasswords(file: string): void {
  if (!fs.existsSync(file)) return;
  const content = fs.readFileSync(file, 'utf-8');
  const parsed = dotenv.parse(content);
  for (const line of content.split(/?
/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]*PASSWORD)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const [, key, value] = match;
    if (!value.includes('#') || /^["'`]/.test(value)) continue;
    if (process.env[key] !== parsed[key]) continue; // diset dari luar file, biarkan
    process.env[key] = value;
  }
}

/** Ambil angka dari .env; pakai `fallback` kalau kosong atau bukan angka. */
function num(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && process.env[name] ? value : fallback;
}

export const env = {
  /** Lingkungan run ini ('staging' | 'prod'). */
  name: TEST_ENV,
  /** Alamat aplikasi Optimark tanpa garis miring di belakang. */
  baseUrl: (process.env.BASE_URL || DEFAULT_URLS[TEST_ENV].app).replace(/\/+$/, ''),
  /** Alamat PBO / Back Office (sanity test PBO) tanpa garis miring di belakang. */
  pboUrl: (process.env.PBO_URL || DEFAULT_URLS[TEST_ENV].pbo).replace(/\/+$/, ''),
  /** false (default) = browser TAMPIL; true = berjalan tanpa tampilan. */
  headless: (process.env.HEADLESS ?? 'false').toLowerCase() === 'true',
  /** Jeda tiap aksi (ms). 1000 = 1 detik supaya jalannya test mudah diikuti. */
  slowMo: num('SLOW_MO', 1000),
  /** Batas tunggu aksi biasa (klik, isi teks, dll). */
  defaultTimeoutMs: num('DEFAULT_TIMEOUT_MS', 10_000),
  /** Batas tunggu proses AI generate (bisa lama, video beberapa menit). */
  generateTimeoutMs: num('GENERATE_TIMEOUT_MS', 240_000),
};

/**
 * Folder penyimpan sesi login supaya tiap akun hanya login sekali (berisi cookies).
 * Staging tetap di auth/ (dipakai juga test E2E), prod terpisah di auth/prod/ supaya sesi tidak tercampur.
 */
export const AUTH_DIR = TEST_ENV === 'prod' ? path.join(ROOT, 'auth', 'prod') : path.join(ROOT, 'auth');

/** Hentikan config yang hanya boleh untuk staging (E2E / cek UI) kalau TEST_ENV=prod. */
export function assertStaging(configName: string): void {
  if (TEST_ENV === 'prod') {
    throw new Error(`${configName} hanya untuk staging. Di prod hanya sanity test: npm run test:sanity:prod`);
  }
}

/** Peran akun yang dikenal test. */
export type Role = 'default' | 'userB' | 'newUser';

/** Peran akun -> awalan variabel di .env (USER_EMAIL, USER_B_EMAIL, ...). */
const PREFIX: Record<Role, string> = {
  default: 'USER', // akun QA utama (wajib diisi)
  userB: 'USER_B', // akun kedua, untuk test isolasi data
  newUser: 'NEW_USER', // akun yang belum onboarding
};

/** Email dan password sebuah peran akun (string kosong kalau belum diisi di .env). */
export function credentials(role: Role): { email: string; password: string } {
  const prefix = PREFIX[role];
  return { email: process.env[`${prefix}_EMAIL`] ?? '', password: process.env[`${prefix}_PASSWORD`] ?? '' };
}

/**
 * Akun PBO (login lewat SSO sso.usahakreatif.co.id). PBO_EMAIL / PBO_PASSWORD = akun Super Admin;
 * PBO_B_EMAIL / PBO_B_PASSWORD = akun staf kedua (opsional) untuk persetujuan refund maker-checker.
 */
export function pboCredentials(second = false): { email: string; password: string } {
  const prefix = second ? 'PBO_B' : 'PBO';
  return { email: process.env[`${prefix}_EMAIL`] ?? '', password: process.env[`${prefix}_PASSWORD`] ?? '' };
}

/** Lokasi file sesi login untuk sebuah peran, mis. auth/default.json. */
export function authFile(role: Role): string {
  return path.join(AUTH_DIR, `${role}.json`);
}
