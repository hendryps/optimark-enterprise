/**
 * Sanity STAGING Optimark — Menu utama: Dashboard, Media Library, Brand Hub, AI Assistant (SAN-009 s/d SAN-026).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - Optimark".
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { ROOT } from '../../../../src/config/env';
import { PERIODS, QUICK_ACCESS, type PeriodKey } from '../../../../src/pages/dashboard-page';
import { MEDIA_CATEGORIES } from '../../../../src/pages/media-library-page';
import { expectHealthy, trackConsoleErrors } from '../../../../src/utils/sanity';
import { rx, rxExact } from '../../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../../src/fixtures/sanity';

/** Kartu (elemen terdekat yang punya tombol) yang memuat teks `text`, mis. kartu media atau persona. */
function cardOf(page: Page, text: string): Locator {
  return page.getByRole('main').getByText(text, { exact: false }).first().locator('xpath=ancestor::*[.//button][1]');
}

// ==================================================================== Dashboard
test.describe('Staging Optimark · Dashboard', () => {
  test('SAN-009 Halaman Dashboard tampil normal', tc('High'), async ({ dashboard }) => {
    const page = dashboard.page;
    const errors = trackConsoleErrors(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: rx('Dashboard Overview', 'Ringkasan Dashboard') })).toBeVisible();
    await expect(dashboard.performanceSection).toBeVisible();
    await expect(dashboard.scheduledSection).toBeVisible();
    await expect(dashboard.quickAccessSection).toBeVisible();
    await expect(page.getByRole('button', { name: rx('Token balance', 'Saldo token') }).first()).toBeVisible();
    await expect(dashboard.notificationButton.first()).toBeVisible();
    await expectHealthy(page);
    expect.soft(errors, 'Ada error di console browser').toEqual([]);
  });

  test('SAN-010 Banner Connect Account', tc('Medium'), async ({ dashboard }) => {
    const banner = dashboard.page.getByRole('heading', { name: rx('Social Media Account Not Connected', 'Belum Terhubung') });
    await expect(dashboard.performanceSection).toBeVisible(); // tunggu dashboard selesai dimuat
    test.skip(!(await banner.count()), 'Akun sudah menghubungkan sosmed, banner tidak tampil');
    await expect(banner).toBeVisible();
    await dashboard.connectAccountLink.click();
    await expect(dashboard.page).toHaveURL(/\/instagram/);
  });

  test('SAN-011 Filter periode', tc('Medium'), async ({ dashboard }) => {
    for (const key of ['1y', '30d', '7d', '24h'] as PeriodKey[]) {
      const response = await dashboard.selectPeriodAndWait(key);
      expect(response.ok(), `API dashboard periode ${PERIODS[key][0]} gagal: ${response.status()}`).toBe(true);
      expect(await dashboard.activePeriods()).toEqual([key]);
      await expectHealthy(dashboard.page);
    }
  });

  test('SAN-012 Navigasi Quick Access & Create New Content', tc('Medium'), async ({ dashboard }) => {
    for (const [title, url] of Object.entries(QUICK_ACCESS)) {
      // Klik diulang kalau halaman belum siap saat klik pertama (URL tidak berubah).
      await expect(async () => {
        await dashboard.quickAccess(title).click({ timeout: 3_000 });
        await expect(dashboard.page).toHaveURL(new RegExp(url), { timeout: 5_000 });
      }, `Quick access '${title}'`).toPass({ timeout: 30_000 });
      await dashboard.open();
    }
    await dashboard.createContentLink.click();
    await expect(dashboard.page).toHaveURL(/\/content-composer/);
  });
});

