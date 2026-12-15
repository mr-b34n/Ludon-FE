import React, { useState, useMemo } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Chats as faComments, ClockCounterClockwise as faClockRotateLeft, CalendarDots as faCalendarDays } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useGamePatchNotesQuery } from "@/shared/api/useQueries";
import { extractPaginationMeta } from "@/shared/api/extractors";
import { mapGamePatchNoteDtoToGamePatchNote } from "@/shared/api/types";
import { EmptyState, ErrorState, Pagination, Skeleton, TabBar, type TabBarItem } from "@/shared/components/ui";
import { type GamePatchNote, type GameData } from "../types";

interface GamePatchNotesTabProps {
    game: GameData;
    gameAppid: number;
}

const PATCH_NOTES_PAGE_LIMIT = 20;

export const GamePatchNotesTab: React.FC<GamePatchNotesTabProps> = ({ game, gameAppid }) => {
    const { t, lang } = useTranslation();
    const navigate = useNavigate();

    const [selectedType, setSelectedType] = useState<"all" | "major" | "patch" | "hotfix" | "event">("all");
    const [page, setPage] = useState(1);

    const handleTypeChange = (nextType: "all" | "major" | "patch" | "hotfix" | "event") => {
        setSelectedType(nextType);
        setPage(1);
    };

    // Fetch patch notes from backend
    const { data: remotePatchNotesData, isLoading, isError, refetch } = useGamePatchNotesQuery(
        gameAppid,
        {
            type: selectedType !== "all" ? selectedType : undefined,
            page,
            limit: PATCH_NOTES_PAGE_LIMIT,
        }
    );

    const patchNotes: GamePatchNote[] = useMemo(() => {
        type RawPatchNote = Parameters<typeof mapGamePatchNoteDtoToGamePatchNote>[0];
        const rawList: RawPatchNote[] = Array.isArray(remotePatchNotesData)
            ? (remotePatchNotesData as RawPatchNote[])
            : (remotePatchNotesData as { data?: RawPatchNote[]; items?: RawPatchNote[] } | undefined)?.data
              || (remotePatchNotesData as { data?: RawPatchNote[]; items?: RawPatchNote[] } | undefined)?.items
              || [];

        if (rawList.length > 0) {
            return rawList.map((n) => mapGamePatchNoteDtoToGamePatchNote(n));
        }

        // Only fall back to embedded game.patchNotes when remote data isn't returned, and still honor selectedType
        if (!remotePatchNotesData && game.patchNotes && game.patchNotes.length > 0) {
            return selectedType === "all"
                ? game.patchNotes
                : game.patchNotes.filter((n) => n.type?.toLowerCase() === selectedType);
        }

        return [];
    }, [remotePatchNotesData, game.patchNotes, selectedType]);

    const pagination = useMemo(
        () => extractPaginationMeta(remotePatchNotesData, patchNotes.length, page, PATCH_NOTES_PAGE_LIMIT),
        [remotePatchNotesData, patchNotes.length, page]
    );

    const types: readonly TabBarItem<"all" | "major" | "patch" | "hotfix" | "event">[] = [
        { id: "all", label: t("game.filterAll") },
        { id: "major", label: t("game.patchFilterMajor") },
        { id: "patch", label: t("game.patchFilterPatch") },
        { id: "hotfix", label: t("game.patchFilterHotfix") },
        { id: "event", label: t("game.patchFilterEvent") },
    ];

    const getTypeLabel = (type: string) => {
        switch (type.toLowerCase()) {
            case "major":
                return t("game.patchFilterMajor");
            case "patch":
                return t("game.patchFilterPatch");
            case "hotfix":
                return t("game.patchFilterHotfix");
            case "event":
                return t("game.patchFilterEvent");
            default:
                return type;
        }
    };

    const getTypeBadgeStyle = (type: string) => {
        switch (type.toLowerCase()) {
            case "major":
                return "bg-primary/10 text-primary border-primary/25";
            case "patch":
                return "bg-emerald-500/10 text-emerald-400 border-emerald-500/25";
            case "hotfix":
                return "bg-amber-500/10 text-amber-400 border-amber-500/25";
            case "event":
                return "bg-purple-500/10 text-purple-400 border-purple-500/25";
            default:
                return "bg-surface text-text-muted border-border/30";
        }
    };

    return (
        <div className="flex flex-col gap-6">
            {/* Header & Filter Controls */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-text">
                        {t("game.updatesPatchNotesTitle")}
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                        {t("game.updatesPatchNotesSub", { name: game.name })}
                    </p>
                </div>

                {/* Filter buttons */}
                <TabBar
                    items={types}
                    value={selectedType}
                    onChange={handleTypeChange}
                    variant="segmented"
                    layout="scroll"
                    size="sm"
                />
            </div>

            {/* Patch Notes Timeline Layout */}
            {isLoading ? (
                <div className="relative pl-6 sm:pl-8 border-l-2 border-border/30 space-y-6 my-2 ml-2 sm:ml-3 animate-fade-in">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="relative">
                            <span className="absolute -left-[31px] sm:-left-[39px] top-4 w-3.5 h-3.5 rounded-full bg-background border-2 border-border/60 ring-4 ring-background" />
                            <div className="p-4 sm:p-5 rounded-xl bg-surface/30 border border-border/20 flex flex-col gap-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Skeleton step={0} className="h-5 w-14 rounded-md" />
                                        <Skeleton step={1} className="h-5 w-16 rounded" />
                                    </div>
                                    <Skeleton step={2} className="h-3.5 w-24 rounded" />
                                </div>
                                <Skeleton step={1} className="h-5 w-2/3 rounded-md" />
                                <div className="flex flex-col gap-1.5">
                                    <Skeleton step={2} className="h-3.5 w-full rounded" />
                                    <Skeleton step={3} className="h-3.5 w-4/5 rounded" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : isError && patchNotes.length === 0 ? (
                <ErrorState
                    variant="dashed"
                    message={t("game.myGames.loadErrorTitle")}
                    onRetry={() => void refetch()}
                    retryLabel={t("game.myGames.retry")}
                />
            ) : patchNotes.length > 0 ? (
                <>
                    <div className="relative pl-6 sm:pl-8 border-l-2 border-border/30 space-y-6 my-2 ml-2 sm:ml-3">
                        {patchNotes.map((note) => {
                            const summaryText = lang === "vi" ? (note.summaryVi || note.summary) : note.summary;
                            const titleText = lang === "vi" ? (note.titleVi || note.title) : note.title;
                            const cleanVersion = (note.version || "1.0.0").replace(/^v+/i, "");

                            return (
                                <article key={note.id} className="relative group">
                                    {/* Timeline Indicator Dot */}
                                    <span className="absolute -left-[31px] sm:-left-[39px] top-4 w-3.5 h-3.5 rounded-full bg-background border-2 border-primary ring-4 ring-background transition-transform group-hover:scale-125" />

                                    {/* Card Surface */}
                                    <div className="p-4 sm:p-5 rounded-xl bg-surface/30 hover:bg-surface/50 border border-border/20 hover:border-border/40 transition-all flex flex-col gap-3 shadow-xs">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono font-bold text-xs text-text px-2 py-0.5 rounded-md bg-surface border border-border/30 shadow-2xs">
                                                    v{cleanVersion}
                                                </span>
                                                <span
                                                    className={`text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${getTypeBadgeStyle(
                                                        note.type
                                                    )}`}
                                                >
                                                    {getTypeLabel(note.type)}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5 text-xs text-text-muted">
                                                <FontAwesomeIcon icon={faCalendarDays} className="text-[11px] text-text-muted/70" />
                                                <span>{note.date}</span>
                                            </div>
                                        </div>

                                        {titleText && (
                                            <h3 className="text-base font-semibold text-text leading-snug group-hover:text-primary transition-colors">
                                                {titleText}
                                            </h3>
                                        )}

                                        {summaryText && (
                                            <p className="text-sm text-text-muted leading-relaxed whitespace-pre-line font-normal">
                                                {summaryText}
                                            </p>
                                        )}

                                        {note.postId && (
                                            <div className="pt-2 border-t border-border/10 flex items-center justify-end">
                                                <button
                                                    type="button"
                                                    onClick={() => navigate({ to: "/post/$postId", params: { postId: String(note.postId) } })}
                                                    className="text-xs font-semibold text-primary hover:text-primary-hover transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                                >
                                                    <FontAwesomeIcon icon={faComments} />
                                                    <span>
                                                        {t("game.viewDiscussionThread")}
                                                    </span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>

                    {pagination.totalPages > 1 && (
                        <Pagination
                            currentPage={pagination.page}
                            totalPages={pagination.totalPages}
                            onPageChange={setPage}
                            totalItems={pagination.total}
                            itemsPerPage={pagination.limit}
                            className="pt-2"
                        />
                    )}
                </>
            ) : (
                <EmptyState
                    variant="dashed"
                    icon={<FontAwesomeIcon icon={faClockRotateLeft} />}
                    iconClassName="w-12 h-12 rounded-full bg-surface/50 border border-border/30 text-text-muted text-lg"
                    title={t("game.noPatchNotesTitle")}
                    description={t("game.noPatchNotesDesc")}
                />
            )}
        </div>
    );
};
