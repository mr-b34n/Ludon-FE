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
    isSelected?: boolean;
}

export const LibraryGameCard: React.FC<LibraryGameCardProps> = ({
    entry,
    catalogGames,
    isSelected = false,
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

    const handleRowClick = () => {
        if (!hasRealDetailPage) return;
        navigate({ to: "/game/$gameSlug", params: { gameSlug: targetSlug } });
    };

    return (
        <div
            onClick={handleRowClick}
            data-selected={isSelected ? "true" : undefined}
            className={cn(
                "group relative w-full min-h-[84px] overflow-hidden flex items-center gap-3.5 sm:gap-4 rounded-xl px-3.5 sm:px-4 py-2 transition-colors duration-150 select-none",
                isSelected
                    ? "bg-surface-inner"
                    : "bg-surface-inner/65 hover:bg-surface-inner",
                hasRealDetailPage ? "cursor-pointer" : "cursor-default"
            )}
        >
            {isSelected && (
                <span
                    aria-hidden="true"
                    className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary"
                />
            )}

            {/* A. Game Identity (Cover) */}
            <div className="relative w-[120px] sm:w-[140px] aspect-[460/215] shrink-0 overflow-hidden rounded bg-black/40">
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

            {/* A. Title | B. Activity | C. Achievement Progress */}
            <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-6">
                <div className="min-w-0 flex items-center gap-2">
                    <h3
                        className="text-[14px] sm:text-[15px] font-semibold text-text truncate leading-snug"
                        title={entry.name}
                    >
                        {entry.name}
                    </h3>
                    {entry.rank && (
                        <span className="text-[11px] font-medium text-text-muted/80 max-w-[140px] truncate shrink-0">
                            {entry.rank}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-4 sm:gap-6 shrink-0 tabular-nums">
                    {/* B. Activity */}
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-text/95 sm:w-20 sm:justify-end shrink-0">
                        <Clock className="w-3.5 h-3.5 text-text-muted shrink-0" weight="regular" />
                        <span>{t("game.myGames.hoursUnit", { hours })}</span>
                    </span>

                    {/* C. Achievement Progress */}
                    {total > 0 ? (
                        <div className="flex flex-col gap-1.5 w-[120px] sm:w-[136px] shrink-0">
                            <div
                                className={cn(
                                    "flex items-center justify-between text-[12px] leading-none font-medium",
                                    isCompleted ? "text-amber-400" : "text-text-muted"
                                )}
                            >
                                <span className="inline-flex items-center gap-1.5">
                                    <Trophy
                                        className="w-3.5 h-3.5 shrink-0"
                                        weight={isCompleted ? "fill" : "regular"}
                                    />
                                    <span>{unlocked}/{total}</span>
                                </span>
                            </div>
                            <div
                                role="progressbar"
                                aria-valuenow={unlocked}
                                aria-valuemin={0}
                                aria-valuemax={total}
                                aria-label={t("game.myGames.achievementsProgress", {
                                    defaultValue: "Achievements progress",
                                })}
                                className="w-full h-1 rounded-full bg-surface-hover/80 overflow-hidden"
                            >
                                <div
                                    className={cn(
                                        "h-full rounded-full transition-all",
                                        isCompleted ? "bg-amber-400" : "bg-primary"
                                    )}
                                    style={{ width: `${completionPct}%` }}
                                />
                            </div>
                        </div>
                    ) : (
                        <div aria-hidden="true" className="hidden sm:block sm:w-[136px] shrink-0" />
                    )}
                </div>
            </div>
        </div>
    );
};
