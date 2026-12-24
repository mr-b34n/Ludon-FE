import { describe, expect, it } from "vitest";
import type { LibraryGameDto, SteamOwnedGameDto } from "@/shared/api/types";
import type { GameData } from "../types";
import {
    buildGameAliases,
    buildLibraryGameArtworkCandidates,
    buildLibraryGameDto,
    computeLibrarySummary,
    createLibraryOwnershipIndex,
    extractGamesList,
    filterAndSortLibraryGames,
    filterCatalogGames,
    filterRelatedGamePosts,
    filterSyncedSteamLibraryGames,
    findMatchingCommunityForGame,
    findMatchingSelectedSlugForSteamGame,
    findSteamGameForSlug,
    isGameOwnedInIndex,
    isLibraryGameOwned,
    isNonSteamAppId,
    isSteamCatalogGame,
    isValidPositiveAppid,
    mergeSteamLibraryGames,
    resolveLeftBarShortcutGames,
    resolveLibraryGameArtwork,
    resolveLibraryGameCommunityId,
    resolveLibraryGameSlug,
    resolveSlugsToGames,
} from "./gameHubHelpers";

const sampleCatalog: GameData[] = [
    {
        slug: "counter-strike-2",
        appid: 730,
        name: "Counter-Strike 2",
        communityId: "comm-cs2",
        headerImage: "https://cdn.example.com/730/header.jpg",
        screenshots: [],
        genres: ["Action", "FPS"],
    },
    {
        slug: "elden-ring",
        appid: 1245620,
        name: "ELDEN RING",
        screenshots: [],
        genres: ["RPG"],
    },
];

const sampleLibrary: LibraryGameDto[] = [
    {
        id: "lib-1",
        userId: "user-1",
        gameAppid: "730",
        name: "Counter-Strike 2",
        hours: 420,
        achievements: 1,
        totalAchievements: 1,
        rank: "Premier 18k",
    },
    {
        id: "lib-2",
        userId: "user-1",
        gameAppid: "1245620",
        name: "ELDEN RING",
        hours: 85,
        achievements: 30,
        totalAchievements: 42,
        rank: "NG+2",
    },
    {
        id: "lib-3",
        userId: "user-1",
        name: "Indie Backlog",
        hours: 0,
        achievements: 0,
        totalAchievements: 20,
    },
];

