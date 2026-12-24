import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { mapGameDtoToGameData, mapGamePatchNoteDtoToGamePatchNote, type LibraryGameDto } from "@/shared/api/types";
import { translate } from "@/shared/hooks/useTranslate";
import { useGameStore } from "../store/useGameStore";
import type { GameData } from "../types";
import { GameCard } from "./GameCard";
import { GameCardSkeleton, GameDetailSkeleton, LibraryListSkeleton } from "./GameCardSkeleton";
import { GameHero } from "./GameHero";
import { GamePatchNotesTab } from "./GamePatchNotesTab";
import { GameSidebar } from "./GameSidebar";
import { GameTabs } from "./GameTabs";
import { LibraryGameCard } from "./LibraryGameCard";
import { LibraryGameModal } from "./LibraryGameModal";
import { MyGamesToolbar } from "./MyGamesToolbar";

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
}));

const { mockUseGamePatchNotesQuery } = vi.hoisted(() => ({
    mockUseGamePatchNotesQuery: vi.fn(() => ({
        data: undefined,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    })),
}));

vi.mock("@/shared/api/useQueries", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@/shared/api/useQueries")>();
    return {
        ...actual,
        useGamePatchNotesQuery: () => mockUseGamePatchNotesQuery(),
        useSearchGamesQuery: () => ({
            data: undefined,
            isFetching: false,
        }),
    };
});

const sampleGame: GameData = {
    slug: "counter-strike-2",
    appid: 730,
    name: "Counter-Strike 2",
    communityId: "comm-cs2",
    developer: "Valve",
    releaseDate: "2023",
    genres: ["FPS", "Tactical"],
    screenshots: [],
    headerImage: "https://cdn.example.com/730/header.jpg",
};

const sampleLibraryEntry: LibraryGameDto = {
    id: "lib-1",
    userId: "user-1",
    gameAppid: "730",
    name: "Counter-Strike 2",
    hours: 420,
    achievements: 1,
    totalAchievements: 1,
    rank: "Premier 18k",
};

