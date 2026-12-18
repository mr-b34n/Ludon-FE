export type ParsedPostLink =
    | {
          kind: "youtube";
          videoId: string;
          url: string;
          hostname: string;
          thumbnailUrl: string;
      }
    | {
          kind: "twitch-clip";
          slug: string;
          url: string;
          hostname: string;
      }
    | {
          kind: "twitch-video";
          videoId: string;
          url: string;
          hostname: string;
      }
    | {
          kind: "external";
          url: string;
          hostname: string;
      };

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);
const TWITCH_HOSTS = new Set(["twitch.tv", "www.twitch.tv", "m.twitch.tv", "clips.twitch.tv"]);
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const TWITCH_CLIP_SLUG_REGEX = /^[A-Za-z0-9_-]+$/;
const TWITCH_VIDEO_ID_REGEX = /^\d+$/;

export function parsePostLink(rawUrl: string): ParsedPostLink | null {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    let parsed: URL;
    try {
        parsed = new URL(trimmed);
    } catch {
        return null;
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return null;
    }

    const hostname = parsed.hostname.toLowerCase();
    const safeUrl = parsed.toString();

    if (YOUTUBE_HOSTS.has(hostname)) {
        let videoId: string | null = null;
        const segments = parsed.pathname.split("/").filter(Boolean);

        if (hostname === "youtu.be") {
            videoId = segments[0] ?? null;
        } else if (segments[0] === "watch") {
            videoId = parsed.searchParams.get("v");
        } else if (segments[0] === "shorts" || segments[0] === "embed" || segments[0] === "live") {
            videoId = segments[1] ?? null;
        }

        if (videoId && YOUTUBE_ID_REGEX.test(videoId)) {
            return {
                kind: "youtube",
                videoId,
                url: safeUrl,
                hostname,
                thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            };
        }
    }

    if (TWITCH_HOSTS.has(hostname)) {
        const segments = parsed.pathname.split("/").filter(Boolean);

        if (hostname === "clips.twitch.tv" && segments[0] && TWITCH_CLIP_SLUG_REGEX.test(segments[0])) {
            return {
                kind: "twitch-clip",
                slug: segments[0],
                url: safeUrl,
                hostname,
            };
        }

        if (segments[1] === "clip" && segments[2] && TWITCH_CLIP_SLUG_REGEX.test(segments[2])) {
            return {
                kind: "twitch-clip",
                slug: segments[2],
                url: safeUrl,
                hostname,
            };
        }

        if (segments[0] === "videos" && segments[1] && TWITCH_VIDEO_ID_REGEX.test(segments[1])) {
            return {
                kind: "twitch-video",
                videoId: segments[1],
                url: safeUrl,
                hostname,
            };
        }
    }

    return {
        kind: "external",
        url: safeUrl,
        hostname,
    };
}

const URL_IN_TEXT_REGEX = /https?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCT_REGEX = /[.,!?;:'"\]]$/;

function trimMatchedUrl(raw: string): string {
    let url = raw;
    while (url.length > 0) {
        if (TRAILING_PUNCT_REGEX.test(url)) {
            url = url.slice(0, -1);
            continue;
        }
        if (url.endsWith(")")) {
            const openParens = (url.match(/\(/g) ?? []).length;
            const closeParens = (url.match(/\)/g) ?? []).length;
            if (closeParens > openParens) {
                url = url.slice(0, -1);
                continue;
            }
        }
        break;
    }
    return url;
}

/**
 * Extracts all unique valid http(s) links from freeform post text in appearance order.
 */
export function extractPostLinksFromText(text: string): ParsedPostLink[] {
    if (!text) return [];
    const matches = text.match(URL_IN_TEXT_REGEX);
    if (!matches || matches.length === 0) return [];

    const results: ParsedPostLink[] = [];
    const seen = new Set<string>();

    for (const rawMatch of matches) {
        const candidate = trimMatchedUrl(rawMatch);
        const parsed = parsePostLink(candidate);
        if (!parsed) continue;
        if (parsed.hostname !== "localhost" && !parsed.hostname.includes(".")) continue;
        if (seen.has(parsed.url)) continue;
        seen.add(parsed.url);
        results.push(parsed);
    }

    return results;
}

/**
 * Extracts the best auto-embeddable http(s) link from freeform post text.
 * Prioritizes rich media embeds (YouTube, Twitch) over generic external URLs
 * and skips any URLs explicitly dismissed by the user.
 */
export function extractPostLinkFromText(
    text: string,
    dismissedUrls?: ReadonlySet<string>,
): ParsedPostLink | null {
    const links = extractPostLinksFromText(text);
    let firstExternal: ParsedPostLink | null = null;

    for (const parsed of links) {
        if (dismissedUrls?.has(parsed.url)) continue;

        if (parsed.kind !== "external") {
            return parsed;
        }
        if (!firstExternal) {
            firstExternal = parsed;
        }
    }

    return firstExternal;
}
