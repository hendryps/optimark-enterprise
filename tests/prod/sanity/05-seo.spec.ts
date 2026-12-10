/**
 * Sanity PROD (migrasi server) — SEO (SAN-036 s/d SAN-040).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 *
 * Tidak ikut run default (menambah data prod, @destructive): SAN-039 (keyword baru di Rank Tracking).
 * Analisis memakai website company akun QA (Settings > Company); kalau belum diisi, test di-skip.
 */
import type { Locator } from '@playwright/test';
import { env } from '../../../src/config/env';
import { SEO_TABS, type SeoPage } from '../../../src/pages/seo-page';
import { expectHealthy } from '../../../src/utils/sanity';
import { rx } from '../../../src/utils/text';
import { expect, tc, test } from '../../../src/fixtures/sanity';

/** Website company akun QA dari data SEO, mis. 'https://kopisenja.id'. Kosong kalau belum diisi. */
async function companySite(seo: SeoPage): Promise<string> {
  const { client } = await seo.overviewData();
  return client?.website || (client?.domain ? `https://${client.domain}` : '');
}

/** Domain tanpa protokol, mis. 'kopisenja.id'. */
const domainOf = (site: string) => new URL(site).hostname.replace(/^www\./, '');

/** Klik tab SEO sampai benar-benar aktif (panel SEO render ulang saat data dimuat). */
async function openSeoTab(seo: SeoPage, name: string): Promise<Locator> {
  await expect(async () => {
    await seo.tab(name).click({ timeout: 3_000 });
    await expect(seo.tab(name)).toHaveAttribute('aria-selected', 'true', { timeout: 2_000 });
  }, `Tab '${name}'`).toPass({ timeout: 30_000 });
  return seo.page.getByRole('tabpanel', { name });
}

/** Tombol analisis di panel tab (Analyze / Explore / Search / Check). */
const analyzeButton = (panel: Locator) => panel.getByRole('button', { name: /^(Analy[sz]e|Explore|Search|Check|Cari|Analisis)\b/i }).first();

test.describe('Prod Sanity · SEO', () => {
  test('SAN-036 Analisis URL di SEO Overview', tc('High'), async ({ seo }) => {
    const site = await companySite(seo);
    test.skip(!site, 'Website company akun QA belum diisi (Settings > Company), tidak ada URL untuk dianalisis');
    const response = await seo.analyze(site);
    expect(response.ok(), `Analyze ${site} gagal: HTTP ${response.status()}`).toBe(true);
    await expect.poll(() => seo.isAnalyzed(), { message: 'Data Overview harus terisi', timeout: 60_000 }).toBe(true);
    await expect(seo.crashScreen).toHaveCount(0);
    await expectHealthy(seo.page);
  });

  test('SAN-037 Semua tab SEO bisa dibuka', tc('Medium'), async ({ seo }) => {
    // Site Audit dicek paling akhir supaya tab lain tetap teruji walau Site Audit crash.
    for (const name of [...SEO_TABS.filter((t) => t !== 'Overview' && t !== 'Site Audit'), 'Site Audit']) {
      const panel = await openSeoTab(seo, name);
      await seo.page.waitForTimeout(2_000); // crash muncul beberapa detik setelah data tab dimuat
      await expect(seo.crashScreen, `Tab '${name}' crash`).toHaveCount(0);
      await expect(panel, `Isi tab '${name}'`).toBeVisible();
      await expectHealthy(seo.page);
    }
  });

  test('SAN-038 Cari keyword di Keywords Explorer', tc('Medium'), async ({ seo }) => {
    const panel = await openSeoTab(seo, 'Keywords');
    await panel.getByRole('textbox').first().fill('kopi susu');
    await analyzeButton(panel).click();
    await expect(panel.getByText(rx('Volume', 'KD', 'Difficulty', 'SERP')).first(), 'Data volume / KD / SERP').toBeVisible({ timeout: env.generateTimeoutMs });
    await expect(seo.crashScreen).toHaveCount(0);
  });

  test('SAN-039 Tambah keyword ke Rank Tracking', tc('Medium', { destructive: true }), async ({ seo }) => {
    const site = await companySite(seo);
    test.skip(!site, 'Website company akun QA belum diisi (Settings > Company)');
    const panel = await openSeoTab(seo, 'Rank Tracking');
    const keyword = 'kopi susu';
    await panel.getByRole('textbox', { name: rx('Target keyword') }).fill(keyword);
    const domain = panel.getByRole('textbox', { name: rx('Domain', 'Website') }).first();
    if (await domain.isVisible().catch(() => false)) await domain.fill(domainOf(site));
    await panel.getByRole('button', { name: rx('Add Keyword', 'Tambah Keyword', 'Track') }).first().click();
    await expect(panel.getByText(keyword).first(), 'Keyword masuk ke daftar tracking').toBeVisible({ timeout: 60_000 });
    await expect(seo.crashScreen).toHaveCount(0);
    test.info().annotations.push({ type: 'data-uji', description: `Keyword '${keyword}' ditambahkan ke Rank Tracking prod; hapus manual bila tidak diperlukan.` });
  });

  test('SAN-040 Analisis competitor dan backlink', tc('Low'), async ({ seo }) => {
    const site = (await companySite(seo)) || 'https://example.com';
    for (const tab of ['Competitors', 'Backlinks']) {
      const panel = await openSeoTab(seo, tab);
      await panel.getByRole('textbox').first().fill(domainOf(site));
      await analyzeButton(panel).click();
      await seo.page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {});
      await expect(seo.crashScreen, `Tab '${tab}' crash setelah Analyze`).toHaveCount(0);
      await expect(panel.getByText(rx('error', 'gagal', 'failed')).filter({ visible: true }), `Tab '${tab}' menampilkan error`).toHaveCount(0);
      await expectHealthy(seo.page);
    }
  });
});
