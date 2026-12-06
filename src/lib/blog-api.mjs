// Klien API blog (backend Laravel). Dipakai saat BUILD oleh halaman Astro dan oleh astro.config.mjs.
// Berkas ini sengaja JavaScript murni (.mjs, tanpa import.meta.env) agar bisa dimuat langsung oleh Node.
//
// Variabel lingkungan:
//   BLOG_API_URL    mis. https://admin.yifang.co.id/api/public   (tanpa garis miring di akhir)
//   BLOG_API_TOKEN  sama dengan FRONTEND_API_TOKEN di .env backend

const CACHE_KEY = "__yifangBlogApi";

/** Satu kali ambil data per proses build (dibagi antara astro.config dan halaman). */
function cache() {
  return (globalThis[CACHE_KEY] ??= {});
}

export function apiConfig(env = process.env) {
  const baseUrl = String(env.BLOG_API_URL ?? "").replace(/\/+$/, "");
  const token = String(env.BLOG_API_TOKEN ?? "");
  return { baseUrl, token };
}

async function fetchJson(path, { baseUrl, token }, { fresh = false } = {}) {
  if (!baseUrl || !token) {
    throw new Error(
      "BLOG_API_URL dan BLOG_API_TOKEN belum diisi. Salin .env.example menjadi .env lalu isi keduanya " +
        "(token = FRONTEND_API_TOKEN di .env backend)."
    );
  }

  const url = `${baseUrl}${path}`;
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: fresh ? "no-store" : "default",
        signal: AbortSignal.timeout(30_000),
      });

      if (res.status === 401) throw new Error("Token API ditolak (401). Periksa BLOG_API_TOKEN.");
      if (res.status === 503) throw new Error("Backend belum punya FRONTEND_API_TOKEN (503).");
      if (!res.ok) throw new Error(`API mengembalikan status ${res.status} untuk ${url}`);

      return await res.json();
    } catch (e) {
      lastError = e;
      // 401/503 tidak akan membaik dengan mengulang
      if (/\b(401|503)\b/.test(String(e?.message))) break;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }

  throw new Error(`Gagal mengambil data blog dari API: ${lastError?.message ?? lastError}`);
}

/** Semua artikel berstatus terbit (mentah, seperti dari API). */
export async function fetchRawPosts(config = apiConfig(), { fresh = false } = {}) {
  const c = cache();
  if (fresh) {
    return fetchJson("/posts", config, { fresh: true }).then((j) => {
      if (!Array.isArray(j?.posts)) throw new Error("Respons /posts tidak valid.");
      return j.posts;
    });
  }
  c.posts ??= fetchJson("/posts", config).then((j) => {
    if (!Array.isArray(j?.posts)) throw new Error("Respons /posts tidak valid.");
    return j.posts;
  });
  return c.posts;
}

/** Daftar slug lama -> baru: [{ lang, old_slug, new_slug }] */
export async function fetchRawRedirects(config = apiConfig()) {
  const c = cache();
  c.redirects ??= fetchJson("/redirects", config).then((j) => j?.redirects ?? []);
  return c.redirects;
}
