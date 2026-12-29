import { Tag } from "@phosphor-icons/react";
import type { AppIconComponent } from "@/shared/components/ui/Icon";
import type { GearCategory, GearGroupId, LibraryGame, ProfileStatus, ProfileTab } from "../types";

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

export interface InitialProfileTabState {
    tab: ProfileTab;
    explicit: boolean;
}

const ALLOWED_PROFILE_TABS: readonly ProfileTab[] = [
    "games",
    "posts",
    "communities",
    "friends",
    "achievements",
    "bookmarks",
    "guestbook",
];

/**
 * Parses the `?tab=` query param into the initial profile tab state.
 * Defaults to `"games"` (Passport tab) when absent or invalid.
 * Supports `?tab=passport` as an alias for `"games"`.
 */
export function parseInitialProfileTab(search?: string): InitialProfileTabState {
    const rawSearch =
        search !== undefined
            ? search
            : typeof window !== "undefined"
              ? window.location.search
              : "";
    const tabParam = new URLSearchParams(rawSearch).get("tab");
    if (tabParam === "passport") {
        return { tab: "games", explicit: true };
    }
    if (tabParam && ALLOWED_PROFILE_TABS.includes(tabParam as ProfileTab)) {
        return { tab: tabParam as ProfileTab, explicit: true };
    }
    return { tab: "games", explicit: false };
}

export interface ResolveEffectiveProfileTabInput {
    activeTab: ProfileTab;
    hasExplicitTabSelection: boolean;
    isOwnProfile: boolean;
    isPassportLoading: boolean;
    isPassportError?: boolean;
    rawTargetUserId?: string;
    passport?: { userId: string; linked: boolean } | null;
    profileBadgesEnabled: boolean;
    profileGuestbookEnabled: boolean;
}

/**
 * Resolves the tab to render, automatically falling back to `"posts"` when
 * visiting another user whose matching passport confirms Steam is unlinked
 * or whose passport lookup errored without data.
 */
export function resolveEffectiveProfileTab({
    activeTab,
    hasExplicitTabSelection,
    isOwnProfile,
    isPassportLoading,
    isPassportError = false,
    rawTargetUserId,
    passport,
    profileBadgesEnabled,
    profileGuestbookEnabled,
}: ResolveEffectiveProfileTabInput): ProfileTab {
    const isVisitorConfirmedUnlinked =
        !isOwnProfile &&
        !isPassportLoading &&
        (Boolean(passport && rawTargetUserId && passport.userId === rawTargetUserId && !passport.linked) ||
            (isPassportError && !passport));

    const shouldAutoFallbackToPosts =
        isVisitorConfirmedUnlinked && !hasExplicitTabSelection && activeTab === "games";

    if (shouldAutoFallbackToPosts) {
        return "posts";
    }

    if (
        (!profileBadgesEnabled && activeTab === "achievements") ||
        (!profileGuestbookEnabled && activeTab === "guestbook") ||
        (!isOwnProfile && activeTab === "communities")
    ) {
        return isVisitorConfirmedUnlinked ? "posts" : "games";
    }

    return activeTab;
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

export const MAX_GEAR_ITEMS = 20;
export const MAX_GEAR_KEY_LENGTH = 50;
export const MAX_GEAR_VALUE_LENGTH = 200;

export const GEAR_GROUP_ORDER: readonly GearGroupId[] = ["core", "peripherals", "other"];

export interface GearDisplayEntry {
    key: string;
    shortLabel: string;
    label: string;
    value: string;
    group: GearGroupId;
    icon: AppIconComponent;
    color: string;
}

export interface GearDisplayGroup {
    id: GearGroupId;
    entries: GearDisplayEntry[];
}

/**
 * Normalizes a gear map before saving or comparing with remote data:
 * trims keys/values, drops empty items, prevents case-insensitive duplicates,
 * and caps length to match backend IsValidGear rules.
 */
export function sanitizeGearRecord(gear?: Record<string, string> | null): Record<string, string> {
    if (!gear || typeof gear !== "object") return {};

    const result: Record<string, string> = {};
    const seenLower = new Set<string>();

    for (const [rawKey, rawVal] of Object.entries(gear)) {
        if (typeof rawKey !== "string" || typeof rawVal !== "string") continue;
        const key = rawKey.trim().slice(0, MAX_GEAR_KEY_LENGTH);
        const val = rawVal.trim().slice(0, MAX_GEAR_VALUE_LENGTH);
        if (!key || !val) continue;

        const lower = key.toLowerCase();
        if (seenLower.has(lower)) continue;
        seenLower.add(lower);

        result[key] = val;
        if (Object.keys(result).length >= MAX_GEAR_ITEMS) break;
    }

    return result;
}

/**
 * Checks whether a candidate gear key already exists (case-insensitive) in a gear map.
 */
export function findGearDuplicateKey(gear: Record<string, string>, candidateKey: string): string | null {
    const normalized = candidateKey.trim().toLowerCase();
    if (!normalized) return null;
    for (const existingKey of Object.keys(gear)) {
        if (existingKey.trim().toLowerCase() === normalized) {
            return existingKey;
        }
    }
    return null;
}

/**
 * Groups non-empty gear entries into core rig, peripherals/audio, and other/custom sections
 * while preserving preset metadata when a known key is used.
 */
export function groupGearEntries(
    gear: Record<string, string>,
    categories: GearCategory[],
): GearDisplayGroup[] {
    const presetByLowerKey = new Map<string, GearCategory>();
    for (const cat of categories) {
        presetByLowerKey.set(cat.value.trim().toLowerCase(), cat);
    }

    const buckets: Record<GearGroupId, GearDisplayEntry[]> = {
        core: [],
        peripherals: [],
        other: [],
    };

    for (const [rawKey, rawVal] of Object.entries(gear)) {
        const key = rawKey.trim();
        const value = typeof rawVal === "string" ? rawVal.trim() : "";
        if (!key || !value) continue;

        const preset = presetByLowerKey.get(key.toLowerCase());
        const group: GearGroupId = preset?.group ?? "other";

        buckets[group].push({
            key,
            shortLabel: preset?.value ?? key,
            label: preset?.label ?? key,
            value,
            group,
            icon: preset?.icon ?? Tag,
            color: preset?.color ?? "text-primary",
        });
    }

    return GEAR_GROUP_ORDER
        .filter((groupId) => buckets[groupId].length > 0)
        .map((groupId) => ({
            id: groupId,
            entries: buckets[groupId],
        }));
}

/**
 * Formats grouped battlestation specs as a clean Discord-ready text block.
 */
export function formatGearLoadoutText(
    groups: GearDisplayGroup[],
    groupTitles: Record<GearGroupId, string>,
    headerTitle: string,
): string {
    if (groups.length === 0) return "";

    const sections = groups.map((group) => {
        const lines = group.entries.map((entry) => `• ${entry.shortLabel}: ${entry.value}`);
        return `[${groupTitles[group.id]}]\n${lines.join("\n")}`;
    });

    return `${headerTitle}\n\n${sections.join("\n\n")}`;
}

/**
 * Copies plain text to clipboard using navigator.clipboard with textarea fallback.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
    if (!text) return false;
    try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
        if (typeof document === "undefined") return false;
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        return ok;
    } catch {
        return false;
    }
}
