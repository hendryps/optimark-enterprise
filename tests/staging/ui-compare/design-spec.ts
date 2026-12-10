/**
 * DESIGN SPEC = "kunci jawaban" dari Figma untuk test di tests/staging/ui-checking/ (Brand Hub, Image Generator,
 * Media Library, Auth).
 *
 * Sumber:
 *  - Brand Hub       : Figma "[CA-OPT-DM] Brand Hub"        https://www.figma.com/design/e4nIDyITffNKlmeUeaSEfL
 *  - Image Generator : ARTIFACT prototype https://claude.ai/artifact/MUsmhnpmtADx7P4ykWWg1w (acuan utama sejak 2026-11-24;
 *                      Figma lama "[CA-OPT-DM] Image Generator" https://www.figma.com/design/Ip8jC77aoZAfOdrZ8e2dMt)
 *  - Media Library   : Figma "[CA-OPT-DM] Media Library"    https://www.figma.com/design/XVZMh3Z6BySuZINeDWL0Mo
 *                      (nilai awal dari prototype https://claude.ai/artifact/Qh6LgroG44VKuimpSHnBLG, sudah dicocokkan ke Figma)
 *  - Auth            : teks staging English + Bahasa Indonesia (belum ada Figma khusus)
 *
 * Cara pakai (untuk QA junior):
 *  - File ini HANYA berisi data (teks, ukuran) yang di-desain oleh tim UX.
 *  - Test di tests/staging/ui-checking/ membandingkan UI staging (hasil kerja dev) dengan nilai-nilai di sini.
 *  - Kalau desain berubah, cukup ubah angka/teks DI SINI. Kode test tidak perlu disentuh.
 *
 * Catatan bahasa:
 *  - Prototype Figma berbahasa Indonesia, sedangkan staging saat ini berbahasa Inggris.
 *  - Karena itu setiap label ditulis sebagai pasangan { id, en }. Test menerima SALAH SATU,
 *    supaya yang diuji adalah strukturnya (ada/tidaknya elemen), bukan semata bahasanya.
 *  - Kalau tim memutuskan staging HARUS berbahasa Indonesia, ubah `STRICT_LANGUAGE` jadi true
 *    (atau jalankan dengan STRICT_LANGUAGE=true) maka hanya teks `id` yang diterima.
 */

/** Sepasang label: versi Figma (Indonesia) dan padanan Inggris di staging. */
export interface Label {
  id: string;
  en: string;
  /** Padanan lain yang juga dianggap benar (mis. nama berbeda di staging tetapi artinya sama). */
  alt?: string[];
}

/** Singkat penulisan: L('Semua', 'All') -> { id: 'Semua', en: 'All' }. `alt` = padanan tambahan (opsional). */
export const L = (id: string, en: string = id, ...alt: string[]): Label => ({ id, en, alt: alt.length ? alt : undefined });

/** true = teks di UI WAJIB persis bahasa Indonesia seperti Figma. */
export const STRICT_LANGUAGE = (process.env.STRICT_LANGUAGE ?? 'false').toLowerCase() === 'true';

// =====================================================================================
// Design token (dipakai untuk cek tampilan: ukuran)
// =====================================================================================
export const TOKENS = {
  /** Tinggi standar tab dan tombol di header (px). */
  controlHeight: 36,
  /** Judul halaman (h1): ukuran font px dan ketebalan. */
  h1: { fontSize: 24, fontWeight: 500 },
};

