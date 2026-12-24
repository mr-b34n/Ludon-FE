export const DEFAULT_SITE_URL = "https://ludon.games";
export const DEFAULT_OG_IMAGE = "https://ludon.games/og-image.png";
export const DEFAULT_OG_TITLE = "Ludon - Gaming Social Network & Community";
export const DEFAULT_OG_DESCRIPTION =
  "Ludon - The social network, strategy hub, and game discovery community built for gamers.";

/**
 * Escapes HTML special characters to prevent XSS in meta tags.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Truncates plain text to maxLen characters with a trailing ellipsis if needed.
 * @param {string} text
 * @param {number} [maxLen=160]
 * @returns {string}
 */
function truncateText(text, maxLen = 160) {
  if (typeof text !== "string") return "";
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

/**
 * Strips HTML tags and common Markdown formatting into a compact plain-text excerpt.
 * @param {unknown} raw
 * @param {number} [maxLen=160]
 * @returns {string}
 */
export function stripMarkup(raw, maxLen = 160) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^[#>\-*+]\s+/gm, "")
    .replace(/[*_~]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return truncateText(cleaned, maxLen);
}

/**
 * Extracts plain text from a profile bio (JSONB BioContent, JSON string, or plain string).
 * @param {unknown} rawBio
 * @param {number} [maxLen=160]
 * @returns {string}
 */
export function extractBioPlainText(rawBio, maxLen = 160) {
  if (rawBio == null) return "";

  let bioObj = rawBio;
  if (typeof rawBio === "string") {
    const trimmed = rawBio.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("{")) {
      try {
        bioObj = JSON.parse(trimmed);
      } catch {
        return "";
      }
    } else {
      return stripMarkup(rawBio, maxLen);
    }
  }

  if (!bioObj || typeof bioObj !== "object" || !Array.isArray(bioObj.blocks)) {
    return "";
  }

  const blockTexts = [];
  for (const block of bioObj.blocks) {
    if (!block || typeof block !== "object" || !Array.isArray(block.spans)) {
      continue;
    }
    const line = block.spans
      .map((span) => (span && typeof span.text === "string" ? span.text : ""))
      .join("");
    if (line.trim()) {
      blockTexts.push(line);
    }
  }

  if (blockTexts.length === 0) return "";
  return stripMarkup(blockTexts.join(" "), maxLen);
}

/**
 * Returns the first valid http(s) URL string among candidates.
 * @param {...unknown} candidates
 * @returns {string}
 */
function firstValidHttpUrl(...candidates) {
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return trimmed;
      }
    } catch {
      // ignore invalid URL
    }
  }
  return DEFAULT_OG_IMAGE;
}

/**
 * Normalizes a requested path and parses supported OG entity routes.
 * @param {unknown} rawPath
 * @returns {null | { kind: "post", id: string } | { kind: "game", slug: string } | { kind: "community", id: string } | { kind: "profile", identifier: string }}
 */
export function parseOgRoute(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) return null;
  let pathname = rawPath.trim().split("?")[0].split("#")[0];
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  pathname = pathname.replace(/\/+$/, "") || "/";

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length !== 2) return null;

  const [section, rawParam] = segments;
  let param;
  try {
    param = decodeURIComponent(rawParam).trim();
  } catch {
    return null;
  }
  if (!param) return null;

  if (section === "post" && /^\d+$/.test(param)) {
    return { kind: "post", id: param };
  }
  if (section === "game") {
    return { kind: "game", slug: param };
  }
  if (section === "community") {
    return { kind: "community", id: param };
  }
  if (section === "profile" && param.toLowerCase() !== "me") {
    return { kind: "profile", identifier: param };
  }
  return null;
}

/**
 * Builds default OG metadata object.
 * @param {string} [canonicalPath="/"]
 * @param {string} [siteUrl=DEFAULT_SITE_URL]
 */
