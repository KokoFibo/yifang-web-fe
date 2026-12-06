// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import node from "@astrojs/node";
import { loadEnv } from "vite";
import { apiConfig, fetchRawPosts, fetchRawRedirects } from "./src/lib/blog-api.mjs";

const SITE = "https://yifang.co.id";
const isBuild = process.argv.includes("build");

// .env + variabel lingkungan sistem (yang kedua menang, dipakai skrip rebuild di server)
const env = { ...loadEnv(process.env.NODE_ENV ?? "production", process.cwd(), ""), ...process.env };
const api = apiConfig(env);

/**
 * Data dari backend untuk konfigurasi: redirect slug lama dan tanggal perubahan (sitemap).
 * Saat BUILD, kegagalan menghentikan build (lebih baik gagal daripada menerbitkan situs tanpa blog).
 * Saat `astro dev`, kegagalan hanya diberi peringatan agar server dev tetap bisa jalan tanpa backend.
 */
async function loadFromApi() {
  try {
    const [redirects, posts] = await Promise.all([fetchRawRedirects(api), fetchRawPosts(api)]);
    return { redirects, posts };
  } catch (e) {
    if (isBuild) throw e;
    console.warn(`\n[blog] ${e.message}\n[blog] Melanjutkan tanpa data blog (mode dev).\n`);
    return { redirects: [], posts: [] };
  }
}

const { redirects, posts } = await loadFromApi();

// Slug lama -> slug baru, mis. { "/en/blogs/judul-lama": "/en/blogs/judul-baru" }
const blogRedirects = Object.fromEntries(
  redirects.map((r) => [`/${r.lang}/blogs/${r.old_slug}`, `/${r.lang}/blogs/${r.new_slug}`])
);

// lastmod sitemap = tanggal artikel terakhir diperbarui
const lastmod = new Map(
  posts.map((p) => [`${SITE}/${p.lang}/blogs/${encodeURI(p.slug)}/`, p.updated_at ?? p.pub_date])
);

// https://astro.build/config
export default defineConfig({
  adapter: node({ mode: "standalone" }),
  // Skrip rebuild di server membangun ke folder release baru lewat BUILD_OUT_DIR
  outDir: process.env.BUILD_OUT_DIR || "./dist",

  vite: {
    plugins: [tailwindcss()],
  },

  i18n: {
    defaultLocale: "en",
    locales: ["en", "zh"],
    routing: {
      prefixDefaultLocale: true, // en di '/', zh di '/zh/'
    },
  },
  site: SITE,
  redirects: blogRedirects,
  integrations: [
    sitemap({
      serialize(item) {
        const m = lastmod.get(item.url);
        if (m) item.lastmod = new Date(m).toISOString();
        return item;
      },
    }),
  ],
});
