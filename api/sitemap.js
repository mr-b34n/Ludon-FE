import { DEFAULT_SITE_URL, buildSitemapXml } from "./og-utils.js";

const FETCH_TIMEOUT_MS = 3000;

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractList(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    if (Array.isArray(payload.data)) return payload.data;
    if (Array.isArray(payload.items)) return payload.items;
  }
  return [];
}

export default async function handler(_req, res) {
  const siteUrl = (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");
  const apiBase = (
    process.env.OG_API_BASE_URL ||
    process.env.VITE_API_URL ||
    "https://api.ludon.games"
  ).replace(/\/+$/, "");

  const entries = [
    { path: "/", changefreq: "daily", priority: "1.0" },
    { path: "/community", changefreq: "daily", priority: "0.8" },
    { path: "/game", changefreq: "daily", priority: "0.8" },
  ];

  const [gamesResult, communitiesResult] = await Promise.allSettled([
    fetchJsonWithTimeout(`${apiBase}/games?limit=100`),
    fetchJsonWithTimeout(`${apiBase}/communities?limit=100`),
  ]);

  if (gamesResult.status === "fulfilled" && gamesResult.value) {
    for (const game of extractList(gamesResult.value)) {
      const slug = game?.slug || game?.appid;
      if (slug) {
        entries.push({
          path: `/game/${encodeURIComponent(String(slug))}`,
          changefreq: "weekly",
          priority: "0.7",
        });
      }
    }
  }

  if (communitiesResult.status === "fulfilled" && communitiesResult.value) {
    for (const community of extractList(communitiesResult.value)) {
      if (
        community?.id &&
        (!community.privacy || community.privacy === "public") &&
        (!community.status || community.status === "active")
      ) {
        entries.push({
          path: `/community/${encodeURIComponent(String(community.id))}`,
          changefreq: "daily",
          priority: "0.7",
        });
      }
    }
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=3600, stale-while-revalidate=86400"
  );
  res.end(buildSitemapXml(entries, siteUrl));
}
