/**
 * Sanity STAGING Optimark — Growth: SEO, Content Composer, Campaign, My Website, Billing (SAN-045 s/d SAN-067).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { ROOT, env } from '../../../../src/config/env';
import { MyWebsitePage } from '../../../../src/pages/my-website-page';
import { SEO_TABS } from '../../../../src/pages/seo-page';
import { STATUS_TABS, TAB_DRAFT } from '../../../../src/pages/content-composer-page';
import type { PboPage } from '../../../../src/pages/pbo-page';
import { columnValues, expectFieldRequired, expectHealthy, numberPattern, pick } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';

const sampleImage = () => ({
  name: 'sample.jpg',
  mimeType: 'image/jpeg',
  buffer: fs.readFileSync(path.join(ROOT, 'test-data', 'sample-image.jpg')),
});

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

const postName = (page: Page) => page.getByPlaceholder(rx('Example: Friday Flash Sale Promo'));
const caption = (page: Page) => page.getByPlaceholder(rx('Say something')).or(page.getByLabel(rx('Caption'))).first();
const finishLater = (page: Page) => page.getByRole('button', { name: rx('Finish Later', 'Selesaikan Nanti') });

// ==================================================================== SEO
test.describe('Staging Optimark · SEO', () => {
  test('SAN-045 Halaman SEO tampil & pindah tab', tc('High', { bug: 'Tab Site Audit crash: Application error (TypeError w.map is not a function)' }), async ({ seo }) => {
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

  test('SAN-046 Analyze website', tc('Medium', { destructive: true }), async ({ seo }) => {
    const response = await seo.analyze('https://example.com');
    expect(response.ok(), `Analyze gagal: ${response.status()}`).toBe(true);
    await expect.poll(() => seo.isAnalyzed(), { message: 'Data Overview harus terisi', timeout: 60_000 }).toBe(true);
    await expectHealthy(seo.page);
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
test.describe('Staging Optimark · Content Composer', () => {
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

  test.describe.serial('Draft -> edit', () => {
    const name = `QA Sanity ${stamp()}`;

    test('SAN-049 Buat post sebagai Draft', tc('High', { destructive: true }), async ({ app }) => {
      await openCreatePost(app);
      await expect(app).toHaveURL(/\/content-composer\/create/);
      await postName(app).fill(name);
      await app.locator('input[type=file]').first().setInputFiles(sampleImage());
      await caption(app).fill(`Caption sanity ${name}`);
      await finishLater(app).click();
      await expect(app).toHaveURL(/\/content-composer\/?$/, { timeout: 20_000 });
      await app.getByRole('tab', { name: rx(...TAB_DRAFT) }).click();
      await expect(app.getByText(name).first()).toBeVisible();
    });

    test('SAN-054 Edit post', tc('Medium', { destructive: true }), async ({ composer }) => {
      const page = composer.page;
      await composer.statusTab(TAB_DRAFT).click();
      await composer.search.fill(name);
      const row = page.getByRole('main').getByText(name).first().locator('xpath=ancestor::*[.//button or .//a][1]');
      await row.getByRole('button', { name: rx('Edit') }).or(row.getByRole('link', { name: rx('Edit') })).first().click().catch(() => page.getByText(name).first().click());
      const newCaption = `Caption diubah ${stamp()}`;
      await caption(page).fill(newCaption);
      await finishLater(page).click();
      await expect(page).toHaveURL(/\/content-composer\/?$/, { timeout: 20_000 });
      await composer.statusTab(TAB_DRAFT).click();
      await page.getByText(name).first().click();
      await expect(caption(page)).toHaveValue(newCaption);
    });
  });

  test('SAN-050 Pilih media dari Media Library', tc('Medium'), async ({ app }) => {
    await openCreatePost(app);
    await app.getByRole('button', { name: rxExact('Media Library') }).click();
    const dialog = app.getByRole('dialog');
    await dialog.locator('img').first().click();
    await dialog.getByRole('button', { name: rx('Select', 'Pilih', 'Confirm', 'Use', 'Add', 'Insert') }).last().click();
    await expect(app.getByRole('main').locator('img[src]').first(), 'Media terpilih tampil di preview').toBeVisible();
  });

  test('SAN-051 Generate caption with AI', tc('Medium', { tokens: true }), async ({ app, funded }) => {
    void funded;
    await openCreatePost(app);
    await app.getByRole('button', { name: rx('Generate with AI') }).click();
    await expect(caption(app)).not.toHaveValue('', { timeout: env.generateTimeoutMs });
    expect((await caption(app).inputValue()).length).toBeLessThanOrEqual(2200);
  });

  test('SAN-052 Posting manual (Mark as posted)', tc('High', { destructive: true }), async ({ app }) => {
    const name = `QA Manual ${stamp()}`;
    await openCreatePost(app);
    await postName(app).fill(name);
    await app.locator('input[type=file]').first().setInputFiles(sampleImage());
    await caption(app).fill(`Caption manual ${name}`);
    await app.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: env.baseUrl });
    await app.getByRole('button', { name: rx('Copy caption') }).click();
    expect(await app.evaluate(() => navigator.clipboard.readText())).toContain(name);
    const [download] = await Promise.all([app.waitForEvent('download'), app.getByRole('button', { name: rx('Download media') }).click()]);
    expect(download.suggestedFilename()).toBeTruthy();
    const [popup] = await Promise.all([
      app.context().waitForEvent('page'),
      app.getByRole('button', { name: rx('Open Instagram') }).or(app.getByRole('link', { name: rx('Open Instagram') })).first().click(),
    ]);
    await expect(popup).toHaveURL(/instagram\.com/);
    await popup.close();
    await app.getByRole('button', { name: rx('Mark as posted') }).click();
    await app.goto('/content-composer');
    await app.getByRole('tab', { name: rx('Published', 'Diterbitkan') }).click();
    await expect(app.getByText(name).first()).toBeVisible();
  });

  test('SAN-053 Publish Now ke akun terhubung', tc('High', { destructive: true }), async ({ app, connected }) => {
    void connected;
    const name = `QA Publish ${stamp()}`;
    await openCreatePost(app);
    await postName(app).fill(name);
    await app.locator('input[type=file]').first().setInputFiles(sampleImage());
    await caption(app).fill(`Caption publish ${name}`);
    await app.getByRole('button', { name: rx('Select destination account') }).click();
    await app.getByRole('option').or(app.getByRole('menuitemcheckbox')).or(app.getByRole('checkbox')).filter({ visible: true }).first().click();
    await app.keyboard.press('Escape');
    await app.getByRole('button', { name: rx('Publish Now') }).click();
    await app.waitForURL(/\/content-composer\/?$/, { timeout: 60_000 }).catch(() => {});
    await app.goto('/content-composer');
    await app.getByRole('tab', { name: rx('Published', 'Diterbitkan') }).click();
    await expect(app.getByText(name).first()).toBeVisible({ timeout: 60_000 });
    test.info().annotations.push({ type: 'manual', description: 'Cek manual post tampil di akun sosmed tujuan.' });
  });
});

// ==================================================================== Campaign
test.describe('Staging Optimark · Campaign', () => {
  const name = `QA Sanity ${stamp()}`;

  test('SAN-055 Create campaign', tc('High', { destructive: true }), async ({ campaign }) => {
    const page = campaign.page;
    await campaign.createButton.click();
    await expect(page).toHaveURL(/\/campaign\/create/);
    await campaign.nameInput.fill(name);
    await expect(page.getByRole('button', { name: /Campaign Objective/ })).toContainText('Awareness');
    await expect(page.getByRole('button', { name: /^Draft Status/ })).toBeVisible();
    await page.getByRole('button', { name: 'Calendar Start Date' }).click();
    await page.getByRole('gridcell').filter({ hasNotText: /^$/ }).locator('button:not([disabled])').first().click();
    await campaign.submitButton.click();
    await expect(page).toHaveURL(/\/campaign\/?$/, { timeout: 20_000 });
    await expect(page.getByText(name).first()).toBeVisible();
    await expect(campaign.emptyState).toHaveCount(0);
  });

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
test.describe('Staging Optimark · My Website', () => {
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

  test('SAN-060 Generate website dengan AI', tc('High', { tokens: true, destructive: true }), async ({ app, funded, siteCleanup }) => {
    void funded;
    void siteCleanup; // website baru dihapus otomatis setelah test
    const before = await new MyWebsitePage(app).tokenBalance().catch(() => NaN);
    await app.goto('/website-builder');
    await description(app).fill('Toko kue rumahan di Jakarta');
    await generate(app).click();
    await expect(app).toHaveURL(/\/website-builder\/[^/]+/, { timeout: env.generateTimeoutMs });
    await expect(app.getByRole('button', { name: rxExact('Publish') })).toBeVisible({ timeout: env.generateTimeoutMs });
    if (!Number.isNaN(before)) {
      await app.reload();
      await expect.poll(() => new MyWebsitePage(app).tokenBalance(), { message: 'Token harus berkurang' }).toBeLessThan(before);
    }
  });

  test('SAN-061 Builder: tambah komponen & autosave', tc('High', { destructive: true }), async ({ sampleWebsite }) => {
    const { builder } = sampleWebsite;
    await builder.addBlock('Hero Banner');
    for (const device of ['Desktop', 'Tablet', 'Mobile'] as const) {
      await builder.device(device).click();
      await expect(builder.canvasText('Hero').first(), `Komponen di ${device}`).toBeVisible();
    }
    await expect(builder.autosaved).toBeVisible({ timeout: 20_000 });
    await builder.reload();
    await expect(builder.canvasText('Hero').first()).toBeVisible();
  });

  test('SAN-062 Publish website', tc('High', { destructive: true }), async ({ sampleWebsite }) => {
    const { builder, subdomain } = sampleWebsite;
    await builder.publish();
    await expect(builder.status('Published')).toBeVisible();
    const [live] = await Promise.all([builder.page.context().waitForEvent('page'), builder.viewLiveLink.click()]);
    await expect(live).toHaveURL(new RegExp(subdomain));
    await expect(live.locator('body')).not.toBeEmpty();
    await live.close();
  });

  test('SAN-063 Settings subdomain', tc('Medium', { destructive: true }), async ({ sampleWebsite }) => {
    const { list, id } = sampleWebsite;
    const newSub = `qa-sanity-${stamp()}`;
    await list.openSettings(id);
    await list.settingsSubdomain.fill(newSub);
    await list.saveSubdomainButton.click();
    await expect(list.toast(rx('saved', 'success', 'berhasil', 'updated'))).toBeVisible();
    await list.page.reload();
    await expect(list.settingsSubdomain).toHaveValue(newSub);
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

test.describe('Staging Optimark · Billing', () => {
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

  test('SAN-065 Top up token', tc('Medium', { bug: 'Halaman /billing/top-up crash: Application error client-side exception' }), async ({ billing, pboOptional }) => {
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

  test('SAN-067 Choose plan', tc('Medium', { bug: 'Choose plan nonaktif dan View plans tidak membuka daftar paket (lihat BILL-03)' }), async ({ billing, pboOptional }) => {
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
