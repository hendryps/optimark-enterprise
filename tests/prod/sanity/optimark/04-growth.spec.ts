/**
 * Sanity PROD Optimark — Growth: SEO, Content Composer, Campaign, My Website, Billing (SAN-045 s/d SAN-067).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 *
 * Salinan dari tests/staging/sanity, hanya test AMAN (tanpa @destructive / @tokens).
 * Tidak dijalankan di prod (mengubah data / memakai token): SAN-046, SAN-049, SAN-051 s/d 055, SAN-060 s/d 063.
 */
import type { Page } from '@playwright/test';
import { env } from '../../../../src/config/env';
import { STATUS_TABS } from '../../../../src/pages/content-composer-page';
import type { PboPage } from '../../../../src/pages/pbo-page';
import { columnValues, expectFieldRequired, expectHealthy, numberPattern, pick } from '../../../../src/utils/sanity';
import { SEO_TABS } from '../../../../src/pages/seo-page';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';

/** Buka form Create Post Instagram Feed. */
async function openCreatePost(page: Page): Promise<void> {
  await page.goto('/content-composer/create');
  // Klik pertama kadang terjadi sebelum halaman siap (tab tidak berganti), jadi diulang sampai tab terpilih.
  for (const name of [rxExact('Instagram'), rxExact('Feed', 'Post')]) {
    const tab = page.getByRole('tab', { name }).first();
    await expect(async () => {
      await tab.click({ timeout: 3_000 });
      await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
  }
}

// ==================================================================== SEO
test.describe('Prod Optimark · SEO', () => {
  test('SAN-045 Halaman SEO tampil & pindah tab', tc('High'), async ({ seo }) => {
    await expect(seo.page.getByRole('heading', { name: rx('Growth Intel') })).toBeVisible();
    // Site Audit dicek paling akhir supaya tab lain tetap teruji walau Site Audit crash.
    for (const name of [...SEO_TABS.filter((t) => t !== 'Site Audit'), 'Site Audit']) {
      // Panel SEO render ulang saat data dimuat (elemen 'detached'), jadi klik diulang sampai tab aktif.
      await expect(async () => {
        await seo.tab(name).click({ timeout: 3_000 });
        await expect(seo.tab(name)).toHaveAttribute('aria-selected', 'true', { timeout: 2_000 });
      }, `Tab '${name}'`).toPass({ timeout: 30_000 });
      await seo.page.waitForTimeout(3_000); // crash muncul beberapa detik setelah data tab dimuat
      await expect(seo.crashScreen, `Tab '${name}' crash`).toHaveCount(0);
      await expectHealthy(seo.page);
    }
  });

  test('SAN-047 Content Optimizer', tc('Medium'), async ({ seo }) => {
    const page = seo.page;
    await seo.tab('Content Optimizer').click();
    const panel = page.getByRole('tabpanel', { name: 'Content Optimizer' });
    await panel.getByRole('textbox', { name: 'Page URL' }).fill('https://example.com');
    await panel.getByRole('textbox', { name: 'Primary Keyword' }).fill('example domain');
    // Analyze Content baru aktif setelah konten diisi.
    await panel.getByPlaceholder(rx('Paste your page content')).fill(
      'Example Domain. This domain is for use in illustrative examples in documents. You may use this domain in literature without prior coordination.',
    );
    await panel.getByRole('button', { name: 'Analyze Content' }).click();
    await expect(page.getByText(rx('recommend', 'rekomendasi', 'score', 'skor', 'suggestion')).first()).toBeVisible({ timeout: env.generateTimeoutMs });
    await expect(seo.crashScreen).toHaveCount(0);
  });
});

// ==================================================================== Content Composer
test.describe('Prod Optimark · Content Composer', () => {
  test('SAN-048 Halaman Content Composer tampil', tc('High'), async ({ composer }) => {
    const page = composer.page;
    await composer.viewTab('List').click();
    await expect(composer.viewTab('List')).toHaveAttribute('aria-selected', 'true');
    for (const tab of STATUS_TABS) {
      await composer.statusTab(tab).click();
      await expect(composer.statusTab(tab)).toHaveAttribute('aria-selected', 'true');
      await expect(composer.rows.first().or(composer.emptyState.first())).toBeVisible();
    }
    await expect(page.getByRole('button', { name: rx('Platform') }).first()).toBeVisible();
    await expect(composer.typeFilter).toBeVisible();
    await composer.search.fill(`tidak-ada-${stamp()}`);
    await expect(composer.emptyState.first()).toBeVisible();
    await composer.search.fill('');
    await composer.viewTab('Calendar', 'Kalender').click();
    await expect(composer.viewTab('Calendar', 'Kalender')).toHaveAttribute('aria-selected', 'true');
    expect(await composer.calendarTitle()).toMatch(/20\d\d/);
    await expectHealthy(page);
  });

  test('SAN-050 Pilih media dari Media Library', tc('Medium'), async ({ app }) => {
    await openCreatePost(app);
    await app.getByRole('button', { name: rxExact('Media Library') }).click();
    const dialog = app.getByRole('dialog');
    await dialog.locator('img').first().click();
    await dialog.getByRole('button', { name: rx('Select', 'Pilih', 'Confirm', 'Use', 'Add', 'Insert') }).last().click();
    await expect(app.getByRole('main').locator('img[src]').first(), 'Media terpilih tampil di preview').toBeVisible();
  });
});

// ==================================================================== Campaign
test.describe('Prod Optimark · Campaign', () => {
  const name = `QA Sanity ${stamp()}`;

  test('SAN-056 Validasi field wajib', tc('Medium'), async ({ campaign }) => {
    await campaign.openCreate();
    await campaign.nameInput.fill('');
    await campaign.submitButton.click();
    await expect(campaign.page).toHaveURL(/\/campaign\/create/);
    await expectFieldRequired(campaign.page.getByRole('main'), campaign.page.getByRole('textbox', { name: /Campaign Name/ }));
  });

  test('SAN-057 Search & filter campaign', tc('Low'), async ({ campaign }) => {
    const page = campaign.page;
    await expect(campaign.emptyState.or(page.getByRole('main').getByText(/QA Sanity|Draft|Active|Paused|Completed/).filter({ visible: true }).first()).first()).toBeVisible();
    test.skip(await campaign.emptyState.isVisible(), 'Belum ada campaign (jalankan SAN-055 dulu, @destructive)');
    const firstName = name;
    await campaign.search.fill(firstName);
    const found = await page.getByText(firstName).count();
    if (!found) await campaign.search.fill('QA Sanity'); // campaign dari run sebelumnya
    await expect(page.getByRole('main').getByText(rx('QA Sanity')).first()).toBeVisible();
    await campaign.search.fill(`tidak-ada-${stamp()}`);
    await expect(page.getByRole('main').getByText(rx('QA Sanity'))).toHaveCount(0);
    await campaign.search.fill('');
    await pick(page, campaign.statusFilter, /draft/i);
    await expectHealthy(page);
  });
});

// ==================================================================== My Website
test.describe('Prod Optimark · My Website', () => {
  const description = (page: Page) => page.getByPlaceholder(rx('Example: a home bakery'));
  // Label tombol: "Generate website" (sheet) atau "Generate (60 tokens)" (UI terbaru).
  const generate = (page: Page) => page.getByRole('button', { name: /Generate website|^Generate \(\d+ tokens?\)/i });

  test('SAN-058 Halaman My Website tampil', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    await dashboard.openMenu('My Website');
    await expect(page).toHaveURL(/\/website-builder/);
    await expect(page.getByRole('heading', { name: rx('Create your website') })).toBeVisible();
    await expect(description(page)).toBeVisible();
    await expect(generate(page)).toBeVisible();
    await expect(page.getByRole('button', { name: rx('Settings') }).or(page.getByRole('link', { name: rx('Settings') })).first()).toBeVisible();
  });

  test('SAN-059 Validasi deskripsi kosong', tc('Medium'), async ({ app }) => {
    await app.goto('/website-builder');
    await description(app).fill('');
    if (await generate(app).isEnabled()) {
      await generate(app).click();
      await expect(app.getByText(rx('required', 'wajib', 'harus diisi', 'describe')).first()).toBeVisible();
      await expect(app).toHaveURL(/\/website-builder\/?$/);
    } else {
      await expect(generate(app)).toBeDisabled();
    }
  });
});

// ==================================================================== Billing
/** Teks yang tampil di dialog/halaman paket Optimark. */
async function visibleText(page: Page): Promise<string> {
  const dialog = page.getByRole('dialog').filter({ visible: true });
  return (await dialog.count()) ? dialog.first().innerText() : page.getByRole('main').innerText();
}

/** Daftar baris aktif PBO (status "Aktif") beserta nilai kolom tertentu. */
async function activePboValues(pbo: PboPage, path: string, column: string): Promise<string[]> {
  await pbo.open(path);
  const values = await columnValues(pbo.main, column);
  const statuses = await columnValues(pbo.main, /STATUS/i).catch(() => values.map(() => 'Aktif'));
  return values.filter((_, i) => /aktif/i.test(statuses[i]) && !/nonaktif/i.test(statuses[i]));
}

test.describe('Prod Optimark · Billing', () => {
  test('SAN-064 Halaman Billing tampil', tc('High'), async ({ billing }) => {
    const page = billing.page;
    await expect(page.getByRole('heading', { name: 'Billing' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: rx('Payment history') }).or(page.getByText(rx('Payment history'))).first()).toBeVisible();
    await expect(billing.choosePlanButton.or(billing.viewPlansButton).first()).toBeVisible();
    await expect(billing.button('Top up token').first()).toBeVisible();
    await expect(billing.refreshButton).toBeVisible();
    await expect(page.getByText(rx('token')).first()).toBeVisible();
    await expectHealthy(page);
  });

  test('SAN-065 Top up token', tc('Medium'), async ({ billing, pboOptional }) => {
    await billing.button('Top up token').first().click();
    await expect(billing.page).toHaveURL(/\/billing\/top-up/);
    await expectHealthy(billing.page);
    await expect(billing.page.getByText(rx('token')).first()).toBeVisible();
    const text = await visibleText(billing.page);
    expect(text).toMatch(/\d/);
    // Jangan sampai bayar: dialog ditutup tanpa memilih.
    if (!pboOptional) {
      test.info().annotations.push({ type: 'info', description: 'PBO_EMAIL/PBO_PASSWORD kosong: perbandingan dengan Token Packs PBO dilewati.' });
      return;
    }
    const tokens = await activePboValues(pboOptional, '/finance/token-packs', 'TOKEN');
    for (const t of tokens) {
      const n = parseInt(t.replace(/\D/g, ''), 10);
      if (n) expect.soft(text, `Paket ${t} token aktif di PBO tidak tampil di Top up token`).toMatch(numberPattern(n));
    }
  });

  test('SAN-066 Payment history', tc('Medium'), async ({ billing }) => {
    const page = billing.page;
    await page.getByRole('textbox', { name: 'Payment history' }).fill('INV');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await pick(page, page.getByRole('button', { name: /All statuses/ }), /paid|lunas|success|pending|failed/i);
    await page.getByRole('button', { name: 'Calendar Date range picker' }).click();
    const calendar = page.getByRole('dialog', { name: 'Calendar Date range picker' });
    await calendar.getByRole('button', { name: /, \w+ 1, 20\d\d$/ }).first().click(); // tanggal 1
    await calendar.getByRole('button', { name: /, \w+ 15, 20\d\d$/ }).first().click(); // tanggal 15
    // Kalender punya tombol Apply sendiri; setelah tertutup tinggal tombol Apply filter.
    const calendarApply = calendar.getByRole('button', { name: 'Apply', exact: true });
    if (await calendarApply.count()) await calendarApply.click();
    else await page.keyboard.press('Escape');
    await expect(calendar).toBeHidden();
    await billing.applyButton.click();
    await billing.refreshButton.click();
    await expect(page.getByRole('table').or(billing.emptyHistory).or(page.getByText(rx('No payment', 'No result'))).first()).toBeVisible();
    await expectHealthy(page);
  });

  test('SAN-067 Choose plan', tc('Medium'), async ({ billing, pboOptional }) => {
    // "Choose plan" bisa nonaktif untuk akun tanpa paket (BILL-03), jadi pakai tombol yang aktif.
    await billing.page.locator('button:enabled').filter({ hasText: /Choose plan|View plans/i }).filter({ visible: true }).first().click();
    await expect(billing.page.getByText(/Rp\s?[\d.]+|IDR/i).first()).toBeVisible();
    const text = await visibleText(billing.page);
    if (!pboOptional) {
      test.info().annotations.push({ type: 'info', description: 'PBO_EMAIL/PBO_PASSWORD kosong: perbandingan dengan Subscription Tiers PBO dilewati.' });
      return;
    }
    const names = await activePboValues(pboOptional, '/finance/subscription-tiers', 'PAKET');
    for (const n of names) {
      const first = n.split('\n')[0].trim();
      expect.soft(text.toLowerCase(), `Paket aktif PBO '${first}' tidak tampil di Choose plan`).toContain(first.toLowerCase());
    }
  });
});
