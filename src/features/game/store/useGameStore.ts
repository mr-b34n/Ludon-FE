import { create } from "zustand";
import { type GameData } from "../types";
import { getGameBySlug as fallbackGetGameBySlug } from "../constants";
import { usersApi } from "@/shared/api";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { toast } from "@/shared/store/useToastStore";
import { translate } from "@/shared/hooks/useTranslate";

const FOLLOWED_KEY = "ludon_followed_games";

const normalizeSlug = (slug: string): string => slug.trim().toLowerCase();

const normalizeSlugList = (slugs: string[], max?: number): string[] => {
    const unique = Array.from(new Set(slugs.map(normalizeSlug).filter(Boolean)));
    return max ? unique.slice(0, max) : unique;
};

// Purge legacy full-catalog localStorage dump if present from older versions
if (typeof window !== "undefined") {
    try {
        window.localStorage.removeItem("ludon_games_data");
    } catch {
        // Ignore storage errors
    }
}

const loadFollowedSlugs = (): string[] => {
    if (typeof window === "undefined") return [];
    try {
        const saved = localStorage.getItem(FOLLOWED_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
                return normalizeSlugList(parsed.filter((item): item is string => typeof item === "string"));
            }
        }
    } catch {
        // Fallback
    }
    return [];
};

const saveFollowedSlugs = (slugs: string[]) => {
    if (typeof window !== "undefined") {
        try {
            localStorage.setItem(FOLLOWED_KEY, JSON.stringify(slugs));
        } catch {
            // Ignore
        }
    }
};

interface SyncChannelState {
    inFlight: boolean;
    hasTrailing: boolean;
    rollbackValue: string[] | null;
    latestToken: number;
}

const syncChannels: Record<"followedGameSlugs" | "quickAccessSlugs", SyncChannelState> = {
    followedGameSlugs: { inFlight: false, hasTrailing: false, rollbackValue: null, latestToken: 0 },
    quickAccessSlugs: { inFlight: false, hasTrailing: false, rollbackValue: null, latestToken: 0 },
};

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

function flushSettingsSync(
    field: "followedGameSlugs" | "quickAccessSlugs",
    previousSlugs: string[],
    readLatest: () => string[],
    applyRollback: (prev: string[]) => void
) {
    if (!useAuthStore.getState().user) return;

    const channel = syncChannels[field];
    channel.latestToken += 1;
    if (channel.rollbackValue === null) {
        channel.rollbackValue = previousSlugs;
    }

    if (channel.inFlight) {
        channel.hasTrailing = true;
        return;
    }

    const sendNext = () => {
        channel.inFlight = true;
        channel.hasTrailing = false;
        const payload = readLatest();
        const requestToken = channel.latestToken;

        void usersApi
            .updateSettings(
                field === "followedGameSlugs"
                    ? { followedGameSlugs: payload }
                    : { quickAccessSlugs: payload }
            )
            .then(() => {
                if (channel.hasTrailing) {
                    sendNext();
                    return;
                }
                channel.inFlight = false;
                channel.rollbackValue = null;
            })
            .catch(() => {
                if (channel.hasTrailing) {
                    sendNext();
                    return;
                }
                const rollbackSnapshot = channel.rollbackValue ?? previousSlugs;
                channel.inFlight = false;
                channel.rollbackValue = null;
                if (requestToken === channel.latestToken && arraysEqual(readLatest(), payload)) {
                    applyRollback(rollbackSnapshot);
                }
                toast.error(translate("game.myGames.settingsSyncError"));
            });
    };

    sendNext();
}

function toggleWithAliases(
    currentSlugs: string[],
    primarySlug: string,
    aliases?: readonly string[]
): { nextSlugs: string[]; existed: boolean } {
    const cleanPrimary = normalizeSlug(primarySlug);
    const matchSet = new Set([
        cleanPrimary,
        ...(aliases ? aliases.map(normalizeSlug).filter(Boolean) : []),
    ]);
    const existed = currentSlugs.some((s) => matchSet.has(normalizeSlug(s)));
    const nextSlugs = existed
        ? currentSlugs.filter((s) => !matchSet.has(normalizeSlug(s)))
        : [...currentSlugs, cleanPrimary];
    return { nextSlugs, existed };
}