export function buildDefaultMeta(canonicalPath = "/", siteUrl = DEFAULT_SITE_URL) {
  const base = (siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "");
  const normalizedPath = canonicalPath.startsWith("/")
    ? canonicalPath
    : `/${canonicalPath}`;
  return {
    title: DEFAULT_OG_TITLE,
    description: DEFAULT_OG_DESCRIPTION,
    image: DEFAULT_OG_IMAGE,
    url: `${base}${normalizedPath}`,
    type: "website",
  };
}

function formatStatNumber(value) {
  return Number(value).toLocaleString("en-US");
}

function buildProfileDescription(bioText, passport) {
  if (
    passport &&
    passport.linked === true &&
    passport.stats &&
    typeof passport.stats === "object"
  ) {
    const parts = ["Verified Steam"];
    if (
      typeof passport.stats.totalHours === "number" &&
      Number.isFinite(passport.stats.totalHours)
    ) {
      parts.push(`${formatStatNumber(passport.stats.totalHours)}h`);
    }
    if (
      typeof passport.stats.totalGames === "number" &&
      Number.isFinite(passport.stats.totalGames)
    ) {
      parts.push(`${formatStatNumber(passport.stats.totalGames)} games`);
    }
    if (
      typeof passport.stats.totalAchievementsUnlocked === "number" &&
      Number.isFinite(passport.stats.totalAchievementsUnlocked) &&
      passport.stats.totalAchievementsUnlocked > 0
    ) {
      parts.push(
        `${formatStatNumber(passport.stats.totalAchievementsUnlocked)} achievements`
      );
    }
    const prefix = parts.join(" · ");
    return bioText
      ? truncateText(`${prefix} — ${bioText}`, 160)
      : truncateText(prefix, 160);
  }

  if (passport && passport.linked === true) {
    return bioText
      ? truncateText(`Verified Steam Gamer — ${bioText}`, 160)
      : "Verified Steam Gamer on Ludon.";
  }

  return bioText || DEFAULT_OG_DESCRIPTION;
}

/**
 * Builds OG metadata for a fetched entity payload, falling back safely on missing fields.
 * @param {ReturnType<typeof parseOgRoute>} route
 * @param {Record<string, any> | null | undefined} payload
 * @param {string} [siteUrl=DEFAULT_SITE_URL]
 * @param {Record<string, any> | null} [passport=null]
 */
