import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { mapGameDtoToGameData, mapGamePatchNoteDtoToGamePatchNote, type LibraryGameDto } from "@/shared/api/types";
import { translate } from "@/shared/hooks/useTranslate";
import { useGameStore } from "../store/useGameStore";
import type { GameData } from "../types";
import { GameCard } from "./GameCard";
import { GameCardSkeleton, GameDetailSkeleton, LibraryListSkeleton } from "./GameCardSkeleton";
import { GameHero } from "./GameHero";
import { GameOverviewTab } from "./GameOverviewTab";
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
    it("renders MyGamesToolbar with Discover, Library, and Following tabs (without Add Game button)", () => {
        const withTabsHtml = renderToStaticMarkup(
            <MyGamesToolbar
                activeTab="discover"
                onTabChange={vi.fn()}
            />
        );

        expect(withTabsHtml).toContain(translate("game.myGames.tabDiscover"));
        expect(withTabsHtml).toContain(translate("game.myGames.tabLibrary"));
        expect(withTabsHtml).toContain(translate("game.myGames.tabFollowing"));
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

    it("renders GameHero with icon-only bell toggle and single community card (Open Hub when joined, no accidental leave)", () => {
        const gameWithSteam: GameData = {
            ...sampleGame,
            steamAvailable: true,
            steamUrl: "https://store.steampowered.com/app/730/",
        };
        const sampleCommunity = {
            id: "comm-cs2",
            name: "CS2 Community",
            logo: "",
            backdrop: "",
            category: "FPS",
            description: "",
            members: 1200,
            onlineNow: 10,
            tags: [],
            joined: false,
        };
        const offHtml = renderToStaticMarkup(
            <GameHero
                game={gameWithSteam}
                isFollowing={false}
                onToggleFollow={vi.fn()}
                community={sampleCommunity}
                isCommunityJoined={false}
                onCommunityAction={vi.fn()}
                onOpenCommunity={vi.fn()}
            />
        );
        expect(offHtml).not.toContain(translate("game.myGames.addToLibrary"));
        expect(offHtml).not.toContain(translate("game.myGames.inLibrary"));
        expect(offHtml).not.toContain(translate("game.steamStore"));
        expect(offHtml).not.toContain(translate("game.exploreCommunity"));
        expect(offHtml).not.toContain(translate("game.followGame"));
        expect(offHtml).not.toContain(translate("game.following"));
        expect(offHtml).toContain("CS2 Community");
        expect(offHtml).toContain(translate("game.joinCommunity"));
        expect(offHtml).toContain('aria-pressed="false"');
        expect(offHtml).toContain(`aria-label="${translate("game.receiveNotifications")}"`);

        const onHtml = renderToStaticMarkup(
            <GameHero
                game={gameWithSteam}
                isFollowing={true}
                onToggleFollow={vi.fn()}
                community={{ ...sampleCommunity, joined: true }}
                isCommunityJoined={true}
                onCommunityAction={vi.fn()}
                onOpenCommunity={vi.fn()}
            />
        );
        expect(onHtml).not.toContain(translate("game.myGames.inLibrary"));
        expect(onHtml).not.toContain(translate("game.steamStore"));
        expect(onHtml).not.toContain(translate("game.joinedCommunity"));
        expect(onHtml).not.toContain(translate("game.leaveCommunityHint"));
        expect(onHtml).toContain(translate("game.openHub"));
        expect(onHtml).toContain('aria-pressed="true"');
        expect(onHtml).toContain(`aria-label="${translate("game.notificationsOn")}"`);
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

    it("deduplicates double 'v' in patch note versions, formats valid dates consistently, and preserves string postId", () => {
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

        const dated = mapGamePatchNoteDtoToGamePatchNote({
            id: "pn-2",
            appid: 367520,
            version: "v1.5.12620",
            title: "Patch Version 1.5.12620 Now Live",
            summary:
                "Patch NotesAdded Traditional Chinese translationFixed low audio volume.Fixed alignment.Fixed notches.Fixed hitbox.Fixed journal.",
            type: "patch",
            createdAt: "2026-03-27T04:25:36.000Z",
        });
        expect(dated.date).toBe("Mar 27, 2026");

        const html = renderToStaticMarkup(
            <GamePatchNotesTab
                game={{ ...sampleGame, patchNotes: [mapped, dated] }}
                gameAppid={730}
            />
        );
        expect(html).toContain("v2.4.0");
        expect(html).not.toContain("vv2.4.0");
        expect(html).toContain(translate("game.viewDiscussionThread"));
        expect(html).toContain('data-patch-list="true"');
        expect(html).toContain('data-patch-read-more="true"');
        expect(html).toContain("Added Traditional Chinese translation");
        expect(html).toContain(translate("game.readMore"));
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
                game={{
                    ...mapped,
                    steamAvailable: true,
                    steamUrl: "https://store.steampowered.com/app/730/",
                }}
            />
        );
        expect(sidebarHtml).not.toContain("CS2 Community");
        expect(sidebarHtml).toContain(translate("game.steamStore"));
        expect(sidebarHtml).toContain("https://store.steampowered.com/app/730/");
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

    it("renders GameHero with separated Metascore and Steam Reviews, original bell button, and no redundant PAID label", () => {
        const html = renderToStaticMarkup(
            <GameHero
                game={{
                    ...sampleGame,
                    isFree: false,
                    metacriticScore: 87,
                    recommendationsCount: 516573,
                }}
                isFollowing={false}
                onToggleFollow={vi.fn()}
            />
        );

        expect(html).toContain(translate("game.metascore"));
        expect(html).toContain(translate("game.metascoreGenerallyFavorable"));
        expect(html).toContain(translate("game.steamReviewsShort"));
        expect(html).toContain("516,573");
        expect(html).not.toContain(`>${translate("game.paidBadge")}<`);
        expect(html).toContain("p-1.5 rounded-lg");
        expect(html).toContain("drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]");
        expect(html).toContain("cursor-default select-none");
    });

    it("renders GameSidebar with aligned icon slots and monochrome platform icons", () => {
        const html = renderToStaticMarkup(
            <GameSidebar
                game={{
                    ...sampleGame,
                    publisher: "Valve",
                    isFree: false,
                    platforms: ["windows", "mac", "linux"],
                }}
            />
        );

        expect(html).toContain("lg:sticky lg:top-20 lg:self-start");
        expect(html.match(/w-3\.5 inline-flex justify-center shrink-0/g)).toHaveLength(4);
        expect(html).not.toContain(translate("game.paidFull"));
        expect(html).not.toContain("#00adef");
        expect(html).not.toContain("#fcc624");
    });

    it("renders GameOverviewTab with scoped section headings, upright shortDescription, and no stray quote mark", () => {
        const html = renderToStaticMarkup(
            <GameOverviewTab
                game={{
                    ...sampleGame,
                    shortDescription: "Forge your own path.",
                    aboutTheGame: "<h2>Expands with free content</h2><p>Details here.</p>",
                }}
            />
        );

        expect(html).toContain('data-game-section-heading="true"');
        expect(html).toContain("Forge your own path.");
        expect(html).not.toContain("mb-4 italic");
        expect(html).not.toContain("font-serif text-text-muted/30");

        const gameWithShots: GameData = {
            ...sampleGame,
            screenshots: ["https://cdn.example.com/1.jpg", "https://cdn.example.com/2.jpg"],
        };
        const withGalleryHtml = renderToStaticMarkup(<GameOverviewTab game={gameWithShots} />);
        expect(withGalleryHtml).toContain(translate("game.screenshotsGameplayTitle"));

        const hiddenGalleryHtml = renderToStaticMarkup(
            <GameOverviewTab game={gameWithShots} hideGallery={true} />
        );
        expect(hiddenGalleryHtml).not.toContain(translate("game.screenshotsGameplayTitle"));

        const hiddenShortDescHtml = renderToStaticMarkup(
            <GameOverviewTab
                game={{
                    ...gameWithShots,
                    shortDescription: "Forge your own path.",
                    aboutTheGame: "<h2>Expands with free content</h2><p>Details here.</p>",
                }}
                hideShortDescription={true}
            />
        );
        expect(hiddenShortDescHtml).not.toContain("Forge your own path.");
        expect(hiddenShortDescHtml).toContain(translate("game.fullOverviewTitle"));
        expect(hiddenShortDescHtml).not.toContain(translate("game.aboutTitle"));
        expect(hiddenShortDescHtml).toContain('id="game-about-details"');

        const afterAboutHtml = renderToStaticMarkup(
            <GameOverviewTab
                game={gameWithShots}
                hideGallery={true}
                afterAboutSlot={<div data-testid="custom-after-about">Custom Gallery</div>}
            />
        );
        expect(afterAboutHtml).toContain('data-testid="custom-after-about"');
        expect(afterAboutHtml.indexOf('data-testid="custom-after-about"')).toBeGreaterThan(
            afterAboutHtml.indexOf('id="game-about-details"')
        );
    });
});
