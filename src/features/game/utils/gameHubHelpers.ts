import type { CreateLibraryGameDto, LibraryGameDto } from "@/shared/api/types";
import type { CommunityData } from "@/features/community/types";
import type { PostData } from "@/features/post/types";
import { GAME_APPID_MAP, getGameBySlug as fallbackGetGameBySlug } from "../constants";
import type { GameData } from "../types";

export type MyGamesTabType = "library" | "following" | "discover";
export type LibraryFilterType = "all" | "playing" | "unplayed" | "completed" | "has_community";
export type LibrarySortType = "hours_desc" | "name_asc" | "completion_desc";
export type CatalogFilterType = "all" | "pinned" | "followed" | "has_community";
export type CatalogSortType = "default" | "name_asc";

export interface LibrarySummaryStats {
    totalGames: number;
    totalHours: number;
    completedCount: number;
    totalAchievementsUnlocked: number;
}

/**
 * Extracts a list of raw game objects from varying backend/mock response shapes
 * (`GameDto[]`, `{ data: GameDto[] }`, or `{ items: GameDto[] }`).
 */
export function extractGamesList(raw: unknown): Record<string, unknown>[] {
    if (Array.isArray(raw)) {
        return raw as Record<string, unknown>[];
    }
    if (raw && typeof raw === "object") {
        const obj = raw as { data?: unknown; items?: unknown };
        if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
        if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
    }
    return [];
}

export function buildLibraryGameDto(
    game: GameData,
    appidOverride?: number
): CreateLibraryGameDto {
    const appid = appidOverride ?? game.appid;
    const logo = game.headerImage || game.bannerUrl || game.logoUrl;
    return {
        name: game.name,
        hours: 0,
        ...(appid ? { gameAppid: String(appid) } : {}),
        ...(logo ? { logo } : {}),
    };
}

export function slugifyGameName(name: string): string {
    const slug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "game";
}

export function isSlugOrAliasInSet(
    set: ReadonlySet<string>,
    slug: string,
    appid?: number | string | null
): boolean {
    const cleanSlug = slug.trim().toLowerCase();
    if (cleanSlug && set.has(cleanSlug)) return true;
    if (appid !== undefined && appid !== null) {
        const cleanAppid = String(appid).trim().toLowerCase();
        if (cleanAppid && set.has(cleanAppid)) return true;
    }
    return false;
}

export function findCatalogMatchForLibraryGame(
    entry: { gameAppid?: string | null; name: string },
    catalogGames: readonly GameData[]
): GameData | undefined {
    const appidStr = entry.gameAppid ? String(entry.gameAppid).trim() : "";
    const normalizedName = entry.name.trim().toLowerCase();

    return catalogGames.find((g) => {
        if (appidStr && g.appid !== undefined && String(g.appid) === appidStr) {
            return true;
        }
        return g.name.trim().toLowerCase() === normalizedName;
    });
}

export function resolveLibraryGameSlug(
    entry: { gameAppid?: string | null; name: string; game?: { slug?: string | null } | null },
    catalogGames: readonly GameData[]
): string {
    if (entry.game?.slug) return entry.game.slug;
    const matched = findCatalogMatchForLibraryGame(entry, catalogGames);
    if (matched?.slug) return matched.slug;
    if (entry.gameAppid && String(entry.gameAppid).trim()) {
        return String(entry.gameAppid).trim();
    }
    return slugifyGameName(entry.name);
}

export function resolveLibraryGameCommunityId(
    entry: { gameAppid?: string | null; name: string; game?: { communityId?: string | null } | null },
    catalogGames: readonly GameData[]
): string | undefined {
    if (entry.game?.communityId) return entry.game.communityId;
    return findCatalogMatchForLibraryGame(entry, catalogGames)?.communityId;
}

function isNonSteamAppId(appid: string): boolean {
    const num = Number(appid);
    return appid === "999901" || (Number.isFinite(num) && num >= 900000000);
}

export interface LibraryOwnershipIndex {
    appids: Set<string>;
    names: Set<string>;
    slugs: Set<string>;
}

