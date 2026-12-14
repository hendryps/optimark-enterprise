# Folder `tests/`

Test dibagi berdasarkan **lingkungan**. Buka folder sesuai tempat test dijalankan:

```
tests/
├── prod/       PROD    → https://app.optimark.ai          (akun di .env.prod)
│   ├── positive/       flow positif: semua fitur utama jalan
│   └── sanity/         sanity before/after deploy (optimark/, pbo/)
│
└── staging/    STAGING → https://staging-app.optimark.ai  (akun di .env)
    ├── e2e/            test lengkap per menu (positif & negatif)
    ├── positive/       flow positif: semua fitur utama jalan
    ├── sanity/         sanity before/after deploy (optimark/, pbo/)
    └── ui-checking/    tampilan vs desain (desktop, tablet, HP)
```

| Folder | Perintah | Panduan |
|---|---|---|
| `prod/positive/` | `npm run test:prod:positive:all` | [prod/positive/README.md](prod/positive/README.md) |
| `prod/sanity/` | `npm run test:prod:sanity` | [prod/sanity/README.md](prod/sanity/README.md) |
| `staging/e2e/` | `npm run test:staging:e2e` | [staging/e2e/README.md](staging/e2e/README.md) |
| `staging/positive/` | `npm run test:staging:positive` | [staging/positive/README.md](staging/positive/README.md) |
| `staging/sanity/` | `npm run test:staging:sanity` | [staging/sanity/README.md](staging/sanity/README.md) |
| `staging/ui-checking/` | `npm run test:staging:ui` | [staging/ui-checking/README.md](staging/ui-checking/README.md) |

Ringkasan per lingkungan: [prod/README.md](prod/README.md) · [staging/README.md](staging/README.md).
Kode bersama (page object, fixture, helper, nilai desain) ada di `src/`, bukan di sini.
Lihat semua perintah: `npm run bantuan`. Pola nama perintah: `npm run test:<lingkungan>:<suite>`.
