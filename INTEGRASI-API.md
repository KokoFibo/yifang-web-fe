# Integrasi blog dengan API backend (Yifang CMS)

Artikel blog tidak lagi dibaca dari file `.md`. Saat `npm run build`, Astro mengambil artikel terbit dari backend Laravel:

```
GET {BLOG_API_URL}/posts        artikel terbit (semua bahasa)
GET {BLOG_API_URL}/redirects    slug lama -> slug baru (redirect 301/meta refresh)
Header: Authorization: Bearer {BLOG_API_TOKEN}
```

## Setup

```bash
cp .env.example .env     # isi BLOG_API_URL dan BLOG_API_TOKEN (= FRONTEND_API_TOKEN di .env backend)
npm install              # menambah dependensi "marked" (untuk artikel lama berformat markdown)
npm run dev              # backend harus berjalan (mis. php artisan serve -> http://localhost:8000/api/public)
npm run build
```

- Build **gagal dengan pesan jelas** bila API tidak terjangkau / token salah (lebih baik gagal daripada menerbitkan situs tanpa blog).
- `astro dev` tetap bisa jalan tanpa backend (blog kosong + peringatan).

## Yang berubah

| File | Perubahan |
|---|---|
| `src/lib/blog-api.mjs`, `src/lib/blog.js` | klien API + pemetaan data (baru) |
| `src/pages/[lang]/blogs/index.astro`, `[slug].astro` | memakai API; tampilan tidak diubah, ditambah gaya gambar kiri/kanan/tengah dan tabel dari editor |
| `src/components/BlogCard.astro` | gambar responsif (`srcset`, lazy) |
| `src/layouts/Layout.astro`, `Header.astro`, `LanguagePicker.astro` | tombol bahasa & `hreflang` artikel mengikuti pasangan terjemahan (slug Mandarin bisa berbeda) |
| `astro.config.mjs` | redirect slug lama dari API, `lastmod` sitemap, `outDir` lewat `BUILD_OUT_DIR` |
| `src/content/config.js` | koleksi `blog` (file .md) dihapus |
| `content-archive/blog/` | 60 artikel .md lama dipindah ke sini (bahan impor ke backend) |
| `scripts/rebuild.sh` | build ke folder release baru + ganti symlink atomik (dipanggil tombol "Terbitkan situs" di backend) |

## Memindahkan artikel lama ke backend (sekali saja)

Di folder backend: `php artisan yifang:import-markdown /path/ke/yifang-web/content-archive/blog`
(URL artikel tidak berubah karena slug = nama file).

## Server

`FRONTEND_REBUILD_CMD="bash /var/www/yifang-web/scripts/rebuild.sh"` di `.env` backend. nginx melayani folder `releases/current`.
