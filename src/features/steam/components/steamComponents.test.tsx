import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SteamStatusResponseDto } from "@/shared/api/types";
import { vi_common } from "@/shared/locales/vi/common";
import { vi_game } from "@/shared/locales/vi/game";
import { vi_profile } from "@/shared/locales/vi/profile";
import { vi_settings } from "@/shared/locales/vi/settings";
import { GamesTab } from "@/features/profile/components/tabs/GamesTab";
import { QuickAccessSettingsTab } from "@/features/settings/components/tabs/QuickAccessSettingsTab";
import { SteamConnectionCard } from "./SteamConnectionCard";
import { SteamLibraryBanner } from "./SteamLibraryBanner";

const viDict = {
    ...vi_common,
    ...vi_game,
    ...vi_profile,
    ...vi_settings,
};

function resolveVi(path: string, params?: Record<string, unknown>): string {
    const parts = path.split(".");
    let current: unknown = viDict;
    for (const part of parts) {
        if (current && typeof current === "object" && part in (current as Record<string, unknown>)) {
            current = (current as Record<string, unknown>)[part];
        } else {
            current = undefined;
            break;
        }
    }

    let text =
        typeof current === "string"
            ? current
            : typeof params?.defaultValue === "string"
              ? params.defaultValue
              : path;

    if (params) {
        for (const [key, val] of Object.entries(params)) {
            if (key !== "defaultValue") {
                text = text.replaceAll(`{{${key}}}`, String(val)).replaceAll(`{${key}}`, String(val));
            }
        }
    }

    return text;
}

const mockSteamQueryState = vi.hoisted(() => ({
    data: undefined as SteamStatusResponseDto | undefined,
    isLoading: false,
    isError: false,
    isFetching: false,
}));

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
}));

vi.mock("@/features/auth", () => ({
    useAuthStore: (selector: (s: { user: { id: string } | null }) => unknown) =>
        selector({ user: { id: "user-own-1" } }),
}));

vi.mock("@/features/steam/hooks/useSteamLinkAction", () => ({
    useSteamLinkAction: () => ({
        isLinking: false,
        startSteamLink: vi.fn(),
    }),
}));

vi.mock("@/shared/api/useQueries", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@/shared/api/useQueries")>();
    return {
        ...actual,
        useGamesQuery: () => ({
            data: [
                {
                    id: "cat-non-steam",
                    slug: "valorant-catalog",
                    name: "Valorant CatalogOnly",
                    logoUrl: "https://cdn.example.com/valorant.jpg",
                },
            ],
            isLoading: false,
        }),
        useMySteamStatusQuery: () => ({
            data: mockSteamQueryState.data,
            isLoading: mockSteamQueryState.isLoading,
            isError: mockSteamQueryState.isError,
            isFetching: mockSteamQueryState.isFetching,
            refetch: vi.fn(),
        }),
    };
});

vi.mock("@/shared/hooks/useTranslate", () => ({
    useTranslation: () => ({
        t: resolveVi,
        language: "vi" as const,
        lang: "vi" as const,
    }),
}));

const linkedStatus: Extract<SteamStatusResponseDto, { linked: true }> = {
    linked: true,
    account: {
        steamId: "76561199309533416",
        displayName: "BeanGamer",
        avatarUrl: "https://avatars.steamstatic.com/test_full.jpg",
        profileUrl: "https://steamcommunity.com/id/beangamer/",
        linkedAt: "2026-12-15T10:00:00.000Z",
    },
    gameCount: 2,
    isPrivateOrEmpty: false,
    games: [
        {
            appid: 730,
            name: "Counter-Strike 2",
            playtimeForever: 33240,
            playtimeHours: 554,
            playtime2Weeks: 120,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg",
        },
        {
            appid: 648800,
            name: "Raft",
            playtimeForever: 600,
            playtimeHours: 10,
            playtime2Weeks: null,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/648800/header.jpg",
        },
    ],
};