describe("gameHubHelpers", () => {
    it("extractGamesList supports array, { data }, and { items } shapes", () => {
        expect(extractGamesList([{ name: "A" }])).toHaveLength(1);
        expect(extractGamesList({ data: [{ name: "B" }, { name: "C" }], total: 2 })).toHaveLength(2);
        expect(extractGamesList({ items: [{ name: "D" }] })).toHaveLength(1);
        expect(extractGamesList(null)).toEqual([]);
        expect(extractGamesList({})).toEqual([]);
    });

    it("resolveLibraryGameSlug resolves from catalog appid, fallback appid, or slugified name", () => {
        expect(resolveLibraryGameSlug(sampleLibrary[0], sampleCatalog)).toBe("counter-strike-2");
        expect(resolveLibraryGameSlug({ gameAppid: "1091500", name: "Cyberpunk 2077" }, sampleCatalog)).toBe("1091500");
        expect(resolveLibraryGameSlug({ name: "Hollow Knight: Silksong" }, sampleCatalog)).toBe("hollow-knight-silksong");
    });

    it("resolveLibraryGameArtwork upgrades small steam thumbnails or missing logo using catalog/Steam header", () => {
        expect(
            resolveLibraryGameArtwork(
                { gameAppid: "730", logo: "https://cdn.cloudflare.steamstatic.com/steam/apps/730/capsule_sm_120.jpg" },
                sampleCatalog
            )
        ).toBe("https://cdn.example.com/730/header.jpg");

        expect(
            resolveLibraryGameArtwork(
                { gameAppid: "1091500", logo: "" },
                sampleCatalog
            )
        ).toBe("https://cdn.akamai.steamstatic.com/steam/apps/1091500/header.jpg");

        expect(
            resolveLibraryGameArtwork(
                { logo: "https://custom.img/cover.png" },
                sampleCatalog
            )
        ).toBe("https://custom.img/cover.png");

        const syncedSteamIcon =
            "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwa.jpg";

        expect(
            resolveLibraryGameArtwork(
                { gameAppid: "3513350", logo: syncedSteamIcon },
                sampleCatalog
            )
        ).toBe("https://cdn.akamai.steamstatic.com/steam/apps/3513350/header.jpg");

        expect(
            buildLibraryGameArtworkCandidates(
                { gameAppid: "3513350", logo: syncedSteamIcon },
                sampleCatalog,
                "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/hash/header.jpg"
            )
        ).toEqual([
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/hash/header.jpg",
            "https://cdn.akamai.steamstatic.com/steam/apps/3513350/header.jpg",
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/3513350/header.jpg",
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/library_hero.jpg",
            "https://cdn.akamai.steamstatic.com/steam/apps/3513350/library_hero.jpg",
            "https://shared.akamai.steamstatic.com/community_assets/images/apps/3513350/wuwa.jpg",
            "https://shared.fastly.steamstatic.com/community_assets/images/apps/3513350/wuwa.jpg",
            syncedSteamIcon,
        ]);
    });

    it("isLibraryGameOwned matches by appid or case-insensitive name", () => {
        expect(isLibraryGameOwned({ appid: 730, name: "CS2", slug: "cs2" }, sampleLibrary)?.id).toBe("lib-1");
        expect(isLibraryGameOwned({ name: "indie backlog", slug: "indie-backlog" }, sampleLibrary)?.id).toBe("lib-3");
        expect(isLibraryGameOwned({ appid: 999999, name: "Unknown", slug: "unknown" }, sampleLibrary)).toBeUndefined();
    });

    it("filterAndSortLibraryGames filters by search, status, community and sorts properly", () => {
        expect(
            filterAndSortLibraryGames(sampleLibrary, {
                search: "premier",
                filter: "all",
                sort: "hours_desc",
                catalogGames: sampleCatalog,
            }).map((g) => g.id)
        ).toEqual(["lib-1"]);

        expect(
            filterAndSortLibraryGames(sampleLibrary, {
                search: "",
                filter: "unplayed",
                sort: "hours_desc",
                catalogGames: sampleCatalog,
            }).map((g) => g.id)
        ).toEqual(["lib-3"]);

        expect(
            filterAndSortLibraryGames(sampleLibrary, {
                search: "",
                filter: "completed",
                sort: "hours_desc",
                catalogGames: sampleCatalog,
            }).map((g) => g.id)
        ).toEqual(["lib-1"]);

        expect(
            filterAndSortLibraryGames(sampleLibrary, {
                search: "",
                filter: "has_community",
                sort: "hours_desc",
                catalogGames: sampleCatalog,
            }).map((g) => g.id)
        ).toEqual(["lib-1"]);

        expect(
            filterAndSortLibraryGames(sampleLibrary, {
                search: "",
                filter: "all",
                sort: "name_asc",
                catalogGames: sampleCatalog,
            }).map((g) => g.id)
        ).toEqual(["lib-1", "lib-2", "lib-3"]);
    });

    it("computeLibrarySummary aggregates total games, hours, completed count, and achievements", () => {
        expect(computeLibrarySummary(sampleLibrary)).toEqual({
            totalGames: 3,
            totalHours: 505,
            completedCount: 1,
            totalAchievementsUnlocked: 31,
        });
    });

    it("filterCatalogGames filters by search, pinned, followed, and community", () => {
        expect(
            filterCatalogGames(sampleCatalog, {
                search: "elden",
                filter: "all",
                sort: "default",
                followedSlugs: [],
                quickAccessSlugs: [],
            }).map((g) => g.slug)
        ).toEqual(["elden-ring"]);

        expect(
            filterCatalogGames(sampleCatalog, {
                search: "",
                filter: "pinned",
                sort: "default",
                followedSlugs: [],
                quickAccessSlugs: ["counter-strike-2"],
            }).map((g) => g.slug)
        ).toEqual(["counter-strike-2"]);

        expect(
            filterCatalogGames(sampleCatalog, {
                search: "",
                filter: "has_community",
                sort: "name_asc",
                followedSlugs: [],
                quickAccessSlugs: [],
            }).map((g) => g.slug)
        ).toEqual(["counter-strike-2"]);
    });

    it("prefers backend game relation for slug and communityId even when catalog is empty", () => {
        const entryWithRelation: LibraryGameDto = {
            id: "lib-rel-1",
            userId: "user-1",
            gameAppid: "1091500",
            name: "Cyberpunk 2077",
            game: {
                appid: 1091500,
                slug: "cyberpunk-2077",
                communityId: "comm-cp77",
            },
        };

        expect(resolveLibraryGameSlug(entryWithRelation, [])).toBe("cyberpunk-2077");
        expect(resolveLibraryGameCommunityId(entryWithRelation, [])).toBe("comm-cp77");
    });

    it("resolveLeftBarShortcutGames resolves from server catalog, library entries, or slug fallback (max 4)", () => {
        const resolved = resolveLeftBarShortcutGames(
            ["730", "1245620", "indie-backlog", "hades-ii", "extra-5"],
            sampleCatalog,
            sampleLibrary
        );

        expect(resolved.map((g) => g.slug)).toEqual([
            "counter-strike-2",
            "elden-ring",
            "indie-backlog",
            "hades-ii",
        ]);
        expect(resolved[2].name).toBe("Indie Backlog");
        expect(resolved[3].name).toBe("Hades Ii");
    });

    it("buildLibraryGameDto extracts appid, name, and best artwork cleanly", () => {
        expect(buildLibraryGameDto(sampleCatalog[0])).toEqual({
            name: "Counter-Strike 2",
            hours: 0,
            gameAppid: "730",
            logo: "https://cdn.example.com/730/header.jpg",
        });

        expect(buildLibraryGameDto({ slug: "custom", name: "Custom Indie", screenshots: [] }, 999)).toEqual({
            name: "Custom Indie",
            hours: 0,
            gameAppid: "999",
        });
    });

    it("createLibraryOwnershipIndex & isGameOwnedInIndex match appid, name, or slug in O(1)", () => {
        const index = createLibraryOwnershipIndex(sampleLibrary);
        expect(isGameOwnedInIndex(sampleCatalog[0], index)).toBe(true);
        expect(isGameOwnedInIndex({ slug: "indie-backlog", name: "Indie Backlog", appid: undefined }, index)).toBe(true);
        expect(isGameOwnedInIndex({ slug: "hollow-knight", name: "Hollow Knight", appid: 367520 }, index)).toBe(false);
    });

    it("resolveSlugsToGames resolves unlimited followed games using catalog + library without capping at 4", () => {
        const resolved = resolveSlugsToGames(
            ["730", "1245620", "indie-backlog", "hades-ii", "valorant"],
            sampleCatalog,
            sampleLibrary
        );
        expect(resolved).toHaveLength(5);
        expect(resolved[1].name).toBe("ELDEN RING");
        expect(resolved[2].name).toBe("Indie Backlog");
    });

    it("resolveLibraryGameArtwork skips Steam CDN fallback for known non-Steam appids like 999901", () => {
        expect(
            resolveLibraryGameArtwork({ gameAppid: "999901", name: "Valorant", logo: null }, [])
        ).toBeUndefined();
    });

    it("isValidPositiveAppid rejects 0, negative, floats, and INT4 overflow", () => {
        expect(isValidPositiveAppid(730)).toBe(true);
        expect(isValidPositiveAppid(0)).toBe(false);
        expect(isValidPositiveAppid(-1)).toBe(false);
        expect(isValidPositiveAppid(1.5)).toBe(false);
        expect(isValidPositiveAppid(9_999_999_999)).toBe(false);
        expect(isValidPositiveAppid(undefined)).toBe(false);
    });

    it("buildGameAliases collects slug, numeric appid, and static aliases so unfollowing never traps", () => {
        const aliases = buildGameAliases("730", "counter-strike-2", 730);
        expect(aliases).toContain("730");
        expect(aliases).toContain("counter-strike-2");
        expect(aliases).toContain("cs2");
    });

    it("findMatchingCommunityForGame matches exact id/slug/name and avoids substring collisions", () => {
        const communities = [
            { id: "c-hades2", name: "Hades II", slug: "hades-ii", logo: "", backdrop: "", category: "", description: "", members: 100, onlineNow: 5, tags: [], joined: false },
            { id: "c-hades1", name: "Hades", slug: "hades", logo: "", backdrop: "", category: "", description: "", members: 50, onlineNow: 2, tags: [], joined: false },
        ];
        const hades2 = findMatchingCommunityForGame(communities, { slug: "hades-ii", name: "Hades II" }, "hades-ii");
        expect(hades2?.id).toBe("c-hades2");

        const hades = findMatchingCommunityForGame(communities, { slug: "hades", name: "Hades" }, "hades");
        expect(hades?.id).toBe("c-hades1");

        const nonexistent = findMatchingCommunityForGame(communities, { slug: "ha", name: "Ha" }, "ha");
        expect(nonexistent).toBeNull();
    });

    it("filterRelatedGamePosts prevents empty-tag or substring leakage across games", () => {
        const posts = [
            { id: "1", author: "A", title: "P1", content: "", likes: 0, comments: 0, gameTag: "Hades II", communityId: "c-hades2", tags: [] },
            { id: "2", author: "B", title: "P2", content: "", likes: 0, comments: 0, gameTag: "Hades", communityId: "c-hades1", tags: [] },
            { id: "3", author: "C", title: "P3", content: "", likes: 0, comments: 0, gameTag: "Elden Ring", tags: [] },
        ] as never[];

        const hadesPosts = filterRelatedGamePosts(posts, { name: "Hades", tag: "Hades", slug: "hades" }, "c-hades1");
        expect(hadesPosts.map((p) => p.id)).toEqual(["2"]);

        const emptyGamePosts = filterRelatedGamePosts(posts, { name: "", tag: "", slug: "" }, undefined);
        expect(emptyGamePosts).toEqual([]);
    });

    it("resolves pinned Steam games by appid/alias/name and attaches 1:1 Steam iconUrl for LeftBar shortcuts", () => {
        const steamOwned = [
            {
                appid: 730,
                name: "Counter-Strike 2",
                playtimeForever: 1200,
                playtimeHours: 20,
                playtime2Weeks: null,
                iconUrl: "https://media.steampowered.com/steamcommunity/public/images/apps/730/cs2_icon.jpg",
                logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg",
            },
            {
                appid: 648800,
                name: "Raft",
                playtimeForever: 300,
                playtimeHours: 5,
                playtime2Weeks: null,
                iconUrl: "https://media.steampowered.com/steamcommunity/public/images/apps/648800/raft_icon.jpg",
                logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/648800/header.jpg",
            },
        ];

        expect(findSteamGameForSlug("counter-strike-2", steamOwned)?.appid).toBe(730);
        expect(findSteamGameForSlug("648800", steamOwned)?.name).toBe("Raft");
        expect(findMatchingSelectedSlugForSteamGame(steamOwned[0], ["counter-strike-2"])).toBe("counter-strike-2");

        const shortcuts = resolveLeftBarShortcutGames(
            ["counter-strike-2", "648800"],
            sampleCatalog,
            [],
            steamOwned
        );

        expect(shortcuts).toHaveLength(2);
        expect(shortcuts[0].slug).toBe("counter-strike-2");
        expect(shortcuts[0].iconUrl).toBe(
            "https://shared.akamai.steamstatic.com/community_assets/images/apps/730/cs2_icon.jpg"
        );
        expect(shortcuts[1].slug).toBe("648800");
        expect(shortcuts[1].name).toBe("Raft");
        expect(shortcuts[1].iconUrl).toBe(
            "https://shared.akamai.steamstatic.com/community_assets/images/apps/648800/raft_icon.jpg"
        );
    });

    it("filterSyncedSteamLibraryGames keeps only synced Steam appids and hides non-Steam or manual entries", () => {
        const mixedLibrary: LibraryGameDto[] = [
            { id: "1", userId: "u1", gameAppid: "730", name: "Counter-Strike 2" },
            { id: "2", userId: "u1", gameAppid: "3513350", name: "Wuthering Waves" },
            { id: "3", userId: "u1", gameAppid: "2358720", name: "Black Myth: Wukong" },
            { id: "4", userId: "u1", gameAppid: "999901", name: "Valorant" },
            { id: "5", userId: "u1", gameAppid: "900000002", name: "League of Legends" },
            { id: "6", userId: "u1", gameAppid: null, name: "Custom Game" },
        ];

        const syncedSet = new Set(["730", "3513350"]);
        expect(filterSyncedSteamLibraryGames(mixedLibrary, syncedSet).map((g) => g.id)).toEqual(["1", "2"]);
        expect(filterSyncedSteamLibraryGames(mixedLibrary, new Set())).toEqual([]);
        expect(filterSyncedSteamLibraryGames(mixedLibrary).map((g) => g.id)).toEqual(["1", "2", "3"]);

        expect(isNonSteamAppId("999901")).toBe(true);
        expect(isNonSteamAppId("900000004")).toBe(true);
        expect(isNonSteamAppId("730")).toBe(false);
    });

    it("mergeSteamLibraryGames builds library entries from Steam owned games and overlays local metadata", () => {
        const steamGames: SteamOwnedGameDto[] = [
            {
                appid: 730,
                name: "Counter-Strike 2",
                playtimeForever: 600,
                playtimeHours: 10,
                playtime2Weeks: null,
                logoUrl: "https://cdn.example.com/730/header.jpg",
            },
            {
                appid: 1245620,
                name: "ELDEN RING",
                playtimeForever: 6000,
                playtimeHours: 100,
                playtime2Weeks: null,
                logoUrl: "https://cdn.example.com/1245620/header.jpg",
            },
        ];
        const local: LibraryGameDto[] = [
            {
                id: "lib-cs2",
                userId: "user-1",
                gameAppid: "730",
                name: "Counter-Strike 2",
                hours: 420,
                achievements: 10,
                totalAchievements: 20,
                rank: "Premier 18k",
            },
            {
                id: "lib-manual",
                userId: "user-1",
                name: "Manual Game",
            },
        ];

        const merged = mergeSteamLibraryGames(steamGames, local);
        expect(merged).toHaveLength(2);

        expect(merged[0]).toMatchObject({
            id: "lib-cs2",
            gameAppid: "730",
            hours: 420,
            achievements: 10,
            totalAchievements: 20,
            rank: "Premier 18k",
            logo: "https://cdn.example.com/730/header.jpg",
        });
        expect(merged[1]).toMatchObject({
            id: "steam-1245620",
            gameAppid: "1245620",
            name: "ELDEN RING",
            hours: 100,
            logo: "https://cdn.example.com/1245620/header.jpg",
        });

        const withSteamAch = mergeSteamLibraryGames(
            [
                {
                    ...steamGames[0],
                    achievements: 15,
                    totalAchievements: 20,
                },
                {
                    ...steamGames[1],
                    achievements: 42,
                    totalAchievements: 42,
                },
            ],
            local
        );
        expect(withSteamAch[0]).toMatchObject({
            id: "lib-cs2",
            achievements: 15,
            totalAchievements: 20,
        });
        expect(withSteamAch[1]).toMatchObject({
            id: "steam-1245620",
            achievements: 42,
            totalAchievements: 42,
        });

        expect(mergeSteamLibraryGames([], local)).toEqual([]);
    });

    it("isSteamCatalogGame excludes non-Steam games for Following tab filtering", () => {
        expect(isSteamCatalogGame({ appid: 730, steamAvailable: true })).toBe(true);
        expect(isSteamCatalogGame({ appid: 3513350 })).toBe(true);
        expect(isSteamCatalogGame({ appid: 999901, steamAvailable: false })).toBe(false);
        expect(isSteamCatalogGame({ appid: 900000004 })).toBe(false);
        expect(isSteamCatalogGame({ appid: 730, steamAvailable: false })).toBe(false);
        expect(isSteamCatalogGame({ appid: undefined })).toBe(false);
    });

    it("buildLibraryGameArtworkCandidates prioritizes entry.game.metadata and library_hero.jpg before 1:1 Steam icons", () => {
        const wuwaEntry: LibraryGameDto = {
            id: "lib-wuwa",
            userId: "u1",
            gameAppid: "3513350",
            name: "Wuthering Waves",
            logo: "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwaicon.jpg",
            game: {
                appid: "3513350",
                slug: "wuthering-waves",
                metadata: {
                    headerImage: "https://www.freetogame.com/g/629/thumbnail.jpg",
                    background: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/library_hero.jpg",
                },
            },
        };
        const wuwaCandidates = buildLibraryGameArtworkCandidates(wuwaEntry, []);
        expect(wuwaCandidates[0]).toBe("https://www.freetogame.com/g/629/thumbnail.jpg");
        expect(wuwaCandidates).toContain(
            "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/library_hero.jpg"
        );
        expect(wuwaCandidates.indexOf("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/library_hero.jpg")).toBeLessThan(
            wuwaCandidates.indexOf("https://shared.akamai.steamstatic.com/community_assets/images/apps/3513350/wuwaicon.jpg")
        );

        const wuwaWithStoreLogo: LibraryGameDto = {
            ...wuwaEntry,
            logo: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/3513350/e8eba9795ee09675873ba60232a7ddcc4f222ad9/header.jpg?t=1794439536",
        };
        expect(buildLibraryGameArtworkCandidates(wuwaWithStoreLogo, [])[0]).toBe(
            "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/3513350/e8eba9795ee09675873ba60232a7ddcc4f222ad9/header.jpg?t=1794439536"
        );

        const wwmEntry: LibraryGameDto = {
            id: "lib-wwm",
            userId: "u1",
            gameAppid: "3564740",
            name: "Where Winds Meet",
            logo: "https://media.steampowered.com/steamcommunity/public/images/apps/3564740/wwmicon.jpg",
            game: {
                appid: "3564740",
                slug: "where-winds-meet",
                metadata: null,
            },
        };
        const wwmCandidates = buildLibraryGameArtworkCandidates(wwmEntry, []);
        expect(wwmCandidates.indexOf("https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3564740/library_hero.jpg")).toBeLessThan(
            wwmCandidates.indexOf("https://shared.akamai.steamstatic.com/community_assets/images/apps/3564740/wwmicon.jpg")
        );
    });
});
