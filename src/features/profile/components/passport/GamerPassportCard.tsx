import { Link } from "@tanstack/react-router";
import { ArrowClockwise, ArrowUpRight, LockSimple } from "@phosphor-icons/react";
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
    /** Renders borderless inside a shared editorial sheet without an outer card surface. */
    embedded?: boolean;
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
 * Editorial Gamer Passport showcase presenting gaming identity, horizontal Steam statistics,
 * recently played games, and top pure Steam achievements without card clutter.
 */
export function GamerPassportCard({
    passport,
    isLoading = false,
    isError = false,
    isOwnProfile,
    isLinking = false,
    isRefreshing = false,
    embedded = false,
    onLinkSteam,
    onRefreshSteam,
    t,
}: GamerPassportCardProps) {
    const outerClass = embedded
        ? "flex flex-col gap-6"
        : "bg-surface rounded-xl p-5 sm:p-6 flex flex-col gap-6";

    if (isLoading) {
        return (
            <section
                aria-busy="true"
                aria-label={t("common.loading", { defaultValue: "Loading..." })}
                className={`${outerClass} animate-pulse`}
            >
                <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col gap-2">
                        <div className="h-5 w-36 rounded bg-surface-inner" />
                        <div className="h-3.5 w-24 rounded bg-surface-inner" />
                    </div>
                    <div className="h-4 w-24 rounded bg-surface-inner" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-4 py-5 border-y border-border-subtle">
                    {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="flex flex-col gap-2">
                            <div className="h-7 w-16 rounded bg-surface-inner" />
                            <div className="h-3.5 w-20 rounded bg-surface-inner" />
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="flex flex-col gap-3">
                        <div className="h-3.5 w-28 rounded bg-surface-inner" />
                        <div className="h-11 w-full rounded-lg bg-surface-inner" />
                        <div className="h-11 w-full rounded-lg bg-surface-inner" />
                    </div>
                    <div className="flex flex-col gap-3">
                        <div className="h-3.5 w-32 rounded bg-surface-inner" />
                        <div className="h-10 w-full rounded-lg bg-surface-inner" />
                        <div className="h-10 w-full rounded-lg bg-surface-inner" />
                    </div>
                </div>
            </section>
        );
    }

    if (isError && !passport) {
        if (!isOwnProfile) return null;

        return (
            <section className={outerClass}>
                <h2 className="text-lg font-bold tracking-tight text-text leading-snug">
                    {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                </h2>
                <div className="py-4 px-4 rounded-lg border border-border-subtle bg-surface-inner/40 flex items-start gap-2.5 text-xs text-text-muted leading-relaxed">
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
            <section className={outerClass}>
                <div className="flex flex-col gap-1.5">
                    <h2 className="text-lg font-bold tracking-tight text-text leading-snug">
                        {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                    </h2>
                    <p className="text-sm font-semibold text-text mt-2">
                        {t("profile.passport.linkCtaTitle", {
                            defaultValue: "Activate your Gamer Passport",
                        })}
                    </p>
                    <p className="text-xs text-text-muted leading-relaxed max-w-md">
                        {t("profile.passport.linkCtaDesc", {
                            defaultValue:
                                "Link your Steam account to showcase playtime, owned games, and Steam achievements.",
                        })}
                    </p>
                </div>

                <div>
                    <button
                        type="button"
                        onClick={onLinkSteam}
                        disabled={isLinking}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-60 text-primary-foreground text-xs font-semibold transition-colors cursor-pointer"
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

    const verifiedStatus = safeProfileUrl ? (
        <a
            href={safeProfileUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("profile.passport.openSteamProfile", {
                defaultValue: "Open Steam profile",
            })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-text transition-colors shrink-0"
        >
            <SteamBrandIcon className="size-3.5 shrink-0 text-text-faint" />
            <span>{verifiedLabel}</span>
            <ArrowUpRight className="size-3 shrink-0 text-text-faint" />
        </a>
    ) : (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted shrink-0">
            <SteamBrandIcon className="size-3.5 shrink-0 text-text-faint" />
            <span>{verifiedLabel}</span>
        </span>
    );

    const header = (
        <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
            <div className="flex flex-col gap-0.5 min-w-0">
                <h2 className="text-lg font-bold tracking-tight text-text leading-snug">
                    {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                </h2>
                {steamDisplayName && (
                    <span className="text-xs text-text-muted truncate">{steamDisplayName}</span>
                )}
            </div>

            <div className="flex items-center gap-2 shrink-0 pt-0.5">
                {verifiedStatus}
                {isOwnProfile && onRefreshSteam && (
                    <button
                        type="button"
                        onClick={onRefreshSteam}
                        disabled={isRefreshing}
                        aria-label={t("profile.passport.refreshAria", {
                            defaultValue: "Refresh Steam data",
                        })}
                        className="p-1.5 rounded-md text-text-faint hover:text-text hover:bg-surface-hover/70 disabled:opacity-60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                        {isRefreshing ? (
                            <Spinner size={13} />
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
            <section className={outerClass}>
                {header}
                <div className="py-4 px-4 rounded-lg border border-border-subtle bg-surface-inner/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-text-muted leading-relaxed">
                    <div className="flex items-start gap-2.5 min-w-0">
                        <LockSimple className="size-4 shrink-0 mt-0.5 text-text-faint" />
                        <div className="space-y-0.5 min-w-0">
                            {isOwnProfile ? (
                                <>
                                    <p className="font-semibold text-text">
                                        {t("profile.steam.privateTitle", {
                                            defaultValue: "No public Steam games found",
                                        })}
                                    </p>
                                    <p className="text-xs text-text-muted leading-relaxed">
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
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong hover:bg-surface-hover/70 disabled:opacity-60 text-text text-xs font-medium transition-colors cursor-pointer shrink-0 self-end sm:self-center"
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
        <section className={outerClass}>
            {header}

            {/* Horizontal Typographic Statistics Band */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5 py-5 border-y border-border-subtle">
                <div className="flex flex-col min-w-0">
                    <span className="font-[family-name:var(--font-display)] text-2xl sm:text-[26px] font-bold tracking-tight text-text tabular-nums leading-none">
                        {stats.totalHours.toLocaleString()}h
                    </span>
                    <span className="text-xs text-text-muted mt-1.5 truncate">
                        {t("profile.passport.hoursLabel", { defaultValue: "Total Hours" })}
                    </span>
                </div>

                <div className="flex flex-col min-w-0">
                    <span className="font-[family-name:var(--font-display)] text-2xl sm:text-[26px] font-bold tracking-tight text-text tabular-nums leading-none">
                        {stats.totalGames.toLocaleString()}
                    </span>
                    <span className="text-xs text-text-muted mt-1.5 truncate">
                        {t("profile.passport.gamesLabel", { defaultValue: "Owned Games" })}
                    </span>
                </div>

                <div className="flex flex-col min-w-0">
                    <span className="font-[family-name:var(--font-display)] text-2xl sm:text-[26px] font-bold tracking-tight text-text tabular-nums leading-none">
                        {hasTrackedAchievements
                            ? stats.totalAchievementsUnlocked.toLocaleString()
                            : "—"}
                    </span>
                    <span className="text-xs text-text-muted mt-1.5 truncate">
                        {t("profile.passport.achievementsLabel", {
                            defaultValue: "Steam Achievements",
                        })}
                    </span>
                    {!hasTrackedAchievements ? (
                        <span className="text-[11px] text-text-faint tabular-nums mt-0.5 truncate">
                            {t("profile.passport.noAchievementsTracked", {
                                defaultValue: "No tracked games",
                            })}
                        </span>
                    ) : achievementSubtitleParts.length > 0 ? (
                        <span className="text-[11px] text-text-faint tabular-nums mt-0.5 flex items-center gap-2 min-w-0">
                            {achievementSubtitleParts.map((part) => (
                                <span key={part} className="truncate">
                                    {part}
                                </span>
                            ))}
                        </span>
                    ) : null}
                </div>

                <div className="flex flex-col min-w-0">
                    <span className="font-[family-name:var(--font-display)] text-2xl sm:text-[26px] font-bold tracking-tight text-text tabular-nums leading-none">
                        {stats.hours2Weeks}h
                    </span>
                    <span className="text-xs text-text-muted mt-1.5 truncate">
                        {t("profile.passport.recent2wLabel", {
                            defaultValue: "Last 2 Weeks",
                        })}
                    </span>
                </div>
            </div>

            {/* Activity & Achievements */}
            {(hasRecentlyPlayed || hasTopAchievements) && (
                <div
                    className={`grid grid-cols-1 gap-8 ${
                        hasRecentlyPlayed && hasTopAchievements ? "md:grid-cols-2" : ""
                    }`}
                >
                    {hasRecentlyPlayed && (
                        <RecentlyPlayedStrip games={passport.recentlyPlayed} t={t} />
                    )}

                    {hasTopAchievements && (
                        <div className="flex flex-col gap-2">
                            <h3 className="text-xs font-semibold text-text-muted">
                                {t("profile.passport.topAchievementsTitle", {
                                    defaultValue: "Top Steam Achievements",
                                })}
                            </h3>

                            <div className="flex flex-col divide-y divide-border-subtle/50">
                                {topAchievements.map((game) => {
                                    const unlocked = game.achievements ?? 0;
                                    const total = game.totalAchievements ?? 0;
                                    const pct = clampAchievementPct(unlocked, total);

                                    return (
                                        <Link
                                            key={game.appid}
                                            to="/game/$gameSlug"
                                            params={{ gameSlug: String(game.appid) }}
                                            className="group py-2.5 px-2 -mx-2 rounded-lg hover:bg-surface-hover/70 transition-colors flex flex-col gap-2 min-w-0"
                                        >
                                            <div className="flex items-center justify-between gap-3 min-w-0">
                                                <span className="text-[13px] font-semibold text-text group-hover:text-primary transition-colors truncate">
                                                    {game.name}
                                                </span>
                                                <span className="text-xs text-text-muted tabular-nums shrink-0">
                                                    {unlocked}/{total}
                                                </span>
                                            </div>
                                            <div
                                                role="progressbar"
                                                aria-valuenow={pct}
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-label={`${game.name} ${unlocked}/${total}`}
                                                className="h-[3px] w-full rounded-full bg-surface-active overflow-hidden"
                                            >
                                                <div
                                                    className="h-full rounded-full bg-primary transition-all"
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