interface GameStoreState {
    followedSlugs: string[];
    quickAccessSlugs: string[];

    getGameBySlug: (slug: string) => GameData;
    toggleFollowGame: (slug: string, aliases?: readonly string[]) => void;
    setFollowedSlugs: (slugs: string[]) => void;
    setQuickAccessSlugs: (slugs: string[]) => void;
    toggleQuickAccessSlug: (
        slug: string,
        aliases?: readonly string[]
    ) => { pinned: boolean; limitReached: boolean };
    isFollowing: (slug: string) => boolean;
    isQuickAccess: (slug: string) => boolean;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
    followedSlugs: loadFollowedSlugs(),
    quickAccessSlugs: [],

    getGameBySlug: (slug: string) => {
        return fallbackGetGameBySlug(slug ? normalizeSlug(slug) : "");
    },

    toggleFollowGame: (slug: string, aliases?: readonly string[]) => {
        const cleanSlug = normalizeSlug(slug);
        if (!cleanSlug) return;

        const prevSlugs = get().followedSlugs;
        const { nextSlugs } = toggleWithAliases(prevSlugs, cleanSlug, aliases);

        saveFollowedSlugs(nextSlugs);
        set({ followedSlugs: nextSlugs });

        flushSettingsSync(
            "followedGameSlugs",
            prevSlugs,
            () => get().followedSlugs,
            (rollback) => {
                saveFollowedSlugs(rollback);
                set({ followedSlugs: rollback });
            }
        );
    },

    setFollowedSlugs: (slugs: string[]) => {
        const normalized = normalizeSlugList(slugs);
        saveFollowedSlugs(normalized);
        set({ followedSlugs: normalized });
    },

    setQuickAccessSlugs: (slugs: string[]) => {
        const normalized = normalizeSlugList(slugs, 4);
        set({ quickAccessSlugs: normalized });
    },

    toggleQuickAccessSlug: (slug: string, aliases?: readonly string[]) => {
        const cleanSlug = normalizeSlug(slug);
        if (!cleanSlug) return { pinned: false, limitReached: false };

        const prevSlugs = get().quickAccessSlugs;
        const { nextSlugs, existed } = toggleWithAliases(prevSlugs, cleanSlug, aliases);

        if (!existed && prevSlugs.length >= 4) {
            return { pinned: false, limitReached: true };
        }

        set({ quickAccessSlugs: nextSlugs });

        flushSettingsSync(
            "quickAccessSlugs",
            prevSlugs,
            () => get().quickAccessSlugs,
            (rollback) => {
                set({ quickAccessSlugs: rollback });
            }
        );

        return { pinned: !existed, limitReached: false };
    },

    isFollowing: (slug: string) => {
        const cleanSlug = normalizeSlug(slug);
        return get().followedSlugs.some((s) => normalizeSlug(s) === cleanSlug);
    },

    isQuickAccess: (slug: string) => {
        const cleanSlug = normalizeSlug(slug);
        return get().quickAccessSlugs.some((s) => normalizeSlug(s) === cleanSlug);
    },
}));

if (typeof window !== "undefined") {
    const handleAuthCleared = () => {
        syncChannels.followedGameSlugs.inFlight = false;
        syncChannels.followedGameSlugs.hasTrailing = false;
        syncChannels.followedGameSlugs.rollbackValue = null;
        syncChannels.followedGameSlugs.latestToken += 1;

        syncChannels.quickAccessSlugs.inFlight = false;
        syncChannels.quickAccessSlugs.hasTrailing = false;
        syncChannels.quickAccessSlugs.rollbackValue = null;
        syncChannels.quickAccessSlugs.latestToken += 1;

        try {
            localStorage.removeItem(FOLLOWED_KEY);
        } catch {
            // Ignore storage errors
        }

        useGameStore.setState({ followedSlugs: [], quickAccessSlugs: [] });
    };

    window.addEventListener("ludon:auth-cleared", handleAuthCleared);
}
