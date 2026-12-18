import type { SteamCallbackErrorReason } from "@/shared/api/types/auth.types";

const STEAM_REDIRECT_PATH_REGEX =
    /^\/(settings|profile(\/(me|@?[a-zA-Z0-9_.-]+))?)(\?[a-zA-Z0-9_=&-]+)?$/;

const STEAM_LINK_DISABLED_PATTERN = /\blink_disabled\b|steam\b.*\blink(?:ing)?\b.*\bdisabled\b/i;

export type SteamLinkInitErrorKind = "disabled" | "rate_limited" | "failed";

const STEAM_CALLBACK_QUERY_KEYS = ["steam", "steamId", "reason"] as const;

const STEAM_ERROR_TOAST_KEYS: Record<SteamCallbackErrorReason, string> = {
    missing_state: "steam.callback.errors.missingState",
    invalid_state: "steam.callback.errors.invalidState",
    verification_failed: "steam.callback.errors.verificationFailed",
    already_linked: "steam.callback.errors.alreadyLinked",
    user_already_linked: "steam.callback.errors.userAlreadyLinked",
    link_disabled: "steam.callback.errors.linkDisabled",
    callback_failed: "steam.callback.errors.callbackFailed",
};

export type ParsedSteamCallback =
    | { status: "linked"; steamId?: string }
    | { status: "error"; reason?: string };

export interface SteamCallbackToastDescriptor {
    type: "success" | "error";
    key: string;
}

/** Parses Steam OpenID callback query params from a URL search string. */
export function parseSteamCallbackParams(search: string): ParsedSteamCallback | null {
    const params = new URLSearchParams(search);
    const status = params.get("steam");

    if (status === "linked") {
        const steamId = params.get("steamId") || undefined;
        return steamId ? { status: "linked", steamId } : { status: "linked" };
    }

    if (status === "error") {
        const reason = params.get("reason") || undefined;
        return reason ? { status: "error", reason } : { status: "error" };
    }

    return null;
}

/** Strips Steam callback parameters while preserving unrelated query parameters. */
export function stripSteamCallbackParams(search: string): string {
    const params = new URLSearchParams(search);
    for (const key of STEAM_CALLBACK_QUERY_KEYS) {
        params.delete(key);
    }
    const serialized = params.toString();
    return serialized ? `?${serialized}` : "";
}

/** Maps a parsed Steam callback result to a toast severity and i18n key. */
export function getSteamCallbackToastDescriptor(
    parsed: ParsedSteamCallback
): SteamCallbackToastDescriptor {
    if (parsed.status === "linked") {
        return {
            type: "success",
            key: "steam.callback.linked",
        };
    }

    const reasonKey =
        parsed.reason && Object.hasOwn(STEAM_ERROR_TOAST_KEYS, parsed.reason)
            ? STEAM_ERROR_TOAST_KEYS[parsed.reason as SteamCallbackErrorReason]
            : "steam.callback.errors.unknown";

    return {
        type: "error",
        key: reasonKey,
    };
}

/** Validates and builds an allowlisted relative redirectPath matching the backend rule. */
export function buildSteamInitRedirectPath(pathname: string, tab?: string): string | undefined {
    if (!pathname) return undefined;

    const candidate = tab ? `${pathname}?tab=${tab}` : pathname;
    if (
        candidate.includes("..") ||
        candidate.includes("//") ||
        candidate.includes("\\") ||
        candidate.includes("%") ||
        candidate.includes(":") ||
        /\s/.test(candidate)
    ) {
        return undefined;
    }

    return STEAM_REDIRECT_PATH_REGEX.test(candidate) ? candidate : undefined;
}

/** Ensures a Steam link redirect target is Steam's HTTPS OpenID endpoint or a safe relative path. */
export function isSafeSteamRedirectUrl(url: string): boolean {
    if (!url || typeof url !== "string" || /\s/.test(url) || url.includes("\\")) {
        return false;
    }

    if (url.startsWith("/")) {
        return !url.startsWith("//");
    }

    try {
        const parsed = new URL(url);
        return (
            parsed.protocol === "https:" &&
            parsed.hostname === "steamcommunity.com" &&
            !parsed.username &&
            !parsed.password
        );
    } catch {
        return false;
    }
}

/** Classifies errors from POST /auth/steam/link/init into disabled, rate-limited, or generic failure. */
export function classifySteamLinkInitError(error: unknown): SteamLinkInitErrorKind {
    if (!error || typeof error !== "object") {
        return "failed";
    }

    const candidate = error as {
        status?: unknown;
        code?: unknown;
        reason?: unknown;
        message?: unknown;
        data?: { code?: unknown; reason?: unknown; message?: unknown };
    };

    if (candidate.status === 503) {
        return "disabled";
    }

    const codeOrReason = [
        candidate.code,
        candidate.reason,
        candidate.data?.code,
        candidate.data?.reason,
    ]
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim().toLowerCase());

    if (codeOrReason.some((v) => v === "link_disabled" || STEAM_LINK_DISABLED_PATTERN.test(v))) {
        return "disabled";
    }

    const messages = [candidate.message, candidate.data?.message]
        .filter((v): v is string => typeof v === "string")
        .join(" ");

    if (STEAM_LINK_DISABLED_PATTERN.test(messages)) {
        return "disabled";
    }

    if (candidate.status === 429) {
        return "rate_limited";
    }

    return "failed";
}