describe("SteamConnectionCard", () => {
    it("renders unlinked badge, one-time permanent warning, and link CTA without unlink actions", () => {
        const html = renderToStaticMarkup(
            <SteamConnectionCard
                status={{ linked: false }}
                isLoading={false}
                isLinking={false}
                onLink={vi.fn()}
            />
        );

        expect(html).toContain(vi_settings.settings.account.steam.badgeUnlinked);
        expect(html).toContain(vi_settings.settings.account.steam.oneTimeWarning);
        expect(html).toContain(vi_settings.settings.account.steam.linkBtn);
        expect(html).not.toContain("Hủy liên kết");
        expect(html).not.toContain(vi_settings.settings.account.steam.goToLibraryBtn);
    });

    it("renders only Steam avatar and current username when linked, without linked badge, details, or Go to Library button", () => {
        const html = renderToStaticMarkup(
            <SteamConnectionCard
                status={linkedStatus}
                isLoading={false}
                isLinking={false}
                onLink={vi.fn()}
            />
        );

        expect(html).toContain('src="https://avatars.steamstatic.com/test_full.jpg"');
        expect(html).toContain("BeanGamer");
        expect(html).toContain('href="https://steamcommunity.com/id/beangamer/"');
        expect(html).toContain('rel="noopener noreferrer"');
        expect(html).not.toContain(vi_settings.settings.account.steam.badgeLinked);
        expect(html).not.toContain("76561199309533416");
        expect(html).not.toContain(vi_settings.settings.account.steam.permanentLockedHint);
        expect(html).not.toContain(vi_settings.settings.account.steam.goToLibraryBtn);
        expect(html).not.toContain("Hủy liên kết");
    });

    it("omits unsafe profileUrl links and falls back cleanly when displayName is null", () => {
        const html = renderToStaticMarkup(
            <SteamConnectionCard
                status={{
                    ...linkedStatus,
                    account: {
                        ...linkedStatus.account,
                        displayName: null,
                        profileUrl: "javascript:alert(1)",
                    },
                }}
                isLoading={false}
                isLinking={false}
                onLink={vi.fn()}
            />
        );

        expect(html).not.toContain("javascript:alert(1)");
        expect(html).toContain("76561199309533416");
        expect(html).not.toContain(">null<");
    });

    it("hides unlinked/linked status badge when initial fetch fails with isError and no cached status", () => {
        const html = renderToStaticMarkup(
            <SteamConnectionCard
                status={undefined}
                isLoading={false}
                isError={true}
                isLinking={false}
                onLink={vi.fn()}
                onRetry={vi.fn()}
            />
        );

        expect(html).toContain(vi_settings.settings.account.steam.statusLoadError);
        expect(html).toContain(vi_settings.settings.account.steam.retryBtn);
        expect(html).not.toContain(vi_settings.settings.account.steam.badgeUnlinked);
        expect(html).not.toContain(vi_settings.settings.account.steam.badgeLinked);
    });
});

describe("SteamLibraryBanner", () => {
    it("renders reminder headline, description, link Steam CTA, and dismiss button", () => {
        const html = renderToStaticMarkup(
            <SteamLibraryBanner
                isLinking={false}
                onLinkSteam={vi.fn()}
                onDismiss={vi.fn()}
                t={resolveVi}
            />
        );

        expect(html).toContain(vi_profile.profile.steam.bannerTitle);
        expect(html).toContain(vi_profile.profile.steam.bannerDesc);
        expect(html).toContain(vi_profile.profile.steam.bannerLinkBtn);
        expect(html).toContain(`aria-label="${vi_profile.profile.steam.bannerDismissAria}"`);
    });
});

