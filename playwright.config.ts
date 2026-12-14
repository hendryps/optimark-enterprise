/**
 * PENJAGA: file ini sengaja TIDAK menjalankan test apa pun.
 *
 * Kenapa ada?  `npx playwright test` tanpa `-c` otomatis membaca file bernama playwright.config.ts.
 * Tanpa penjaga ini, perintah itu akan menjalankan SEMUA test (staging + prod) tanpa pengaman.
 * Jadi di sini kita hentikan, lalu tampilkan perintah yang benar.
 *
 * Config yang sebenarnya (satu file per lingkungan + suite):
 *   playwright.staging.e2e.config.ts       -> tests/staging/e2e/
 *   playwright.staging.positive.config.ts  -> tests/staging/positive/
 *   playwright.staging.ui.config.ts        -> tests/staging/ui-checking/
 *   playwright.prod.positive.config.ts     -> tests/prod/positive/
 *   playwright.sanity.config.ts            -> tests/staging/sanity/ atau tests/prod/sanity/
 */
console.error(`
[STOP] Jangan jalankan "npx playwright test" langsung: tidak jelas test mana dan lingkungan mana.
       Pakai perintah npm, misalnya:
         npm run test:staging:e2e
         npm run test:staging:e2e -- --grep "DASH-10"
       Lihat semua perintah: npm run bantuan
`);
process.exit(1);