/** Converts Steam playtime minutes into a rounded 1-decimal hours string. */
export function formatSteamPlaytimeHours(minutes: number): string {
    if (!Number.isFinite(minutes) || minutes <= 0) {
        return "0";
    }
    const rounded = Math.round((minutes / 60) * 10) / 10;
    return String(rounded);
}

const STEAM_COMMUNITY_ICON_PATH_REGEX =
    /\/(?:steamcommunity\/public|community_assets)\/images\/apps\/(\d+)\/([a-zA-Z0-9_-]+)\.(?:jpg|jpeg|png|webp)(?:$|\?)/i;

function extractSteamIconHash(appid: number, imgIconUrl?: string | null): string | null {
    const trimmed = imgIconUrl?.trim();
    if (!trimmed) {
        return null;
    }
    if (!/^https?:\/\//i.test(trimmed)) {
        return trimmed;
    }
    const match = trimmed.match(STEAM_COMMUNITY_ICON_PATH_REGEX);
    if (match && Number(match[1]) === appid && match[2]) {
        return match[2];
    }
    return null;
}

/** Builds ordered Steam 1:1 community icon URL candidates (new community_assets CDN first, legacy fallback). */
export function getSteamGameIconCandidates(
    appid: number,
    imgIconUrl?: string | null
): string[] {
    const trimmed = imgIconUrl?.trim();
    if (!trimmed) {
        return [];
    }

    const iconHash = extractSteamIconHash(appid, trimmed);
    if (iconHash) {
        return [
            `https://shared.akamai.steamstatic.com/community_assets/images/apps/${appid}/${iconHash}.jpg`,
            `https://shared.fastly.steamstatic.com/community_assets/images/apps/${appid}/${iconHash}.jpg`,
            `https://media.steampowered.com/steamcommunity/public/images/apps/${appid}/${iconHash}.jpg`,
        ];
    }

    return /^https?:\/\//i.test(trimmed) ? [trimmed] : [];
}

/** Builds the primary Steam 1:1 community icon URL from a full URL or icon hash. */
export function getSteamGameIconUrl(appid: number, imgIconUrl?: string | null): string | undefined {
    return getSteamGameIconCandidates(appid, imgIconUrl)[0];
}

/** Builds a Steam CDN artwork URL from a full URL, Steam icon hash, or appid header fallback. */
export function getSteamGameArtworkUrl(appid: number, imgIconUrl?: string | null): string {
    return (
        getSteamGameIconUrl(appid, imgIconUrl) ??
        `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`
    );
}

/** Returns true when URL points to a tiny/square Steam icon or 120px capsule rather than wide header art. */
export function isLowResSteamIconUrl(url?: string | null): boolean {
    const trimmed = url?.trim().toLowerCase();
    if (!trimmed) return false;
    return (
        trimmed.includes("capsule_sm_120") ||
        trimmed.includes("/steamcommunity/public/images/apps/") ||
        trimmed.includes("/community_assets/images/apps/")
    );
}

/** Builds an ordered, deduplicated list of candidate artwork URLs for a Steam library entry. */
export function buildSteamArtworkCandidates(options: {
    appid: number;
    logoUrl?: string | null;
    iconUrl?: string | null;
    imgIconUrl?: string | null;
    resolvedHeaderUrl?: string | null;
}): string[] {
    const trimmedLogo = options.logoUrl?.trim();
    const logoIsLowRes = isLowResSteamIconUrl(trimmedLogo);
    const lowResLogoCandidates = logoIsLowRes
        ? getSteamGameIconCandidates(options.appid, trimmedLogo)
        : [];

    const rawCandidates = [
        options.resolvedHeaderUrl?.trim(),
        logoIsLowRes ? undefined : trimmedLogo,
        `https://cdn.akamai.steamstatic.com/steam/apps/${options.appid}/header.jpg`,
        `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${options.appid}/header.jpg`,
        `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${options.appid}/library_hero.jpg`,
        `https://cdn.akamai.steamstatic.com/steam/apps/${options.appid}/library_hero.jpg`,
        ...lowResLogoCandidates,
        ...getSteamGameIconCandidates(options.appid, options.iconUrl),
        ...getSteamGameIconCandidates(options.appid, options.imgIconUrl),
    ];

    const unique: string[] = [];
    const seen = new Set<string>();
    for (const candidate of rawCandidates) {
        if (!candidate || seen.has(candidate)) continue;
        seen.add(candidate);
        unique.push(candidate);
    }
    return unique;
}

/** Returns the per-user localStorage key for dismissing the Profile Steam reminder banner. */
export function getDismissedSteamBannerKey(userId?: string): string {
    return `ludon_steam_banner_dismissed_${userId?.trim() || "anon"}`;
}

/** Safely checks whether the Profile Steam reminder banner was dismissed in localStorage. */
export function isSteamBannerDismissed(userId?: string): boolean {
    try {
        if (typeof localStorage === "undefined" || !localStorage) {
            return false;
        }
        return localStorage.getItem(getDismissedSteamBannerKey(userId)) === "1";
    } catch {
        return false;
    }
}

/** Safely persists or clears the Profile Steam reminder banner dismissal flag in localStorage. */
export function setSteamBannerDismissed(userId?: string, dismissed = true): void {
    try {
        if (typeof localStorage === "undefined" || !localStorage) {
            return;
        }
        const key = getDismissedSteamBannerKey(userId);
        if (dismissed) {
            localStorage.setItem(key, "1");
        } else {
            localStorage.removeItem(key);
        }
    } catch {
        // Ignore storage unavailability/quota errors
    }
}