// =====================================================================================
// BRAND HUB
// =====================================================================================
export const BRAND_HUB = {
  title: L('Brand Hub'),
  /** Lebar kolom konten Brand Hub (768 px; halaman 832 px sudah termasuk padding kiri-kanan 2 x 32). */
  columnWidth: 768,
  /** Menu titik-tiga di kanan judul. */
  kebabAriaLabel: L('Opsi Brand Kit', 'Brand Kit options'),
  resetMenu: L('Reset Brand Kit'),
  resetConfirmText: L('Tindakan ini tidak dapat dibatalkan.', 'This action cannot be undone.'),
  /**
   * Tab sesuai Figma (urutan dari kiri ke kanan).
   * PENTING: "Social Links" SUDAH DIHAPUS dari desain (keputusan Denis, 2026-10-23).
   */
  tabs: [
    L('Brand Profile'),
    L('Visual Identity'),
    L('Customer Persona', 'Customer Profiles'),
    L('Guardrails'),
    L('Content Themes'),
  ],
  removedTabs: [L('Social Links')],
  /** Daftar industri di form Brand Profile menurut Figma. */
  industries: [
    L('Periklanan & Pemasaran'),
    L('Teknologi / SaaS'),
    L('Ritel & E-commerce'),
    L('Makanan & Minuman'),
    L('Jasa Profesional'),
    L('Jasa Keuangan'),
  ],
  /** Aturan logo. */
  logo: { maxMegabytes: 2, formats: 'PNG, JPG, SVG, WebP' },

  /** Dialog "Tambah Tema" (Content Themes). */
  themeDialog: {
    description: L('Tema dipakai AI sebagai arah saat menyusun konten.', 'The theme guides how AI structures content.'),
    nameLabel: L('Nama Tema', 'Theme Name'),
    nameMax: 40,
    summaryLabel: L('Ringkasan', 'Summary'),
    summaryMax: 200,
    summaryHint: L('Minimal 20 karakter.', 'Minimum 20 characters.'),
    counterEmpty: '0/200',
    errorNameRequired: L('Nama tema harus diisi.', 'Theme name is required.'),
    errorSummaryRequired: L('Ringkasan harus diisi.', 'Summary is required.'),
    errorSummaryShort: L('Ringkasan minimal 20 karakter.', 'Summary must be at least 20 characters.'),
    cancel: L('Batal', 'Cancel'),
    save: L('Simpan', 'Save'),
  },

  // -----------------------------------------------------------------------------------
  // SUMBER NILAI (urutan prioritas, keputusan QA 2026-11-19):
  //  1. ARTIFACT = prototype HTML Brand Hub https://claude.ai/artifact/Qh6LgroG44VKuimpSHnBLG
  //     (mengikuti tiket AC-01..AC-04). Kalau berbeda dengan Figma, ARTIFACT yang dipakai.
  //     Nilai yang hanya ada di artifact ditandai "ARTIFACT".
  //  2. Figma "[CA-OPT-DM] Brand Hub" (file e4nIDyITffNKlmeUeaSEfL, dibaca 2026-11-18) untuk hal yang tidak ada di artifact.
  // Pengecualian: URL per tab tetap path /brand-hub/<slug> (artifact memakai #hash hanya karena link artifact
  // tidak bisa membawa path/query; itu batasan hosting prototype, bukan keputusan desain).
  // Dipakai oleh tests/staging/ui-checking/brand-hub.spec.ts (BHCK-xx).
  // -----------------------------------------------------------------------------------
  /** Tab Overview (selalu pertama, aktif saat Brand Hub dibuka). */
  overviewTab: L('Overview'),
  /** Warna teks (Figma token): judul h1, tab aktif, tab tidak aktif. Latar tab aktif bg-secondary. */
  colors: {
    title: 'rgb(83, 88, 98)', // #535862 text-secondary
    tabActive: 'rgb(83, 88, 98)', // #535862
    tabInactive: 'rgb(113, 118, 128)', // #717680 text-quaternary
    tabActiveBg: 'rgb(250, 250, 250)', // #FAFAFA bg-secondary
  },
  /** Ukuran (px) dari Figma. */
  size: { tabFont: 14, tabWeight: 600, tabIcon: 20, cardTitleFont: 16, cardTitleWeight: 600, sectionTitleFont: 16 },
  /** Bagian URL per tab (Figma: optimark.ai/client-area/brand-hub/<slug>; staging tanpa /client-area). */
  slugs: ['overview', 'brand-profile', 'visual-identity', 'customer-persona', 'guardrails', 'content-themes'],

  /** Overview: satu kartu per bagian, grid 2 kolom di desktop/tablet, 1 kolom di handphone. */
  overview: {
    cards: [
      L('Brand Profile'),
      L('Visual Identity'),
      L('Customer Persona', 'Customer Persona', 'Customer Profiles'),
      L('Guardrails'),
      L('Content Themes'),
    ],
    /** Badge status di kepala kartu. */
    statuses: [L('Lengkap', 'Complete'), L('Belum Lengkap', 'Incomplete'), L('Belum Diisi', 'Not Filled')],
    /** Tombol aksi di kaki kartu. */
    actions: [L('Edit'), L('Tambah', 'Add')],
    /** Kartu kosong (status "Belum Diisi"). Teks dari ARTIFACT (Figma hanya punya Visual Identity & Guardrails). */
    emptyCards: {
      'Brand Profile': { title: L('Belum ada Brand Profile', 'No Brand Profile Yet'), body: L('Isi nama, industri, dan deskripsi singkat brand-mu.', 'Add your brand name, industry, and a short description.') },
      'Visual Identity': { title: L('Belum ada Visual Identity', 'No Visual Identity Yet'), body: L('Tambahkan logo, warna, dan font brand-mu.', 'Add your brand logo, colors, and fonts.') },
      'Customer Persona': { title: L('Belum ada customer persona', 'No Customer Persona Yet'), body: L('Tambahkan target customer yang ingin kamu tuju.', 'Add the target customer you want to reach.') },
      // ARTIFACT (AC-01: "aturan wajib" dihapus, Guardrails hanya Do/Don't). Figma lama: "Tentukan aturan wajib serta hal yang boleh dan perlu dihindari."
      Guardrails: { title: L('Belum ada Guardrails', 'No Guardrails Yet'), body: L("Tentukan hal yang perlu dilakukan (Do) dan dihindari (Don't) AI.", "Set what AI should do (Do) and avoid (Don't).") },
      'Content Themes': { title: L('Belum ada Content Themes', 'No Content Themes Yet'), body: L('Tambahkan tema konten yang rutin kamu bahas.', 'Add the content themes you cover regularly.') },
    } as Record<string, { title: Label; body: Label }>,
    /** Tinggi tombol Edit/Tambah di kaki kartu (px), jarak antar kartu (px) desktop/tablet dan handphone. */
    actionHeight: 32,
    gridGap: 20,
    gridGapPhone: 16,
  },

  /** Dialog konfirmasi Reset Brand Kit (ARTIFACT). */
  resetDialog: {
    title: L('Reset Brand Kit?'),
    body: L('Semua isi Brand Kit akan dihapus, termasuk hasil AI dan isian manual. Kamu akan mulai lagi dari awal.', 'Everything in the Brand Kit will be deleted'),
    confirm: L('Reset Brand Kit'),
  },

  /** Breadcrumb (ARTIFACT): "Brand Hub / <tab aktif>", termasuk "Brand Hub / Overview" di Overview. */
  breadcrumbOverview: L('Overview'),
  /** ARTIFACT: di layar <= 640px judul h1 "Brand Hub" disembunyikan (nama halaman ada di breadcrumb). */
  hideTitleOnPhone: true,

  /** State gagal memuat (Figma: Brand Hub / Brand Profile, varian error=true). */
  errorState: {
    title: L('Gagal memuat Brand Hub', 'Failed to Load Brand Hub', 'Failed to load Brand Hub'),
    body: L('Periksa koneksimu dan coba lagi.', 'Check your connection and try again.'),
    retry: L('Coba Lagi', 'Try Again', 'Retry'),
  },

  /** Form Brand Profile. Annotation Figma: Nama, Industri, Deskripsi wajib (Deskripsi min 20). Tagline opsional. */
  profile: {
    name: L('Nama Perusahaan / Bisnis', 'Company / Business Name'),
    industry: L('Industri', 'Industry'),
    tagline: L('Tagline'),
    optional: L('(opsional)', '(optional)'),
    description: L('Deskripsi', 'Description'),
    descriptionHint: L('Minimal 20 karakter.', 'At least 20 characters.', 'Minimum 20 characters.'),
    descriptionMax: 200,
    /** Tinggi textarea Deskripsi (px). */
    descriptionHeight: 128,
    cancel: L('Batal', 'Cancel'),
    save: L('Simpan', 'Save'),
    savedToast: L('Brand Profile berhasil disimpan', 'Brand Profile saved successfully', 'Brand Profile saved'),
    // ---- ARTIFACT
    nameMax: 80,
    taglineMax: 80,
    placeholders: {
      name: L('Contoh: Kopi Senja', 'Example: Kopi Senja'),
      tagline: L('Contoh: Segelas hangat di tiap senja', 'Example: A warm cup every dusk'),
      description: L('Contoh: Kedai kopi lokal dengan biji pilihan petani Jawa Barat', 'Example: A local coffee shop'),
      industry: L('Pilih industri', 'Select industry', 'Choose industry'),
    },
    errors: {
      nameRequired: L('Nama perusahaan / bisnis harus diisi.', 'Company / business name is required.'),
      industryRequired: L('Industri harus dipilih.', 'Industry is required.'),
      descriptionRequired: L('Deskripsi harus diisi.', 'Description is required.'),
      descriptionShort: L('Deskripsi minimal 20 karakter.', 'Description must be at least 20 characters.'),
    },
    cancelledToast: L('Perubahan dibatalkan', 'Changes discarded', 'Changes cancelled'),
  },

  /** Dialog "Buang Perubahan?" saat pindah tab / klik breadcrumb dengan perubahan belum disimpan. */
  discardDialog: {
    title: L('Buang Perubahan?', 'Discard Changes?'),
    body: L('belum disimpan', 'have not been saved'),
    note: L('Tindakan ini tidak dapat dibatalkan.', 'This action cannot be undone.'),
    cancel: L('Batal', 'Cancel'),
    confirm: L('Buang Perubahan', 'Discard Changes'),
  },

  /** Visual Identity: Logo, Warna, Tipografi. */
  visual: {
    logo: {
      title: L('Logo'),
      body: L('Logo utama yang dipakai AI di konten brand-mu.', 'The main logo AI uses in your brand content.'),
      // ---- ARTIFACT
      dropText: L('Klik untuk upload atau seret file ke sini', 'Click to upload or drag and drop'),
      errorType: L('Format file belum didukung. Gunakan PNG, JPG, SVG, atau WebP.', 'File format is not supported'),
      errorSize: L('Ukuran logo lebih dari 2 MB. Coba kompres dulu, lalu upload lagi.', 'Logo is larger than 2 MB'),
    },
    colorsSection: {
      title: L('Warna', 'Colors'),
      /** Annotation Figma: semua warna opsional, maksimal 5. */
      body: L('Tambahkan hingga 5 warna.', 'Add up to 5 colors.'),
      max: 5,
      add: L('Tambah Warna', 'Add Color'),
      /** Peran mengikuti urutan kartu: pertama Primary, kedua Secondary, sisanya Neutral. */
      roles: ['Primary', 'Secondary', 'Neutral', 'Neutral', 'Neutral'],
      // ARTIFACT. Figma lama: "Kode hex tidak valid".
      invalidHex: L('Format kode hex belum valid. Contoh: #F3BD2B.', 'Invalid hex code', 'Hex code format is not valid'),
      // ---- ARTIFACT
      hexMaxLength: 7,
      hexPlaceholder: '#000000',
      /** Ukuran kotak warna (swatch) di editor (px). */
      swatchSize: 40,
    },
    typography: {
      title: L('Tipografi', 'Typography'),
      body: L('Font untuk judul dan teks isi di konten brand-mu.', 'Fonts for headlines and body text in your brand content.'),
      headline: L('Headline'),
      bodyFont: L('Body'),
      // ---- ARTIFACT: combobox dari daftar font (tanpa teks bebas)
      placeholder: L('Pilih font', 'Select font', 'Choose font'),
      notFound: L('Font tidak ditemukan. Coba kata kunci lain.', 'Font not found'),
      /** Di handphone (<= 640px) kartu Headline & Body bertumpuk 1 kolom; tablet/desktop 2 kolom. */
    },
  },

  /** Customer Persona. */
  persona: {
    title: L('Customer Persona'),
    body: L('Gambaran target customer, dipakai sebagai referensi konten.', 'A picture of your target customer, used as a content reference.'),
    add: L('Tambah Persona', 'Add Persona'),
    /** Brand tanpa website: hanya jalur manual. */
    manual: L('Isi Manual', 'Fill Manually'),
    fields: [L('Profil Customer', 'Customer Profile'), L('Masalah / Kebutuhan Utama', 'Main Problem / Need'), L('Budget / Daya Beli', 'Budget / Purchasing Power'), L('Lokasi', 'Location'), L('Pertimbangan Membeli', 'Buying Considerations', 'Purchase Considerations')],
    // ---- ARTIFACT: empty state tab Customer Persona
    emptyTitle: L('Belum ada customer persona', 'No customer persona yet'),
    /** Brand dengan website (AI bisa membaca) / tanpa website (hanya isi manual). */
    emptyBodyWebsite: L('Buat dengan AI dari website-mu, atau isi persona sendiri.', 'Create with AI from your website'),
    emptyBodyManual: L('Isi persona customer-mu secara manual.', 'Fill in your customer persona manually.'),
  },

  /** Guardrails (Figma: Do dan Don't). */
  guardrails: {
    title: L('Guardrails'),
    body: L('Arahan yang diikuti AI setiap kali membuat konten untuk brand-mu.', 'Guidelines AI follows every time it creates content for your brand.'),
    edit: L('Edit'),
    do: L('Do'),
    dont: L("Don't", "Don't", 'Don’t'),
    savedToast: L('Guardrails berhasil disimpan', 'Guardrails saved successfully'),
    // ---- ARTIFACT: kosong total (mode lihat)
    emptyTitle: L('Belum ada guardrails', 'No guardrails yet'),
    emptyBody: L('Tambahkan hal yang perlu dilakukan dan dihindari AI.', 'Add what AI should do and avoid.'),
    add: L('Tambah', 'Add'),
  },

  /** Content Themes. */
  themes: {
    title: L('Content Themes'),
    body: L('Topik rutin yang dibahas brand-mu, dipakai AI sebagai arah konten.', 'Recurring topics your brand covers, used by AI as content direction.'),
    add: L('Tambah Tema', 'Add Theme'),
    // ---- ARTIFACT
    emptyTitle: L('Belum ada content themes', 'No content themes yet'),
    emptyBody: L('Tambahkan tema konten yang rutin kamu bahas.', 'Add the content themes you cover regularly.'),
    max: 10,
  },

  /** Teks staging untuk bagian yang belum dikerjakan (bukan dari Figma). */
  notReady: /being prepared|sedang disiapkan|available soon/i,

  /** Dialog "Edit Persona" (Customer Persona). */
  personaDialog: {
    description: L('Rapikan hasil AI supaya sesuai dengan customer brand-mu.', 'Refine the AI output'),
    // ---- ARTIFACT
    /** Deskripsi dialog Tambah Persona (persona baru). "Rapikan hasil AI ..." hanya untuk edit persona AI. */
    addDescription: L('Tulis gambaran customer yang ingin kamu tuju.', 'Describe the customer you want to reach.'),
    addTitle: L('Tambah Persona', 'Add Persona'),
    close: L('Tutup', 'Close'),
    /** maxlength per kolom, urutan: Nama, Profil, Kebutuhan, Budget, Lokasi, Pertimbangan. */
    maxLengths: [60, 240, 240, 120, 120, 240],
    placeholders: [
      L('Contoh: Pemilik UMKM Kuliner', 'e.g. Culinary SME Owner'),
      L('Contoh: Pemilik usaha kecil usia 25–40 tahun', 'e.g. Small business owners aged 25–40'),
      L('Contoh: Butuh konten promosi yang cepat dibuat tanpa tim desain.', 'e.g. Needs promotional content that is quick to make'),
      L('Contoh: Rp500 ribu–2 juta per bulan untuk promosi', 'e.g. Rp500k–2 million per month'),
      L('Contoh: Jabodetabek dan kota besar di Jawa', 'e.g. Greater Jakarta and major cities in Java'),
      L('Contoh: Harga terjangkau, hasil terlihat profesional, dan mudah dipakai.', 'e.g. Affordable price, professional-looking results'),
    ],
    errors: [
      L('Nama persona harus diisi.', 'Persona name is required.'),
      L('Profil customer harus diisi.', 'Customer profile is required.'),
      L('Masalah atau kebutuhan utama harus diisi.', 'Main problem or need is required.'),
    ],
    required: [
      L('Nama Persona', 'Persona Name'),
      L('Profil Customer', 'Customer Profile'),
      L('Masalah / Kebutuhan Utama', 'Main Problem / Need'),
    ],
    optional: [
      L('Budget / Daya Beli', 'Budget / Purchasing Power'),
      L('Lokasi', 'Location'),
      L('Pertimbangan Membeli', 'Buying Considerations', 'Purchase Considerations', 'Buying Consideration'),
    ],
    nameMax: 60,
    cancel: L('Batal', 'Cancel'),
    save: L('Simpan', 'Save'),
  },
};