describe("GamesTab direct Steam library integration", () => {
    const manualProfileGames = [
        {
            id: "lib-cs2",
            gameAppid: "730",
            name: "Old Manual CS2 Entry",
            logo: "https://cdn.example.com/cs2-old.jpg",
            hours: 100,
            lastPlayed: "Today",
            achievements: 0,
            totalAchievements: 0,
            keyStat: "100h",
            rank: "Premier",
            mvpCount: "0",
            kdRatio: "1.2",
            tagColor: "bg-primary",
        },
        {
            id: "lib-manual-1",
            name: "Black Myth: Wukong (PS5)",
            logo: "https://cdn.example.com/wukong.jpg",
            hours: 40,
            lastPlayed: "Yesterday",
            achievements: 0,
            totalAchievements: 0,
            keyStat: "40h",
            rank: "Clear",
            mvpCount: "0",
            kdRatio: "1.0",
            tagColor: "bg-primary",
        },
    ];

    it("renders single unified Gamer Passport onboarding CTA on own unlinked profile without duplicate banner", () => {
        const html = renderToStaticMarkup(
            <GamesTab
                games={[]}
                isOwnProfile={true}
                currentUserId="user-own-1"
                steamStatus={{ linked: false }}
                onLinkSteam={vi.fn()}
                onSaveGame={vi.fn()}
                t={resolveVi}
            />
        );

        expect(html).toContain(vi_profile.profile.passport.linkCtaTitle);
        expect(html).toContain(vi_profile.profile.passport.linkCtaButton);
        expect(html).not.toContain(vi_profile.profile.steam.bannerTitle);
        expect(html).not.toContain(vi_profile.profile.empty.gamesTitle);
    });

    it("renders visitor unlinked empty state without Link Steam CTA when viewing an unlinked profile", () => {
        const html = renderToStaticMarkup(
            <GamesTab
                games={[]}
                isOwnProfile={false}
                steamStatus={{ linked: false }}
                passport={{
                    userId: "user-other-1",
                    linked: false,
                    isPrivateOrEmpty: false,
                    steam: null,
                    stats: null,
                    recentlyPlayed: [],
                    topGames: [],
                    topAchievementGames: [],
                }}
                onLinkSteam={vi.fn()}
                t={resolveVi}
            />
        );

        expect(html).toContain(vi_profile.profile.passport.unlinkedVisitorTitle);
        expect(html).toContain(vi_profile.profile.passport.unlinkedVisitorDesc);
        expect(html).not.toContain(vi_profile.profile.passport.linkCtaButton);
    });

    it("renders unified Gamer Passport showcase and Steam Library together when linked", () => {
        const html = renderToStaticMarkup(
            <GamesTab
                games={[]}
                isOwnProfile={false}
                passport={{
                    userId: "user-other-1",
                    linked: true,
                    isPrivateOrEmpty: false,
                    steam: {
                        displayName: "BeanGamer",
                        avatarUrl: null,
                        profileUrl: null,
                        linkedAt: "2026-12-15T10:00:00.000Z",
                    },
                    stats: {
                        totalGames: 2,
                        totalHours: 612,
                        hours2Weeks: 14,
                        totalAchievementsUnlocked: 100,
                        totalAchievementsTracked: 150,
                        achievementCompletionPct: 67,
                        perfectGamesCount: 1,
                    },
                    recentlyPlayed: [],
                    topGames: [],
                    topAchievementGames: [],
                }}
                steamStatus={linkedStatus}
                t={resolveVi}
            />
        );

        expect(html).toContain("612h");
        expect(html).toContain(vi_profile.profile.passport.verifiedSteam);
        expect(html).toContain(vi_profile.profile.passport.libraryTitle);
        expect(html).toContain(vi_profile.profile.passport.sortMostPlayed);
        expect(html).toContain(vi_profile.profile.passport.sortAchievements);
        expect(html).toContain(vi_profile.profile.passport.sortName);
        expect(html).toContain("Counter-Strike 2");
        expect(html).toContain("Raft");
    });

    it("omits duplicate empty state when linked own Steam passport is private or empty", () => {
        const html = renderToStaticMarkup(
            <GamesTab
                games={[]}
                isOwnProfile={true}
                currentUserId="user-own-1"
                passport={{
                    userId: "user-own-1",
                    linked: true,
                    isPrivateOrEmpty: true,
                    steam: {
                        displayName: "BeanGamer",
                        avatarUrl: null,
                        profileUrl: null,
                        linkedAt: "2026-12-15T10:00:00.000Z",
                    },
                    stats: null,
                    recentlyPlayed: [],
                    topGames: [],
                    topAchievementGames: [],
                }}
                steamStatus={{
                    ...linkedStatus,
                    gameCount: 0,
                    isPrivateOrEmpty: true,
                    games: [],
                }}
                onRefreshSteam={vi.fn()}
                t={resolveVi}
            />
        );

        expect(html).toContain(vi_profile.profile.steam.privateTitle);
        expect(html).toContain(vi_profile.profile.steam.retryLoadBtn);
        expect(html).not.toContain(vi_profile.profile.empty.gamesTitle);
    });

    it("renders only Steam games in list view without non-Steam entries, Steam chip, refresh button, or edit-stat controls", () => {
        const html = renderToStaticMarkup(
            <GamesTab
                games={manualProfileGames}
                isOwnProfile={true}
                currentUserId="user-own-1"
                steamStatus={linkedStatus}
                onRefreshSteam={vi.fn()}
                onSaveGame={vi.fn()}
                onDeleteGame={vi.fn()}
                t={resolveVi}
            />
        );

        expect(html).not.toContain("Steam: BeanGamer");
        expect(html).not.toContain(vi_profile.profile.steam.refreshListBtn);
        expect(html).not.toContain(vi_profile.profile.libraryViewGrid);
        expect(html).not.toContain(vi_profile.profile.addGameBtn);
        expect(html).not.toContain("Black Myth: Wukong (PS5)");
        expect(html).not.toContain("Old Manual CS2 Entry");
        expect(html).not.toContain("Xóa khỏi thư viện");
        expect(html).toContain("aspect-[460/215]");
        expect(html).toContain("Counter-Strike 2");
        expect(html).toContain("Raft");
        expect(html).toContain("554h");
    });

    it("shows linked user's direct Steam library on public profile without owner Link, Refresh CTA, or Steam chip", () => {
        const html = renderToStaticMarkup(
            <GamesTab
                games={[]}
                isOwnProfile={false}
                steamStatus={linkedStatus}
                onLinkSteam={vi.fn()}
                onRefreshSteam={vi.fn()}
                t={resolveVi}
            />
        );

        expect(html).toContain("Counter-Strike 2");
        expect(html).toContain("Raft");
        expect(html).not.toContain("Steam: BeanGamer");
        expect(html).not.toContain(vi_profile.profile.steam.bannerTitle);
        expect(html).not.toContain(vi_profile.profile.steam.toolbarLinkBtn);
        expect(html).not.toContain(vi_profile.profile.steam.refreshListBtn);
    });

    it("renders private/empty Steam hint and retry button when linked own Steam returns empty", () => {
        const html = renderToStaticMarkup(
            <GamesTab
                games={[]}
                isOwnProfile={true}
                currentUserId="user-own-1"
                steamStatus={{
                    ...linkedStatus,
                    gameCount: 0,
                    isPrivateOrEmpty: true,
                    games: [],
                }}
                onRefreshSteam={vi.fn()}
                t={resolveVi}
            />
        );

        expect(html).toContain(vi_profile.profile.steam.privateTitle);
        expect(html).toContain(vi_profile.profile.steam.retryLoadBtn);
    });
});