// ==================================================================== Media Library
test.describe('Staging Optimark · Media Library', () => {
  test('SAN-013 Halaman Media Library tampil', tc('High'), async ({ mediaLibrary }) => {
    for (const name of MEDIA_CATEGORIES) {
      const tab = mediaLibrary.page.getByRole('tab', { name: rxExact(name) });
      await tab.click();
      await expect(tab, `Tab '${name}' harus aktif`).toHaveAttribute('aria-selected', 'true');
      await expectHealthy(mediaLibrary.page);
    }
    await mediaLibrary.gridView.click();
    expect(await mediaLibrary.isActive(mediaLibrary.gridView)).toBe(true);
    await mediaLibrary.listView.click();
    expect(await mediaLibrary.isActive(mediaLibrary.listView)).toBe(true);
  });

  test('SAN-014 Search & filter media', tc('Low'), async ({ mediaLibrary }) => {
    // Kata kunci yang pasti tidak ada -> daftar kosong; dikosongkan lagi -> daftar kembali.
    await mediaLibrary.search.fill(`tidak-ada-${stamp()}`);
    await expect(mediaLibrary.emptyState).toBeVisible();
    await mediaLibrary.search.fill('');
    await expect(mediaLibrary.emptyState).toHaveCount(0);
    await mediaLibrary.filterButton.click();
    const firstFilter = mediaLibrary.page.getByRole('menuitemcheckbox').or(mediaLibrary.page.getByRole('menuitemradio')).or(mediaLibrary.page.getByRole('checkbox')).filter({ visible: true }).first();
    await expect(firstFilter).toBeVisible();
    await firstFilter.click();
    await expectHealthy(mediaLibrary.page);
  });

  test.describe.serial('Upload -> folder -> hapus', () => {
    const fileName = `sanity-${stamp()}.jpg`;
    const folderName = `QA Sanity ${stamp()}`;

    test('SAN-015 Upload media', tc('High', { destructive: true }), async ({ mediaLibrary }) => {
      const buffer = fs.readFileSync(path.join(ROOT, 'test-data', 'sample-image.jpg'));
      const chooser = mediaLibrary.page.waitForEvent('filechooser');
      await mediaLibrary.uploadButton.click();
      await (await chooser).setFiles({ name: fileName, mimeType: 'image/jpeg', buffer });
      // Beberapa versi membuka dialog konfirmasi upload.
      const confirm = mediaLibrary.dialog.getByRole('button', { name: rxExact('Upload', 'Unggah') });
      if (await confirm.count()) await confirm.click();
      await expect(mediaLibrary.page.getByText(fileName).first()).toBeVisible({ timeout: 60_000 });
    });

    test('SAN-016 Create folder & Move to folder', tc('Medium', { destructive: true }), async ({ mediaLibrary }) => {
      const page = mediaLibrary.page;
      await mediaLibrary.createFolderButton.click();
      await mediaLibrary.dialog.getByRole('textbox').first().fill(folderName);
      await mediaLibrary.dialog.getByRole('button', { name: rxExact('Create Folder', 'Buat Folder') }).click();
      await expect(page.getByText(folderName).first()).toBeVisible();

      const card = cardOf(page, fileName);
      await card.hover();
      await card.getByRole('button', { name: rx('Move to folder', 'Pindahkan') }).first().click();
      await page.getByRole('dialog').getByText(folderName).first().click();
      const move = page.getByRole('dialog').getByRole('button', { name: rx('Move', 'Pindah') }).last();
      if (await move.count()) await move.click();

      // Media keluar dari root dan ada di dalam folder.
      await page.getByText(folderName).first().dblclick().catch(() => page.getByText(folderName).first().click());
      await expect(page.getByText(fileName).first()).toBeVisible({ timeout: 20_000 });
    });

    test('SAN-017 Delete media', tc('Medium', { destructive: true }), async ({ mediaLibrary }) => {
      const page = mediaLibrary.page;
      await mediaLibrary.search.fill(fileName);
      const card = cardOf(page, fileName);
      await card.hover();
      await card.getByRole('button', { name: rx('Delete', 'Hapus') }).first().click();
      await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: rx('Delete', 'Hapus', 'Yes', 'Ya') }).last().click();
      await expect(page.getByText(fileName)).toHaveCount(0, { timeout: 20_000 });
    });
  });
});

