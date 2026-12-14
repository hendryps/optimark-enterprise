/**
 * PINTU MASUK fixture untuk SEMUA test (E2E, flow positif, sanity, UI checking).
 *
 * APA ITU FIXTURE?
 *   "Bahan yang sudah disiapkan" sebelum test mulai. Cukup tulis namanya di parameter test, Playwright
 *   yang menyiapkan (dan membereskan lagi setelah test selesai). Contoh:
 *
 *     import { expect, meta, tc, test } from '../../src/fixtures';   // jumlah '../' tergantung letak file test
 *
 *     test('BILL-04 View plans tersedia', async ({ billing }) => {   // `billing` = halaman Billing, sudah login
 *       await expect(billing.viewPlansButton).toBeVisible();
 *     });
 *
 * FIXTURE DIPECAH PER TEMA (tiap file menambah fixture ke file sebelumnya, urut dari atas):
 *   sessions.ts       -> app / anon / userB / newUser   : tab browser (sudah login / belum login)
 *   pages.ts          -> dashboard, billing, imageGen... : halaman yang sudah dibuka
 *   account-state.ts  -> funded, connected, ...          : test di-skip otomatis kalau kondisi akun tidak cocok
 *   auth.ts           -> mailbox, newAccount, ...        : khusus test login / register / reset password
 *   pbo.ts            -> pbo, pboAnon, ...               : tab PBO (back office), khusus sanity PBO
 *   (file ini)        -> files                           : gambar/PDF contoh untuk test upload
 *
 * YANG BISA DI-IMPORT DARI SINI:
 *   test    -> pengganti `test` bawaan Playwright, sudah berisi semua fixture di atas
 *   expect  -> pengecekan hasil (sama dengan bawaan Playwright)
 *   meta()  -> penanda test: skip, bug, tokens, destructive   (lihat src/utils/case-info.ts)
 *   tc()    -> seperti meta() + prioritas High/Medium/Low     (dipakai sanity & flow positif)
 *   stamp() -> angka unik untuk nama data uji, mis. "QA Folder 1765...".
 *
 * Menambah fixture baru? Taruh di file yang temanya paling cocok.
 */
import { expect } from '@playwright/test';
import { meta } from '../utils/case-info';
import { createSampleFiles, type SampleFiles } from '../utils/sample-files';
import { pboTest } from './pbo';

/** `files` = file contoh (png, jpg, pdf, big, huge) untuk test upload. */
export const test = pboTest.extend<{ files: SampleFiles }>({
  files: async ({}, use) => use(createSampleFiles()),
});

export { expect, meta };
export { stamp, tc } from '../utils/sanity';
