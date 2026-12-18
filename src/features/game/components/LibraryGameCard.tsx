import React, { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    Clock,
    GameController,
    Trophy,
} from "@phosphor-icons/react";
import { isApiEnabled } from "@/shared/api/client";
import { gamesApi } from "@/shared/api/endpoints/game.api";
import type { LibraryGameDto } from "@/shared/api/types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import type { GameData } from "../types";
import {
    buildLibraryGameArtworkCandidates,
    findCatalogMatchForLibraryGame,
    getAchievementCompletionRatio,
    isLibraryEntryCompleted,
    resolveLibraryGameSlug,
} from "../utils/gameHubHelpers";

export interface LibraryGameCardProps {
    entry: LibraryGameDto;
    catalogGames: readonly GameData[];
}

export const LibraryGameCard: React.FC<LibraryGameCardProps> = ({
    entry,
    catalogGames,
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
    const [resolvedExternalByAppid, setResolvedExternalByAppid] = useState<Record<string, string>>({});
    const requestedExternalRef = useRef<Record<string, boolean>>({});

    const targetSlug = resolveLibraryGameSlug(entry, catalogGames);
    const matchedCatalog = findCatalogMatchForLibraryGame(entry, catalogGames);
    const parsedAppid = Number(entry.gameAppid);
    const hasSteamAppid = Number.isInteger(parsedAppid) && parsedAppid > 0;
    const appidKey = hasSteamAppid ? String(parsedAppid) : "";
    const resolvedExternalHeader = appidKey ? resolvedExternalByAppid[appidKey] ?? null : null;
    const artworkCandidates = buildLibraryGameArtworkCandidates(
        entry,
        catalogGames,
        resolvedExternalHeader
    );
    const artworkUrl = artworkCandidates.find((url) => !failedUrls[url]);
    const hasRealDetailPage = Boolean(entry.gameAppid || entry.game?.slug || matchedCatalog);

    const resolveExternalArtwork = () => {
        if (!hasSteamAppid || !isApiEnabled() || requestedExternalRef.current[appidKey]) return;
        requestedExternalRef.current[appidKey] = true;
        gamesApi
            .getExternalData(parsedAppid)
            .then((data) => {
                const nextHeader = data.headerImage || data.capsuleImage;
                if (typeof nextHeader !== "string" || !nextHeader) return;
                setResolvedExternalByAppid((prev) => ({
                    ...prev,
                    [appidKey]: nextHeader,
                }));
            })
            .catch(() => {
                // Ignore transient Steam metadata lookup failures
            });
    };

    const hours = entry.hours ?? 0;
    const unlocked = entry.achievements ?? 0;
    const total = entry.totalAchievements ?? 0;
    const completionPct = Math.round(getAchievementCompletionRatio(entry) * 100);
    const isCompleted = isLibraryEntryCompleted(entry);

    const statusLabel = entry.lastPlayed
        ? t("game.myGames.lastPlayedAt", { date: entry.lastPlayed })
        : hours > 0
          ? t("game.myGames.inRotation")
          : t("game.myGames.backlogStatus");

    const handleRowClick = () => {
        if (!hasRealDetailPage) return;
        navigate({ to: "/game/$gameSlug", params: { gameSlug: targetSlug } });
    };

    return (
        <div
            onClick={handleRowClick}
            className={cn(
                "group relative w-full flex items-center gap-3 sm:gap-4 rounded-xl bg-surface-inner/60 hover:bg-surface-inner p-2.5 sm:p-3 transition-colors select-none",
                hasRealDetailPage ? "cursor-pointer" : "cursor-default"
            )}
        >
            {/* 1. Compact Banner (460:215) */}
            <div className="relative w-24 sm:w-32 aspect-[460/215] shrink-0 overflow-hidden rounded-lg bg-black/40">
                {artworkUrl ? (
                    <img
                        src={artworkUrl}
                        alt={entry.name}
                        loading="lazy"
                        onError={() => {
                            setFailedUrls((prev) => ({ ...prev, [artworkUrl]: true }));
                            resolveExternalArtwork();
                        }}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-surface-inner text-text-faint/35">
                        <GameController className="w-6 h-6 opacity-40" />
                    </div>
                )}
            </div>

            {/* 2. Concise Info */}
            <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                <div className="flex items-center gap-2 min-w-0">
                    <h3
                        className="text-sm sm:text-base font-semibold text-text truncate leading-snug"
                        title={entry.name}
                    >
                        {entry.name}
                    </h3>

                    {isCompleted && (
                        <span
                            title={t("game.myGames.completedBadge")}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-400 text-[10px] font-bold shrink-0"
                        >
                            <Trophy className="w-3 h-3" weight="fill" />
                            <span>100%</span>
                        </span>
                    )}

                    {entry.rank && (
                        <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-surface text-text-muted text-[10px] font-semibold max-w-[140px] truncate shrink-0">
                            {entry.rank}
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] sm:text-xs text-text-muted tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-text/90">
                        <Clock className="w-3.5 h-3.5 text-primary shrink-0" weight="bold" />
                        <span>{t("game.myGames.hoursUnit", { hours })}</span>
                    </span>

                    <span className="truncate max-w-[180px] sm:max-w-none">{statusLabel}</span>

                    {entry.rank && (
                        <span className="sm:hidden px-1.5 py-0.5 rounded bg-surface text-text-muted text-[10px] font-semibold max-w-[120px] truncate">
                            {entry.rank}
                        </span>
                    )}

                    {total > 0 && (
                        <span
                            className={cn(
                                "inline-flex items-center gap-1 font-medium",
                                isCompleted ? "text-amber-400 font-semibold" : "text-text-muted"
                            )}
                        >
                            <Trophy className="w-3 h-3 shrink-0 opacity-80" />
                            <span>
                                {unlocked}/{total} ({completionPct}%)
                            </span>
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};
