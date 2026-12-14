import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    Check,
    Clock,
    GameController,
    PencilSimple,
    Trash,
    Trophy,
    Users,
} from "@phosphor-icons/react";
import type { LibraryGameDto } from "@/shared/api/types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import type { GameData } from "../types";
import {
    findCatalogMatchForLibraryGame,
    getAchievementCompletionRatio,
    isLibraryEntryCompleted,
    resolveLibraryGameArtwork,
    resolveLibraryGameCommunityId,
    resolveLibraryGameSlug,
} from "../utils/gameHubHelpers";

export interface LibraryGameCardProps {
    entry: LibraryGameDto;
    catalogGames: readonly GameData[];
    onEdit?: (entry: LibraryGameDto) => void;
    onDelete: (id: string) => Promise<void> | void;
    isDeleting?: boolean;
}

export const LibraryGameCard: React.FC<LibraryGameCardProps> = ({
    entry,
    catalogGames,
    onEdit,
    onDelete,
    isDeleting = false,
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [failedArtworkUrl, setFailedArtworkUrl] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const confirmArmedAtRef = useRef<number>(0);

    useEffect(() => {
        if (!confirmDelete) return;
        const timer = window.setTimeout(() => {
            setConfirmDelete(false);
        }, 3000);
        return () => window.clearTimeout(timer);
    }, [confirmDelete]);

    const targetSlug = resolveLibraryGameSlug(entry, catalogGames);
    const matchedCatalog = findCatalogMatchForLibraryGame(entry, catalogGames);
    const communityId = resolveLibraryGameCommunityId(entry, catalogGames);
    const artworkUrl = resolveLibraryGameArtwork(entry, catalogGames);
    const imageError = Boolean(artworkUrl && failedArtworkUrl === artworkUrl);
    const hasRealDetailPage = Boolean(entry.gameAppid || entry.game?.slug || matchedCatalog);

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
        if (isDeleting || !hasRealDetailPage) return;
        navigate({ to: "/game/$gameSlug", params: { gameSlug: targetSlug } });
    };

    const handleCommunityClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (communityId) {
            navigate({
                to: "/community/$communityId",
                params: { communityId },
            });
        }
    };

    const handleDeleteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isDeleting) return;
        if (!confirmDelete) {
            confirmArmedAtRef.current = Date.now();
            setConfirmDelete(true);
            return;
        }
        // Ignore rapid accidental double-clicks within 250ms before user reads "Confirm?"
        if (Date.now() - confirmArmedAtRef.current < 250) {
            return;
        }
        setConfirmDelete(false);
        void onDelete(entry.id);
    };

    return (
        <div
            onClick={handleRowClick}
            onMouseLeave={() => setConfirmDelete(false)}
            className={cn(
                "group relative w-full flex items-center gap-3 sm:gap-4 rounded-xl bg-surface-inner/60 hover:bg-surface-inner p-2.5 sm:p-3 transition-colors select-none",
                hasRealDetailPage ? "cursor-pointer" : "cursor-default"
            )}
        >
            {/* 1. Compact Thumbnail (16:9) */}
            <div className="relative w-24 sm:w-32 aspect-[16/9] shrink-0 overflow-hidden rounded-lg bg-black/40">
                {artworkUrl && !imageError ? (
                    <img
                        src={artworkUrl}
                        alt={entry.name}
                        loading="lazy"
                        onError={() => setFailedArtworkUrl(artworkUrl)}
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

            {/* 3. Right Actions: Hub & Delete */}
            <div className="flex items-center gap-1.5 shrink-0">
                {communityId && (
                    <button
                        type="button"
                        onClick={handleCommunityClick}
                        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-text hover:text-primary bg-surface-hover/80 hover:bg-surface-hover rounded-full cursor-pointer transition-colors"
                        title={t("game.visitCommunity")}
                    >
                        <Users className="w-3.5 h-3.5 text-primary" />
                        <span className="hidden sm:inline">{t("game.hubShort")}</span>
                    </button>
                )}

                {onEdit && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onEdit(entry);
                        }}
                        title={t("common.edit", { defaultValue: "Edit" })}
                        aria-label={t("common.edit", { defaultValue: "Edit" })}
                        className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer bg-surface hover:bg-surface-hover text-text-muted hover:text-text"
                    >
                        <PencilSimple className="w-3.5 h-3.5" />
                    </button>
                )}

                <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleDeleteClick}
                    onBlur={() => setConfirmDelete(false)}
                    title={confirmDelete ? t("game.myGames.confirmRemove") : t("profile.removeFromLibrary")}
                    className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50",
                        confirmDelete
                            ? "bg-rose-500 text-white"
                            : "bg-surface hover:bg-rose-500/15 text-text-muted hover:text-rose-400"
                    )}
                >
                    {confirmDelete ? (
                        <>
                            <Check className="w-3.5 h-3.5" weight="bold" />
                            <span>{t("game.myGames.confirmShort")}</span>
                        </>
                    ) : (
                        <Trash className="w-3.5 h-3.5" />
                    )}
                </button>
            </div>
        </div>
    );
};
