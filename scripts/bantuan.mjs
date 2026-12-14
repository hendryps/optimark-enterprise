/**
 * BANTUAN: menampilkan daftar perintah test beserta penjelasannya di terminal.
 *
 *   npm run bantuan      (atau: npm test)
 *
 * Tujuan: QA yang baru bergabung tidak perlu menghafal perintah. Cukup jalankan ini, pilih perintahnya,
 * lalu salin ke terminal. Kalau menambah script baru di package.json, tambahkan juga di daftar bawah.
 */

/** Daftar perintah, dikelompokkan per lingkungan lalu per suite. [perintah, penjelasan] */
const GROUPS = [
  {
    title: 'STAGING  (staging-app.optimark.ai, akun dari file .env)',
    items: [
      ['npm run test:staging:e2e', 'E2E lengkap per menu, test AMAN saja (tanpa token, tanpa ubah data)'],
      ['npm run test:staging:e2e:tokens', '  + test yang memakai token AI'],
      ['npm run test:staging:e2e:destructive', '  + test yang menyimpan / menghapus data'],
      ['npm run test:staging:e2e:all', '  semua test E2E'],
      ['npm run test:staging:positive', 'Flow positif: semua fitur utama jalan (17 test, pakai token)'],
      ['npm run test:staging:sanity', 'Sanity before/after deploy (Optimark + PBO), test aman'],
      ['npm run test:staging:sanity:optimark', '  hanya Optimark'],
      ['npm run test:staging:sanity:pbo', '  hanya PBO'],
      ['npm run test:staging:sanity:all', '  termasuk test pakai token & ubah data'],
      ['npm run test:staging:ui', 'Cek tampilan vs desain (desktop, tablet, HP)'],
      ['npm run test:staging:ui:destructive', '  + test yang upload / hapus data'],
    ],
  },
  {
    title: 'PROD  (app.optimark.ai, akun dari file .env.prod; Chrome asli terbuka, centang Cloudflare bila diminta)',
    items: [
      ['npm run test:prod:positive', 'Flow positif, test AMAN saja'],
      ['npm run test:prod:positive:tokens', '  + test yang memakai token AI'],
      ['npm run test:prod:positive:destructive', '  + test yang mengubah data prod'],
      ['npm run test:prod:positive:all', '  semua flow positif'],
      ['npm run test:prod:sanity', 'Sanity (selalu tanpa token & tanpa ubah data)'],
      ['npm run test:prod:sanity:optimark', '  hanya Optimark'],
      ['npm run test:prod:sanity:pbo', '  hanya PBO'],
      ['npm run prod:chrome', 'Buka Chrome asli untuk prod secara manual'],
    ],
  },
  {
    title: 'LAPORAN HTML  (buka setelah test selesai)',
    items: [
      ['npm run report:staging:e2e', 'reports/staging-e2e/html'],
      ['npm run report:staging:positive', 'reports/staging-positive/html'],
      ['npm run report:staging:sanity', 'reports/staging-sanity/html'],
      ['npm run report:staging:ui', 'reports/staging-ui/html'],
      ['npm run report:prod:positive', 'reports/prod-positive/html'],
      ['npm run report:prod:sanity', 'reports/prod-sanity/html'],
    ],
  },
  {
    title: 'LAINNYA',
    items: [
      ['npm run typecheck', 'Cek salah ketik / error TypeScript tanpa menjalankan test'],
      ['npm run bantuan', 'Tampilkan daftar ini lagi'],
    ],
  },
];

/** Contoh tambahan: argumen setelah `--` diteruskan ke Playwright. */
const TIPS = [
  ['npm run test:staging:e2e -- --grep "DASH-10"', 'jalankan SATU test berdasarkan ID di judulnya'],
  ['npm run test:staging:e2e -- tests/staging/e2e/dashboard', 'jalankan satu menu / folder'],
  ['npm run test:staging:sanity -- --grep @high', 'hanya test prioritas High'],
  ['npm run test:staging:e2e -- --list', 'lihat daftar test tanpa menjalankannya'],
  ['npm run test:staging:e2e -- --ui', 'mode UI interaktif (enak untuk debugging)'],
  ['npm run test:staging:e2e -- --headed', 'paksa browser tampil di layar'],
];

/** Lebar kolom perintah, supaya kolom penjelasan rata. */
const widthOf = (items) => Math.max(...items.map(([cmd]) => cmd.length)) + 2;
const width = widthOf(GROUPS.flatMap((g) => g.items));
const line = (cmd, desc, w = width) => `  ${cmd.padEnd(w)}${desc}`;

console.log('\nOptimark E2E - daftar perintah\n');
for (const group of GROUPS) {
  console.log(group.title);
  for (const [cmd, desc] of group.items) console.log(line(cmd, desc));
  console.log('');
}
console.log('TIPS  (tambahkan pilihan Playwright setelah tanda --)');
for (const [cmd, desc] of TIPS) console.log(line(cmd, desc, widthOf(TIPS)));
console.log('\nPanduan lengkap: README.md  (tiap folder di tests/ juga punya README.md)\n');
