/**
 * Menu My Website (WEB-01 .. WEB-106 + WEB-E2E-01 .. WEB-E2E-06).
 *
 * Disusun dari flowchart My Website dan dari eksplorasi langsung di staging (17-11-2026).
 * Daftar lengkap + langkah + hasil yang diharapkan: docs/my-website-test-cases.md
 *
 * Alur flowchart:
 *   MY WEBSITE -> Lihat daftar (Draft/Published) -> Buat website baru?
 *     Ya   -> Create Website (Build with AI / Choose Template / Start from Scratch) -> Isi nama + subdomain
 *             -> Berhasil dibuat?  Tidak -> ERROR (gagal / subdomain sudah dipakai)
 *                                  Ya    -> Builder
 *     Tidak -> Edit website yang ada -> Builder
 *   Builder (komponen, section, Pages, Design Tokens, Asset Library) -> Preview (Desktop/Tablet/Mobile, autosave)
 *     -> Publish sekarang?  Tidak -> Tetap Draft -> Selesai
 *                           Ya    -> Published, View live site /sites/{subdomain}.optimark.app
 *                                    -> Settings: ubah subdomain / custom domain (verifikasi DNS) -> Selesai
 *
 * Penanda:
 *   destructive -> membuat/mengubah website di akun QA (dihapus lagi otomatis lewat API; UI tidak punya tombol hapus)
 *   tokens      -> memanggil AI
 *   bug         -> bug yang ditemukan saat eksplorasi; test DIHARAPKAN gagal sampai bug diperbaiki
 */
import type { Page, Route } from '@playwright/test';
import { expect, meta, test } from '../../../../src/fixtures';
import {
  BUSINESS_TYPES,
  livePath,
  MyWebsitePage,
  STYLE_PALETTE,
  SUBDOMAIN_MSG,
  TEMPLATE_STYLES,
  type TemplateStyle,
  uniqueSite,
  uniqueSuffix,
} from '../../../../src/pages/my-website-page';
import {
  DEFAULT_TOKENS,
  LIBRARY_BLOCKS,
  STUDIO_TOOLS,
  WebsiteBuilderPage,
} from '../../../../src/pages/website-builder-page';

// ------------------------------------------------------------------ bug yang ditemukan saat eksplorasi
const BUG = {
  reservedSubdomain: 'Subdomain admin/www/api dianggap available',
  longSubdomain: 'Subdomain lebih dari 63 karakter diterima',
  aiBack: 'Back di Step 2 AI kembali ke daftar, data hilang',
  noSearchEmpty: 'Cari blok tanpa hasil tidak ada pesan',
  hexInvalid: 'Hex warna tidak valid diterima',
  resetColor: 'Reset warna tidak kembali ke nilai awal (perlu konfirmasi)',
  negativeToken: 'Angka token negatif/nol tersimpan',
  pdfSilent: 'Upload PDF ditolak tanpa pesan',
  aiEmptyPrompt: 'AI Assistant jalan dengan prompt kosong tanpa pesan',
  socialUrl: 'Social Image URL tidak valid tersimpan',
  emptyNavLink: 'Link navigasi kosong tersimpan',
  verifyNoDns: 'Custom domain Verified tanpa record DNS',
  unpublishPublic: 'Website Unpublish masih bisa diakses publik',
  liveNeedsLogin: 'Live site meminta login untuk pengunjung',
  noDelete: 'Tidak ada opsi hapus website di UI',
  conflictGeneric: 'Bentrok subdomain hanya tampil pesan umum',
};

const D = meta({ destructive: true });
const bugD = (bug: string) => meta({ destructive: true, bug });

/** Jumlah website akun QA saat ini (lewat API). */
const websiteCount = async (page: Page) => (await MyWebsitePage.listWebsites(page)).length;

