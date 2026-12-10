/**
 * Sanity PROD (migrasi server) — Content Composer & Campaign (SAN-041 s/d SAN-050).
 * Sumber: Google Sheet "Optimark Digimart", tab "Migrasi Server".
 *
 * Tidak ikut run default:
 *   @tokens       SAN-044 (Generate caption with AI)
 *   @destructive  SAN-045 s/d SAN-048 (buat/jadwalkan/hapus post), SAN-049 (buat campaign)
 * Post uji dijadwalkan 60 hari ke depan TANPA akun tujuan dan dihapus lagi di SAN-048,
 * supaya tidak ada yang terbit ke akun sosial media sungguhan.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { env, ROOT } from '../../../src/config/env';
import { STATUS_TABS, TAB_DRAFT, TAB_PUBLISHED, TAB_SCHEDULED } from '../../../src/pages/content-composer-page';
import { captionText, deletePost, migrationCheck, openCreatePost, pickFromMediaLibrary, postForm } from '../../../src/utils/prod-sanity';
import { expectHealthy, pick } from '../../../src/utils/sanity';
import { rx } from '../../../src/utils/text';
import { expect, stamp, tc, test } from '../../../src/fixtures/sanity';

const sampleImage = () => ({ name: 'sanity.jpg', mimeType: 'image/jpeg', buffer: fs.readFileSync(path.join(ROOT, 'test-data', 'sample-image.jpg')) });

/** Isi form Create Post: nama, gambar, caption. */
async function fillPost(page: Page, name: string): Promise<void> {
  await postForm.name(page).fill(name);
  await page.locator('input[type=file]').first().setInputFiles(sampleImage());
  await postForm.caption(page).fill(`Caption sanity ${name}`);
}

/** Pastikan tidak ada akun tujuan yang terpilih (post uji tidak boleh terbit ke sosial media sungguhan). */
async function clearDestinations(page: Page): Promise<void> {
  const selected = page.getByRole('main').locator('[aria-pressed="true"], [aria-checked="true"]').filter({ hasText: /Instagram|Facebook|TikTok/ });
  for (let i = await selected.count(); i > 0; i--) await selected.first().click();
}

/** Tanggal 60 hari ke depan pukul 10:00. */
function farFuture(): { date: string; time: string } {
  const d = new Date(Date.now() + 60 * 24 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: '10:00' };
}

