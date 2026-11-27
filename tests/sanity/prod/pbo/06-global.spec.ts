/**
 * Sanity PROD PBO — Komponen global: Sidebar & menu profil (PBO-068 s/d PBO-069).
 * Sumber: Google Sheet "Sanity Test — Optimark & PBO", tab "Sanity Test - PBO".
 *
 * Salinan dari tests/sanity/staging, hanya test AMAN (tanpa @destructive / @tokens).
 */
import { PBO_SIDEBAR } from '../../../../src/pages/pbo-page';
import { expectHealthy } from '../../../../src/utils/sanity';
import { escapeRegex, rx } from '../../../../src/utils/text';
import { expect, tc, test } from '../../../../src/fixtures/sanity';

test.describe('Prod PBO · Komponen global', () => {
  test('PBO-068 Navigasi sidebar', tc('High'), async ({ pbo }) => {
    const page = pbo.page;
    await pbo.open('/dashboard');
    const finance = pbo.sidebarItem('Finance');
    for (const [name, url] of Object.entries(PBO_SIDEBAR)) {
      let item = pbo.sidebarItem(name);
      // Menu Finance berada di dalam grup yang bisa dibuka/tutup.
      if (url.startsWith('/finance') && !(await item.isVisible())) await finance.click();
      item = pbo.sidebarItem(name);
      await item.click();
      await expect(page, `Menu '${name}'`).toHaveURL(new RegExp(`${escapeRegex(url)}(\\?|/|$)`));
      await expectHealthy(page);
    }
    // Tutup lalu buka grup Finance.
    await finance.click();
    await expect(pbo.sidebarItem('Token Packs')).toBeHidden();
    await finance.click();
    await expect(pbo.sidebarItem('Token Packs')).toBeVisible();
    // Collapse sidebar
    const aside = page.getByRole('complementary').or(page.getByRole('navigation')).first();
    const width = (await aside.boundingBox())?.width ?? 0;
    await page.getByRole('button', { name: rx('Collapse sidebar') }).click();
    await expect.poll(async () => (await aside.boundingBox())?.width ?? 0, { message: 'Sidebar harus mengecil' }).toBeLessThan(width);
  });

  test('PBO-069 Menu profil & Mode Gelap', tc('Low'), async ({ pbo }) => {
    const page = pbo.page;
    await pbo.open('/dashboard');
    const item = (name: string) => page.getByRole('menuitem', { name: rx(name) }).or(page.getByRole('switch', { name: rx(name) })).filter({ visible: true }).first();
    await pbo.profileCard.click();
    await expect(item('Mode Gelap')).toBeVisible();
    await expect(item('Keluar')).toBeVisible();
    await item('Mode Gelap').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expectHealthy(page);
    if (!(await item('Mode Gelap').isVisible())) await pbo.profileCard.click();
    await item('Mode Gelap').click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });
});