// =====================================================================================
// TEMPLATE: kategori, langkah, dan dialog template Image Generator (dipakai lewat IMAGE_GEN di bawah)
// Sumber: ARTIFACT prototype https://claude.ai/artifact/MUsmhnpmtADx7P4ykWWg1w (dibaca 2026-11-24).
// =====================================================================================
export const TEMPLATE = {
  /** Chip kategori di artifact, urut kiri ke kanan setelah "Semua". */
  categories: [
    L('Poster Promosi', 'Promo Poster'),
    L('Feed Instagram', 'Instagram Feed'),
    L('Story Instagram', 'Instagram Story'),
    L('Baner Iklan', 'Ad Banner'),
    L('Foto Produk', 'Product Photo', 'Product Photography'),
  ],
  /** Kategori khusus video: TIDAK tampil di Image Generator. */
  videoOnlyCategory: L('Video Promosi', 'Promo Video'),
  useButton: L('Gunakan Template', 'Use Template'),
  /** Langkah "Cara memakai" di detail template, beserta penanda Wajib/Opsional. */
  steps: [
    L('Gunakan template', 'Use the template'),
    L('Upload foto produk', 'Upload a product photo'),
    L('Tulis instruksi', 'Write instructions'),
    L('Atur dan generate', 'Set up and generate'),
  ],
  stepTags: { required: L('Wajib', 'Required'), optional: L('Opsional', 'Optional') },
  /** Dialog saat template diganti setelah instruksi ditulis (alertdialog, lebar 400px). */
  swapDialog: {
    title: L('Ganti template?', 'Replace template?'),
    keepNote: L('Instruksi yang sudah kamu tulis tetap dipertahankan.', 'Your instructions are kept.'),
    clearOption: L('Ganti dan hapus instruksi', 'Replace and clear instructions'),
    cancel: L('Batal', 'Cancel'),
    confirm: L('Ganti Template', 'Replace Template'),
    width: 400,
  },
};

