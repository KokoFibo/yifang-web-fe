# Integrasi blog dengan API backend (Yifang CMS)

Artikel blog tidak lagi dibaca dari file `.md`. Halaman daftar dan detail blog dirender saat request (SSR), sehingga perubahan artikel langsung terlihat tanpa build ulang:

```
GET {BLOG_API_URL}/posts        artikel terbit (semua bahasa)
GET {BLOG_API_URL}/redirects    slug lama -> slug baru (redirect 301/meta refresh)
Header: Authorization: Bearer {BLOG_API_TOKEN}
```

## Setup

```bash
cp .env.example .env     # isi BLOG_API_URL dan BLOG_API_TOKEN (= FRONTEND_API_TOKEN di .env backend)
npm install
npm run dev              # backend harus berjalan (mis. php artisan serve -> http://localhost:8000/api/public)
npm run build
npm start                # Node SSR + memuat .env, default http://localhost:4321
```

- Hanya route `/{lang}/blogs/` dan `/{lang}/blogs/{slug}/` yang SSR. Halaman lain tetap statis.
- Artikel baru, perubahan isi, unpublish, dan delete langsung berlaku tanpa rebuild.
- Redirect slug lama dan sitemap masih diperbarui saat build.
- `BLOG_API_URL` dan `BLOG_API_TOKEN` harus tersedia saat build **dan** saat proses Node berjalan.

## Yang berubah

| File | Perubahan |
|---|---|
| `src/lib/blog-api.mjs`, `src/lib/blog.js` | klien API + pemetaan data; SSR mengambil data tanpa cache proses |
| `src/pages/[lang]/blogs/index.astro`, `[slug].astro` | dirender on-demand dengan `prerender = false` |
| `astro.config.mjs`, `package.json` | adapter Node standalone, `npm start`, redirect slug lama, dan `lastmod` sitemap |
| `src/components/BlogCard.astro` | gambar responsif (`srcset`, lazy) |
| `src/layouts/Layout.astro`, `Header.astro`, `LanguagePicker.astro` | tombol bahasa & `hreflang` artikel mengikuti pasangan terjemahan (slug Mandarin bisa berbeda) |
| `src/content/config.js` | koleksi `blog` (file .md) dihapus |
| `content-archive/blog/` | 60 artikel .md lama dipindah ke sini (bahan impor ke backend) |
| `scripts/rebuild.sh` | build ke folder release baru + ganti symlink atomik (dipanggil tombol "Terbitkan situs" di backend) |

## Memindahkan artikel lama ke backend (sekali saja)

Di folder backend: `php artisan yifang:import-markdown /path/ke/yifang-web/content-archive/blog`
(URL artikel tidak berubah karena slug = nama file).

## Server

Frontend sekarang membutuhkan proses Node yang berjalan terus. Jalankan hasil build dengan environment API:

```bash
cd /var/www/yifang-web
HOST=127.0.0.1 PORT=4321 BLOG_API_URL=https://admin.yifang.co.id/api/public \
  BLOG_API_TOKEN="token-yang-sama-dengan-backend" npm start
```

`npm start` memuat `.env` secara otomatis. Jika variabel diberikan langsung oleh systemd/PM2, nilai dari service tersebut tetap dapat digunakan tanpa file `.env`.

Nginx harus meneruskan request ke Node, bukan lagi memakai `root` ke folder `dist`:

```nginx
location / {
    proxy_pass http://127.0.0.1:4321;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

Untuk produksi, gunakan `npm start` melalui systemd atau PM2 agar `.env` ikut dimuat. Jika memanggil entrypoint langsung, gunakan `node --env-file-if-exists=.env dist/server/entry.mjs`. Setelah kode frontend berubah dan `npm run build` selesai, service Node harus di-restart. Perubahan artikel biasa tidak memerlukan build atau restart.