export function buildMetaForEntity(
  route,
  payload,
  siteUrl = DEFAULT_SITE_URL,
  passport = null
) {
  const base = (siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "");
  if (!route) return buildDefaultMeta("/", base);

  const canonicalPath =
    route.kind === "post"
      ? `/post/${encodeURIComponent(route.id)}`
      : route.kind === "game"
        ? `/game/${encodeURIComponent(route.slug)}`
        : route.kind === "community"
          ? `/community/${encodeURIComponent(route.id)}`
          : `/profile/${encodeURIComponent(route.identifier)}`;

  const fallback = buildDefaultMeta(canonicalPath, base);
  if (!payload || typeof payload !== "object") return fallback;

  if (route.kind === "post") {
    const rawTitle =
      (typeof payload.title === "string" && payload.title.trim()) ||
      stripMarkup(payload.content, 60) ||
      "Post";
    const description =
      stripMarkup(payload.content, 160) || DEFAULT_OG_DESCRIPTION;
    const firstImage = Array.isArray(payload.images) ? payload.images[0] : null;
    const image = firstValidHttpUrl(
      firstImage,
      payload.community?.backdrop,
      payload.community?.logo,
      DEFAULT_OG_IMAGE
    );
    return {
      title: `${rawTitle} | Ludon`,
      description,
      image,
      url: fallback.url,
      type: "article",
    };
  }

  if (route.kind === "game") {
    if (!payload.name || typeof payload.name !== "string") return fallback;
    const description =
      stripMarkup(
        payload.shortDescription ||
          payload.metadata?.shortDescription ||
          payload.description ||
          payload.metadata?.aboutTheGame,
        160
      ) || DEFAULT_OG_DESCRIPTION;
    const image = firstValidHttpUrl(
      payload.headerImage,
      payload.metadata?.headerImage,
      payload.backgroundImage,
      payload.metadata?.background,
      payload.metadata?.capsuleImage,
      DEFAULT_OG_IMAGE
    );
    return {
      title: `${payload.name.trim()} | Ludon`,
      description,
      image,
      url: fallback.url,
      type: "website",
    };
  }

  if (route.kind === "community") {
    if (!payload.name || typeof payload.name !== "string") return fallback;
    const description =
      stripMarkup(payload.description, 160) || DEFAULT_OG_DESCRIPTION;
    const image = firstValidHttpUrl(
      payload.backdrop,
      payload.logo,
      DEFAULT_OG_IMAGE
    );
    return {
      title: `${payload.name.trim()} | Ludon`,
      description,
      image,
      url: fallback.url,
      type: "website",
    };
  }

  if (route.kind === "profile") {
    const profile =
      payload && typeof payload.user === "object" && payload.user
        ? payload.user
        : "user" in payload
          ? null
          : payload;
    if (!profile || typeof profile !== "object") return fallback;

    const username =
      typeof profile.username === "string" && profile.username.trim()
        ? profile.username.trim()
        : null;
    const displayName =
      (typeof profile.name === "string" && profile.name.trim()) || username;
    if (!displayName) return fallback;
    const title = username
      ? `${displayName} (@${username}) | Ludon`
      : `${displayName} | Ludon`;
    const bioText = extractBioPlainText(profile.bio, 160);
    const description = buildProfileDescription(bioText, passport);
    const image = firstValidHttpUrl(
      profile.coverUrl,
      profile.customAvatar,
      profile.avatarUrl,
      DEFAULT_OG_IMAGE
    );
    return {
      title,
      description,
      image,
      url: fallback.url,
      type: "profile",
    };
  }

  return fallback;
}

/**
 * Renders minimal semantic HTML carrying escaped OpenGraph and Twitter meta tags.
 * @param {{ title: string, description: string, image: string, url: string, type: string }} meta
 * @returns {string}
 */
export function renderOgHtml(meta) {
  const title = escapeHtml(meta.title || DEFAULT_OG_TITLE);
  const description = escapeHtml(meta.description || DEFAULT_OG_DESCRIPTION);
  const image = escapeHtml(firstValidHttpUrl(meta.image, DEFAULT_OG_IMAGE));
  const url = escapeHtml(firstValidHttpUrl(meta.url, DEFAULT_SITE_URL));
  const type = escapeHtml(meta.type || "website");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:site_name" content="Ludon" />
    <meta property="og:type" content="${type}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
  </head>
  <body>
    <p><a href="${url}">${title}</a></p>
  </body>
</html>`;
}

/**
 * Builds a deduplicated XML sitemap from relative paths or entry objects.
 * @param {Array<string | { path: string, changefreq?: string, priority?: string }>} entries
 * @param {string} [siteUrl=DEFAULT_SITE_URL]
 * @returns {string}
 */
export function buildSitemapXml(entries, siteUrl = DEFAULT_SITE_URL) {
  const base = (siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, "");
  const seen = new Set();
  const urls = [];

  for (const entry of entries || []) {
    const rawPath = typeof entry === "string" ? entry : entry?.path;
    if (typeof rawPath !== "string" || !rawPath.trim()) continue;
    const normalized = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const fullUrl = `${base}${normalized}`;
    if (seen.has(fullUrl)) continue;
    seen.add(fullUrl);

    const changefreq =
      typeof entry === "object" && entry?.changefreq ? entry.changefreq : "weekly";
    const priority =
      typeof entry === "object" && entry?.priority ? entry.priority : "0.7";

    urls.push(
      `  <url>\n    <loc>${escapeHtml(fullUrl)}</loc>\n    <changefreq>${escapeHtml(changefreq)}</changefreq>\n    <priority>${escapeHtml(priority)}</priority>\n  </url>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
}