describe("QuickAccessSettingsTab Steam-only library & 1:1 icon selection", () => {
    const baseProps = {
        tempSelectedSlugs: ["counter-strike-2"],
        saveQuickAccessSuccess: false,
        isSavingQuickAccess: false,
        hasUnsavedQuickAccess: false,
        onSaveQuickAccess: vi.fn(),
        onResetQuickAccess: vi.fn(),
        onMoveGame: vi.fn(),
        onToggleSelectSlug: vi.fn(),
    };

    it("renders compact pinned slots with remove button and checkbox-based Steam game list", () => {
        mockSteamQueryState.data = {
            ...linkedStatus,
            games: [
                {
                    appid: 730,
                    name: "Counter-Strike 2",
                    playtimeForever: 33240,
                    playtimeHours: 554,
                    playtime2Weeks: 120,
                    iconUrl:
                        "https://media.steampowered.com/steamcommunity/public/images/apps/730/cs2_square_icon.jpg",
                    logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg",
                },
                {
                    appid: 648800,
                    name: "Raft",
                    playtimeForever: 600,
                    playtimeHours: 10,
                    playtime2Weeks: null,
                    iconUrl:
                        "https://media.steampowered.com/steamcommunity/public/images/apps/648800/raft_square_icon.jpg",
                    logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/648800/header.jpg",
                },
            ],
        };
        mockSteamQueryState.isLoading = false;
        mockSteamQueryState.isError = false;

        const html = renderToStaticMarkup(<QuickAccessSettingsTab {...baseProps} />);

        expect(html).toContain("Counter-Strike 2");
        expect(html).toContain("Raft");
        expect(html).not.toContain("Valorant CatalogOnly");
        expect(html).toContain(
            "https://shared.akamai.steamstatic.com/community_assets/images/apps/730/cs2_square_icon.jpg"
        );
        expect(html).toContain(
            "https://shared.akamai.steamstatic.com/community_assets/images/apps/648800/raft_square_icon.jpg"
        );
        expect(html).toContain("aspect-square");
        expect(html).toContain("1/4");
        expect(html).toContain('role="checkbox"');
        expect(html).toContain('aria-checked="true"');
        expect(html).toContain('aria-checked="false"');
        expect(html).toContain(vi_settings.settings.quickAccess.removeShortcut);
        expect(html).not.toContain(vi_settings.settings.quickAccess.pinned);
        expect(html).not.toContain("header.jpg");
        expect(html).not.toContain("554 giờ chơi");
        expect(html).not.toContain("10 giờ chơi");
    });

    it("hides pinned slots section and shows Steam link CTA when user has not linked Steam", () => {
        mockSteamQueryState.data = { linked: false };
        mockSteamQueryState.isLoading = false;
        mockSteamQueryState.isError = false;

        const html = renderToStaticMarkup(
            <QuickAccessSettingsTab {...baseProps} tempSelectedSlugs={[]} />
        );

        expect(html).toContain(vi_settings.settings.quickAccess.steamUnlinkedTitle);
        expect(html).toContain(vi_settings.settings.quickAccess.linkSteamBtn);
        expect(html).not.toContain(vi_settings.settings.quickAccess.pinnedList);
    });

    it("shows private/empty hint with retry CTA when Steam library is empty", () => {
        mockSteamQueryState.data = {
            ...linkedStatus,
            gameCount: 0,
            isPrivateOrEmpty: true,
            games: [],
        };
        mockSteamQueryState.isLoading = false;
        mockSteamQueryState.isError = false;

        const html = renderToStaticMarkup(
            <QuickAccessSettingsTab {...baseProps} tempSelectedSlugs={[]} />
        );

        expect(html).toContain(vi_settings.settings.quickAccess.steamEmptyTitle);
        expect(html).toContain(vi_settings.settings.quickAccess.steamEmptyPrivateDesc);
        expect(html).toContain(vi_settings.settings.account.steam.retryBtn);
    });
});
