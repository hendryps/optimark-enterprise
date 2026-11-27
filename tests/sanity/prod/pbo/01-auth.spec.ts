/**
 * Sanity PROD PBO — Auth (PBO-001 s/d PBO-003). Login PBO memakai SSO sso.usahakreatif.co.id
 * dengan akun PBO_EMAIL / PBO_PASSWORD di .env.prod.
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Salinan dari tests/sanity/staging, hanya test AMAN (tanpa @destructive / @tokens).
 */
import { ENV_FILE_NAME, pboCredentials } from '../../../../src/config/env';
import { pboSsoLogin } from '../../../../src/pages/pbo-page';
import { rx } from '../../../../src/utils/text';
import { expect, tc, test } from '../../../../src/fixtures/sanity';

const account = () => {
  const creds = pboCredentials();
  test.skip(!creds.email || !creds.password, `PBO_EMAIL / PBO_PASSWORD belum diisi di ${ENV_FILE_NAME}`);
  return creds;
};

test.describe('Prod PBO · Auth', () => {
  test('PBO-001 Login dengan SSO organisasi', tc('High'), async ({ pboAnon }) => {
    const { email, password } = account();
    const page = pboAnon.page;
    await pboAnon.goto('/');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await pboSsoLogin(page, email, password, page.url().replace(/^https?:\/\/[^/]+/, ''));
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(pboAnon.profileCard).toBeVisible();
    await expect(page.getByText(email).first()).toBeVisible();
  });

  test('PBO-002 Akses halaman tanpa login', tc('High'), async ({ pboAnon }) => {
    const { email, password } = account();
    const page = pboAnon.page;
    await pboAnon.goto('/client');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fclient/);
    await pboSsoLogin(page, email, password, '/login?returnTo=%2Fclient');
    await expect(page).toHaveURL(/\/client(\?|$)/);
  });

  test('PBO-003 Keluar dari PBO', tc('High'), async ({ pboAnon }) => {
    // Login di sesi tersendiri supaya "Keluar" tidak mematikan sesi bersama (auth/pbo.json).
    const { email, password } = account();
    const page = pboAnon.page;
    await pboSsoLogin(page, email, password);
    await pboAnon.profileCard.click();
    await page.getByRole('menuitem', { name: rx('Keluar') }).or(page.getByRole('button', { name: rx('Keluar') })).first().click();
    await expect(page).toHaveURL(/\/login|sso\./, { timeout: 20_000 });
    await pboAnon.goto('/dashboard');
    await expect(page).toHaveURL(/\/login|sso\./, { timeout: 20_000 });
  });
});