// =====================================================================================
// IMAGE GENERATOR: ARTIFACT prototype https://claude.ai/artifact/MUsmhnpmtADx7P4ykWWg1w (acuan utama, dibaca
// 2026-11-24 dari HTML/CSS prototype yang dijalankan di browser). Dipakai tests/staging/ui-checking/image-generator.spec.ts.
// Breakpoint artifact: HP <= 640px, tablet 641-1024px, desktop >= 1025px.
// Warna ditulis rgb() karena itu yang dibaca browser (getComputedStyle).
// =====================================================================================
export const IMAGE_GEN = {
  /** Nama menu di sidebar dan akar breadcrumb ("Image Generator / Template"). */
  menu: L('Image Generator'),
  breadcrumb: L('Image Generator'),
  /** Tab: Template (ikon layout) dan Riwayat (ikon clock-rewind). */
  tabs: [L('Template', 'Templates'), L('Riwayat', 'History')],
  /** Lebar halaman max 1112px termasuk padding 2x32 -> kolom konten (tab, chip, grid) 1048px di desktop 1440. */
  contentWidth: 1048,
  /** Sidebar: desktop penuh 256px, tablet ikon 64px, HP tersembunyi (dibuka lewat tombol di header). */
  sidebar: { desktop: 256, tablet: 64 },
  colors: {
    tabActive: 'rgb(83, 88, 98)', // #535862
    tabActiveBg: 'rgb(250, 250, 250)', // #FAFAFA
    tabInactive: 'rgb(113, 118, 128)', // #717680
    chipText: 'rgb(83, 88, 98)', // #535862
    chipBorder: 'rgb(233, 234, 235)', // #E9EAEB
    chipActiveBg: 'rgb(250, 250, 250)', // #FAFAFA
    chipActiveBorder: 'rgb(213, 215, 218)', // #D5D7DA
    chipIcon: 'rgb(164, 167, 174)', // #A4A7AE
    cardBorder: 'rgb(245, 245, 245)', // #F5F5F5 (border-tertiary kotak prompt)
    generateDisabledBg: 'rgb(245, 245, 245)', // #F5F5F5
    generateDisabledText: 'rgb(164, 167, 174)', // #A4A7AE
    brandHubText: 'rgb(83, 88, 98)', // #535862
    historyDate: 'rgb(113, 118, 128)', // #717680
    historyInfoBg: 'rgb(250, 250, 250)', // #FAFAFA
  },
  size: {
    tab: 36, tabFont: 14, tabWeight: 600, tabRadius: 8,
    chip: 36, chipFont: 14, chipWeight: 600, chipRadius: 8, chipIcon: 16, chipPaddingX: 12,
    tileRadius: 12, gridGap: 8, gridGapPhone: 6,
    /** Tombol "Gunakan" di kartu: 28px, 12px/600, muncul saat hover. */
    useButton: 28, useButtonFont: 12,
  },
  allChip: L('Semua', 'All'),
  categories: TEMPLATE.categories,
  /** Label tombol di kartu (nama aksesibelnya "Gunakan Template"). */
  useOnCard: L('Gunakan', 'Use'),
  /** Staging punya tombol ini; artifact menampilkan semua template tanpa paginasi. */
  loadMore: L('Muat lebih banyak', 'Load more'),

  /** Kotak prompt melayang di tengah bawah. */
  prompt: {
    width: 640, radius: 16, padding: 10,
    uploadSize: 72, uploadRadius: 10, uploadFont: 12,
    uploadLabel: L('Gambar', 'Image'),
    placeholder: L('Deskripsikan gambar yang ingin dibuat, atau upload referensi', 'Describe the image you want to create, or upload a reference'),
    placeholderFont: 16, placeholderLineHeight: 24,
    brandHub: L('Brand Hub'), brandHubFont: 14, brandHubWeight: 500,
    /** Tombol Generate berlabel biaya token, mis. "5 / Gambar". Nonaktif saat prompt kosong. */
    generate: /^\s*\d[\d.,]*\s*\/\s*(Gambar|Image)\s*$/i,
    generateHeight: 36,
    /** Toolbar desktop/tablet, urut kiri ke kanan: Model, Rasio, Resolusi, Kualitas, Jumlah. */
    toolbar: { model: L('GPT Image 2'), ratio: L('1:1'), resolution: L('1K'), quality: L('Sedang', 'Medium'), count: L('1') },
    /** Isi menu tiap tombol toolbar (judul menu + pilihan). */
    menus: {
      model: { title: L('Model'), filters: [L('Foto Produk'), L('Ilustrasi'), L('Kreatif'), L('Draft Cepat')] },
      ratio: { title: L('Orientasi', 'Orientation'), options: ['21:9', '16:9', '3:2', '4:3', '1:1', '3:4', '9:16'] },
      resolution: { title: L('Resolusi', 'Resolution'), options: ['1K', '2K', '4K'] },
      quality: { title: L('Kualitas', 'Quality'), options: [L('Rendah', 'Low'), L('Sedang', 'Medium'), L('Tinggi', 'High')] },
      count: { title: L('Jumlah generate', 'Number of images'), options: ['1', '2', '3', '4'] },
    },
    /** HP: toolbar ringkas = Model + tombol ikon "Pengaturan" (isi: Orientasi, Resolusi, Kualitas, Jumlah Generate). */
    mobileSettings: L('Pengaturan', 'Settings'),
    mobileSettingsItems: [L('Orientasi', 'Orientation'), L('Resolusi', 'Resolution'), L('Kualitas', 'Quality'), L('Jumlah Generate', 'Number of images')],
    /** Tidak ada di artifact (staging menambahkan baris ini). */
    extraAdvanced: L('Pengaturan lanjutan', 'Advanced settings'),
  },

  /** Modal detail template. Desktop 1024x600 (pratinjau kiri, panel kanan); tablet lebar layar-64px; HP 12px dari tepi, bertumpuk. */
  detail: {
    desktop: { width: 1024, height: 600 },
    sideMargin: { tablet: 32, phone: 12 },
    howTo: L('Cara memakai', 'How to use', 'Cara pakai'),
    steps: TEMPLATE.steps,
    stepTags: TEMPLATE.stepTags,
    use: TEMPLATE.useButton,
    close: L('Tutup', 'Close', 'Kembali ke daftar template'),
  },

  /** Template terpasang di kotak prompt (Gunakan Template). */
  use: {
    badge: L('Template'),
    remove: L('Lepas template', 'Remove template', 'Hapus template'),
    /** Tile upload berubah jadi "Produk" (nama aksesibel "Upload foto produk, wajib"). */
    productTile: L('Produk', 'Product'),
    product: L('Upload foto produk', 'Upload product photo'),
    required: L('wajib', 'required'),
    changes: L('Deskripsikan perubahan (opsional)', 'Describe the changes (optional)'),
    /** Menu tile Produk, 2 item. */
    menu: [L('Unggah Lokal', 'Upload from device', 'Upload dari perangkat'), L('Pilih Media Library', 'Choose from Media Library', 'Pilih dari Media Library')],
    /** Picker Media Library: lebar min(720px, layar-64px), tinggi maks 620px, "Dipilih: n", tombol Pilih nonaktif sebelum memilih. */
    picker: { title: L('Media Library'), width: 720, maxHeight: 620, margin: 64, count: L('Dipilih', 'Selected'), select: L('Pilih', 'Select'), close: L('Tutup', 'Close') },
    swap: TEMPLATE.swapDialog,
  },

  /** Tab Riwayat. */
  history: {
    search: L('Cari hasil generate...', 'Search generated results...'),
    status: L('Status'),
    date: L('Tanggal', 'Date'),
    filterHeight: 36,
    empty: L('Belum ada hasil generate', 'No generated results yet'),
    /** Kartu info di kanan gambar (desktop): lebar 248px, latar #FAFAFA, radius 12; tablet/HP pindah ke bawah gambar. */
    infoWidth: 248,
    dateFont: 16, dateWeight: 500,
    /** Badge di kartu info: model, rasio, kualitas, jumlah, lalu biaya "n token". */
    tokenBadge: /\d+\s*token/i,
    /** Modal detail hasil: desktop 1024x600, gambar kiri, panel kanan. */
    detail: {
      width: 1024, height: 600,
      promptLabel: L('Prompt'),
      actions: [L('Unduh', 'Download'), L('Buat Ulang', 'Regenerate'), L('Jadikan Referensi', 'Use as reference'), L('Gunakan di Composer', 'Use in Composer')],
      close: L('Tutup', 'Close'),
    },
  },
};

