import {
  DEFAULT_SITE_URL,
  buildDefaultMeta,
  buildMetaForEntity,
  parseOgRoute,
  renderOgHtml,
} from "./og-utils.js";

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

async function fetchProfileWithPassport(route, apiBase) {
  const profileUrl = route.identifier.startsWith("@")
    ? `${apiBase}/profiles/@${encodeURIComponent(route.identifier.slice(1))}`
    : `${apiBase}/profiles/${encodeURIComponent(route.identifier)}`;
  const passportUrl = `${profileUrl}/passport`;

  const [profileResult, passportResult] = await Promise.allSettled([
    fetchJsonWithTimeout(profileUrl),
    fetchJsonWithTimeout(passportUrl),
  ]);

  const payload =
    profileResult.status === "fulfilled" ? profileResult.value : null;
  if (!payload) {
    return { payload: null, passport: null };
  }

  const passport =
    passportResult.status === "fulfilled" ? passportResult.value : null;
  return { payload, passport };
}

async function fetchEntity(route, apiBase) {
  if (route.kind === "post") {
    return fetchJsonWithTimeout(`${apiBase}/posts/${encodeURIComponent(route.id)}`);
  }
  if (route.kind === "game") {
    if (/^\d+$/.test(route.slug)) {
      const unified = await fetchJsonWithTimeout(
        `${apiBase}/games/${encodeURIComponent(route.slug)}/unified`
      );
      if (unified) return unified;
      return fetchJsonWithTimeout(`${apiBase}/games/${encodeURIComponent(route.slug)}`);
    }
    return fetchJsonWithTimeout(
      `${apiBase}/games/slug/${encodeURIComponent(route.slug)}`
    );
  }
  if (route.kind === "community") {
    return fetchJsonWithTimeout(
      `${apiBase}/communities/${encodeURIComponent(route.id)}`
    );
  }
  return null;
}

export default async function handler(req, res) {
  const siteUrl = (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");
  const apiBase = (
    process.env.OG_API_BASE_URL ||
    process.env.VITE_API_URL ||
    "https://api.ludon.games"
  ).replace(/\/+$/, "");

  const rawPath =
    (req?.query && typeof req.query.path === "string" ? req.query.path : "") ||
    (typeof req?.url === "string"
      ? new URL(req.url, siteUrl).searchParams.get("path") || ""
      : "");

  const route = parseOgRoute(rawPath);
  let meta = buildDefaultMeta(rawPath || "/", siteUrl);

  if (route) {
    if (route.kind === "profile") {
      const { payload, passport } = await fetchProfileWithPassport(route, apiBase);
      if (payload) {
        meta = buildMetaForEntity(route, payload, siteUrl, passport);
      }
    } else {
      const payload = await fetchEntity(route, apiBase);
      if (payload) {
        meta = buildMetaForEntity(route, payload, siteUrl);
      }
    }
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=600"
  );
  res.end(renderOgHtml(meta));
}
