import type { ProfilePassportDto } from "@/shared/api/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

export type GamingProvider = "steam" | "riot" | "psn" | "xbox" | "epic";

export interface LinkedProviderAccount {
    provider: GamingProvider;
    handle: string;
    avatarUrl?: string | null;
    profileUrl?: string | null;
    verified: boolean;
}

export interface PassportHighlight {
    id: string;
    provider: GamingProvider;
    gameName: string;
    gameSlug: string;
    artworkUrl?: string | null;
    headline: string;
    subline?: string | null;
}

export interface PassportSummaryMetric {
    id: string;
    value: string;
    label: string;
}

export interface UnifiedPassportGameMetric {
    kind: "achievements" | "rank" | "winrate";
    label: string;
}

export interface PassportViewModel {
    linkedAccounts: LinkedProviderAccount[];
    summaryMetrics: PassportSummaryMetric[];
    highlights: PassportHighlight[];
}

export function isSafeHttpUrl(url?: string | null): url is string {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
}

export function formatCompactHours(hours: number): string {
    return Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace(/\.0$/, "");
}

export function buildSteamPassportViewModel(
    passport: ProfilePassportDto,
    t: TranslateFn
): PassportViewModel {
    if (!passport.linked) {
        return { linkedAccounts: [], summaryMetrics: [], highlights: [] };
    }

    const linkedAccounts: LinkedProviderAccount[] = [
        {
            provider: "steam",
            handle:
                passport.steam?.displayName?.trim() ||
                t("profile.passport.verifiedSteam", { defaultValue: "Verified Steam" }),
            avatarUrl: isSafeHttpUrl(passport.steam?.avatarUrl)
                ? passport.steam.avatarUrl
                : null,
            profileUrl: isSafeHttpUrl(passport.steam?.profileUrl)
                ? passport.steam.profileUrl
                : null,
            verified: true,
        },
    ];

    if (passport.isPrivateOrEmpty || !passport.stats) {
        return { linkedAccounts, summaryMetrics: [], highlights: [] };
    }

    const summaryMetrics: PassportSummaryMetric[] = [
        {
            id: "total-hours",
            value: `${passport.stats.totalHours.toLocaleString()}h`,
            label: t("profile.passport.totalShort", { defaultValue: "total" }),
        },
    ];

    if (passport.stats.hours2Weeks > 0) {
        summaryMetrics.push({
            id: "recent-2w",
            value: `${formatCompactHours(passport.stats.hours2Weeks)}h`,
            label: t("profile.passport.last2wShort", { defaultValue: "last 2w" }),
        });
    }

    const highlights: PassportHighlight[] = passport.recentlyPlayed
        .filter(
            (game): game is typeof game & { playtime2WeeksHours: number } =>
                typeof game.playtime2WeeksHours === "number" && game.playtime2WeeksHours > 0
        )
        .slice(0, 3)
        .map((game) => {
            const hoursText = formatCompactHours(game.playtime2WeeksHours);
            return {
                id: `steam-${game.appid}`,
                provider: "steam",
                gameName: game.name,
                gameSlug: String(game.appid),
                artworkUrl: game.logoUrl,
                headline: t("profile.passport.hoursShort2w", {
                    hours: hoursText,
                    defaultValue: `${hoursText}h / 2w`,
                }),
                subline: null,
            };
        });

    return { linkedAccounts, summaryMetrics, highlights };
}
