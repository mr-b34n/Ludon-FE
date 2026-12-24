import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameController, Trophy } from "@phosphor-icons/react";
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
            <div className="w-16 h-8 rounded-lg bg-surface flex items-center justify-center shrink-0 text-text-faint">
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
            className="w-16 h-8 rounded-lg object-cover shrink-0 bg-surface"
        />
    );
}

/**
 * Compact strip displaying up to 3 recently played Steam games inside the Gamer Passport card.
 */
export function RecentlyPlayedStrip({ games, t }: RecentlyPlayedStripProps) {
    if (games.length === 0) return null;

    const visibleGames = games.slice(0, 3);

    return (
        <div className="flex flex-col gap-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-text-faint">
                {t("profile.passport.recentlyPlayedTitle", { defaultValue: "Recently Played" })}
            </h3>

            <div className="flex flex-col gap-1.5">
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
                            className="group flex items-center gap-2.5 p-2 rounded-xl bg-surface-inner hover:bg-surface-hover transition-colors min-w-0"
                        >
                            <GameThumb
                                key={game.logoUrl ?? "none"}
                                src={game.logoUrl}
                                alt={game.name}
                            />

                            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                <span className="text-xs font-semibold text-text group-hover:text-primary transition-colors truncate">
                                    {game.name}
                                </span>
                                <div className="flex items-center gap-2 flex-wrap">
                                    {recentHoursText && (
                                        <span className="text-[11px] text-text-muted tabular-nums">
                                            {recentHoursText}
                                        </span>
                                    )}
                                    {hasAchievements && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-400 bg-amber-500/12 px-1.5 py-0.5 rounded-md tabular-nums">
                                            <Trophy weight="fill" className="size-2.5 shrink-0" />
                                            <span>
                                                {game.achievements}/{game.totalAchievements}
                                            </span>
                                        </span>
                                    )}
                                </div>
                            </div>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
