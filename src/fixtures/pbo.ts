/**
 * Fixture SANITY TEST: semua fixture biasa (app, anon, dashboard, mailbox, ...) + fixture PBO.
 *
 *   import { expect, tc, test } from '../../../../src/fixtures';   // dari tests/<staging|prod>/sanity/<app>/
 *
 *   test('PBO-004 Halaman Dashboard tampil normal', tc('High'), async ({ pbo }) => { ... });
 *
 * Fixture PBO:
 *   pbo         = PboPage di tab yang SUDAH login PBO (akun PBO_EMAIL / PBO_PASSWORD, lewat SSO)
 *   pboAnon     = PboPage di tab PBO TANPA login
 *   pboSecond   = PboPage yang login sebagai staf kedua (PBO_B_EMAIL / PBO_B_PASSWORD), untuk maker-checker
 *   pboOptional = PboPage login, ATAU null kalau akun PBO belum diisi (untuk test Optimark yang
 *                 membandingkan data dengan PBO tanpa harus di-skip)
 */
import type { Browser, TestInfo } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { AUTH_DIR, env, ENV_FILE_NAME, pboCredentials } from '../config/env';
import { applyProdAccess } from '../config/prod-access';
import { PboPage, pboSsoLogin } from '../pages/pbo-page';
import { authTest } from './auth';
import { openSession } from './sessions';

/** Sesi SSO dianggap segar 10 menit (sama dengan sesi Optimark). */
const STATE_MAX_AGE_MS = 10 * 60_000;

/** Login PBO sekali, simpan sesinya ke <AUTH_DIR>/pbo.json (pbo-b.json untuk staf kedua). Staging: auth/, prod: auth/prod/. */
async function pboState(browser: Browser, second: boolean): Promise<string | null> {
  const { email, password } = pboCredentials(second);
  if (!email || !password) return null;
  const file = path.join(AUTH_DIR, second ? 'pbo-b.json' : 'pbo.json');
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < STATE_MAX_AGE_MS) return file;

  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const context = await browser.newContext();
  await applyProdAccess(context);
  context.setDefaultTimeout(env.defaultTimeoutMs);
  context.setDefaultNavigationTimeout(30_000);
  const page = await context.newPage();
  try {
    await pboSsoLogin(page, email, password);
    await context.storageState({ path: file });
  } finally {
    await context.close();
  }
  return file;
}

/** Sama seperti pboState, tapi test di-SKIP (bukan error) kalau akun PBO belum diisi di file env. */
async function requiredState(browser: Browser, second: boolean, testInfo: TestInfo): Promise<string> {
  const file = await pboState(browser, second);
  const vars = second ? 'PBO_B_EMAIL / PBO_B_PASSWORD' : 'PBO_EMAIL / PBO_PASSWORD';
  testInfo.skip(!file, `Akun PBO belum diisi di ${ENV_FILE_NAME} (${vars})`);
  return file as string;
}

/** Fixture yang disediakan file ini. */
export interface PboFixtures {
  pbo: PboPage;
  pboAnon: PboPage;
  pboSecond: PboPage;
  pboOptional: PboPage | null;
}

export const pboTest = authTest.extend<PboFixtures>({
  pbo: async ({ browser }, use, testInfo) => {
    const session = await openSession(browser, { storageState: await requiredState(browser, false, testInfo), baseUrl: env.pboUrl });
    await use(new PboPage(session.page));
    await session.close();
  },
  pboSecond: async ({ browser }, use, testInfo) => {
    const session = await openSession(browser, { storageState: await requiredState(browser, true, testInfo), baseUrl: env.pboUrl });
    await use(new PboPage(session.page));
    await session.close();
  },
  pboAnon: async ({ browser }, use) => {
    const session = await openSession(browser, { baseUrl: env.pboUrl });
    await use(new PboPage(session.page));
    await session.close();
  },
  pboOptional: async ({ browser }, use) => {
    const file = await pboState(browser, false);
    if (!file) return use(null);
    const session = await openSession(browser, { storageState: file, baseUrl: env.pboUrl });
    await use(new PboPage(session.page));
    await session.close();
  },
});