export function createLibraryOwnershipIndex(
    libraryGames: readonly LibraryGameDto[]
): LibraryOwnershipIndex {
    const appids = new Set<string>();
    const names = new Set<string>();
    const slugs = new Set<string>();

    for (const entry of libraryGames) {
        if (entry.gameAppid) appids.add(String(entry.gameAppid).trim());
        const nameLower = entry.name.trim().toLowerCase();
        if (nameLower) {
            names.add(nameLower);
            slugs.add(slugifyGameName(entry.name));
        }
        if (entry.game?.slug) slugs.add(entry.game.slug.trim().toLowerCase());
    }

    return { appids, names, slugs };
}

export function isGameOwnedInIndex(
    game: Pick<GameData, "appid" | "name" | "slug">,
    index: LibraryOwnershipIndex
): boolean {
    if (game.appid !== undefined && index.appids.has(String(game.appid))) {
        return true;
    }
    const nameLower = (game.name || "").trim().toLowerCase();
    if (nameLower && index.names.has(nameLower)) {
        return true;
    }
    const slugLower = (game.slug || "").trim().toLowerCase();
    return Boolean(slugLower && index.slugs.has(slugLower));
}

export function resolveLibraryGameArtwork(
    entry: Pick<LibraryGameDto, "logo" | "gameAppid" | "name"> | { logo?: string | null; gameAppid?: string | null; name?: string },
    catalogGames: readonly GameData[]
): string | undefined {
    const rawLogo = typeof entry.logo === "string" ? entry.logo.trim() : "";
    const isSmallSteamThumb = rawLogo.includes("capsule_sm_120");
    const matched = entry.name
        ? findCatalogMatchForLibraryGame({ gameAppid: entry.gameAppid, name: entry.name }, catalogGames)
        : entry.gameAppid
          ? catalogGames.find((g) => g.appid !== undefined && String(g.appid) === String(entry.gameAppid))
          : undefined;

    if (rawLogo && !isSmallSteamThumb) {
        return rawLogo;
    }

    if (matched?.headerImage || matched?.bannerUrl) {
        return matched.headerImage || matched.bannerUrl;
    }

    const appidTrimmed = entry.gameAppid ? String(entry.gameAppid).trim() : "";
    if (appidTrimmed && /^\d+$/.test(appidTrimmed) && !isNonSteamAppId(appidTrimmed)) {
        return `https://cdn.akamai.steamstatic.com/steam/apps/${appidTrimmed}/header.jpg`;
    }

    return rawLogo || undefined;
}

export function isLibraryGameOwned(
    game: Pick<GameData, "appid" | "name" | "slug">,
    libraryGames: readonly LibraryGameDto[]
): LibraryGameDto | undefined {
    const appidStr = game.appid !== undefined ? String(game.appid) : "";
    const gameNameLower = (game.name || "").trim().toLowerCase();
    const gameSlugLower = (game.slug || "").trim().toLowerCase();

    return libraryGames.find((entry) => {
        if (appidStr && entry.gameAppid && String(entry.gameAppid) === appidStr) {
            return true;
        }
        const entryNameLower = entry.name.trim().toLowerCase();
        if (gameNameLower && entryNameLower === gameNameLower) {
            return true;
        }
        return Boolean(gameSlugLower && slugifyGameName(entry.name) === gameSlugLower);
    });
}

export function isLibraryEntryCompleted(entry: Pick<LibraryGameDto, "achievements" | "totalAchievements" | "rank">): boolean {
    const total = entry.totalAchievements ?? 0;
    const unlocked = entry.achievements ?? 0;
    if (total > 0 && unlocked >= total) return true;
    const rankLower = (entry.rank || "").toLowerCase();
    return rankLower.includes("master") || rankLower.includes("100%");
}

export function getAchievementCompletionRatio(entry: Pick<LibraryGameDto, "achievements" | "totalAchievements">): number {
    const total = entry.totalAchievements ?? 0;
    const unlocked = entry.achievements ?? 0;
    if (total <= 0) return 0;
    return Math.min(1, Math.max(0, unlocked / total));
}

