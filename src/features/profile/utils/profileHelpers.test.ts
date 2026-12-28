import { describe, it, expect } from "vitest";
import {
    getProfileCoverGradient,
    getStatusDotClass,
    buildProfileStats,
    getDisplayNameError,
    parseInitialProfileTab,
    resolveEffectiveProfileTab,
    isMasteredLibraryGame,
    getLibrarySummaryStats,
    filterAndSortProfileLibraryGames,
    sanitizeGearRecord,
    findGearDuplicateKey,
    groupGearEntries,
    formatGearLoadoutText,
    MAX_GEAR_ITEMS,
} from "./profileHelpers";
import { GEAR_CATEGORIES } from "../constants";
import type { LibraryGame } from "../types";

describe("profileHelpers", () => {
    describe("getProfileCoverGradient", () => {
        it("returns a deterministic gradient class for the same seed", () => {
            const first = getProfileCoverGradient("PlayerOne");
            const second = getProfileCoverGradient("  playerone ");
            expect(first).toBe(second);
            expect(first).toContain("from-");
        });

        it("handles empty or nullish seed gracefully", () => {
            expect(getProfileCoverGradient("")).toBe(getProfileCoverGradient(undefined));
            expect(getProfileCoverGradient(null)).toContain("from-");
        });
    });

    describe("getStatusDotClass", () => {
        it("maps statuses to unified semantic tokens", () => {
            expect(getStatusDotClass("online")).toBe("bg-success-500");
            expect(getStatusDotClass("in-game")).toBe("bg-primary");
            expect(getStatusDotClass("offline")).toBe("bg-text-faint");
            expect(getStatusDotClass(undefined)).toBe("bg-text-faint");
        });
    });

    describe("buildProfileStats", () => {
        it("builds 4 quick stats clamped to non-negative values", () => {
            const stats = buildProfileStats({
                postsCount: 12,
                friendsCount: -3,
                gamesCount: 5,
                communitiesCount: 2,
            });
            expect(stats.map((s) => s.id)).toEqual(["posts", "friends", "games", "communities"]);
            expect(stats.map((s) => s.value)).toEqual([12, 0, 5, 2]);
        });
    });

    describe("getDisplayNameError", () => {
        it("validates display name length and allowed unicode/punctuation characters", () => {
            expect(getDisplayNameError("Pro Gamer 99")).toBeNull();
            expect(getDisplayNameError("Nguyễn An")).toBeNull();
            expect(getDisplayNameError("Kuro_VN")).toBeNull();
            expect(getDisplayNameError("   ")).toBe("empty");
            expect(getDisplayNameError("An")).toBe("too_short");
            expect(getDisplayNameError("A".repeat(31))).toBe("too_long");
            expect(getDisplayNameError("Bad@Name!")).toBe("invalid_chars");
        });
    });

    describe("library helpers", () => {
        const makeGame = (overrides: Partial<LibraryGame>): LibraryGame => ({
            id: "g1",
            name: "Elden Ring",
            logo: "",
            hours: 40,
            lastPlayed: "Today",
            achievements: 10,
            totalAchievements: 40,
            keyStat: "40h",
            rank: "Playing",
            mvpCount: "0",
            kdRatio: "1.0",
            tagColor: "bg-primary",
            ...overrides,
        });

        it("computes total hours, mastered count, and highest-hours spotlight", () => {
            const games = [
                makeGame({ id: "1", name: "Hades", hours: 28.4, completion: 100 }),
                makeGame({ id: "2", name: "Dota 2", hours: 320, completion: undefined, rank: "Immortal" }),
                makeGame({ id: "3", name: "CS2", hours: 120, completion: 50, rank: "Master" }),
            ];
            const summary = getLibrarySummaryStats(games);
            expect(summary.totalGames).toBe(3);
            expect(summary.totalHours).toBe(468);
            expect(summary.masteredCount).toBe(2);
            expect(summary.spotlightGame?.id).toBe("2");
            expect(isMasteredLibraryGame(games[1])).toBe(false);
        });

        it("filters by query/mastery and sorts consistently", () => {
            const games = [
                makeGame({ id: "1", name: "Zelda", hours: 15, completion: 30 }),
                makeGame({ id: "2", name: "Apex", hours: 90, completion: 100 }),
                makeGame({ id: "3", name: "Baldur", hours: 65, completion: 85 }),
            ];

            expect(
                filterAndSortProfileLibraryGames(games, { filter: "mastered" }).map((g) => g.id)
            ).toEqual(["2"]);

            expect(
                filterAndSortProfileLibraryGames(games, { query: "bal", sort: "name" }).map((g) => g.id)
            ).toEqual(["3"]);

            expect(
                filterAndSortProfileLibraryGames(games, { sort: "completion", excludeId: "2" }).map((g) => g.id)
            ).toEqual(["3", "1"]);
        });
    });

    describe("passport tab default and auto-fallback helpers", () => {
        it("defaults to games (Passport) and marks ?tab=passport and valid tabs as explicit", () => {
            expect(parseInitialProfileTab("")).toEqual({ tab: "games", explicit: false });
            expect(parseInitialProfileTab("?tab=invalid")).toEqual({ tab: "games", explicit: false });
            expect(parseInitialProfileTab("?tab=passport")).toEqual({ tab: "games", explicit: true });
            expect(parseInitialProfileTab("?tab=games")).toEqual({ tab: "games", explicit: true });
            expect(parseInitialProfileTab("?tab=posts")).toEqual({ tab: "posts", explicit: true });
        });

        it("auto-falls back to posts only for confirmed unlinked visitors without explicit tab selection", () => {
            const base = {
                activeTab: "games" as const,
                hasExplicitTabSelection: false,
                isOwnProfile: false,
                isPassportLoading: false,
                rawTargetUserId: "user-b",
                passport: { userId: "user-b", linked: false },
                profileBadgesEnabled: false,
                profileGuestbookEnabled: false,
            };

            expect(resolveEffectiveProfileTab(base)).toBe("posts");
            expect(resolveEffectiveProfileTab({ ...base, hasExplicitTabSelection: true })).toBe("games");
            expect(resolveEffectiveProfileTab({ ...base, isOwnProfile: true })).toBe("games");
            expect(resolveEffectiveProfileTab({ ...base, isPassportLoading: true })).toBe("games");
            expect(
                resolveEffectiveProfileTab({
                    ...base,
                    passport: { userId: "user-a", linked: false },
                })
            ).toBe("games");
            expect(
                resolveEffectiveProfileTab({
                    ...base,
                    passport: { userId: "user-b", linked: true },
                })
            ).toBe("games");
            expect(
                resolveEffectiveProfileTab({
                    ...base,
                    activeTab: "communities",
                })
            ).toBe("posts");
            expect(
                resolveEffectiveProfileTab({
                    ...base,
                    passport: null,
                    isPassportError: true,
                })
            ).toBe("posts");
        });
    });

    describe("battlestation gear helpers", () => {
        it("sanitizes empty values, trims keys/values, deduplicates case-insensitively, and enforces max 20 items", () => {
            const raw: Record<string, string> = {
                "  CPU  ": "  Ryzen 7 7800X3D ",
                cpu: "Duplicate ignored",
                EmptyVal: "   ",
                "   ": "Missing key",
            };
            for (let i = 1; i <= 25; i++) {
                raw[`Custom_${i}`] = `Item ${i}`;
            }

            const cleaned = sanitizeGearRecord(raw);
            expect(cleaned.CPU).toBe("Ryzen 7 7800X3D");
            expect(cleaned.cpu).toBeUndefined();
            expect(cleaned.EmptyVal).toBeUndefined();
            expect(Object.keys(cleaned)).toHaveLength(MAX_GEAR_ITEMS);
        });

        it("detects case-insensitive duplicate keys", () => {
            const gear = { Mouse: "Logitech G Pro X Superlight 2", "DPI / Sens": "800 DPI" };
            expect(findGearDuplicateKey(gear, " mouse ")).toBe("Mouse");
            expect(findGearDuplicateKey(gear, "Keyboard")).toBeNull();
        });

        it("groups presets and arbitrary custom keys in display order and formats copy text", () => {
            const gear = {
                "Desk Mat": "Artisan Hayate Otsu XSoft",
                GPU: "NVIDIA GeForce RTX 4080 Super Founders Edition",
                Mouse: "WLMOUSE Beast X 8K",
                Empty: "   ",
            };
            const groups = groupGearEntries(gear, GEAR_CATEGORIES);

            expect(groups.map((g) => g.id)).toEqual(["core", "peripherals", "other"]);
            expect(groups[0].entries[0].shortLabel).toBe("GPU");
            expect(groups[1].entries[0].shortLabel).toBe("Mouse");
            expect(groups[2].entries[0].key).toBe("Desk Mat");

            const formatted = formatGearLoadoutText(
                groups,
                {
                    core: "Core Rig",
                    peripherals: "Peripherals & Audio",
                    other: "Config & Custom",
                },
                "Kuro — Battlestation Loadout",
            );
            expect(formatted).toContain("[Core Rig]");
            expect(formatted).toContain("• GPU: NVIDIA GeForce RTX 4080 Super Founders Edition");
            expect(formatted).toContain("[Config & Custom]");
            expect(formatted).toContain("• Desk Mat: Artisan Hayate Otsu XSoft");
        });
    });
});
