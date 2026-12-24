import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameController } from "@phosphor-icons/react";
import type { PassportGameItemDto } from "@/shared/api/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

export interface RecentlyPlayedStripProps {
    games: PassportGameItemDto[];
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

function formatRecentHours(hours: number): string {
    return Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace(/\.0$/, "");
}

function GameThumb({ src, alt }: { src?: string | null; alt: string }) {
    const [failed, setFailed] = useState(false);

    if (!isSafeHttpUrl(src) || failed) {
        return (
            <div className="w-20 aspect-[460/215] rounded-md bg-surface-inner flex items-center justify-center shrink-0 text-text-faint">
                <GameController className="size-4" />
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-20 aspect-[460/215] rounded-md object-cover shrink-0 bg-surface-inner"
        />
    );
}

/**
 * Editorial list displaying up to 3 recently played Steam games inside Gamer Passport.
 */
export function RecentlyPlayedStrip({ games, t }: RecentlyPlayedStripProps) {
    if (games.length === 0) return null;

    const visibleGames = games.slice(0, 3);

    return (
        <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-text-muted">
                {t("profile.passport.recentlyPlayedTitle", { defaultValue: "Recently Played" })}
            </h3>

            <div className="flex flex-col divide-y divide-border-subtle/50">
                {visibleGames.map((game) => {
                    const hasAchievements =
                        typeof game.totalAchievements === "number" &&
                        game.totalAchievements > 0 &&
                        typeof game.achievements === "number";
                    const recentHoursText =
                        typeof game.playtime2WeeksHours === "number"
                            ? t("profile.passport.hoursShort2w", {
                                  hours: formatRecentHours(game.playtime2WeeksHours),
                                  defaultValue: `${formatRecentHours(game.playtime2WeeksHours)}h / 2w`,
                              })
                            : null;

                    return (
                        <Link
                            key={game.appid}
                            to="/game/$gameSlug"
                            params={{ gameSlug: String(game.appid) }}
                            className="group flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-surface-hover/70 transition-colors min-w-0"
                        >
                            <GameThumb
                                key={game.logoUrl ?? "none"}
                                src={game.logoUrl}
                                alt={game.name}
                            />

                            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                <span className="text-[13px] font-semibold text-text group-hover:text-primary transition-colors truncate">
                                    {game.name}
                                </span>
                                {(recentHoursText || hasAchievements) && (
                                    <div className="flex items-center gap-2.5 text-xs tabular-nums min-w-0">
                                        {recentHoursText && (
                                            <span className="text-text-muted shrink-0">
                                                {recentHoursText}
                                            </span>
                                        )}
                                        {hasAchievements && (
                                            <span className="text-text-faint shrink-0">
                                                {game.achievements}/{game.totalAchievements}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