test.describe('My Website', () => {
  // ================================================================ A. Akses & daftar website
  test.describe('A. Akses & daftar', () => {
    test('WEB-01 buka My Website dari sidebar', async ({ dashboard }) => {
      // Menu sidebar My Website membuka /my-website dengan judul dan breadcrumb yang benar.
      await dashboard.openMenu('My Website');
      const list = new MyWebsitePage(dashboard.page);
      await expect(dashboard.page).toHaveURL(/\/my-website$/);
      await expect(list.heading).toBeVisible({ timeout: 30_000 });
      await list.expectText('Manage your websites and builder projects');
      await expect(dashboard.page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('My website');
    });

    test('WEB-02 empty state akun tanpa website', async ({ myWebsite }) => {
      // Akun tanpa website: "Create your first website" + tiga cara membuat.
      test.skip((await websiteCount(myWebsite.page)) > 0, 'Akun QA sudah punya website');
      await expect(myWebsite.emptyTitle).toBeVisible();
      await myWebsite.expectText('no coding required');
      for (const label of ['Build with AI', 'Choose Template', 'Start from Scratch']) {
        await expect(myWebsite.buttonExact(label)).toBeVisible();
      }
      await expect(myWebsite.headerCreateButton).toHaveCount(0);
    });

    test('WEB-03 akses tanpa login diarahkan ke login', async ({ anon }) => {
      // Pengunjung yang belum login tidak bisa membuka daftar website.
      await new MyWebsitePage(anon).goto('/my-website');
      await expect(anon).toHaveURL(/\/login/, { timeout: 20_000 });
    });

    test('WEB-04 kartu website Draft', D, async ({ sampleWebsite }) => {
      // Kartu menampilkan nama, subdomain, deskripsi, jumlah pages/media, badge Draft, Settings, Edit; tanpa View live site.
      const list = await sampleWebsite.list.open();
      const card = list.card(sampleWebsite.name);
      await expect(card).toContainText(`${sampleWebsite.subdomain}.optimark.app`);
      await expect(card).toContainText(sampleWebsite.description);
      await expect(card).toContainText('Draft');
      await expect(card).toContainText(/1 page/);
      await expect(card).toContainText(/0 media/);
      await expect(list.cardAction(sampleWebsite.name, 'Settings')).toBeVisible();
      await expect(list.cardAction(sampleWebsite.name, 'Edit')).toBeVisible();
      await expect(list.cardAction(sampleWebsite.name, 'View live site')).toHaveCount(0);
    });

    test('WEB-05 kartu website Published', D, async ({ sampleWebsite }) => {
      // Setelah publish, kartu berstatus Published dan punya link View live site.
      await sampleWebsite.builder.publish();
      const list = await sampleWebsite.list.open();
      await expect(list.card(sampleWebsite.name)).toContainText('Published');
      await expect(list.cardAction(sampleWebsite.name, 'View live site')).toBeVisible();
    });

    test('WEB-06 tombol Create Website di header', D, async ({ sampleWebsite }) => {
      // Kalau sudah ada website, tombol Create Website di kanan atas membuka halaman pilihan cara membuat.
      const list = await sampleWebsite.list.open();
      await list.headerCreateButton.click();
      await expect(list.page).toHaveURL(/\/my-website\/create$/);
      await list.expectText('Choose how you want to start');
    });

    test('WEB-07 halaman pilihan cara membuat', async ({ app }) => {
      // Tiga pilihan dengan deskripsi; Build with AI diberi label Recommended.
      const list = await new MyWebsitePage(app).openChooser();
      await list.expectText('Let AI create your website based on your business description');
      await list.expectText('Start with a professionally designed template');
      await list.expectText('Build your website from the ground up');
      await expect(app.getByText('Recommended', { exact: true })).toBeVisible();
    });

    test('WEB-08 Back dari halaman pilihan', async ({ app }) => {
      // Tombol Back mengembalikan ke daftar website.
      const list = await new MyWebsitePage(app).openChooser();
      await list.backButton.click();
      await expect(app).toHaveURL(/\/my-website$/);
    });

    test('WEB-09 hapus website dari UI', bugD(BUG.noDelete), async ({ sampleWebsite }) => {
      // Pengguna seharusnya bisa menghapus website (di kartu atau Settings). Saat ini tidak ada opsi hapus.
      const list = await sampleWebsite.list.open();
      const deleteInCard = list.card(sampleWebsite.name).getByRole('button', { name: /Delete|Hapus/ });
      await list.openSettings(sampleWebsite.id);
      const deleteInSettings = list.page.getByRole('button', { name: /Delete website|Hapus website/ });
      expect((await deleteInCard.count()) + (await deleteInSettings.count())).toBeGreaterThan(0);
    });
  });

  // ================================================================ B. Pilih cara membuat
  test.describe('B. Pilih cara membuat', () => {
    const MODES = [
      { id: 'WEB-10', mode: 'ai', label: 'Build with AI', step: 'Step 1 of 2', next: 'Continue to AI Prompt' },
      { id: 'WEB-11', mode: 'template', label: 'Choose Template', step: 'Step 1 of 2', next: 'Choose Template Style' },
      { id: 'WEB-12', mode: 'blank', label: 'Start from Scratch', step: 'Step 1 of 1', next: 'Create Website' },
    ] as const;
    for (const { id, mode, label, step, next } of MODES) {
      test(`${id} pilih ${label}`, async ({ app }) => {
        // Pilihan membuka form yang sesuai di halaman yang sama (jumlah langkah + tombol lanjut khas mode itu).
        const list = await new MyWebsitePage(app).openChooser();
        await list.modeButton(mode).click();
        await expect(list.stepLabel).toHaveText(step);
        await expect(list.nameInput).toBeVisible();
        await expect(list.buttonExact(next)).toBeVisible();
        if (mode === 'ai') await expect(list.businessTypeButton).toBeVisible();
        else await expect(list.businessTypeButton).toHaveCount(0);
      });
    }
  });

  // ================================================================ C. Isi nama & subdomain (form Scratch)
  test.describe('C. Form nama & subdomain', () => {
    test('WEB-13 tampilan form Scratch', async ({ app }) => {
      // Website Name*, Description, Subdomain (opsional) + akhiran .optimark.app, Cancel, Create Website nonaktif.
      const list = await new MyWebsitePage(app).openCreate('blank');
      await expect(list.stepLabel).toHaveText('Step 1 of 1');
      await expect(list.nameInput).toBeVisible();
      await expect(list.descriptionInput).toBeVisible();
      await expect(list.subdomainInput).toBeVisible();
      await expect(app.getByText('.optimark.app')).toBeVisible();
      await expect(list.cancelButton).toBeVisible();
      await expect(list.createButton).toBeDisabled();
    });

    test('WEB-14 nama kosong', async ({ app }) => {
      // Tanpa nama, Create Website tetap nonaktif walaupun deskripsi dan subdomain diisi.
      const list = await new MyWebsitePage(app).openCreate('blank');
      await list.descriptionInput.fill('Deskripsi saja');
      await list.fillSubdomain(`qa-${uniqueSuffix()}`);
      await expect(list.createButton).toBeDisabled();
    });

    test('WEB-15 nama hanya spasi', async ({ app }) => {
      // Nama berisi spasi saja dianggap kosong.
      const list = await new MyWebsitePage(app).openCreate('blank');
      await list.nameInput.fill('     ');
      await expect(list.createButton).toBeDisabled();
    });

    test('WEB-16 subdomain huruf besar jadi huruf kecil', async ({ app }) => {
      // Huruf besar otomatis diubah menjadi huruf kecil saat diketik.
      const list = await new MyWebsitePage(app).openCreate('blank');
      await list.subdomainInput.pressSequentially('TokoSaya');
      await expect(list.subdomainInput).toHaveValue('tokosaya');
    });

    test('WEB-17 subdomain karakter tidak valid', async ({ app }) => {
      // Spasi/simbol ditolak dengan pesan validasi; submit tidak membuat website.
      const list = await new MyWebsitePage(app).openCreate('blank');
      const before = await websiteCount(app);
      await list.nameInput.fill('QA Invalid Subdomain');
      await list.fillSubdomain('toko saya!@');
      await expect(list.subdomainMessage(SUBDOMAIN_MSG.invalid)).toBeVisible();
      await expect(list.subdomainInput).toHaveAttribute('aria-invalid', 'true');
      await list.createButton.click();
      await expect(app).toHaveURL(/\/create\?mode=blank/);
      expect(await websiteCount(app)).toBe(before);
    });

    for (const [id, value, title] of [
      ['WEB-18', '-toko-', 'diawali/diakhiri tanda hubung'],
      ['WEB-19', 'toko--saya', 'tanda hubung ganda'],
    ] as const) {
      test(`${id} subdomain ${title}`, async ({ app }) => {
        // Format subdomain DNS tidak boleh diawali/diakhiri '-' atau memuat '--'.
        const list = await new MyWebsitePage(app).openCreate('blank');
        await list.fillSubdomain(value);
        await expect(list.subdomainInput).toHaveAttribute('aria-invalid', 'true');
        await expect(list.subdomainMessage(SUBDOMAIN_MSG.invalid)).toBeVisible();
      });
    }

    test('WEB-20 subdomain tersedia', async ({ app }) => {
      // Subdomain unik yang valid menampilkan "Subdomain is available.".
      const list = await new MyWebsitePage(app).openCreate('blank');
      await list.fillSubdomain(`qa-free-${uniqueSuffix()}`);
      await expect(list.subdomainMessage(SUBDOMAIN_MSG.available)).toBeVisible({ timeout: 15_000 });
    });

    test('WEB-21 subdomain sudah dipakai', D, async ({ sampleWebsite }) => {
      // Subdomain milik website lain: "Subdomain is already taken." dan website tidak dibuat.
      const list = await sampleWebsite.list.openCreate('blank');
      const before = await websiteCount(list.page);
      await list.nameInput.fill('QA Duplikat Subdomain');
      await list.fillSubdomain(sampleWebsite.subdomain);
      await expect(list.subdomainMessage(SUBDOMAIN_MSG.taken)).toBeVisible({ timeout: 15_000 });
      await list.createButton.click();
      await expect(list.page).toHaveURL(/\/create\?mode=blank/);
      expect(await websiteCount(list.page)).toBe(before);
    });

    test('WEB-22 subdomain nama khusus ditolak', meta({ bug: BUG.reservedSubdomain }), async ({ app }) => {
      // Subdomain sistem (admin, www, api, app) seharusnya tidak boleh dipakai pengguna.
      for (const reserved of ['admin', 'www', 'api', 'app']) {
        expect(await MyWebsitePage.subdomainAvailable(app, reserved), reserved).toBe(false);
      }
    });

    test('WEB-23 subdomain lebih dari 63 karakter', meta({ bug: BUG.longSubdomain }), async ({ app }) => {
      // Label DNS maksimal 63 karakter: 64 karakter harus ditandai tidak valid (saat ini "Subdomain is available.").
      const list = await new MyWebsitePage(app).openCreate('blank');
      await list.fillSubdomain('a'.repeat(64));
      await expect(list.subdomainInput).toHaveAttribute('aria-invalid', 'true', { timeout: 8000 });
      await expect(list.subdomainMessage(SUBDOMAIN_MSG.available)).toHaveCount(0);
    });

    test('WEB-24 Cancel tidak membuat website', async ({ app }) => {
      // Cancel di Step 1 kembali ke pilihan cara membuat tanpa membuat website.
      const list = await new MyWebsitePage(app).openCreate('blank');
      const before = await websiteCount(app);
      await list.nameInput.fill('QA Batal');
      await list.cancelButton.click();
      await expect(list.chooserTitle).toBeVisible();
      await expect(list.nameInput).toHaveCount(0);
      expect(await websiteCount(app)).toBe(before);
    });

    test('WEB-25 nama berisi HTML tampil sebagai teks', D, async ({ siteCleanup, app }) => {
      // Nama "<img onerror>" tidak dieksekusi (tidak ada dialog alert) dan tampil apa adanya.
      let alerted = false;
      app.on('dialog', async (dialog) => {
        alerted = true;
        await dialog.dismiss();
      });
      const name = `<img src=x onerror=alert(1)> QA ${uniqueSuffix()}`;
      const list = new MyWebsitePage(app);
      siteCleanup.track(await list.createScratch({ name, subdomain: `qa-xss-${uniqueSuffix()}` }));
      await expect(app.getByText(name).first()).toBeVisible();
      await list.open();
      await expect(app.getByText(name).first()).toBeVisible();
      expect(alerted).toBe(false);
    });
  });

  // ================================================================ D. Berhasil dibuat? Ya (Scratch)
  test.describe('D. Create Scratch', () => {
    test('WEB-26 create Scratch lengkap', D, async ({ app, siteCleanup }) => {
      // Toast sukses, overlay "Creating your website...", builder terbuka berstatus Draft, hero berisi nama + deskripsi.
      const list = await new MyWebsitePage(app).openCreate('blank');
      const { name, subdomain } = uniqueSite();
      await list.fillDetails({ name, description: 'Website toko kue rumahan', subdomain });
      await list.createButton.click();
      await expect(list.toast('Website created successfully')).toBeVisible({ timeout: 20_000 });
      const id = await list.waitForBuilder();
      siteCleanup.track(id);
      const builder = new WebsiteBuilderPage(app);
      await expect(builder.status('Draft')).toBeVisible();
      await expect(app.getByRole('heading', { name, level: 1 })).toBeVisible();
      await expect(builder.canvasText('Website toko kue rumahan')).toBeVisible();
      await expect(app.getByText(`https://${subdomain}.optimark.app`)).toBeVisible();
    });

    test('WEB-27 create tanpa subdomain', D, async ({ app, siteCleanup }) => {
      // Subdomain kosong dibuat otomatis dari nama website (huruf kecil + tanda hubung).
      const suffix = uniqueSuffix();
      const name = `QA Auto Sub ${suffix}`;
      const list = new MyWebsitePage(app);
      siteCleanup.track(await list.createScratch({ name }));
      await list.open();
      await expect(list.card(name)).toContainText(`qa-auto-sub-${suffix}`);
    });
  });

  // ================================================================ E. Choose Template
  test.describe('E. Choose Template', () => {
    test('WEB-28 form Template langkah 1', async ({ app }) => {
      // Step 1 of 2; tombol Choose Template Style nonaktif sampai nama diisi.
      const list = await new MyWebsitePage(app).openCreate('template');
      await expect(list.stepLabel).toHaveText('Step 1 of 2');
      await expect(list.chooseStyleButton).toBeDisabled();
      await list.nameInput.fill('QA Template');
      await expect(list.chooseStyleButton).toBeEnabled();
    });

    test('WEB-29 pilihan gaya template', async ({ app }) => {
      // Step 2: lima gaya (Modern default), keterangan generate, Cancel dan Generate Template.
      const list = await new MyWebsitePage(app).openCreate('template');
      await list.nameInput.fill('QA Template');
      await list.chooseStyleButton.click();
      await expect(list.stepLabel).toHaveText('Step 2 of 2');
      for (const style of TEMPLATE_STYLES) await expect(list.styleOption(style)).toBeVisible();
      await list.expectText('We will generate a complete website template');
      await expect(list.generateTemplateButton).toBeEnabled();
    });

    test('WEB-30 memilih gaya lain', async ({ app }) => {
      // Hanya satu gaya terpilih (aria-pressed); klik gaya lain memindahkan pilihan.
      const list = await new MyWebsitePage(app).openCreate('template');
      await list.nameInput.fill('QA Template');
      await list.chooseStyleButton.click();
      await expect(list.styleOption('Modern')).toHaveAttribute('aria-pressed', 'true');
      await list.styleOption('Elegant').click();
      await expect(list.styleOption('Elegant')).toHaveAttribute('aria-pressed', 'true');
      for (const style of TEMPLATE_STYLES.filter((s): s is TemplateStyle => s !== 'Elegant')) {
        await expect(list.styleOption(style)).toHaveAttribute('aria-pressed', 'false');
      }
    });

    test('WEB-31 generate template gaya Bold', D, async ({ app, siteCleanup }) => {
      // Template dibuat lengkap: builder terbuka, section otomatis, warna Design Tokens mengikuti palet Bold.
      const list = new MyWebsitePage(app);
      const { name, subdomain } = uniqueSite('QA Tpl');
      siteCleanup.track(await list.createFromTemplate({ name, subdomain, style: 'Bold' }));
      const builder = new WebsiteBuilderPage(app);
      await expect(builder.canvasText('Why Choose Us')).toBeVisible();
      await builder.openTool('Design Tokens');
      const palette = STYLE_PALETTE.Bold ?? [];
      for (const [index, color] of palette.entries()) await expect(builder.colorPicker(index)).toHaveValue(color);
    });

    test('WEB-32 Cancel di langkah 2 Template', async ({ app }) => {
      // Cancel di Step 2 kembali ke Step 1 (nama tetap terisi) dan tidak membuat website.
      const list = await new MyWebsitePage(app).openCreate('template');
      const before = await websiteCount(app);
      await list.nameInput.fill('QA Template Batal');
      await list.chooseStyleButton.click();
      await expect(list.stepLabel).toHaveText('Step 2 of 2');
      await list.cancelButton.click();
      await expect(list.stepLabel).toHaveText('Step 1 of 2');
      await expect(list.nameInput).toHaveValue('QA Template Batal');
      expect(await websiteCount(app)).toBe(before);
    });
  });

  // ================================================================ F. Build with AI
  test.describe('F. Build with AI', () => {
    test('WEB-33 form AI langkah 1', async ({ app }) => {
      // Step 1 of 2: Website Name*, Business Type (6 pilihan), Description, Subdomain; Continue nonaktif tanpa nama.
      const list = await new MyWebsitePage(app).openCreate('ai');
      await expect(list.stepLabel).toHaveText('Step 1 of 2');
      await expect(list.continueAiButton).toBeDisabled();
      await list.businessTypeButton.click();
      for (const type of BUSINESS_TYPES) await expect(app.getByRole('listbox').getByText(type, { exact: true })).toBeVisible();
    });

    test('WEB-34 Business Type opsional', async ({ app }) => {
      // Cukup nama: Continue to AI Prompt aktif tanpa memilih Business Type.
      const list = await new MyWebsitePage(app).openCreate('ai');
      await list.nameInput.fill('QA AI Tanpa Tipe');
      await expect(list.continueAiButton).toBeEnabled();
    });

    test('WEB-35 prompt otomatis sesuai Business Type', async ({ app }) => {
      // Prompt di Step 2 terisi otomatis dari nama + Business Type.
      const list = await new MyWebsitePage(app).openCreate('ai');
      await list.nameInput.fill('Warung QA');
      await list.selectBusinessType('Restaurant');
      await list.continueAiButton.click();
      await expect(list.stepLabel).toHaveText('Step 2 of 2');
      await expect(list.aiPrompt).toHaveValue('Create a restaurant website for Warung QA.');
      await list.expectText('Be specific about colors, sections, and features you want');
    });

    test('WEB-36 prompt kosong', async ({ app }) => {
      // Prompt kosong atau hanya spasi membuat Generate with AI nonaktif.
      const list = await new MyWebsitePage(app).openCreate('ai');
      await list.nameInput.fill('QA AI Prompt Kosong');
      await list.continueAiButton.click();
      await list.aiPrompt.fill('');
      await expect(list.generateAiButton).toBeDisabled();
      await list.aiPrompt.fill('    ');
      await expect(list.generateAiButton).toBeDisabled();
    });

    test('WEB-37 Back di langkah 2 AI', meta({ bug: BUG.aiBack }), async ({ app }) => {
      // Back di Step 2 seharusnya kembali ke Step 1 dengan data yang sudah diisi tetap ada.
      const list = await new MyWebsitePage(app).openCreate('ai');
      await list.nameInput.fill('QA AI Back');
      await list.continueAiButton.click();
      await list.backButton.click();
      await expect(list.stepLabel).toHaveText('Step 1 of 2');
      await expect(list.nameInput).toHaveValue('QA AI Back');
    });

    test('WEB-38 generate website dengan AI', meta({ destructive: true, tokens: true }), async ({ app, siteCleanup }) => {
      // AI membuat website sesuai bisnis: builder terbuka dengan nama, prompt, dan section otomatis.
      const list = new MyWebsitePage(app);
      const { name, subdomain } = uniqueSite('QA AI');
      siteCleanup.track(await list.createWithAi({ name, subdomain, businessType: 'Restaurant' }));
      const builder = new WebsiteBuilderPage(app);
      await expect(app.getByRole('heading', { name, level: 1 })).toBeVisible();
      await expect(builder.canvasText('Why Choose Us')).toBeVisible();
      await expect(builder.status('Draft')).toBeVisible();
    });
  });

  // ================================================================ G. Berhasil dibuat? Tidak -> ERROR
  test.describe('G. Gagal membuat website', () => {
    /** Isi form Scratch valid lalu siapkan respons palsu untuk POST /api/websites. */
    async function submitWith(app: Page, handler: (route: Route) => Promise<void>) {
      const list = await new MyWebsitePage(app).openCreate('blank');
      await list.fillDetails({ ...uniqueSite('QA Gagal') });
      await app.route('**/api/websites', (route) =>
        route.request().method() === 'POST' ? handler(route) : route.continue(),
      );
      const before = await websiteCount(app);
      await list.createButton.click();
      return { list, before };
    }

    test('WEB-39 server error saat membuat', async ({ app }) => {
      // Server 500: pesan error tampil, tetap di form, data form tidak hilang, tidak ada website baru.
      const { list, before } = await submitWith(app, (route) =>
        route.fulfill({ status: 500, json: { meta: { success: false, message: 'Internal server error' } } }),
      );
      await expect(app.getByText('Failed to create website').first()).toBeVisible({ timeout: 15_000 });
      await expect(app).toHaveURL(/\/create\?mode=blank/);
      await expect(list.nameInput).not.toHaveValue('');
      await expect(list.createButton).toBeEnabled();
      expect(await websiteCount(app)).toBe(before);
    });

    test('WEB-40 subdomain bentrok saat submit', meta({ bug: BUG.conflictGeneric }), async ({ app }) => {
      // Subdomain diambil orang lain di antara cek dan submit (409): pesan harus menyebut subdomain sudah dipakai.
      await submitWith(app, (route) =>
        route.fulfill({ status: 409, json: { meta: { success: false, message: 'Subdomain is already taken' } } }),
      );
      await expect(app.getByText(/already taken|sudah dipakai/i).first()).toBeVisible({ timeout: 15_000 });
      await expect(app).toHaveURL(/\/create\?mode=blank/);
    });

    test('WEB-41 koneksi terputus saat membuat', async ({ app }) => {
      // Request gagal di jaringan: pesan error, overlay hilang, tombol Create bisa dipakai lagi.
      const { list } = await submitWith(app, (route) => route.abort('failed'));
      await expect(app.getByText('Failed to create website').first()).toBeVisible({ timeout: 15_000 });
      await expect(app.getByText('Creating your website...')).toBeHidden();
      await expect(list.createButton).toBeEnabled();
    });
  });

  // ================================================================ H. Edit website yang ada
  test.describe('H. Edit website yang ada', () => {
    test('WEB-42 Edit membuka builder website itu', D, async ({ sampleWebsite }) => {
      // Tombol Edit di kartu membuka builder website yang sama (URL berisi ID-nya).
      const list = await sampleWebsite.list.open();
      await list.cardAction(sampleWebsite.name, 'Edit').click();
      await expect(list.page).toHaveURL(new RegExp(`/my-website/builder/${sampleWebsite.id}`));
      await expect(list.page.getByRole('heading', { name: sampleWebsite.name, level: 1 })).toBeVisible({ timeout: 30_000 });
    });

    test('WEB-43 builder dengan ID tidak ada', async ({ app }) => {
      // ID asal-asalan tidak menampilkan builder; muncul pesan tidak ditemukan atau kembali ke daftar.
      await new MyWebsitePage(app).goto('/my-website/builder/id-tidak-ada-qa');
      const list = new MyWebsitePage(app);
      await expect(app.getByText(/not found|tidak ditemukan|doesn.t exist/i).first().or(list.heading)).toBeVisible({ timeout: 30_000 });
      await expect(app.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
    });

    // userB ditulis lebih dulu supaya test langsung di-skip (tanpa membuat website) kalau USER_B belum diisi.
    test('WEB-44 akun lain tidak bisa membuka builder', D, async ({ userB, sampleWebsite }) => {
      // Website akun QA tidak bisa dibuka/diubah oleh akun lain lewat URL builder.
      await new MyWebsitePage(userB).goto(`/my-website/builder/${sampleWebsite.id}`);
      await userB.waitForTimeout(8000);
      await expect(userB.getByRole('heading', { name: sampleWebsite.name })).toHaveCount(0);
      await expect(userB.getByRole('button', { name: 'Publish', exact: true })).toHaveCount(0);
    });
  });

  // ================================================================ I. Builder
  test.describe('I. Builder', () => {
    test('WEB-45 tampilan awal builder', D, async ({ sampleWebsite }) => {
      // Studio Tools lengkap, Desktop/Tablet/Mobile, Undo/Redo nonaktif, zoom 100%, Draft, Preview, Publish, Autosaved.
      const { builder } = sampleWebsite;
      for (const tool of STUDIO_TOOLS) await expect(builder.tool(tool)).toBeVisible();
      for (const device of ['Desktop', 'Tablet', 'Mobile'] as const) await expect(builder.device(device)).toBeVisible();
      await expect(builder.undoButton).toBeDisabled();
      await expect(builder.redoButton).toBeDisabled();
      await expect(builder.resetZoomButton).toHaveText('100%');
      await expect(builder.status('Draft')).toBeVisible();
      await expect(builder.publishButton).toBeVisible();
      await expect(builder.autosaved).toBeVisible();
      await expect(builder.pageSelector('index.html')).toBeVisible();
    });

    test('WEB-46 daftar Component Library', D, async ({ sampleWebsite }) => {
      // Sembilan blok tersedia + tombol Upload Image.
      const { builder } = sampleWebsite;
      await builder.openTool('Add Elements');
      for (const block of LIBRARY_BLOCKS) await expect(builder.block(block), block).toBeVisible();
      await expect(builder.library.getByRole('button', { name: 'Upload Image' })).toBeVisible();
    });

    test('WEB-47 cari blok', D, async ({ sampleWebsite }) => {
      // Kata kunci "faq" hanya menyisakan FAQ Accordion.
      const { builder } = sampleWebsite;
      await builder.openTool('Add Elements');
      await builder.librarySearch.fill('faq');
      await expect(builder.block('FAQ Accordion')).toBeVisible();
      await expect(builder.block('Hero Banner')).toHaveCount(0);
    });

    test('WEB-48 cari blok tanpa hasil', bugD(BUG.noSearchEmpty), async ({ sampleWebsite }) => {
      // Kata kunci tanpa hasil seharusnya menampilkan pesan "tidak ditemukan".
      const { builder } = sampleWebsite;
      await builder.openTool('Add Elements');
      await builder.librarySearch.fill('zzzz-tidak-ada');
      await expect(builder.library.getByText(/no (blocks|results|components)|not found|tidak ditemukan/i)).toBeVisible();
    });

    test('WEB-49 tambah komponen ke canvas', D, async ({ sampleWebsite }) => {
      // Blok muncul di canvas dan Layer Tree, Undo aktif, status Autosaved.
      const { builder } = sampleWebsite;
      await builder.addBlock('FAQ Accordion');
      await expect(builder.canvasText('FAQ Accordion headline')).toBeVisible();
      await expect(builder.autosaved).toBeVisible();
      await builder.openTool('Layer Tree');
      await expect(builder.buttonExact('FAQ Accordion')).toBeVisible();
    });

    test('WEB-50 Undo dan Redo', D, async ({ sampleWebsite }) => {
      // Undo menghapus blok yang baru ditambah, Redo memunculkannya lagi.
      const { builder } = sampleWebsite;
      await builder.addBlock('FAQ Accordion');
      await expect(builder.canvasText('FAQ Accordion headline')).toBeVisible();
      await builder.page.waitForTimeout(1500); // beri waktu autosave sebelum undo
      await builder.undoButton.click();
      await expect(builder.canvasText('FAQ Accordion headline')).toHaveCount(0);
      await expect(builder.redoButton).toBeEnabled();
      await builder.redoButton.click();
      await expect(builder.page.getByText('FAQ Accordion headline').first()).toBeVisible({ timeout: 15_000 });
      await expect(builder.redoButton).toBeDisabled();
    });

    test('WEB-51 ubah layout section', D, async ({ sampleWebsite }) => {
      // Section terpilih bisa diganti Stack -> Grid -> Split; label layout di canvas ikut berubah.
      const { builder } = sampleWebsite;
      await builder.addBlock('FAQ Accordion');
      await expect(builder.page.getByText(/stack layout/i)).toBeVisible();
      for (const layout of ['grid', 'split'] as const) {
        await builder.layout(layout).click();
        await expect(builder.page.getByText(new RegExp(`${layout} layout`, 'i'))).toBeVisible();
      }
    });

    test('WEB-52 Add To Component', D, async ({ sampleWebsite, files }) => {
      // Pada section terpilih: Text menambah "New text content", Button menambah "New Button", Image membuka pemilih file.
      const { builder } = sampleWebsite;
      await builder.addBlock('FAQ Accordion');
      await expect(builder.properties).toContainText('FAQ Accordion'); // panel kanan sudah pindah ke section baru
      await builder.addToComponent('Text').click();
      await expect(builder.page.getByText('New text content').first()).toBeVisible();
      await builder.addToComponent('Button').click();
      await expect(builder.page.getByText('New Button').first()).toBeVisible();
      const chooser = builder.page.waitForEvent('filechooser');
      await builder.addToComponent('Image').click();
      await (await chooser).setFiles(files.png);
    });

    test('WEB-53 zoom canvas', D, async ({ sampleWebsite }) => {
      // Zoom in/out mengubah persentase; Reset zoom kembali ke 100%.
      const { builder } = sampleWebsite;
      await builder.zoomInButton.click();
      await expect(builder.resetZoomButton).not.toHaveText('100%');
      await builder.resetZoomButton.click();
      await expect(builder.resetZoomButton).toHaveText('100%');
      await builder.zoomOutButton.click();
      await expect(builder.resetZoomButton).not.toHaveText('100%');
    });

    test('WEB-54 autosave bertahan setelah reload', D, async ({ sampleWebsite }) => {
      // Perubahan tersimpan otomatis (tanpa tombol Save) dan masih ada setelah halaman dimuat ulang.
      const { builder } = sampleWebsite;
      await builder.addBlock('FAQ Accordion');
      await expect(builder.autosaved).toBeVisible();
      await builder.page.waitForTimeout(2000);
      await builder.reload();
      await expect(builder.canvasText('FAQ Accordion headline')).toBeVisible();
    });

    test('WEB-55 tampilan Desktop / Tablet / Mobile', D, async ({ sampleWebsite }) => {
      // Section terpilih di mode Mobile punya "Mobile Overrides" (Auto/Stack/Grid/Split, Pad X/Y); Desktop menyembunyikannya.
      const { builder } = sampleWebsite;
      await builder.addBlock('FAQ Accordion');
      await builder.device('Mobile').click();
      await expect(builder.properties.getByText('Mobile Overrides', { exact: true })).toBeVisible();
      await expect(builder.properties.getByRole('button', { name: 'Auto', exact: true })).toBeVisible();
      await builder.device('Tablet').click();
      await builder.device('Desktop').click();
      await expect(builder.properties.getByText('Mobile Overrides', { exact: true })).toHaveCount(0);
    });
  });

  // ================================================================ J. Pages, Page Settings, Navigation
  test.describe('J. Pages', () => {
    test('WEB-56 tambah halaman', D, async ({ sampleWebsite }) => {
      // Halaman baru: toast "Page created", slug otomatis, langsung terbuka di pemilih halaman.
      const { builder } = sampleWebsite;
      await builder.addPage('About Us');
      await expect(builder.toast('Page created')).toBeVisible();
      await expect(builder.pageRow('About Us')).toHaveCount(1);
      await expect(builder.pageSetting('Slug')).toHaveValue('about-us');
      await expect(builder.pageSelector('about-us.html')).toBeVisible();
    });

    test('WEB-57 tambah halaman nama duplikat', D, async ({ sampleWebsite }) => {
      // Nama sama boleh, slug diberi akhiran supaya tidak bentrok (about-us-1).
      const { builder } = sampleWebsite;
      await builder.addPage('About Us');
      await expect(builder.pageRow('About Us')).toHaveCount(1);
      await builder.addPage('About Us');
      await expect(builder.pageRow('About Us')).toHaveCount(2);
      await expect(builder.pageSetting('Slug')).toHaveValue('about-us-1');
    });

    test('WEB-58 tambah halaman nama kosong', D, async ({ sampleWebsite }) => {
      // Enter dengan kolom kosong diabaikan.
      const { builder } = sampleWebsite;
      await builder.addPage('');
      await expect(builder.pageRows).toHaveCount(1);
      await expect(builder.toast('Page created')).toHaveCount(0);
    });

    test('WEB-59 halaman Home terlindungi', D, async ({ sampleWebsite }) => {
      // Home tidak punya tombol Delete dan slug-nya terkunci "(homepage)".
      const { builder } = sampleWebsite;
      await builder.openTool('Pages');
      const home = builder.pageRows.first();
      await home.hover();
      await expect(home.locator('[title="Delete page"]')).toHaveCount(0);
      await expect(home.locator('[title="Rename page"]')).toHaveCount(1);
      await expect(builder.homeSlug).toBeVisible();
      await expect(builder.homeSlug).toBeDisabled();
    });

    test('WEB-60 rename halaman', D, async ({ sampleWebsite }) => {
      // Rename inline: nama berubah, slug lama tetap (link tidak rusak).
      const { builder } = sampleWebsite;
      await builder.addPage('Promo');
      await (await builder.pageAction('Promo', 'Rename page')).click();
      const input = builder.renameInput;
      await expect(input).toHaveValue('Promo');
      await input.fill('Promo Akhir Tahun');
      await input.press('Enter');
      await expect(builder.pageRow('Promo Akhir Tahun')).toHaveCount(1);
      await expect(builder.pageRow('Promo Akhir Tahun')).toContainText('/promo');
    });

    test('WEB-61 rename halaman jadi kosong', D, async ({ sampleWebsite }) => {
      // Nama kosong saat rename diabaikan; nama lama dipertahankan.
      const { builder } = sampleWebsite;
      await builder.addPage('Galeri');
      await (await builder.pageAction('Galeri', 'Rename page')).click();
      const input = builder.renameInput;
      await input.fill('');
      await input.press('Enter');
      await expect(builder.pageRow('Galeri')).toHaveCount(1);
    });

    test('WEB-62 duplicate halaman', D, async ({ sampleWebsite }) => {
      // Duplicate membuat salinan bernama "<nama> Copy".
      const { builder } = sampleWebsite;
      await builder.openTool('Pages');
      await builder.pageRows.first().hover();
      await builder.pageRows.first().locator('[title="Duplicate page"]').click();
      await expect(builder.pageRow('Home Copy')).toHaveCount(1);
      await expect(builder.pageRows).toHaveCount(2);
    });

    test('WEB-63 hapus halaman lalu batal', D, async ({ sampleWebsite }) => {
      // Konfirmasi "Delete this page? This cannot be undone." -> Cancel: halaman tetap ada.
      const { builder } = sampleWebsite;
      await builder.addPage('Kontak');
      let message = '';
      builder.page.once('dialog', async (dialog) => {
        message = dialog.message();
        await dialog.dismiss();
      });
      await (await builder.pageAction('Kontak', 'Delete page')).click();
      await expect.poll(() => message).toBe('Delete this page? This cannot be undone.');
      await expect(builder.pageRow('Kontak')).toHaveCount(1);
    });

    test('WEB-64 hapus halaman', D, async ({ sampleWebsite }) => {
      // Konfirmasi OK: halaman hilang dari daftar dan tetap hilang setelah reload.
      const { builder } = sampleWebsite;
      await builder.addPage('Kontak');
      builder.page.once('dialog', (dialog) => dialog.accept());
      await (await builder.pageAction('Kontak', 'Delete page')).click();
      await expect(builder.pageRow('Kontak')).toHaveCount(0);
      await builder.reload();
      await builder.openTool('Pages');
      await expect(builder.pageRow('Kontak')).toHaveCount(0);
    });

    test('WEB-65 simpan SEO halaman', D, async ({ sampleWebsite }) => {
      // SEO Title dan Meta Description tersimpan dan tetap ada setelah reload.
      const { builder } = sampleWebsite;
      await builder.openTool('Pages');
      await builder.seoTitle.fill('Toko QA Terbaik');
      await builder.metaDescription.fill('Deskripsi SEO halaman Home');
      await builder.saveSettingsButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.reload();
      await builder.openTool('Pages');
      await expect(builder.seoTitle).toHaveValue('Toko QA Terbaik');
      await expect(builder.metaDescription).toHaveValue('Deskripsi SEO halaman Home');
    });

    test('WEB-66 Social Image URL tidak valid', bugD(BUG.socialUrl), async ({ sampleWebsite }) => {
      // URL tidak valid seharusnya ditolak (pesan validasi) dan tidak tersimpan.
      const { builder } = sampleWebsite;
      await builder.openTool('Pages');
      await builder.socialImageUrl.fill('bukan-url');
      await builder.saveSettingsButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.reload();
      await builder.openTool('Pages');
      await expect(builder.socialImageUrl).not.toHaveValue('bukan-url');
    });

    test('WEB-67 tambah link navigasi', D, async ({ sampleWebsite }) => {
      // Add link (Label + path) lalu Save navigation: link tersimpan setelah reload.
      const { builder } = sampleWebsite;
      await builder.openTool('Pages');
      await expect(builder.page.getByText('No menu links yet.')).toBeVisible();
      await builder.addLinkButton.click();
      await builder.navLabel.fill('Tentang Kami');
      await builder.navPath.fill('/about-us');
      await builder.saveNavigationButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.reload();
      await builder.openTool('Pages');
      await expect(builder.navLabel).toHaveValue('Tentang Kami');
      await expect(builder.navPath).toHaveValue('/about-us');
    });

    test('WEB-68 link navigasi kosong', bugD(BUG.emptyNavLink), async ({ sampleWebsite }) => {
      // Link tanpa label/path seharusnya ditolak, bukan tersimpan sebagai menu kosong.
      const { builder } = sampleWebsite;
      await builder.openTool('Pages');
      await builder.addLinkButton.click();
      await builder.saveNavigationButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.reload();
      await builder.openTool('Pages');
      await expect(builder.navLabel).toHaveCount(0);
    });
  });

  // ================================================================ K. Design Tokens
  test.describe('K. Design Tokens', () => {
    test('WEB-69 nilai default Design Tokens', D, async ({ sampleWebsite }) => {
      // Warna, font, ukuran, dan spacing default website Scratch.
      const { builder } = sampleWebsite;
      await builder.openTool('Design Tokens');
      for (const [index, color] of DEFAULT_TOKENS.colors.entries()) await expect(builder.colorPicker(index)).toHaveValue(color);
      for (const [index, value] of DEFAULT_TOKENS.numbers.entries()) await expect(builder.tokenNumber(index)).toHaveValue(value);
      const fonts = (await builder.fontSelect(0).locator('option').allInnerTexts()).map((t) => t.trim());
      expect(fonts).toEqual(DEFAULT_TOKENS.fonts);
      await expect(builder.spacingSelect.locator('option:checked')).toHaveText('Comfortable');
    });

    test('WEB-70 ubah warna lalu simpan', D, async ({ sampleWebsite }) => {
      // Primary diganti lewat kolom hex lalu Save tokens: tersimpan setelah reload.
      const { builder } = sampleWebsite;
      await builder.openTool('Design Tokens');
      await builder.colorHex(0).fill('#ff0000');
      await expect(builder.colorPicker(0)).toHaveValue('#ff0000');
      await builder.saveTokensButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.reload();
      await builder.openTool('Design Tokens');
      await expect(builder.colorPicker(0)).toHaveValue('#ff0000');
    });

    test('WEB-71 hex warna tidak valid', bugD(BUG.hexInvalid), async ({ sampleWebsite }) => {
      // Teks bukan hex (mis. "zzz") seharusnya ditandai tidak valid, bukan diam-diam jadi hitam.
      const { builder } = sampleWebsite;
      await builder.openTool('Design Tokens');
      await builder.colorHex(0).fill('zzz');
      await builder.colorHex(0).press('Tab');
      await expect(builder.page.getByText(/valid (hex|color)|invalid|tidak valid/i).first()).toBeVisible();
    });

    test('WEB-72 Reset warna', bugD(BUG.resetColor), async ({ sampleWebsite }) => {
      // Reset seharusnya mengembalikan warna ke nilai awal website (#3b82f6).
      const { builder } = sampleWebsite;
      await builder.openTool('Design Tokens');
      await builder.colorHex(0).fill('#ff0000');
      await builder.resetColor(0).click();
      await expect(builder.colorPicker(0)).toHaveValue(DEFAULT_TOKENS.colors[0]);
    });

    test('WEB-73 ukuran token negatif / nol', bugD(BUG.negativeToken), async ({ sampleWebsite }) => {
      // Base Font Size -5 dan Max Width 0 seharusnya ditolak, tidak tersimpan.
      const { builder } = sampleWebsite;
      await builder.openTool('Design Tokens');
      await builder.tokenNumber(0).fill('-5');
      await builder.tokenNumber(1).fill('0');
      await builder.saveTokensButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.reload();
      await builder.openTool('Design Tokens');
      await expect(builder.tokenNumber(0)).not.toHaveValue('-5');
      await expect(builder.tokenNumber(1)).not.toHaveValue('0');
    });

    test('WEB-74 ganti font heading', D, async ({ sampleWebsite }) => {
      // Heading Font Poppins tersimpan setelah reload.
      const { builder } = sampleWebsite;
      await builder.openTool('Design Tokens');
      await builder.fontSelect(0).selectOption({ label: 'Poppins' });
      await builder.saveTokensButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.reload();
      await builder.openTool('Design Tokens');
      await expect(builder.fontSelect(0).locator('option:checked')).toHaveText('Poppins');
    });
  });

  // ================================================================ L. Asset Library, Submissions, AI Assistant
  test.describe('L. Asset, Submissions, AI', () => {
    test('WEB-75 Asset Library kosong', D, async ({ sampleWebsite }) => {
      // Website baru: "No assets yet." + tombol Upload.
      const { builder } = sampleWebsite;
      await builder.openTool('Asset Library');
      await builder.expectText('No assets yet. Upload images to reuse them across your pages.');
      await expect(builder.buttonExact('Upload')).toBeVisible();
    });

    test('WEB-76 upload gambar valid', D, async ({ sampleWebsite, files }) => {
      // PNG berhasil diunggah dan tampil di Asset Library.
      const { builder } = sampleWebsite;
      await builder.openTool('Asset Library');
      await builder.assetInput.setInputFiles(files.png);
      await expect(builder.page.getByText(files.png.name)).toBeVisible({ timeout: 20_000 });
      await expect(builder.page.getByText('No assets yet.')).toHaveCount(0);
    });

    test('WEB-77 upload file bukan gambar', bugD(BUG.pdfSilent), async ({ sampleWebsite, files }) => {
      // PDF ditolak server; seharusnya ada pesan format tidak didukung.
      const { builder } = sampleWebsite;
      await builder.openTool('Asset Library');
      await builder.assetInput.setInputFiles(files.pdf);
      await expect(builder.page.getByText(/not supported|only image|format|failed|gagal|invalid/i).first()).toBeVisible({ timeout: 10_000 });
      await expect(builder.page.getByText(files.pdf.name)).toHaveCount(0);
    });

    test('WEB-78 Submissions kosong', D, async ({ sampleWebsite }) => {
      // Inbox 0 dengan keterangan form kontak dari website yang dipublish.
      const { builder } = sampleWebsite;
      await builder.openTool('Submissions');
      await builder.expectText('Inbox');
      await builder.expectText('No submissions yet. Entries from your published contact forms appear here.');
    });

    test('WEB-79 panel AI Assistant', D, async ({ sampleWebsite }) => {
      // Kolom prompt + Draft page sections, Add one AI section, Rewrite selected section.
      const { builder } = sampleWebsite;
      await builder.openTool('AI Assistant');
      await expect(builder.aiPrompt).toBeVisible();
      await expect(builder.draftSectionsButton).toBeVisible();
      await expect(builder.addAiSectionButton).toBeVisible();
      await expect(builder.rewriteSectionButton).toBeVisible();
      await builder.expectText('Select a section to rewrite it, or draft fresh sections for this page.');
    });

    test('WEB-80 AI Assistant prompt kosong', bugD(BUG.aiEmptyPrompt), async ({ sampleWebsite }) => {
      // Tanpa prompt, tombol AI seharusnya nonaktif (saat ini tetap jalan dan diam-diam gagal).
      const { builder } = sampleWebsite;
      await builder.openTool('AI Assistant');
      await expect(builder.aiPrompt).toHaveValue('');
      await expect(builder.draftSectionsButton).toBeDisabled();
      await expect(builder.addAiSectionButton).toBeDisabled();
    });

    test('WEB-81 AI Assistant membuat section', meta({ destructive: true, tokens: true }), async ({ sampleWebsite, funded }) => {
      // Dengan prompt dan saldo token, AI menambah section baru ke halaman.
      void funded;
      const { builder } = sampleWebsite;
      await builder.openTool('AI Assistant');
      await builder.aiPrompt.fill('Tambahkan section testimoni pelanggan dan section kontak');
      await builder.draftSectionsButton.click();
      await expect(builder.undoButton).toBeEnabled({ timeout: 120_000 });
      await builder.openTool('Layer Tree');
      expect(await builder.page.getByRole('button').filter({ hasText: /testimon|kontak|contact/i }).count()).toBeGreaterThan(0);
    });
  });

  // ================================================================ M. Preview
  test.describe('M. Preview', () => {
    test('WEB-82 Preview halaman', D, async ({ sampleWebsite }) => {
      // Preview menampilkan "Home Preview - Live view of the current canvas"; Back to editor kembali ke builder.
      const { builder, name, description } = sampleWebsite;
      await builder.previewButton.click();
      await builder.expectText('Home Preview');
      await builder.expectText('Live view of the current canvas');
      await expect(builder.page.getByText(description).filter({ visible: true }).first()).toBeVisible();
      await builder.backToEditorButton.click();
      await expect(builder.publishButton).toBeVisible();
      await expect(builder.page.getByRole('heading', { name, level: 1 })).toBeVisible();
    });

    test('WEB-83 Preview mengikuti mode Mobile', D, async ({ sampleWebsite }) => {
      // Mode Mobile -> Preview: lebar konten sempit (seperti layar ponsel).
      const { builder, name } = sampleWebsite;
      await builder.device('Mobile').click();
      await builder.previewButton.click();
      await builder.expectText('Home Preview');
      const box = await builder.page.getByRole('heading', { name, level: 1 }).filter({ visible: true }).first().boundingBox();
      expect(box?.width ?? 9999).toBeLessThan(600);
    });
  });

  // ================================================================ N. Publish / live site
  test.describe('N. Publish', () => {
    test('WEB-84 Draft tidak tampil publik', D, async ({ sampleWebsite, anon }) => {
      // Website yang belum pernah dipublish tidak bisa diakses publik (API live 404).
      const res = await MyWebsitePage.publicResolve(anon, sampleWebsite.subdomain);
      expect(res.status).toBe(404);
    });

    test('WEB-85 Publish website', D, async ({ sampleWebsite }) => {
      // Toast "Website published", status Published, muncul View live site, Unpublish, Publish changes.
      const { builder } = sampleWebsite;
      await builder.publishButton.click();
      await expect(builder.toast('Website published')).toBeVisible({ timeout: 20_000 });
      await expect(builder.status('Published')).toBeVisible();
      await expect(builder.viewLiveLink).toBeVisible();
      await expect(builder.unpublishButton).toBeVisible();
      await expect(builder.publishChangesButton).toBeVisible();
    });

    test('WEB-86 link View live site', D, async ({ sampleWebsite }) => {
      // Link mengarah ke /sites/{subdomain}.optimark.app dan dibuka di tab baru.
      const { builder, subdomain } = sampleWebsite;
      await builder.publish();
      await expect(builder.viewLiveLink).toHaveAttribute('href', new RegExp(`${livePath(subdomain)}$`));
      await expect(builder.viewLiveLink).toHaveAttribute('target', '_blank');
    });

    test('WEB-87 live site tampil (pemilik)', D, async ({ sampleWebsite }) => {
      // Live site menampilkan isi halaman Home dengan judul tab "Home · <nama>".
      const { builder, name, description, subdomain } = sampleWebsite;
      await builder.publish();
      await builder.goto(livePath(subdomain));
      await expect(builder.page).toHaveTitle(`Home · ${name}`, { timeout: 20_000 });
      await expect(builder.page.getByText(description)).toBeVisible();
    });

    test('WEB-88 live site untuk pengunjung tanpa login', bugD(BUG.liveNeedsLogin), async ({ sampleWebsite, anon }) => {
      // Website yang dipublish harus bisa dibuka siapa saja tanpa login.
      await sampleWebsite.builder.publish();
      await new MyWebsitePage(anon).goto(livePath(sampleWebsite.subdomain));
      await expect(anon.getByText(sampleWebsite.description)).toBeVisible({ timeout: 20_000 });
      await expect(anon).not.toHaveURL(/\/login/);
    });

    test('WEB-89 Publish changes memperbarui live site', D, async ({ sampleWebsite, anon }) => {
      // Perubahan setelah publish belum tampil publik sampai "Publish changes" diklik.
      const { builder, subdomain } = sampleWebsite;
      await builder.publish();
      await builder.addBlock('FAQ Accordion');
      await builder.page.waitForTimeout(2000);
      expect((await MyWebsitePage.publicResolve(anon, subdomain)).body).not.toContain('FAQ Accordion headline');
      await builder.publishChangesButton.click();
      await builder.page.waitForTimeout(3000);
      await builder.goto(livePath(subdomain));
      await expect(builder.page.getByText('FAQ Accordion headline')).toBeVisible({ timeout: 20_000 });
    });

    test('WEB-90 Unpublish website', D, async ({ sampleWebsite }) => {
      // Unpublish: status kembali Draft, tombol Publish muncul, kartu tidak lagi punya View live site.
      const { builder, list, name } = sampleWebsite;
      await builder.publish();
      await builder.unpublish();
      await expect(builder.status('Draft')).toBeVisible();
      await list.open();
      await expect(list.card(name)).toContainText('Draft');
      await expect(list.cardAction(name, 'View live site')).toHaveCount(0);
    });

    test('WEB-91 Unpublish menutup akses publik', bugD(BUG.unpublishPublic), async ({ sampleWebsite, anon }) => {
      // Setelah Unpublish, API live site harus 404 seperti website yang belum pernah dipublish.
      await sampleWebsite.builder.publish();
      await sampleWebsite.builder.unpublish();
      const res = await MyWebsitePage.publicResolve(anon, sampleWebsite.subdomain);
      expect(res.status).toBe(404);
    });

    test('WEB-92 halaman tambahan di live site', D, async ({ sampleWebsite }) => {
      // Halaman baru (slug about-us) bisa dibuka di live site setelah publish.
      const { builder, name, subdomain } = sampleWebsite;
      await builder.addPage('About Us');
      await expect(builder.toast('Page created')).toBeVisible();
      await builder.publish();
      await builder.goto(`${livePath(subdomain)}/about-us`);
      await expect(builder.page).toHaveTitle(new RegExp(`About Us · ${name}`), { timeout: 20_000 });
    });

    test('WEB-93 SEO Title dipakai di live site', D, async ({ sampleWebsite }) => {
      // SEO Title halaman menjadi judul tab live site.
      const { builder, subdomain } = sampleWebsite;
      await builder.openTool('Pages');
      await builder.seoTitle.fill('Judul SEO QA');
      await builder.saveSettingsButton.click();
      await builder.page.waitForTimeout(1500);
      await builder.publish();
      await builder.goto(livePath(subdomain));
      await expect(builder.page).toHaveTitle('Judul SEO QA', { timeout: 20_000 });
    });

    test('WEB-94 subdomain tidak terdaftar', async ({ app }) => {
      // Alamat live site yang tidak ada: "This site is not available".
      await new MyWebsitePage(app).goto(livePath(`tidak-ada-${uniqueSuffix()}`));
      await expect(app.getByText('This site is not available')).toBeVisible({ timeout: 20_000 });
      await expect(app.getByText('has not been published yet, or the address is incorrect')).toBeVisible();
    });
  });

  // ================================================================ O. Settings (subdomain + custom domain)
  test.describe('O. Settings', () => {
    test('WEB-95 halaman Settings', D, async ({ sampleWebsite }) => {
      // Settings: nama website, Subdomain (nilai sekarang) + Save Subdomain, Custom Domain kosong.
      const list = await sampleWebsite.list.open();
      await list.cardAction(sampleWebsite.name, 'Settings').click();
      await expect(list.page).toHaveURL(new RegExp(`/my-website/${sampleWebsite.id}/settings`));
      await expect(list.page.getByRole('heading', { name: 'Website Settings' })).toBeVisible({ timeout: 30_000 });
      await expect(list.settingsSubdomain).toHaveValue(sampleWebsite.subdomain);
      await expect(list.saveSubdomainButton).toBeVisible();
      await list.expectText('No custom domains yet.');
    });

    test('WEB-96 ubah subdomain', D, async ({ sampleWebsite }) => {
      // Subdomain baru tersimpan; kartu dan link live site memakai alamat baru.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      const fresh = `qa-new-${uniqueSuffix()}`;
      await list.settingsSubdomain.fill(fresh);
      await list.settingsSubdomain.press('Tab');
      await list.saveSubdomainButton.click();
      await list.page.waitForTimeout(2000);
      await list.openSettings(sampleWebsite.id);
      await expect(list.settingsSubdomain).toHaveValue(fresh);
      await list.open();
      await expect(list.card(sampleWebsite.name)).toContainText(`${fresh}.optimark.app`);
    });

    test('WEB-97 ubah subdomain tidak valid', D, async ({ sampleWebsite }) => {
      // Format tidak valid ditolak dengan pesan; subdomain lama tidak berubah.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      await list.settingsSubdomain.fill('bad sub!');
      await list.saveSubdomainButton.click();
      await expect(list.subdomainMessage(SUBDOMAIN_MSG.invalid)).toBeVisible();
      await list.openSettings(sampleWebsite.id);
      await expect(list.settingsSubdomain).toHaveValue(sampleWebsite.subdomain);
    });

    test('WEB-98 subdomain dikosongkan', D, async ({ sampleWebsite }) => {
      // Kolom subdomain kosong membuat Save Subdomain nonaktif.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      await list.settingsSubdomain.fill('');
      await expect(list.saveSubdomainButton).toBeDisabled();
    });

    test('WEB-99 ubah ke subdomain yang sudah dipakai', D, async ({ sampleWebsite, siteCleanup }) => {
      // Subdomain milik website lain ditolak; subdomain lama tetap.
      const other = uniqueSite('QA Other');
      siteCleanup.track(await sampleWebsite.list.createScratch(other));
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      await list.settingsSubdomain.fill(other.subdomain);
      await list.settingsSubdomain.press('Tab');
      await list.saveSubdomainButton.click();
      await expect(list.page.getByText(/already taken|sudah dipakai/i).first()).toBeVisible({ timeout: 15_000 });
      await list.openSettings(sampleWebsite.id);
      await expect(list.settingsSubdomain).toHaveValue(sampleWebsite.subdomain);
    });

    test('WEB-100 custom domain kosong', D, async ({ sampleWebsite }) => {
      // Tombol Add nonaktif selama kolom domain kosong.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      await expect(list.domainInput).toHaveValue('');
      await expect(list.addDomainButton).toBeDisabled();
    });

    test('WEB-101 custom domain tidak valid', D, async ({ sampleWebsite }) => {
      // Format domain salah: toast "Enter a valid domain, e.g. www.example.com", tidak ditambahkan.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      await list.domainInput.fill('bukan domain');
      await list.addDomainButton.click();
      await expect(list.toast('Enter a valid domain')).toBeVisible();
      await list.expectText('No custom domains yet.');
    });

    test('WEB-102 tambah custom domain', D, async ({ sampleWebsite }) => {
      // Domain valid: toast, status Pending, instruksi DNS (TXT verifikasi + CNAME ke sites.optimark.ai), Verify, Remove.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      const domain = `qa-${uniqueSuffix()}.example.com`;
      await list.domainInput.fill(domain);
      await list.addDomainButton.click();
      await expect(list.toast('Domain added. Configure the DNS records below.')).toBeVisible();
      const row = list.domainRow(domain);
      await expect(row).toContainText('Pending');
      await expect(row).toContainText(`_optimark-verify.${domain}`);
      await expect(row).toContainText('optimark-site-verification=');
      await expect(row).toContainText('CNAME');
      await expect(row).toContainText('sites.optimark.ai');
      await expect(row.getByRole('button', { name: 'Verify' })).toBeVisible();
      await expect(list.domainInput).toHaveValue('');
    });

    test('WEB-103 verifikasi domain tanpa DNS', bugD(BUG.verifyNoDns), async ({ sampleWebsite }) => {
      // Record DNS belum dibuat: Verify harus gagal dan status tetap Pending.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      const domain = `qa-${uniqueSuffix()}.example.com`;
      await list.domainInput.fill(domain);
      await list.addDomainButton.click();
      const row = list.domainRow(domain);
      await row.getByRole('button', { name: 'Verify' }).click();
      await list.page.waitForTimeout(4000);
      await expect(row).toContainText('Pending');
      await expect(row).not.toContainText('Verified');
    });

    test('WEB-104 hapus custom domain lalu batal', D, async ({ sampleWebsite }) => {
      // Dialog "Remove this domain?" -> Cancel: domain tetap ada.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      const domain = `qa-${uniqueSuffix()}.example.com`;
      await list.domainInput.fill(domain);
      await list.addDomainButton.click();
      await list.domainRow(domain).getByRole('button', { name: 'Remove' }).click();
      await expect(list.removeDomainDialog).toContainText('Visitors will no longer reach your website through this domain.');
      await list.removeDomainDialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(list.domainRow(domain)).toBeVisible();
    });

    test('WEB-105 hapus custom domain', D, async ({ sampleWebsite }) => {
      // Dialog -> Delete: domain hilang, kembali "No custom domains yet." (juga setelah reload).
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      const domain = `qa-${uniqueSuffix()}.example.com`;
      await list.domainInput.fill(domain);
      await list.addDomainButton.click();
      await list.domainRow(domain).getByRole('button', { name: 'Remove' }).click();
      await list.removeDomainDialog.getByRole('button', { name: 'Delete' }).click();
      await list.expectText('No custom domains yet.');
      await list.openSettings(sampleWebsite.id);
      await expect(list.page.getByText(domain)).toHaveCount(0);
    });

    test('WEB-106 Back to websites', D, async ({ sampleWebsite }) => {
      // Tombol Back to websites kembali ke daftar.
      const list = await sampleWebsite.list.openSettings(sampleWebsite.id);
      await list.buttonExact('Back to websites').click();
      await expect(list.page).toHaveURL(/\/my-website$/);
    });
  });

  // ================================================================ P. End-to-end (satu jalur penuh flowchart)
  test.describe('P. End-to-end', () => {
    test('WEB-E2E-01 Scratch -> builder -> preview -> publish -> live', D, async ({ app, siteCleanup }) => {
      // Jalur utama: buat dari nol, tambah komponen, preview, publish, buka live site, kartu Published.
      const list = new MyWebsitePage(app);
      const { name, subdomain } = uniqueSite('QA E2E1');
      const id = await list.createScratch({ name, description: 'Toko kopi QA', subdomain });
      siteCleanup.track(id);
      const builder = new WebsiteBuilderPage(app);
      await builder.addBlock('FAQ Accordion');
      await builder.previewButton.click();
      await expect(app.getByText('FAQ Accordion headline').filter({ visible: true }).first()).toBeVisible();
      await builder.backToEditorButton.click();
      await builder.publish();
      await builder.goto(livePath(subdomain));
      await expect(app).toHaveTitle(`Home · ${name}`, { timeout: 20_000 });
      await expect(app.getByText('Toko kopi QA')).toBeVisible();
      await expect(app.getByText('FAQ Accordion headline')).toBeVisible();
      await list.open();
      await expect(list.card(name)).toContainText('Published');
    });

    test('WEB-E2E-02 Template -> publish -> ganti subdomain -> live di alamat baru', D, async ({ app, siteCleanup }) => {
      // Template dipublish, subdomain diganti di Settings, live site bisa dibuka di alamat baru.
      const list = new MyWebsitePage(app);
      const { name, subdomain } = uniqueSite('QA E2E2');
      const id = await list.createFromTemplate({ name, subdomain, style: 'Minimal' });
      siteCleanup.track(id);
      await new WebsiteBuilderPage(app).publish();
      await list.openSettings(id);
      const fresh = `qa-e2e2-new-${uniqueSuffix()}`;
      await list.settingsSubdomain.fill(fresh);
      await list.settingsSubdomain.press('Tab');
      await list.saveSubdomainButton.click();
      await app.waitForTimeout(2000);
      await list.goto(livePath(fresh));
      await expect(app).toHaveTitle(new RegExp(name), { timeout: 20_000 });
      await list.goto(livePath(subdomain));
      await expect(app.getByText('This site is not available')).toBeVisible({ timeout: 20_000 });
    });

    test('WEB-E2E-03 AI -> tambah halaman -> publish -> halaman live', meta({ destructive: true, tokens: true }), async ({ app, siteCleanup }) => {
      // Website AI ditambah halaman Menu, dipublish, halaman Menu bisa dibuka di live site.
      const list = new MyWebsitePage(app);
      const { name, subdomain } = uniqueSite('QA E2E3');
      siteCleanup.track(await list.createWithAi({ name, subdomain, businessType: 'Restaurant' }));
      const builder = new WebsiteBuilderPage(app);
      await builder.addPage('Menu');
      await expect(builder.toast('Page created')).toBeVisible();
      await builder.publish();
      await builder.goto(`${livePath(subdomain)}/menu`);
      await expect(app).toHaveTitle(new RegExp(`Menu · ${name}`), { timeout: 20_000 });
    });

    test('WEB-E2E-04 edit website yang ada -> Publish changes', D, async ({ sampleWebsite }) => {
      // Cabang "Tidak (edit yang ada)": buka dari daftar, ubah, Publish changes, live site terbarui.
      const { list, builder, name, subdomain } = sampleWebsite;
      await builder.publish();
      await list.open();
      await list.cardAction(name, 'Edit').click();
      await builder.waitReady();
      await builder.addBlock('FAQ Accordion');
      await builder.publishChangesButton.click();
      await builder.page.waitForTimeout(3000);
      await builder.goto(livePath(subdomain));
      await expect(builder.page.getByText('FAQ Accordion headline')).toBeVisible({ timeout: 20_000 });
    });

    test('WEB-E2E-05 publish -> custom domain -> instruksi DNS -> hapus', D, async ({ sampleWebsite }) => {
      // Cabang Settings setelah publish: tambah custom domain, cek instruksi DNS, hapus domain.
      const { list, builder, id } = sampleWebsite;
      await builder.publish();
      await list.openSettings(id);
      const domain = `www.qa-${uniqueSuffix()}.example.com`;
      await list.domainInput.fill(domain);
      await list.addDomainButton.click();
      const row = list.domainRow(domain);
      await expect(row).toContainText('Pending');
      await expect(row).toContainText('sites.optimark.ai');
      await row.getByRole('button', { name: 'Remove' }).click();
      await list.removeDomainDialog.getByRole('button', { name: 'Delete' }).click();
      await list.expectText('No custom domains yet.');
    });

    test('WEB-E2E-06 buat -> edit -> tetap Draft -> selesai', D, async ({ app, anon, siteCleanup }) => {
      // Cabang "Publish sekarang? Tidak": perubahan tersimpan otomatis, status tetap Draft, tidak tampil publik.
      const list = new MyWebsitePage(app);
      const { name, subdomain } = uniqueSite('QA E2E6');
      siteCleanup.track(await list.createScratch({ name, subdomain }));
      const builder = new WebsiteBuilderPage(app);
      await builder.addBlock('FAQ Accordion');
      await expect(builder.autosaved).toBeVisible();
      await app.waitForTimeout(2000);
      await list.open();
      await expect(list.card(name)).toContainText('Draft');
      await expect(list.cardAction(name, 'View live site')).toHaveCount(0);
      expect((await MyWebsitePage.publicResolve(anon, subdomain)).status).toBe(404);
    });
  });
});
