import { Link } from "@tanstack/react-router";
import {
    ArrowClockwise,
    ArrowSquareOut,
    Clock,
    GameController,
    IdentificationCard,
    LockSimple,
    Pulse,
    Trophy,
} from "@phosphor-icons/react";
import type { ProfilePassportDto } from "@/shared/api/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { Spinner } from "@/shared/components/ui";
import { SteamBrandIcon } from "@/shared/components/ui/BrandIcons";
import { RecentlyPlayedStrip } from "./RecentlyPlayedStrip";

export interface GamerPassportCardProps {
    passport?: ProfilePassportDto | null;
    isLoading?: boolean;
    isError?: boolean;
    isOwnProfile: boolean;
    isLinking?: boolean;
    isRefreshing?: boolean;
    onLinkSteam?: () => void;
    onRefreshSteam?: () => void;
    t: TranslateFn;
}

function isSafeHttpUrl(url?: string | null): url is string {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
}

function clampAchievementPct(unlocked: number, total: number): number {
    if (total <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((unlocked / total) * 100)));
}

/**
 * Unified Gamer Passport showcase card displaying verified Steam stats,
 * recently played games, and top pure Steam achievements.
 */
export function GamerPassportCard({
    passport,
    isLoading = false,
    isError = false,
    isOwnProfile,
    isLinking = false,
    isRefreshing = false,
    onLinkSteam,
    onRefreshSteam,
    t,
}: GamerPassportCardProps) {
    if (isLoading) {
        return (
            <section
                aria-busy="true"
                aria-label={t("common.loading", { defaultValue: "Loading..." })}
                className="bg-surface rounded-2xl p-5 flex flex-col gap-4 animate-pulse"
            >
                <div className="flex items-center justify-between gap-2">
                    <div className="h-5 w-32 rounded-lg bg-surface-inner" />
                    <div className="h-6 w-24 rounded-full bg-surface-inner" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="h-16 rounded-xl bg-surface-inner" />
                    <div className="h-16 rounded-xl bg-surface-inner" />
                    <div className="h-16 rounded-xl bg-surface-inner" />
                    <div className="h-16 rounded-xl bg-surface-inner" />
                </div>
                <div className="h-12 rounded-xl bg-surface-inner" />
            </section>
        );
    }

    if (isError && !passport) {
        if (!isOwnProfile) return null;

        return (
            <section className="bg-surface rounded-2xl p-5 flex flex-col gap-3.5">
                <div className="flex items-center gap-2">
                    <IdentificationCard weight="duotone" className="size-4.5 text-primary shrink-0" />
                    <h2 className="text-sm font-bold text-text">
                        {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                    </h2>
                </div>
                <div className="p-3.5 rounded-xl bg-surface-inner flex items-start gap-2.5 text-xs text-text-muted leading-relaxed">
                    <LockSimple className="size-4 shrink-0 mt-0.5 text-text-faint" />
                    <span>
                        {t("profile.passport.privateNotice", {
                            defaultValue:
                                "This Steam library is private, empty, or temporarily unavailable.",
                        })}
                    </span>
                </div>
            </section>
        );
    }

    if (!passport || !passport.linked) {
        if (!isOwnProfile || !onLinkSteam) return null;

        return (
            <section className="bg-surface rounded-2xl p-5 flex flex-col gap-3.5">
                <div className="flex items-center gap-2">
                    <IdentificationCard weight="duotone" className="size-4.5 text-primary shrink-0" />
                    <h2 className="text-sm font-bold text-text">
                        {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                    </h2>
                </div>

                <div className="p-3.5 rounded-xl bg-surface-inner flex flex-col gap-2">
                    <p className="text-xs font-bold text-text">
                        {t("profile.passport.linkCtaTitle", {
                            defaultValue: "Activate your Gamer Passport",
                        })}
                    </p>
                    <p className="text-[11px] text-text-muted leading-relaxed">
                        {t("profile.passport.linkCtaDesc", {
                            defaultValue:
                                "Link your Steam account to showcase playtime, owned games, and Steam achievements.",
                        })}
                    </p>
                    <button
                        type="button"
                        onClick={onLinkSteam}
                        disabled={isLinking}
                        className="mt-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                        {isLinking ? (
                            <Spinner size={14} />
                        ) : (
                            <SteamBrandIcon className="size-3.5 shrink-0" />
                        )}
                        <span>
                            {t("profile.passport.linkCtaButton", { defaultValue: "Link Steam" })}
                        </span>
                    </button>
                </div>
            </section>
        );
    }

    const safeProfileUrl = isSafeHttpUrl(passport.steam?.profileUrl)
        ? passport.steam.profileUrl
        : null;
    const steamDisplayName = passport.steam?.displayName?.trim() || null;
    const verifiedLabel = t("profile.passport.verifiedSteam", {
        defaultValue: "Verified Steam",
    });

    const verifiedPill = safeProfileUrl ? (
        <a
            href={safeProfileUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("profile.passport.openSteamProfile", {
                defaultValue: "Open Steam profile",
            })}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-400 text-[11px] font-bold transition-colors shrink-0"
        >
            <SteamBrandIcon className="size-3 shrink-0" />
            <span>{verifiedLabel}</span>
            <ArrowSquareOut weight="bold" className="size-3 shrink-0" />
        </a>
    ) : (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-400 text-[11px] font-bold shrink-0">
            <SteamBrandIcon className="size-3 shrink-0" />
            <span>{verifiedLabel}</span>
        </span>
    );

    const header = (
        <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
            <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2">
                    <IdentificationCard
                        weight="duotone"
                        className="size-4.5 text-primary shrink-0"
                    />
                    <h2 className="text-sm font-bold text-text truncate">
                        {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                    </h2>
                </div>
                {steamDisplayName && (
                    <span className="text-[11px] text-text-muted truncate pl-6.5">
                        {steamDisplayName}
                    </span>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                {verifiedPill}
                {isOwnProfile && onRefreshSteam && (
                    <button
                        type="button"
                        onClick={onRefreshSteam}
                        disabled={isRefreshing}
                        aria-label={t("profile.passport.refreshAria", {
                            defaultValue: "Refresh Steam data",
                        })}
                        className="size-7 rounded-lg bg-surface-inner hover:bg-surface-hover disabled:opacity-60 text-text-muted hover:text-text flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                        {isRefreshing ? (
                            <Spinner size={12} />
                        ) : (
                            <ArrowClockwise weight="bold" className="size-3.5" />
                        )}
                    </button>
                )}
            </div>
        </div>
    );

    if (passport.isPrivateOrEmpty || !passport.stats) {
        return (
            <section className="bg-surface rounded-2xl p-5 flex flex-col gap-3.5">
                {header}
                <div
                    className={`p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs leading-relaxed ${
                        isOwnProfile
                            ? "bg-amber-500/[0.08] text-amber-300"
                            : "bg-surface-inner text-text-muted"
                    }`}
                >
                    <div className="flex items-start gap-2.5 min-w-0">
                        <LockSimple
                            className={`size-4 shrink-0 mt-0.5 ${
                                isOwnProfile ? "text-amber-300" : "text-text-faint"
                            }`}
                        />
                        <div className="space-y-0.5 min-w-0">
                            {isOwnProfile ? (
                                <>
                                    <p className="font-bold">
                                        {t("profile.steam.privateTitle", {
                                            defaultValue: "No public Steam games found",
                                        })}
                                    </p>
                                    <p className="text-[11px] text-amber-200/85 leading-relaxed">
                                        {t("profile.steam.privateStep2", {
                                            defaultValue:
                                                'Set "Game details" to Public in your Steam Privacy Settings, then click Retry.',
                                        })}
                                    </p>
                                </>
                            ) : (
                                <span>
                                    {t("profile.passport.privateNotice", {
                                        defaultValue:
                                            "This Steam library is private, empty, or temporarily unavailable.",
                                    })}
                                </span>
                            )}
                        </div>
                    </div>

                    {isOwnProfile && onRefreshSteam && (
                        <button
                            type="button"
                            onClick={onRefreshSteam}
                            disabled={isRefreshing}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-hover disabled:opacity-60 text-text text-xs font-semibold transition-colors cursor-pointer shrink-0 self-end sm:self-center"
                        >
                            {isRefreshing ? (
                                <Spinner size={12} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3.5" />
                            )}
                            <span>
                                {t("profile.steam.retryLoadBtn", { defaultValue: "Retry" })}
                            </span>
                        </button>
                    )}
                </div>
            </section>
        );
    }

    const { stats } = passport;
    const hasTrackedAchievements = stats.totalAchievementsTracked > 0;
    const achievementSubtitleParts: string[] = [];
    if (hasTrackedAchievements) {
        if (stats.achievementCompletionPct !== null) {
            achievementSubtitleParts.push(
                `${Math.min(100, Math.max(0, stats.achievementCompletionPct))}%`
            );
        }
        if (stats.perfectGamesCount > 0) {
            achievementSubtitleParts.push(
                t("profile.passport.perfectCount", {
                    count: stats.perfectGamesCount,
                    defaultValue: `${stats.perfectGamesCount} 100%`,
                })
            );
        }
    }

    const topAchievements = passport.topAchievementGames
        .filter(
            (game) =>
                typeof game.totalAchievements === "number" &&
                game.totalAchievements > 0 &&
                typeof game.achievements === "number"
        )
        .slice(0, 3);

    const hasRecentlyPlayed = passport.recentlyPlayed.length > 0;
    const hasTopAchievements = topAchievements.length > 0;

    return (
        <section className="bg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
            {header}

            {/* 4-column Steam KPI row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-surface-inner rounded-xl p-3 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                        <Clock className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">
                            {t("profile.passport.hoursLabel", { defaultValue: "Total Hours" })}
                        </span>
                    </div>
                    <span className="text-lg font-extrabold text-text tabular-nums leading-tight">
                        {stats.totalHours.toLocaleString()}h
                    </span>
                </div>

                <div className="bg-surface-inner rounded-xl p-3 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                        <GameController className="size-3.5 text-primary shrink-0" />
                        <span className="truncate">
                            {t("profile.passport.gamesLabel", { defaultValue: "Owned Games" })}
                        </span>
                    </div>
                    <span className="text-lg font-extrabold text-text tabular-nums leading-tight">
                        {stats.totalGames.toLocaleString()}
                    </span>
                </div>

                <div className="bg-surface-inner rounded-xl p-3 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                        <Trophy className="size-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">
                            {t("profile.passport.achievementsLabel", {
                                defaultValue: "Steam Achievements",
                            })}
                        </span>
                    </div>
                    <span className="text-lg font-extrabold text-text tabular-nums leading-tight">
                        {hasTrackedAchievements
                            ? stats.totalAchievementsUnlocked.toLocaleString()
                            : "—"}
                    </span>
                    {!hasTrackedAchievements ? (
                        <span className="text-[10px] text-text-faint tabular-nums truncate">
                            {t("profile.passport.noAchievementsTracked", {
                                defaultValue: "No tracked games",
                            })}
                        </span>
                    ) : achievementSubtitleParts.length > 0 ? (
                        <span className="text-[10px] text-text-faint tabular-nums truncate">
                            {achievementSubtitleParts.join(" · ")}
                        </span>
                    ) : null}
                </div>

                <div className="bg-surface-inner rounded-xl p-3 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                        <Pulse className="size-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate">
                            {t("profile.passport.recent2wLabel", {
                                defaultValue: "Last 2 Weeks",
                            })}
                        </span>
                    </div>
                    <span className="text-lg font-extrabold text-text tabular-nums leading-tight">
                        {stats.hours2Weeks}h
                    </span>
                </div>
            </div>

            {(hasRecentlyPlayed || hasTopAchievements) && (
                <div
                    className={`grid grid-cols-1 gap-4 ${
                        hasRecentlyPlayed && hasTopAchievements ? "md:grid-cols-2" : ""
                    }`}
                >
                    {hasRecentlyPlayed && (
                        <RecentlyPlayedStrip games={passport.recentlyPlayed} t={t} />
                    )}

                    {/* Top Pure Steam Achievements */}
                    {hasTopAchievements && (
                        <div className="flex flex-col gap-2">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-text-faint">
                                {t("profile.passport.topAchievementsTitle", {
                                    defaultValue: "Top Steam Achievements",
                                })}
                            </h3>

                            <div className="flex flex-col gap-2">
                                {topAchievements.map((game) => {
                                    const unlocked = game.achievements ?? 0;
                                    const total = game.totalAchievements ?? 0;
                                    const pct = clampAchievementPct(unlocked, total);

                                    return (
                                        <Link
                                            key={game.appid}
                                            to="/game/$gameSlug"
                                            params={{ gameSlug: String(game.appid) }}
                                            className="group p-2.5 rounded-xl bg-surface-inner hover:bg-surface-hover transition-colors flex flex-col gap-1.5 min-w-0"
                                        >
                                            <div className="flex items-center justify-between gap-2 min-w-0">
                                                <span className="text-xs font-semibold text-text group-hover:text-primary transition-colors truncate">
                                                    {game.name}
                                                </span>
                                                <span className="text-[11px] font-semibold text-text-muted tabular-nums shrink-0">
                                                    {unlocked}/{total}
                                                </span>
                                            </div>
                                            <div
                                                role="progressbar"
                                                aria-valuenow={pct}
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-label={`${game.name} ${unlocked}/${total}`}
                                                className="h-1.5 w-full rounded-full bg-surface overflow-hidden"
                                            >
                                                <div
                                                    className="h-full rounded-full bg-amber-400 transition-all"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