export function filterAndSortLibraryGames(
    items: readonly LibraryGameDto[],
    options: {
        search: string;
        filter: LibraryFilterType;
        sort: LibrarySortType;
        catalogGames: readonly GameData[];
    }
): LibraryGameDto[] {
    const q = options.search.trim().toLowerCase();

    const filtered = items.filter((item) => {
        if (q) {
            const nameMatch = item.name.toLowerCase().includes(q);
            const rankMatch = (item.rank || "").toLowerCase().includes(q);
            if (!nameMatch && !rankMatch) return false;
        }

        const hours = item.hours ?? 0;
        switch (options.filter) {
            case "playing":
                return hours > 0;
            case "unplayed":
                return hours === 0;
            case "completed":
                return isLibraryEntryCompleted(item);
            case "has_community": {
                return Boolean(resolveLibraryGameCommunityId(item, options.catalogGames));
            }
            case "all":
            default:
                return true;
        }
    });

    return [...filtered].sort((a, b) => {
        if (options.sort === "name_asc") {
            return a.name.localeCompare(b.name);
        }
        if (options.sort === "completion_desc") {
            const diff = getAchievementCompletionRatio(b) - getAchievementCompletionRatio(a);
            if (diff !== 0) return diff;
        }
        const hoursDiff = (b.hours ?? 0) - (a.hours ?? 0);
        if (hoursDiff !== 0) return hoursDiff;
        return a.name.localeCompare(b.name);
    });
}

export function computeLibrarySummary(items: readonly LibraryGameDto[]): LibrarySummaryStats {
    let totalHours = 0;
    let completedCount = 0;
    let totalAchievementsUnlocked = 0;

    for (const item of items) {
        totalHours += item.hours ?? 0;
        totalAchievementsUnlocked += item.achievements ?? 0;
        if (isLibraryEntryCompleted(item)) {
            completedCount += 1;
        }
    }

    return {
        totalGames: items.length,
        totalHours,
        completedCount,
        totalAchievementsUnlocked,
    };
}

export function filterCatalogGames(
    games: readonly GameData[],
    options: {
        search: string;
        filter: CatalogFilterType;
        sort: CatalogSortType;
        followedSlugs: readonly string[];
        quickAccessSlugs: readonly string[];
    }
): GameData[] {
    const q = options.search.trim().toLowerCase();
    const followedSet = new Set(options.followedSlugs.map((s) => s.toLowerCase()));
    const pinnedSet = new Set(options.quickAccessSlugs.map((s) => s.toLowerCase()));

    const filtered = games.filter((game) => {
        if (q) {
            const nameMatch = game.name.toLowerCase().includes(q);
            const slugMatch = game.slug.toLowerCase().includes(q);
            const genreMatch = [...(game.genres || []), ...(game.genre || [])].some((g) =>
                g.toLowerCase().includes(q)
            );
            const devMatch = (game.developer || "").toLowerCase().includes(q);
            if (!nameMatch && !slugMatch && !genreMatch && !devMatch) return false;
        }

        switch (options.filter) {
            case "pinned":
                return isSlugOrAliasInSet(pinnedSet, game.slug, game.appid);
            case "followed":
                return isSlugOrAliasInSet(followedSet, game.slug, game.appid);
            case "has_community":
                return Boolean(game.communityId);
            case "all":
            default:
                return true;
        }
    });

    if (options.sort === "name_asc") {
        return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }

    return filtered;
}

/**
 * Resolves game slugs into displayable GameData entries using
 * server catalog -> user's personal library -> slug fallback.
 */
export function resolveSlugsToGames(
    slugs: readonly string[],
    serverGames: readonly GameData[],
    libraryGames: readonly LibraryGameDto[],
    maxCount?: number
): GameData[] {
    if (slugs.length === 0) return [];

    const resolved: GameData[] = [];
    const seen = new Set<string>();

    for (const rawSlug of slugs) {
        const slugLower = rawSlug.trim().toLowerCase();
        if (!slugLower || seen.has(slugLower)) continue;

        const serverMatch = serverGames.find(
            (g) =>
                g.slug.toLowerCase() === slugLower ||
                (g.appid !== undefined && String(g.appid) === slugLower)
        );
        if (serverMatch) {
            seen.add(slugLower);
            resolved.push(serverMatch);
            if (maxCount && resolved.length >= maxCount) break;
            continue;
        }

        const libMatch = libraryGames.find(
            (entry) =>
                entry.game?.slug?.toLowerCase() === slugLower ||
                (entry.gameAppid && String(entry.gameAppid) === slugLower) ||
                slugifyGameName(entry.name) === slugLower
        );
        if (libMatch) {
            const artwork = resolveLibraryGameArtwork(libMatch, serverGames);
            const resolvedSlug = resolveLibraryGameSlug(libMatch, serverGames);
            const appidNum = libMatch.gameAppid ? Number(libMatch.gameAppid) : undefined;
            seen.add(slugLower);
            resolved.push({
                slug: resolvedSlug,
                id: libMatch.id,
                appid: appidNum && Number.isFinite(appidNum) ? appidNum : undefined,
                name: libMatch.name,
                communityId: libMatch.game?.communityId || undefined,
                logoUrl: artwork,
                headerImage: artwork,
                bannerUrl: artwork,
                screenshots: [],
            });
            if (maxCount && resolved.length >= maxCount) break;
            continue;
        }

        seen.add(slugLower);
        resolved.push(fallbackGetGameBySlug(slugLower));
        if (maxCount && resolved.length >= maxCount) break;
    }

    return resolved;
}