// ==================================================================== Content Composer
test.describe('Prod Sanity · Content Composer', () => {
  test('SAN-041 Daftar konten lama dan tab status', tc('High'), async ({ composer }) => {
    const page = composer.page;
    await composer.viewTab('List').click();
    for (const tab of STATUS_TABS) {
      await composer.statusTab(tab).click();
      await expect(composer.statusTab(tab)).toHaveAttribute('aria-selected', 'true');
      await expect(composer.rows.first().or(composer.emptyState.first())).toBeVisible();
      migrationCheck(`Content Composer · jumlah ${tab[0]}`, await composer.statusBadge(tab));
    }
    // Search: kata acak -> kosong; dikosongkan -> kembali.
    await composer.search.fill(`tidak-ada-${stamp()}`);
    await expect(composer.emptyState.first()).toBeVisible();
    await composer.search.fill('');
    // Filter platform
    await page.getByRole('main').getByRole('button', { name: rx('Platform') }).first().click();
    const option = page.getByRole('menuitemcheckbox').or(page.getByRole('option')).or(page.getByRole('checkbox')).filter({ hasText: /Instagram|Facebook|TikTok/ }).filter({ visible: true }).first();
    await expect(option, 'Opsi filter platform').toBeVisible();
    await option.click();
    await page.keyboard.press('Escape');
    await expectHealthy(page);
  });

  test('SAN-042 Tampilan Calendar', tc('Medium'), async ({ composer }) => {
    await composer.viewTab('Calendar', 'Kalender').click();
    await expect(composer.viewTab('Calendar', 'Kalender')).toHaveAttribute('aria-selected', 'true');
    expect(await composer.calendarTitle()).toMatch(/20\d\d/);
    await expectHealthy(composer.page);
    test.info().annotations.push({ type: 'manual', description: 'Cocokkan manual: konten terjadwal muncul di tanggal yang benar.' });
  });

  test('SAN-043 Buat post dengan media dan caption', tc('High'), async ({ app }) => {
    // Form diisi lengkap lalu DITINGGALKAN tanpa disimpan (aman untuk prod).
    await openCreatePost(app);
    const name = `Sanity Test Post ${stamp()}`;
    await postForm.name(app).fill(name);
    const caption = `Caption sanity ${name}`;
    await postForm.caption(app).fill(caption);
    await pickFromMediaLibrary(app);
    await expect(app.getByRole('main').locator('img[src]').first(), 'Media terpilih tampil').toBeVisible();
    // Caption muncul 2x: di editor dan di Post Preview.
    await expect.poll(() => app.getByRole('main').getByText(caption).count(), { message: 'Preview post menampilkan caption' }).toBeGreaterThanOrEqual(2);
    await expectHealthy(app);
  });

  test('SAN-044 Generate caption dengan AI', tc('High', { tokens: true }), async ({ app, funded }) => {
    void funded;
    await openCreatePost(app);
    await app.getByRole('button', { name: rx('Generate with AI') }).click();
    const prompt = app.getByRole('dialog').getByRole('textbox').first();
    if (await prompt.isVisible().catch(() => false)) {
      await prompt.fill('Caption promo kopi susu akhir pekan');
      await app.getByRole('dialog').getByRole('button', { name: rx('Generate', 'Buat') }).last().click();
    }
    await expect.poll(() => captionText(app), { message: 'Caption hasil AI masuk ke field caption', timeout: env.generateTimeoutMs }).not.toBe('');
    const apply = app.getByRole('button', { name: rx('Use', 'Apply', 'Insert', 'Gunakan') }).filter({ visible: true });
    if (await apply.count()) await apply.first().click();
    expect((await captionText(app)).length).toBeLessThanOrEqual(2200);
  });

  test.describe.serial('Draft -> jadwal -> manual post -> edit & hapus', () => {
    const id = stamp();
    const draftName = `Sanity Draft ${id}`;
    const scheduledName = `Sanity Scheduled ${id}`;
    const manualName = `Sanity Manual ${id}`;

    test('SAN-045 Simpan post sebagai draft (Finish Later)', tc('High', { destructive: true }), async ({ app }) => {
      await openCreatePost(app);
      await fillPost(app, draftName);
      await postForm.finishLater(app).click();
      await expect(app).toHaveURL(/\/content-composer\/?$/, { timeout: 20_000 });
      await app.getByRole('tab', { name: rx(...TAB_DRAFT) }).click();
      await expect(app.getByText(draftName).first(), 'Post tersimpan di tab Draft').toBeVisible();
    });

    test('SAN-046 Jadwalkan post', tc('High', { destructive: true }), async ({ app }) => {
      await openCreatePost(app);
      await fillPost(app, scheduledName);
      await clearDestinations(app);
      const { date, time } = farFuture();
      const scheduleSwitch = app.getByText(rx('Set date and time', 'Atur tanggal')).locator('xpath=following::*[@role="switch"][1]');
      await scheduleSwitch.click();
      const dateTime = app.locator('input[type="datetime-local"]');
      if (await dateTime.count()) {
        await dateTime.first().fill(`${date}T${time}`);
      } else {
        await app.locator('input[type="date"]').first().fill(date);
        await app.locator('input[type="time"]').first().fill(time);
      }
      await app.getByRole('button', { name: rx('Schedule', 'Jadwalkan') }).last().click();
      await expect(app).toHaveURL(/\/content-composer\/?$/, { timeout: 20_000 });
      await app.getByRole('tab', { name: rx(...TAB_SCHEDULED) }).click();
      await expect(app.getByText(scheduledName).first(), 'Post masuk ke tab Scheduled').toBeVisible();
      test.info().annotations.push({ type: 'manual', description: `Cek di Calendar: '${scheduledName}' tampil pada ${date} ${time}.` });
    });

    test('SAN-047 Copy caption, download media dan Mark as posted', tc('Medium', { destructive: true }), async ({ app }) => {
      await openCreatePost(app);
      await fillPost(app, manualName);
      await clearDestinations(app);
      await app.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: env.baseUrl });
      await app.getByRole('button', { name: rx('Copy caption', 'Salin caption') }).click();
      expect(await app.evaluate(() => navigator.clipboard.readText()), 'Caption tersalin').toContain(manualName);
      const [download] = await Promise.all([app.waitForEvent('download'), app.getByRole('button', { name: rx('Download media', 'Unduh media') }).click()]);
      expect(download.suggestedFilename(), 'Media terunduh').toBeTruthy();
      await app.getByRole('button', { name: rx('Mark as posted', 'Tandai sudah diposting') }).click();
      await app.goto('/content-composer');
      await app.getByRole('tab', { name: rx(...TAB_PUBLISHED) }).click();
      await expect(app.getByText(manualName).first(), 'Post pindah ke Published').toBeVisible();
    });

    test('SAN-048 Edit dan hapus post', tc('Medium', { destructive: true }), async ({ composer }) => {
      const page = composer.page;
      // Edit draft
      await composer.statusTab(TAB_DRAFT).click();
      await composer.search.fill(draftName);
      await page.getByRole('main').getByText(draftName).first().click();
      const newCaption = `Caption diubah ${stamp()}`;
      await postForm.caption(page).fill(newCaption);
      await postForm.finishLater(page).click();
      await expect(page).toHaveURL(/\/content-composer\/?$/, { timeout: 20_000 });
      await composer.statusTab(TAB_DRAFT).click();
      await composer.search.fill(draftName);
      await page.getByRole('main').getByText(draftName).first().click();
      await expect.poll(() => captionText(page), { message: 'Perubahan caption tersimpan' }).toBe(newCaption);

      // Hapus post uji di Draft dan Scheduled (wajib), Published (best-effort).
      expect(await deletePost(page, TAB_DRAFT, draftName), 'Post Draft terhapus').toBe(true);
      expect(await deletePost(page, TAB_SCHEDULED, scheduledName), 'Post Scheduled terhapus').toBe(true);
      if (!(await deletePost(page, TAB_PUBLISHED, manualName).catch(() => false))) {
        test.info().annotations.push({ type: 'peringatan', description: `Post '${manualName}' di Published tidak terhapus otomatis, hapus manual.` });
      }
    });
  });
});