// =====================================================================================
// MEDIA LIBRARY
// =====================================================================================
export const MEDIA = {
  title: L('Media Library'),
  searchPlaceholder: L('Cari media', 'Search media'),
  createFolder: L('Buat Folder', 'Create Folder'),
  upload: L('Upload'),
  /** Tab tipe media, urutan dari kiri ke kanan. */
  tabs: [L('Semua', 'All'), L('Gambar', 'Images'), L('Video', 'Videos'), L('Artikel', 'Articles')],
  filterAriaLabel: L('Filter', 'Filter media'),
  filterGroups: {
    source: { title: L('Source'), options: [L('Diunggah', 'Uploaded'), L('Hasil AI', 'AI Generated')] },
    ratio: { title: L('Ratio'), options: [L('1:1'), L('16:9'), L('9:16'), L('4:5')] },
  },
  views: [L('Grid view'), L('List view')],
  /** Kolom tampilan List. */
  listColumns: [L('Nama', 'Name'), L('Ditambahkan', 'Added'), L('Tipe', 'Type'), L('Ukuran', 'Size')],
  /** Dialog folder. */
  folderDialog: {
    titleCreate: L('Folder Baru', 'New Folder'),
    namePlaceholder: L('Nama folder', 'Folder name'),
    maxLength: 60,
    cancel: L('Batal', 'Cancel'),
    create: L('Buat Folder', 'Create Folder'),
  },
  /** Overlay saat file di-drag ke halaman. */
  dropOverlay: L('Lepaskan File untuk Upload', 'Drop files to upload'),
  /** Tampilan error saat data gagal dimuat. */
  errorState: {
    title: L('Gagal memuat Media Library', 'Failed to load Media Library'),
    message: L(
      'Terjadi kesalahan saat mengambil data. Periksa koneksi kamu lalu coba lagi.',
      'An error occurred while fetching data',
    ),
    retry: L('Coba Lagi', 'Try Again'),
  },
  /** Dialog pindah media ke folder. */
  moveDialog: {
    title: L('Pindahkan Media ke...', 'Move media to'),
    newFolder: L('Folder Baru', 'New Folder'),
    cancel: L('Batal', 'Cancel'),
    confirm: L('Pindahkan ke sini', 'Move here'),
    close: L('Tutup', 'Close'),
  },

  // ---- tambahan untuk tests/staging/ui-checking/media-library.spec.ts (sumber: artifact prototype yang sama) ----
  /** Ukuran (px) dari CSS prototype. */
  size: { search: { width: 200, height: 36 }, tab: { height: 36, fontSize: 14, fontWeight: 600 }, gridColumnsDesktop: 4 },
  /** Teks di bawah "Lepaskan File untuk Upload". */
  dropOverlayDest: L('File akan diunggah ke Media Library.', 'Files will be uploaded to Media Library.'),
  /** Pesan state kosong. */
  emptyStates: {
    noMedia: L('Belum ada media yang tersimpan', 'No media found'),
    noSearchResult: L('Tidak ada aset yang cocok dengan pencarian.', 'No media found'),
    noFilterResult: L('Tidak ada aset yang cocok. Coba hapus sebagian filter untuk memperluas hasil.', 'No media found'),
  },
  /** Menu aksi sebuah aset (kebab), urutan sesuai desain. "Hapus" berwarna merah (danger). */
  assetMenu: {
    trigger: L('Menu aset', 'Asset menu', 'Actions', 'More'),
    items: [L('Pindah ke folder', 'Move to folder', 'Move'), L('Unduh', 'Download'), L('Hapus', 'Delete')],
  },
  /** Menu aksi sebuah folder (kebab). */
  folderMenu: [L('Ganti nama', 'Rename'), L('Pindah ke folder', 'Move to folder', 'Move'), L('Hapus folder', 'Delete folder')],
  /** Aksi hover di kartu grid (desktop). */
  cardActions: [L('Pindah ke folder', 'Move to folder', 'Move'), L('Unduh', 'Download'), L('Hapus', 'Delete')],
  /** Modal detail aset: tombol di header kanan. */
  detailActions: [L('Unduh', 'Download'), L('Hapus', 'Delete'), L('Tutup', 'Close')],
  /** Dialog konfirmasi hapus. */
  confirmDelete: {
    note: L('Tindakan ini tidak dapat dibatalkan.', 'This action cannot be undone.'),
    cancel: L('Batal', 'Cancel'),
  },
  /** Tombol konfirmasi di dialog hapus ("Delete this item?"). */
  confirmDeleteButton: L('Hapus', 'Delete'),
  /** Pesan validasi nama folder di staging (teks Indonesia belum ada di desain, dikira-kira). */
  folderNameInvalid: L('Nama folder hanya boleh berisi huruf, angka, dan spasi.', 'Folder name must contain only letters, numbers, and spaces.'),
  /** Tombol kembali satu level saat di dalam folder. */
  folderBack: L('Media Library'),
  /** Format badge durasi video: dua digit menit (00:30). */
  durationBadge: /^\d{2}:\d{2}$/,

  // ---- nilai dari Figma "[CA-OPT-DM] Media Library" (file XVZMh3Z6BySuZINeDWL0Mo, dibaca 2026-11-18) ----
  figma: {
    /** Lebar kolom konten (judul sampai tombol Upload, tab + filter, daftar folder). */
    contentWidth: 800,
    /** Kartu folder di Grid view. */
    folderCard: { width: 191, height: 98, radius: 16 },
    /** Modal detail aset (desktop); tablet 680px, mobile 343px bertumpuk. */
    detailModal: { width: 1024, height: 600 },
    /** Dialog "Pindahkan ke folder" (desktop/tablet); mobile 343px. */
    moveDialogWidth: 640,
  },
};