export function resolveLeftBarShortcutGames(
    userGameSlugs: readonly string[],
    serverGames: readonly GameData[],
    libraryGames: readonly LibraryGameDto[]
): GameData[] {
    return resolveSlugsToGames(userGameSlugs, serverGames, libraryGames, 4);
}

const MAX_PG_INT4 = 2_147_483_647;

export function isValidPositiveAppid(value: number | undefined | null): value is number {
    return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_PG_INT4;
}

export function buildGameAliases(
    cleanSlug: string,
    gameSlug?: string,
    effectiveAppid?: number
): string[] {
    const aliases = new Set<string>();
    const normClean = cleanSlug.trim().toLowerCase();
    const normGameSlug = (gameSlug || "").trim().toLowerCase();
    if (normClean) aliases.add(normClean);
    if (normGameSlug) aliases.add(normGameSlug);
    if (isValidPositiveAppid(effectiveAppid)) {
        aliases.add(String(effectiveAppid));
        for (const [aliasSlug, mappedId] of Object.entries(GAME_APPID_MAP)) {
            if (mappedId === effectiveAppid) {
                aliases.add(aliasSlug.toLowerCase());
            }
        }
    }
    return Array.from(aliases);
}

export function findMatchingCommunityForGame(
    communities: readonly CommunityData[],
    game: Pick<GameData, "communityId" | "slug" | "name">,
    cleanSlug: string
): CommunityData | null {
    const commId = game.communityId ? String(game.communityId).trim().toLowerCase() : "";
    const targetSlug = cleanSlug.trim().toLowerCase();
    const gameSlugLower = (game.slug || "").trim().toLowerCase();
    const targetName = (game.name || "").trim().toLowerCase();

    return (
        communities.find((c) => {
            const cId = String(c.id).trim().toLowerCase();
            const cSlug = (c.slug || "").trim().toLowerCase();
            const cGameSlug = (c.gameSlug || "").trim().toLowerCase();
            const cName = (c.name || "").trim().toLowerCase();

            if (commId && (cId === commId || (cSlug && cSlug === commId))) return true;
            if (cGameSlug && (cGameSlug === targetSlug || (gameSlugLower && cGameSlug === gameSlugLower))) return true;
            if (cSlug && (cSlug === targetSlug || (gameSlugLower && cSlug === gameSlugLower))) return true;
            if (targetName && cName && cName === targetName) return true;
            return false;
        }) || null
    );
}

export function filterRelatedGamePosts(
    posts: readonly PostData[],
    game: Pick<GameData, "tag" | "name" | "slug">,
    resolvedCommunityId?: string | number | null
): PostData[] {
    const communityIdLower = resolvedCommunityId ? String(resolvedCommunityId).trim().toLowerCase() : "";
    const exactTokens = new Set<string>();
    const addToken = (val?: string) => {
        const norm = (val || "").trim().toLowerCase();
        if (norm) exactTokens.add(norm);
    };
    addToken(game.tag);
    addToken(game.name);
    if (game.slug && !/^\d+$/.test(game.slug)) {
        addToken(game.slug);
        addToken(game.slug.replace(/-/g, " "));
    }

    return posts.filter((p) => {
        const postCommunity = p.communityId ? String(p.communityId).trim().toLowerCase() : "";
        if (communityIdLower && postCommunity === communityIdLower) {
            return true;
        }
        const postTag = (p.gameTag || "").trim().toLowerCase();
        if (postTag && exactTokens.has(postTag)) {
            return true;
        }
        if (Array.isArray(p.tags)) {
            return p.tags.some((t) => {
                const tagLower = String(t).trim().toLowerCase();
                return Boolean(tagLower && exactTokens.has(tagLower));
            });
        }
        return false;
    });
}