// ==================================================================== Campaign
test.describe('Prod Sanity · Campaign', () => {
  const name = `Sanity Campaign ${stamp()}`;

  test('SAN-049 Buat campaign baru', tc('High', { destructive: true }), async ({ campaign }) => {
    const page = campaign.page;
    await campaign.createButton.click();
    await expect(page).toHaveURL(/\/campaign\/create/);
    await campaign.nameInput.fill(name);
    await page.getByRole('button', { name: 'Calendar Start Date' }).click();
    await page.getByRole('gridcell').filter({ hasNotText: /^$/ }).locator('button:not([disabled])').first().click();
    const endDate = page.getByRole('button', { name: 'Calendar End Date' });
    if (await endDate.isVisible().catch(() => false)) {
      await endDate.click();
      await page.getByRole('gridcell').filter({ hasNotText: /^$/ }).locator('button:not([disabled])').last().click();
    }
    await campaign.submitButton.click();
    await expect(page).toHaveURL(/\/campaign\/?$/, { timeout: 20_000 });
    await expect(page.getByText(name).first(), 'Campaign tampil di list').toBeVisible();
    test.info().annotations.push({ type: 'data-uji', description: `Campaign '${name}' dibuat di prod; hapus manual bila tidak diperlukan.` });
  });

  test('SAN-050 Search dan filter campaign', tc('Low'), async ({ campaign }) => {
    const page = campaign.page;
    const main = page.getByRole('main');
    await expect(campaign.emptyState.or(main.getByRole('heading', { level: 3 }).first()).first()).toBeVisible();
    test.skip(await campaign.emptyState.isVisible(), 'Belum ada campaign di akun prod');
    await campaign.search.fill(`tidak-ada-${stamp()}`);
    await expect(main.getByText(rx('No campaign', 'Tidak ada', 'not found')).first(), 'Pencarian acak harus kosong').toBeVisible();
    await campaign.search.fill('');
    await pick(page, campaign.statusFilter, /draft/i);
    await expectHealthy(page);
  });
});