// =====================================================================================
// AUTH (Login, Register, Forgot Password, Verify Email)
// Sumber: teks staging versi English dan Bahasa Indonesia (pemilih bahasa di pojok halaman).
// Belum ada desain Figma khusus auth; teks Indonesia yang belum pernah terlihat di staging ditandai "dikira-kira".
// =====================================================================================
export const AUTH = {
  language: {
    label: L('Bahasa', 'Language'),
    english: 'English',
    indonesian: 'Bahasa Indonesia',
  },
  logoAlt: 'Optimark',
  footer: L('Semua hak dilindungi.', 'All rights reserved.'),
  privacy: L('Kebijakan Privasi & Penghapusan Data', 'Privacy Policy & Data Deletion'),
  google: L('Lanjutkan dengan Google', 'Continue with Google'),
  showPassword: L('Tampilkan kata sandi', 'Show password', 'Hide password', 'Sembunyikan kata sandi'),
  login: {
    heading: L('Masuk', 'Welcome Back'),
    subtitle: L('Masuk ke akun Optimark Anda', 'Sign in to your Optimark account'),
    divider: L('Atau masuk dengan email', 'Or log in with email'),
    email: L('Email atau username', 'Email or username'),
    emailPlaceholder: L('nama@email.com atau username', 'name@email.com or username'),
    password: L('Kata Sandi', 'Password'),
    passwordPlaceholder: L('Masukkan password Anda', 'Enter your password'),
    forgot: L('Lupa kata sandi?', 'Forgot password?'),
    submit: L('Masuk', 'Sign In'),
    noAccount: L('Belum punya akun?', "Don't have an account?"),
    register: L('Daftar sekarang', 'Register'),
    emailRequired: L('Email atau username wajib diisi.', 'Email or username is required.'),
    passwordRequired: L('Password wajib diisi.', 'Password is required.'),
    /** Teks Indonesia dikira-kira: staging masih menampilkan versi Inggris di mode Indonesia. */
    invalid: L('Email atau kata sandi salah', 'Invalid email or password'),
  },
  register: {
    heading: L('Buat Akun', 'Create Account'),
    subtitle: L('Daftar ke Optimark untuk memulai', 'Sign up for Optimark to get started'),
    divider: L('Atau daftar dengan email', 'Or register with email'),
    fullName: L('Nama Lengkap', 'Full Name'),
    fullNamePlaceholder: L('Masukkan nama lengkap Anda', 'Enter your full name'),
    email: L('Email'),
    emailPlaceholder: L('nama@email.com', 'name@email.com'),
    password: L('Kata Sandi', 'Password'),
    passwordPlaceholder: L('Buat password', 'Create a password'),
    confirm: L('Konfirmasi Kata Sandi', 'Confirm Password'),
    confirmPlaceholder: L('Masukkan kembali password Anda', 'Re-enter your password'),
    submit: L('Buat Akun', 'Create account'),
    haveAccount: L('Sudah punya akun?', 'Already have an account?'),
    signIn: L('Masuk', 'Sign In'),
    /** Aturan password, urutan sesuai tampilan. */
    rules: [
      L('8-15 Karakter', '8-15 Characters'),
      L('Harus mengandung setidaknya 1 angka', 'Must contain at least 1 number'),
      L('Harus mengandung setidaknya 1 huruf besar', 'Must contain at least 1 uppercase letter'),
      L('Harus mengandung setidaknya 1 huruf kecil', 'Must contain at least 1 lowercase letter'),
      L('Harus mengandung setidaknya 1 simbol', 'Must contain at least 1 symbol'),
    ],
    /** Teks Indonesia dikira-kira. */
    mismatch: L('Kata sandi tidak cocok.', 'Passwords do not match.'),
    resend: L('Kirim ulang email verifikasi', 'Resend verification email'),
  },
  forgot: {
    heading: L('Reset Kata Sandi', 'Reset Password'),
    subtitle: L('Masukkan alamat email untuk menerima tautan reset kata sandi.', 'Enter your email address to receive a password reset link.'),
    email: L('Email'),
    submit: L('Kirim Email', 'Send Email'),
    back: L('Kembali ke login', 'Back to sign in'),
    /** Layar setelah terkirim (teks Indonesia dikira-kira). */
    sentHeading: L('Email Terkirim', 'Email Sent'),
    sentMessage: L('Silakan cek kotak masuk/spam email Anda', 'Please check your email inbox/spam to reset your password.'),
    resendCountdown: /(Resend available in|Kirim ulang tersedia dalam)\s*\d+\s*s/i,
  },
  verify: {
    failedHeading: L('Verifikasi gagal', 'Verification failed'),
    tokenMissing: L('Token verifikasi tidak ditemukan', 'Verification token not found'),
    resend: L('Kirim ulang email verifikasi', 'Resend verification email'),
    heading: L('Verifikasi Email', 'Verify Email'),
    subtitle: L('Masukkan kata sandi Anda untuk menyelesaikan verifikasi', 'Enter your password to complete verification'),
    submit: L('Verifikasi Email', 'Verify Email'),
  },
};