// ==================================================================== Brand Hub
test.describe('Staging Optimark · Brand Hub', () => {
  test('SAN-018 Overview Brand Hub', tc('High'), async ({ brandHub }) => {
    await expect(brandHub.tab('Overview')).toHaveAttribute('aria-selected', 'true');
    for (const card of ['Brand Profile', 'Visual Identity', 'Customer Persona', 'Guardrails', 'Content Themes']) {
      await expect(brandHub.page.getByRole('main').getByText(rxExact(card)).first(), `Kartu '${card}'`).toBeVisible();
    }
    await expectHealthy(brandHub.page);
  });

  test('SAN-019 Simpan Brand Profile', tc('High', { destructive: true }), async ({ brandHub }) => {
    const page = brandHub.page;
    await brandHub.openTab('Brand Profile');
    await expect(page).toHaveURL(/\/brand-hub\/brand-profile/);
    await expect(brandHub.company).not.toHaveValue('');
    const description = page.getByLabel(rx('Description', 'Deskripsi')).first();
    const original = await description.inputValue();
    const text = `Deskripsi sanity ${stamp()}`;
    try {
      await description.fill(text);
      await brandHub.saveButton.click();
      await expect(page.getByText(rx('saved', 'success', 'berhasil', 'tersimpan')).first()).toBeVisible();
      await page.reload();
      await expect(page.getByLabel(rx('Description', 'Deskripsi')).first()).toHaveValue(text);
    } finally {
      // Kembalikan deskripsi asli.
      await page.getByLabel(rx('Description', 'Deskripsi')).first().fill(original);
      await brandHub.saveButton.click();
    }
  });

  test('SAN-020 Visual Identity', tc('Medium', { destructive: true }), async ({ brandHub, files }) => {
    const page = brandHub.page;
    await brandHub.openTab('Visual Identity');
    const hex = page.getByLabel(rx('Primary color hex code')).or(page.getByPlaceholder(/#?[0-9a-f]{6}/i)).first();
    const original = await hex.inputValue();
    try {
      await page.locator('input[type=file]').first().setInputFiles(files.png);
      await hex.fill('#1E88E5');
      await brandHub.saveButton.click();
      await page.reload();
      await expect(page.getByLabel(rx('Primary color hex code')).or(page.getByPlaceholder(/#?[0-9a-f]{6}/i)).first()).toHaveValue(/1E88E5/i);
      // Kartu Visual Identity di Overview ikut ter-update.
      await brandHub.openTab('Overview');
      await expect(page.getByRole('main').getByText(/1E88E5/i).first()).toBeVisible();
    } finally {
      if (original && !/1E88E5/i.test(original)) {
        await brandHub.openTab('Visual Identity');
        await page.getByLabel(rx('Primary color hex code')).or(page.getByPlaceholder(/#?[0-9a-f]{6}/i)).first().fill(original);
        await brandHub.saveButton.click();
      }
    }
  });

  test('SAN-021 Customer Persona', tc('Medium', { destructive: true }), async ({ brandHub }) => {
    const page = brandHub.page;
    const name = `QA Persona ${stamp()}`;
    await brandHub.openTab('Customer Persona');
    await brandHub.button('Add Persona', 'Tambah Persona').first().click();
    const form = page.getByRole('dialog').filter({ visible: true }).first().or(page.getByRole('main')).first();
    await form.getByRole('textbox').first().fill(name);
    await form.getByRole('button', { name: rxExact('Save', 'Simpan', 'Add Persona', 'Tambah') }).last().click();
    await expect(page.getByRole('button', { name: `Edit persona ${name}` })).toBeVisible();
    // Cleanup
    await page.getByRole('button', { name: `Delete persona ${name}` }).click();
    const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: rx('Delete', 'Hapus', 'Yes') });
    if (await confirm.count()) await confirm.last().click();
    await expect(page.getByRole('button', { name: `Delete persona ${name}` })).toHaveCount(0);
  });

  test('SAN-022 Guardrails & Content Themes', tc('Low', { destructive: true }), async ({ brandHub }) => {
    const page = brandHub.page;
    const id = stamp();
    for (const [tab, add, empty] of [
      ['Guardrails', ['Add', 'Tambah'], 'No guardrails yet'],
      ['Content Themes', ['Add Theme', 'Tambah Tema'], 'No content themes yet'],
    ] as const) {
      await brandHub.openTab(tab);
      await brandHub.buttonExact(...add).first().click();
      const item = `QA ${tab} ${id}`;
      const form = page.getByRole('dialog').filter({ visible: true }).first().or(page.getByRole('main')).first();
      await form.getByRole('textbox').first().fill(item);
      await form.getByRole('button', { name: rxExact('Save', 'Simpan', 'Add', 'Tambah') }).last().click();
      await expect(page.getByText(item).first(), `Item baru di ${tab}`).toBeVisible();
      await expect(page.getByText(empty)).toHaveCount(0);
    }
  });
});

// ==================================================================== AI Assistant
test.describe('Staging Optimark · AI Assistant', () => {
  test('SAN-023 Halaman AI Assistant tampil', tc('High'), async ({ assistant }) => {
    const page = assistant.page;
    await expect(page.getByRole('heading', { name: rx('What can I help you with today') })).toBeVisible();
    for (const card of ['Generate visual', 'Instagram caption', 'Schedule a post', 'Campaign ideas']) {
      await expect(page.getByRole('main').getByText(rx(card)).first(), `Kartu saran '${card}'`).toBeVisible();
    }
    await expect(assistant.input).toBeVisible();
    await expect(assistant.sendButton.first()).toBeVisible();
    await expect(assistant.newChatButton).toBeVisible();
  });

  test('SAN-024 Kirim pesan ke AI', tc('High', { tokens: true }), async ({ assistant, funded }) => {
    void funded;
    const before = await assistant.tokenBalance();
    const prompt = 'Beri 3 ide caption untuk kedai kopi';
    const answer = await assistant.ask(prompt);
    expect(answer.length).toBeGreaterThan(20);
    await expectHealthy(assistant.page);
    await expect(assistant.page.getByText(rx('kedai kopi', 'caption')).first()).toBeVisible(); // muncul di riwayat
    await assistant.page.reload();
    await expect.poll(() => assistant.tokenBalance(), { message: 'Token balance harus berkurang' }).toBeLessThan(before);
  });

  test('SAN-025 Kartu saran & pengaturan General / Budget', tc('Medium', { tokens: true }), async ({ assistant, funded }) => {
    void funded;
    const page = assistant.page;
    await assistant.settingsButton.click();
    await assistant.budgetSelect.selectOption({ label: 'High' });
    await page.keyboard.press('Escape');
    await expect(assistant.settingsButton).toHaveText(/Budget\s+High/i);
    await page.getByRole('main').getByText(rx('Instagram caption')).first().click();
    if ((await assistant.input.inputValue()).trim()) await assistant.sendButton.first().click(); // kartu hanya mengisi prompt
    await expect(assistant.aiMessages.first()).toBeVisible({ timeout: 90_000 });
    await expectHealthy(page);
  });

  test('SAN-026 New chat & cari percakapan', tc('Low'), async ({ assistant }) => {
    const page = assistant.page;
    await assistant.newChat();
    await expect(page.getByRole('heading', { name: rx('What can I help you with today') })).toBeVisible();
    // Cari percakapan butuh riwayat (mis. dari SAN-024 "kedai kopi").
    const history = page.getByRole('main').getByRole('complementary');
    await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {}); // tunggu riwayat termuat
    test.skip(await history.getByText(rx('No history yet')).isVisible(), 'Riwayat chat kosong (jalankan SAN-024 dulu, butuh token)');
    await assistant.historySearch.fill('kopi');
    await expect(history.getByText(rx('kopi')).first()).toBeVisible();
  });
});
