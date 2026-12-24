import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import type { ProfilePassportDto } from "@/shared/api/types";
import { en_profile } from "@/shared/locales/en/profile";
import { GamerPassportCard } from "./GamerPassportCard";

vi.mock("@tanstack/react-router", () => ({
    Link: ({
        to,
        params,
        children,
        className,
    }: {
        to: string;
        params?: Record<string, string>;
        children: ReactNode;
        className?: string;
    }) => {
        const href = params?.gameSlug ? to.replace("$gameSlug", params.gameSlug) : to;
        return (
            <a href={href} className={className}>
                {children}
            </a>
        );
    },
}));

function resolveEn(path: string, params?: Record<string, unknown>): string {
    const parts = path.split(".");
    let current: unknown = en_profile;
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

const linkedPassportWithStats: ProfilePassportDto = {
    userId: "11111111-1111-4111-8111-111111111111",
    linked: true,
    isPrivateOrEmpty: false,
    steam: {
        displayName: "BeanGamer",
        avatarUrl: "https://avatars.steamstatic.com/test_full.jpg",
        profileUrl: null,
        linkedAt: "2026-12-15T10:00:00.000Z",
    },
    stats: {
        totalGames: 142,
        totalHours: 1234,
        hours2Weeks: 18.5,
        totalAchievementsUnlocked: 420,
        totalAchievementsTracked: 600,
        achievementCompletionPct: 70,
        perfectGamesCount: 5,
    },
    recentlyPlayed: [
        {
            appid: 730,
            name: "Counter-Strike 2",
            playtimeHours: 554,
            playtime2WeeksHours: 12.5,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg",
            iconUrl: null,
            achievements: 1,
            totalAchievements: 1,
        },
        {
            appid: 1091500,
            name: "Cyberpunk 2077",
            playtimeHours: 95,
            playtime2WeeksHours: 6,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/header.jpg",
            iconUrl: null,
            achievements: 34,
            totalAchievements: 57,
        },
    ],
    topGames: [],
    topAchievementGames: [
        {
            appid: 1245620,
            name: "ELDEN RING",
            playtimeHours: 120,
            playtime2WeeksHours: null,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/header.jpg",
            iconUrl: null,
            achievements: 48,
            totalAchievements: 42,
        },
        {
            appid: 1091500,
            name: "Cyberpunk 2077",
            playtimeHours: 95,
            playtime2WeeksHours: 6,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/1091500/header.jpg",
            iconUrl: null,
            achievements: 30,
            totalAchievements: 60,
        },
    ],
};

describe("GamerPassportCard", () => {
    it("renders 2x2 KPI stats, clamped achievement progress bars (>100% clamped to 100%), and recently played links", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={linkedPassportWithStats}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("sm:grid-cols-4");
        expect(html).toContain("1,234");
        expect(html).toContain("142");
        expect(html).toContain("420");
        expect(html).toContain("70%");
        expect(html).toContain("5 100%");
        expect(html).toContain("18.5h");
        expect(html).toContain("BeanGamer");

        // Clamped progress bar: 48/42 must clamp to width:100%, 30/60 must be width:50%
        expect(html).toContain('href="/game/1245620"');
        expect(html).toContain("48/42");
        expect(html).toContain("width:100%");
        expect(html).not.toContain("width:114%");
        expect(html).toContain("30/60");
        expect(html).toContain("width:50%");

        // Recently played strip links and pure Steam achievement pills
        expect(html).toContain('href="/game/730"');
        expect(html).toContain('href="/game/1091500"');
        expect(html).toContain("Counter-Strike 2");
        expect(html).toContain("12.5h / 2w");
        expect(html).toContain("34/57");
        // Refresh button hidden for visitors
        expect(html).not.toContain('aria-label="Refresh Steam data"');
    });

    it("renders em-dash when no Steam achievements are tracked", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    ...linkedPassportWithStats,
                    stats: {
                        ...linkedPassportWithStats.stats!,
                        totalAchievementsUnlocked: 0,
                        totalAchievementsTracked: 0,
                        achievementCompletionPct: null,
                        perfectGamesCount: 0,
                    },
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("—");
        expect(html).not.toContain("null%");
    });

    it("renders Verified Steam as plain non-link text when steam.profileUrl is null", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    ...linkedPassportWithStats,
                    steam: {
                        ...linkedPassportWithStats.steam!,
                        profileUrl: null,
                    },
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("Verified Steam");
        expect(html).not.toContain("steamcommunity.com");
        expect(html).not.toContain('target="_blank"');
    });

    it("renders Verified Steam as safe external link when steam.profileUrl is valid http(s)", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    ...linkedPassportWithStats,
                    steam: {
                        ...linkedPassportWithStats.steam!,
                        profileUrl: "https://steamcommunity.com/id/beangamer/",
                    },
                }}
                isOwnProfile={true}
                onRefreshSteam={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain('href="https://steamcommunity.com/id/beangamer/"');
        expect(html).toContain('target="_blank"');
        expect(html).toContain('rel="noopener noreferrer"');
        expect(html).toContain('aria-label="Refresh Steam data"');
    });

    it("rejects non-http(s) profileUrl and renders plain pill instead", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    ...linkedPassportWithStats,
                    steam: {
                        ...linkedPassportWithStats.steam!,
                        profileUrl: "javascript:alert(1)",
                    },
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("Verified Steam");
        expect(html).not.toContain("javascript:alert(1)");
        expect(html).not.toContain('target="_blank"');
    });

    it("renders private/empty notice without zero KPI tiles when isPrivateOrEmpty is true", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    userId: "11111111-1111-4111-8111-111111111111",
                    linked: true,
                    isPrivateOrEmpty: true,
                    steam: {
                        displayName: "PrivateGamer",
                        avatarUrl: null,
                        profileUrl: null,
                        linkedAt: "2026-12-15T10:00:00.000Z",
                    },
                    stats: null,
                    recentlyPlayed: [],
                    topGames: [],
                    topAchievementGames: [],
                }}
                isOwnProfile={true}
                onRefreshSteam={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain("Verified Steam");
        expect(html).toContain("PrivateGamer");
        expect(html).toContain("No public Steam games found");
        expect(html).toContain("Retry");
        expect(html).not.toContain("0h");
        expect(html).not.toContain("Total Hours");
        expect(html).not.toContain("Owned Games");

        const visitorHtml = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    userId: "11111111-1111-4111-8111-111111111111",
                    linked: true,
                    isPrivateOrEmpty: true,
                    steam: {
                        displayName: "PrivateGamer",
                        avatarUrl: null,
                        profileUrl: null,
                        linkedAt: "2026-12-15T10:00:00.000Z",
                    },
                    stats: null,
                    recentlyPlayed: [],
                    topGames: [],
                    topAchievementGames: [],
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(visitorHtml).toContain("private");
        expect(visitorHtml).not.toContain("Retry");
    });

    it("renders Link Steam CTA for own unlinked profile and returns empty markup for visitor", () => {
        const ownHtml = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    userId: "11111111-1111-4111-8111-111111111111",
                    linked: false,
                    isPrivateOrEmpty: false,
                    steam: null,
                    stats: null,
                    recentlyPlayed: [],
                    topGames: [],
                    topAchievementGames: [],
                }}
                isOwnProfile={true}
                onLinkSteam={vi.fn()}
                t={resolveEn}
            />
        );

        expect(ownHtml).toContain("Link Steam");

        const visitorHtml = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    userId: "11111111-1111-4111-8111-111111111111",
                    linked: false,
                    isPrivateOrEmpty: false,
                    steam: null,
                    stats: null,
                    recentlyPlayed: [],
                    topGames: [],
                    topAchievementGames: [],
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(visitorHtml).toBe("");
    });

    it("renders loading skeleton while isLoading is true", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                isLoading={true}
                isOwnProfile={true}
                onLinkSteam={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain("animate-pulse");
        expect(html).toContain('aria-busy="true"');
        expect(html).not.toContain("Link Steam");
    });

    it("does not show Link Steam CTA on transient error when passport is missing", () => {
        const ownHtml = renderToStaticMarkup(
            <GamerPassportCard
                passport={undefined}
                isError={true}
                isOwnProfile={true}
                onLinkSteam={vi.fn()}
                t={resolveEn}
            />
        );

        expect(ownHtml).not.toContain("Link Steam");
        expect(ownHtml).toContain("Gamer Passport");
        expect(ownHtml).toContain("temporarily unavailable");

        const visitorHtml = renderToStaticMarkup(
            <GamerPassportCard
                passport={undefined}
                isError={true}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(visitorHtml).toBe("");
    });

    it("clamps KPI achievementCompletionPct text to 100%", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    ...linkedPassportWithStats,
                    stats: {
                        ...linkedPassportWithStats.stats!,
                        achievementCompletionPct: 114,
                    },
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("100%");
        expect(html).not.toContain("114%");
    });
});
