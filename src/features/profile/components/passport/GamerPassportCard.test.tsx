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
        {
            appid: 3167020,
            name: "Escape From Duckov",
            playtimeHours: 4,
            playtime2WeeksHours: 0,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/3167020/header.jpg",
            iconUrl: null,
            achievements: 6,
            totalAchievements: 55,
        },
        {
            appid: 570,
            name: "Dota 2",
            playtimeHours: 80,
            playtime2WeeksHours: null,
            logoUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg",
            iconUrl: null,
            achievements: null,
            totalAchievements: null,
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
    ],
};

describe("GamerPassportCard", () => {
    it("renders linked account pill, inline summary metrics, and active recently played highlights without redundant sections", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={linkedPassportWithStats}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        // Linked account box with avatar & inline summary stats
        expect(html).toContain("rounded-lg");
        expect(html).toContain('src="https://avatars.steamstatic.com/test_full.jpg"');
        expect(html).toContain('alt="BeanGamer"');
        expect(html).toContain("BeanGamer");
        expect(html).toContain("Verified Steam");
        expect(html).toContain("1,234h");
        expect(html).toContain("total");
        expect(html).toContain("18.5h");
        expect(html).toContain("last 2w");

        // Recently played highlights with > 0h in last 2 weeks
        expect(html).toContain('href="/game/730"');
        expect(html).toContain('href="/game/1091500"');
        expect(html).toContain("Counter-Strike 2");
        expect(html).toContain("12.5h / 2w");
        expect(html).toContain("Cyberpunk 2077");
        expect(html).toContain("6h / 2w");

        // Games with 0h or null playtime in last 2 weeks are excluded
        expect(html).not.toContain("Escape From Duckov");
        expect(html).not.toContain("0h / 2w");
        expect(html).not.toContain("Dota 2");

        // Redundant KPI grid, Top Steam Achievements, and inline achievement repeats removed
        expect(html).not.toContain("sm:grid-cols-4");
        expect(html).not.toContain("Top Steam Achievements");
        expect(html).not.toContain("Owned Games");
        expect(html).not.toContain("48/42");
        expect(html).not.toContain("34/57");
        expect(html).not.toContain("ELDEN RING");

        // Refresh button hidden for visitors
        expect(html).not.toContain('aria-label="Refresh Steam data"');
    });

    it("omits recent 2w summary metric when hours2Weeks is 0", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    ...linkedPassportWithStats,
                    stats: {
                        ...linkedPassportWithStats.stats!,
                        hours2Weeks: 0,
                    },
                    recentlyPlayed: [],
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("1,234h");
        expect(html).not.toContain("last 2w");
        expect(html).not.toContain("Recently Played");
    });

    it("renders Verified Steam as plain non-link pill when steam.profileUrl is null", () => {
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

    it("renders linked account pill as safe external link when steam.profileUrl is valid http(s)", () => {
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
        // No arrow icon beside Steam username (only 2 SVGs inside the link: avatar badge + none)
        const linkMatch = html.match(/<a[^>]*href="https:\/\/steamcommunity\.com\/id\/beangamer\/"[\s\S]*?<\/a>/);
        expect(linkMatch).not.toBeNull();
        expect((linkMatch?.[0].match(/<svg/g) ?? []).length).toBe(1);
    });

    it("rejects non-http(s) avatarUrl and falls back without rendering unsafe img src", () => {
        const html = renderToStaticMarkup(
            <GamerPassportCard
                passport={{
                    ...linkedPassportWithStats,
                    steam: {
                        ...linkedPassportWithStats.steam!,
                        avatarUrl: "javascript:alert(1)",
                    },
                }}
                isOwnProfile={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("BeanGamer");
        expect(html).not.toContain("javascript:alert(1)");
        expect(html).not.toContain('<img src="javascript:');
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

    it("renders private/empty notice without zero metrics when isPrivateOrEmpty is true", () => {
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
});
