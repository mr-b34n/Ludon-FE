import type { LibraryGame, ProfileStatus, ProfileTab } from "../types";

const COVER_GRADIENTS = [
    "from-sky-950 via-blue-950 to-slate-950",
    "from-indigo-950 via-violet-950 to-slate-950",
    "from-emerald-950 via-teal-950 to-slate-950",
    "from-rose-950 via-red-950 to-slate-950",
    "from-cyan-950 via-sky-950 to-slate-950",
    "from-amber-950 via-orange-950 to-slate-950",
] as const;

export function getProfileCoverGradient(seed?: string | null): string {
    const normalized = (seed || "ludon").trim().toLowerCase();
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
        hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
    }
    return COVER_GRADIENTS[hash % COVER_GRADIENTS.length];
}

export function getStatusDotClass(status?: ProfileStatus | string | null): string {
    switch (status) {
        case "online":
            return "bg-success-500";
        case "in-game":
            return "bg-primary";
        default:
            return "bg-text-faint";
    }
}

export function getDisplayNameError(rawName: string): "empty" | "too_short" | "too_long" | "invalid_chars" | null {
    const trimmed = rawName.trim();
    if (!trimmed) return "empty";
    if (trimmed.length < 3) return "too_short";
    if (trimmed.length > 30) return "too_long";
    if (!/^[\p{L}\p{N} ._-]+$/u.test(trimmed)) return "invalid_chars";
    return null;
}

export interface ProfileQuickStat {
    id: ProfileTab;
    labelKey: string;
    defaultLabel: string;
    value: number;
}

export function buildProfileStats(counts: {
    postsCount: number;
    friendsCount: number;
    gamesCount: number;
    communitiesCount: number;
}): ProfileQuickStat[] {
    return [
        {
            id: "posts",
            labelKey: "profile.tabs.posts",
            defaultLabel: "Bài viết",
            value: Math.max(0, counts.postsCount),
        },
        {
            id: "friends",
            labelKey: "profile.friendsWidgetTitle",
            defaultLabel: "Bạn bè",
            value: Math.max(0, counts.friendsCount),
        },
        {
            id: "games",
            labelKey: "profile.tabs.library",
            defaultLabel: "Thư viện",
            value: Math.max(0, counts.gamesCount),
        },
        {
            id: "communities",
            labelKey: "profile.tabs.communities",
            defaultLabel: "Cộng đồng",
            value: Math.max(0, counts.communitiesCount),
        },
    ];
}

export type LibraryFilterMode = "all" | "mastered" | "playing";
export type LibrarySortMode = "hours" | "completion" | "name";

export function isMasteredLibraryGame(game: Pick<LibraryGame, "completion" | "rank">): boolean {
    return (game.completion ?? 0) === 100 || (game.rank || "").toLowerCase().includes("master");
}

export function getLibrarySummaryStats(games: readonly LibraryGame[]): {
    totalGames: number;
    totalHours: number;
    masteredCount: number;
    spotlightGame: LibraryGame | null;
} {
    if (games.length === 0) {
        return { totalGames: 0, totalHours: 0, masteredCount: 0, spotlightGame: null };
    }

    let totalHours = 0;
    let masteredCount = 0;
    let spotlightGame = games.find((g) => g.isFeatured) ?? null;

    for (const game of games) {
        totalHours += Math.max(0, Math.round(game.hours ?? 0));
        if (isMasteredLibraryGame(game)) {
            masteredCount += 1;
        }
        if (!games.some((g) => g.isFeatured)) {
            if (
                !spotlightGame ||
                (game.hours ?? 0) > (spotlightGame.hours ?? 0) ||
                ((game.hours ?? 0) === (spotlightGame.hours ?? 0) &&
                    (game.completion ?? -1) > (spotlightGame.completion ?? -1))
            ) {
                spotlightGame = game;
            }
        }
    }

    return {
        totalGames: games.length,
        totalHours,
        masteredCount,
        spotlightGame,
    };
}

export function filterAndSortProfileLibraryGames(
    games: readonly LibraryGame[],
    options: {
        query?: string;
        filter?: LibraryFilterMode;
        sort?: LibrarySortMode;
        excludeId?: string | number;
    } = {}
): LibraryGame[] {
    const normalizedQuery = (options.query || "").trim().toLowerCase();
    const filter = options.filter || "all";
    const sort = options.sort || "hours";

    const filtered = games.filter((game) => {
        if (options.excludeId !== undefined && game.id === options.excludeId) {
            return false;
        }
        if (normalizedQuery) {
            const haystack = `${game.name} ${game.rank || ""}`.toLowerCase();
            if (!haystack.includes(normalizedQuery)) return false;
        }
        if (filter === "mastered" && !isMasteredLibraryGame(game)) return false;
        if (filter === "playing" && isMasteredLibraryGame(game)) return false;
        return true;
    });

    return [...filtered].sort((a, b) => {
        if (sort === "name") {
            return a.name.localeCompare(b.name);
        }
        if (sort === "completion") {
            const diff = (b.completion ?? -1) - (a.completion ?? -1);
            if (diff !== 0) return diff;
        }
        const hoursDiff = (b.hours ?? 0) - (a.hours ?? 0);
        if (hoursDiff !== 0) return hoursDiff;
        return a.name.localeCompare(b.name);
    });
}