describe("My Games UI Components & Store", () => {
    it("renders MyGamesToolbar with Library and Following tabs (without Discover or Add Game button)", () => {
        const withTabsHtml = renderToStaticMarkup(
            <MyGamesToolbar
                activeTab="library"
                onTabChange={vi.fn()}
            />
        );

        expect(withTabsHtml).toContain(translate("game.myGames.tabLibrary"));
        expect(withTabsHtml).toContain(translate("game.myGames.tabFollowing"));
        expect(withTabsHtml).not.toContain(translate("game.myGames.tabDiscover"));
        expect(withTabsHtml).not.toContain(translate("game.myGames.addGame"));
        expect(withTabsHtml).not.toContain("<input");
        expect(withTabsHtml).not.toContain("active:scale-95");
        expect(withTabsHtml).not.toContain("<select");

        const emptyToolbarHtml = renderToStaticMarkup(<MyGamesToolbar />);
        expect(emptyToolbarHtml).toBe("");
    });

    it("renders LibraryGameModal in Add mode with search picker only, keeping stat inputs in Edit mode", () => {
        const addHtml = renderToStaticMarkup(
            <LibraryGameModal
                isOpen={true}
                onClose={vi.fn()}
                editingEntry={null}
                catalogGames={[sampleGame]}
                existingLibraryGames={[]}
                isSubmitting={false}
                onSave={vi.fn()}
            />
        );

        expect(addHtml).toContain(translate("game.myGames.searchCatalogPlaceholder"));
        expect(addHtml).toContain("Counter-Strike 2");
        expect(addHtml).toContain(translate("common.save"));
        expect(addHtml).not.toContain(translate("game.myGames.hoursLabel"));
        expect(addHtml).not.toContain(translate("game.myGames.rankLabel"));
        expect(addHtml).not.toContain(translate("game.myGames.achievementsUnlockedLabel"));
        expect(addHtml).not.toContain(translate("game.myGames.coverUrlLabel"));

        const editHtml = renderToStaticMarkup(
            <LibraryGameModal
                isOpen={true}
                onClose={vi.fn()}
                editingEntry={sampleLibraryEntry}
                catalogGames={[sampleGame]}
                existingLibraryGames={[sampleLibraryEntry]}
                isSubmitting={false}
                onSave={vi.fn()}
            />
        );

        expect(editHtml).toContain(translate("game.myGames.hoursLabel"));
        expect(editHtml).toContain(translate("game.myGames.rankLabel"));
        expect(editHtml).toContain(translate("game.myGames.achievementsUnlockedLabel"));
        expect(editHtml).toContain(translate("game.myGames.coverUrlLabel"));
    });

    it("renders LibraryGameCard as a compact read-only list row without Pin, Follow, Edit, or Delete buttons", () => {
        const html = renderToStaticMarkup(
            <LibraryGameCard
                entry={sampleLibraryEntry}
                catalogGames={[sampleGame]}
            />
        );

        expect(html).toContain("flex items-center");
        expect(html).toContain("aspect-[460/215]");
        expect(html).toContain("Counter-Strike 2");
        expect(html).toContain("420h");
        expect(html).toContain("Premier 18k");
        expect(html).toContain("min-h-[84px]");
        expect(html).toContain("h-1");
        expect(html).toContain("1/1");
        expect(html).toContain('role="progressbar"');
        expect(html).not.toContain("blur-2xl");
        expect(html).not.toContain("border-amber-400/35");
        expect(html).not.toContain("from-amber-400/10");
        expect(html).not.toContain("(100%)");

        const noAchievementsHtml = renderToStaticMarkup(
            <LibraryGameCard
                entry={{
                    ...sampleLibraryEntry,
                    id: "lib-no-ach",
                    achievements: 0,
                    totalAchievements: 0,
                }}
                catalogGames={[sampleGame]}
            />
        );
        expect(noAchievementsHtml).not.toContain('role="progressbar"');

        const selectedHtml = renderToStaticMarkup(
            <LibraryGameCard
                entry={sampleLibraryEntry}
                catalogGames={[sampleGame]}
                isSelected={true}
            />
        );
        expect(selectedHtml).toContain('data-selected="true"');
        expect(selectedHtml).toContain("w-[3px]");
        expect(html).not.toContain(translate("game.myGames.inRotation"));
        expect(html).not.toContain(translate("game.myGames.backlogStatus"));
        expect(html).not.toContain(translate("game.hubShort"));
        expect(html).not.toContain(translate("game.visitCommunity"));
        expect(html).not.toContain(translate("common.edit"));
        expect(html).not.toContain(translate("profile.removeFromLibrary"));
        expect(html).not.toContain(translate("game.myGames.pinSidebar"));
        expect(html).not.toContain(translate("game.myGames.unpinSidebar"));
        expect(html).not.toContain(translate("game.followGame"));

        const syncedHtml = renderToStaticMarkup(
            <LibraryGameCard
                entry={{
                    ...sampleLibraryEntry,
                    id: "lib-wuwa",
                    gameAppid: "3513350",
                    name: "Wuthering Waves",
                    logo: "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwa.jpg",
                }}
                catalogGames={[]}
            />
        );
        expect(syncedHtml).toContain("https://cdn.akamai.steamstatic.com/steam/apps/3513350/header.jpg");
    });

    it("renders GameCard without top-left Pin or Follow overlay buttons", () => {
        const ownedHtml = renderToStaticMarkup(
            <GameCard
                game={sampleGame}
                isInLibrary={true}
                onAddToLibrary={vi.fn()}
            />
        );

        expect(ownedHtml).toContain("Counter-Strike 2");
        expect(ownedHtml).toContain(translate("game.myGames.inLibraryShort"));
        expect(ownedHtml).not.toContain(translate("game.hubShort"));
        expect(ownedHtml).not.toContain(translate("game.myGames.pinSidebar"));
        expect(ownedHtml).not.toContain(translate("game.followGame"));

        const unownedHtml = renderToStaticMarkup(
            <GameCard
                game={sampleGame}
                isInLibrary={false}
                onAddToLibrary={vi.fn()}
            />
        );
        expect(unownedHtml).toContain(translate("game.myGames.addShort"));
    });

    it("renders GameHero with Add to Library / In My Library action button", () => {
        const addHtml = renderToStaticMarkup(
            <GameHero
                game={sampleGame}
                isFollowing={false}
                onToggleFollow={vi.fn()}
                isInLibrary={false}
                onLibraryAction={vi.fn()}
                isCommunityJoined={false}
                onCommunityAction={vi.fn()}
            />
        );
        expect(addHtml).toContain(translate("game.myGames.addToLibrary"));

        const ownedHtml = renderToStaticMarkup(
            <GameHero
                game={sampleGame}
                isFollowing={true}
                onToggleFollow={vi.fn()}
                isInLibrary={true}
                onLibraryAction={vi.fn()}
                isCommunityJoined={true}
                onCommunityAction={vi.fn()}
            />
        );
        expect(ownedHtml).toContain(translate("game.myGames.inLibrary"));
    });

    it("enforces max 4 pinned quick access slots in useGameStore.toggleQuickAccessSlug", () => {
        useGameStore.getState().setQuickAccessSlugs(["g1", "g2", "g3", "g4"]);
        expect(useGameStore.getState().quickAccessSlugs).toEqual(["g1", "g2", "g3", "g4"]);

        const limitRes = useGameStore.getState().toggleQuickAccessSlug("g5");
        expect(limitRes).toEqual({ pinned: false, limitReached: true });
        expect(useGameStore.getState().quickAccessSlugs).toHaveLength(4);

        const unpinRes = useGameStore.getState().toggleQuickAccessSlug("g2");
        expect(unpinRes).toEqual({ pinned: false, limitReached: false });
        expect(useGameStore.getState().quickAccessSlugs).toEqual(["g1", "g3", "g4"]);

        const pinRes = useGameStore.getState().toggleQuickAccessSlug("g5");
        expect(pinRes).toEqual({ pinned: true, limitReached: false });
        expect(useGameStore.getState().quickAccessSlugs).toEqual(["g1", "g3", "g4", "g5"]);

        useGameStore.getState().setQuickAccessSlugs([]);
    });

    it("cleans up numeric appid aliases when toggling canonical slugs in useGameStore", () => {
        useGameStore.getState().setFollowedSlugs(["1145350"]);
        useGameStore.getState().toggleFollowGame("hades", ["1145350"]);
        expect(useGameStore.getState().followedSlugs).toEqual([]);

        useGameStore.getState().setQuickAccessSlugs(["1145350"]);
        const res = useGameStore.getState().toggleQuickAccessSlug("hades", ["1145350"]);
        expect(res).toEqual({ pinned: false, limitReached: false });
        expect(useGameStore.getState().quickAccessSlugs).toEqual([]);
    });

    it("renders GameCard and LibraryGameCard with bg hover only and without lift/zoom animations", () => {
        const gameCardHtml = renderToStaticMarkup(
            <GameCard game={sampleGame} />
        );
        expect(gameCardHtml).toContain("hover:bg-surface-inner");
        expect(gameCardHtml).not.toContain("hover:-translate-y-0.5");
        expect(gameCardHtml).not.toContain("hover:shadow-md");
        expect(gameCardHtml).not.toContain("group-hover:scale-105");

        const libCardHtml = renderToStaticMarkup(
            <LibraryGameCard
                entry={sampleLibraryEntry}
                catalogGames={[sampleGame]}
            />
        );
        expect(libCardHtml).toContain("hover:bg-surface-inner");
        expect(libCardHtml).not.toContain("hover:-translate-y-0.5");
        expect(libCardHtml).not.toContain("hover:shadow-md");
        expect(libCardHtml).not.toContain("group-hover:scale-105");
    });

    it("renders GameTabs without count badges", () => {
        const html = renderToStaticMarkup(
            <GameTabs
                activeTab="overview"
                onTabChange={vi.fn()}
            />
        );
        expect(html).toContain(translate("game.overview"));
        expect(html).toContain(translate("game.updatesTab"));
        expect(html).toContain(translate("game.discussions"));
    });

    it("deduplicates double 'v' in patch note versions and preserves string postId", () => {
        const mapped = mapGamePatchNoteDtoToGamePatchNote({
            id: "pn-1",
            appid: 730,
            version: "v2.4.0",
            title: "Balance patch",
            type: "hotfix",
            postId: "post-uuid-1",
            createdAt: "invalid-date",
        });

        expect(mapped.version).toBe("2.4.0");
        expect(mapped.postId).toBe("post-uuid-1");
        expect(mapped.date).toBe("invalid-date");

        const html = renderToStaticMarkup(
            <GamePatchNotesTab
                game={{ ...sampleGame, patchNotes: [mapped] }}
                gameAppid={730}
            />
        );
        expect(html).toContain("v2.4.0");
        expect(html).not.toContain("vv2.4.0");
        expect(html).toContain(translate("game.viewDiscussionThread"));
    });

    it("preserves platform community info in mapGameDtoToGameData and renders GameSidebar", () => {
        const mapped = mapGameDtoToGameData({
            appid: 730,
            name: "Counter-Strike 2",
            steamAvailable: true,
            platform: {
                exists: true,
                slug: "counter-strike-2",
                communityId: "comm-cs2",
                community: {
                    id: "comm-cs2",
                    name: "CS2 Community",
                    logo: null,
                    backdrop: null,
                },
            },
        });

        expect(mapped.community?.id).toBe("comm-cs2");
        expect(mapped.community?.name).toBe("CS2 Community");

        const sidebarHtml = renderToStaticMarkup(
            <GameSidebar
                game={mapped}
                community={{
                    id: "comm-cs2",
                    name: "CS2 Community",
                    logo: "",
                    backdrop: "",
                    category: "FPS",
                    description: "",
                    members: 1200,
                    onlineNow: 10,
                    tags: [],
                    joined: true,
                }}
                isCommunityJoined={true}
                onCommunityAction={vi.fn()}
                onOpenCommunity={vi.fn()}
            />
        );
        expect(sidebarHtml).toContain("CS2 Community");
        expect(sidebarHtml).toContain(translate("game.joined"));
    });

    it("renders GameCardSkeleton and LibraryListSkeleton matching GameCard and LibraryGameCard structure", () => {
        const gameSkelHtml = renderToStaticMarkup(<GameCardSkeleton />);
        expect(gameSkelHtml).toContain("bg-surface border border-border/80");
        expect(gameSkelHtml).toContain("top-2 right-2");
        expect(gameSkelHtml).toContain("bottom-2 left-2");
        expect(gameSkelHtml).not.toContain("w-4/5");

        const libSkelHtml = renderToStaticMarkup(<LibraryListSkeleton count={1} />);
        expect(libSkelHtml).toContain("aspect-[460/215]");
        expect(libSkelHtml).not.toContain("h-7 w-16 rounded-full");
        expect(libSkelHtml).not.toContain("h-7 w-8 rounded-lg");
    });

    it("renders GamePatchNotesTab loading skeleton matching timeline article structure", () => {
        mockUseGamePatchNotesQuery.mockReturnValueOnce({
            data: undefined,
            isLoading: true,
            isError: false,
            refetch: vi.fn(),
        });

        const html = renderToStaticMarkup(
            <GamePatchNotesTab game={sampleGame} gameAppid={730} />
        );

        expect(html).toContain("border-l-2 border-border/30");
        expect(html).toContain("animation-delay:-450ms");
    });

    it("renders GameDetailSkeleton matching GameHero, GameTabs, overview, and lg:w-80 GameSidebar", () => {
        const html = renderToStaticMarkup(<GameDetailSkeleton />);
        expect(html).toContain("max-w-[1240px]");
        expect(html).toContain("aspect-[460/215]");
        expect(html).toContain("lg:w-80");
        expect(html).toContain("animation-delay:-450ms");
        expect(html).toContain("animation-delay:-900ms");
    });
});
