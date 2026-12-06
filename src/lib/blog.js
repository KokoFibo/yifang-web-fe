// Data blog untuk halaman Astro. Sumber: API backend (lihat blog-api.mjs).
import { marked } from "marked";
import { apiConfig, fetchRawPosts } from "./blog-api.mjs";

const env = { ...process.env, ...import.meta.env };
const CACHE_KEY = "__yifangBlogPosts";

/** Tanggal "YYYY-MM-DD" -> Date UTC (menghindari pergeseran zona waktu). */
const toDate = (s) => (s ? new Date(`${s}T00:00:00Z`) : null);

/** Artikel lama bisa bertipe markdown; yang baru HTML hasil editor visual. */
function renderBody(post) {
  const body = post.body ?? "";
  return post.format === "md" ? marked.parse(body, { async: false }) : body;
}

function readingMinutes(raw) {
  const text = String(raw.body ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#*_>`~[\]()]/g, " ");
  const amount =
    raw.lang === "zh"
      ? (text.match(/\p{Script=Han}/gu) ?? []).length / 400
      : text.trim().split(/\s+/).filter(Boolean).length / 200;
  return Math.max(1, Math.round(amount));
}

function normalize(raw) {
  const categories = Array.isArray(raw.categories)
    ? raw.categories.map((category) => ({
        id: category.id,
        slug: category.slug,
        nameEn: category.name_en || category.name_zh || category.slug,
        nameZh: category.name_zh || category.name_en || category.slug,
        name:
          raw.lang === "zh"
            ? category.name_zh || category.name_en || category.slug
            : category.name_en || category.name_zh || category.slug,
      }))
    : [];

  return {
    id: `${raw.lang}/${raw.slug}`,
    lang: raw.lang,
    slug: raw.slug,
    translationKey: raw.translation_key,
    contentLang: raw.content_lang ?? null,
    html: renderBody(raw),
    updatedAt: raw.updated_at ?? null,
    // bentuk "data" meniru entri content collection lama agar halaman tidak perlu banyak diubah
    data: {
      title: raw.title,
      description: raw.description ?? "",
      pubDate: toDate(raw.pub_date),
      updatedDate: toDate(raw.updated_date),
      image: raw.cover_url || null,
      imageAlt: raw.cover_alt || raw.title,
      imageSrcset: raw.cover_srcset || null,
      ogImage: raw.og_url || raw.cover_og_url || raw.cover_url || null,
      author: raw.author_name || "Yifang Admin",
      readingMinutes: readingMinutes(raw),
      categories,
      tags: categories.length
        ? categories.map((category) => category.name)
        : Array.isArray(raw.tags)
          ? raw.tags
          : [],
    },
  };
}

/** Semua artikel terbit, terbaru lebih dulu. Hanya diambil sekali per build. */
function prepare(raws) {
  return raws
    .map(normalize)
    .sort((a, b) => b.data.pubDate - a.data.pubDate || a.slug.localeCompare(b.slug));
}

/** Build memakai cache satu proses; SSR selalu mengambil data terbaru. */
async function loadAll({ fresh = false } = {}) {
  if (fresh) {
    return prepare(await fetchRawPosts(apiConfig(env), { fresh: true }));
  }
  globalThis[CACHE_KEY] ??= fetchRawPosts(apiConfig(env)).then(prepare);
  return globalThis[CACHE_KEY];
}

/** getPosts() = semua bahasa; getPosts("en") = hanya satu bahasa. */
export async function getPosts(lang, options = {}) {
  const all = await loadAll(options);
  return lang ? all.filter((p) => p.lang === lang) : all;
}

/** URL pasangan terjemahan: { en: "/en/blogs/x/", zh: "/zh/blogs/y/" } (hanya yang ada). */
export async function getAlternates(post, posts = null) {
  const all = posts ?? (await loadAll());
  const out = {};
  for (const p of all) {
    if (p.translationKey === post.translationKey) out[p.lang] = blogUrl(p);
  }
  return out;
}

export const blogUrl = (post) => `/${post.lang}/blogs/${encodeURI(post.slug)}/`;

export const categoryUrl = (lang, slug) =>
  `/${lang}/blogs/?category=${encodeURIComponent(slug)}`;

/** "19 Juli 2025" / "2025年7月19日" sesuai bahasa halaman. */
export function formatDate(date, lang) {
  if (!date) return "";
  return date.toLocaleDateString(lang === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
