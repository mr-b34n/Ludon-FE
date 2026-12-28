import React, { useState, useMemo } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Chats as faComments, ClockCounterClockwise as faClockRotateLeft, CalendarDots as faCalendarDays, RocketLaunch as faRocket, Wrench as faWrench, Lightning as faLightning, Sparkle as faSparkle, Tag as faTag } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useGamePatchNotesQuery } from "@/shared/api/useQueries";
import { extractPaginationMeta } from "@/shared/api/extractors";
import { mapGamePatchNoteDtoToGamePatchNote } from "@/shared/api/types";
import { EmptyState, ErrorState, Pagination, Skeleton, TabBar, type TabBarItem } from "@/shared/components/ui";
import { type GamePatchNote, type GameData } from "../types";
import {
    parsePatchNoteContent,
    slicePatchNotePreview,
    splitTextWithUrls,
} from "../utils/patchNoteFormatter";

interface GamePatchNotesTabProps {
    game: GameData;
    gameAppid: number;
}

const PATCH_NOTES_PAGE_LIMIT = 20;

const renderInlineText = (text: string) =>
    splitTextWithUrls(text).map((part, idx) =>
        part.type === "url" ? (
            <a
                key={`url-${idx}`}
                href={part.value}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline break-all"
            >
                {part.value}
            </a>
        ) : (
            <React.Fragment key={`txt-${idx}`}>{part.value}</React.Fragment>
        )
    );

export const GamePatchNotesTab: React.FC<GamePatchNotesTabProps> = ({ game, gameAppid }) => {
    const { t, lang } = useTranslation();
    const navigate = useNavigate();

    const [selectedType, setSelectedType] = useState<"all" | "major" | "patch" | "hotfix" | "event">("all");
    const [page, setPage] = useState(1);
    const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

    const toggleExpanded = (id: string) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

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

    const getTypeIcon = (type: string) => {
        switch (type.toLowerCase()) {
            case "major":
                return faRocket;
            case "patch":
                return faWrench;
            case "hotfix":
                return faLightning;
            case "event":
                return faSparkle;
            default:
                return faTag;
        }
    };

    const getTypeIconStyle = (type: string) => {
        switch (type.toLowerCase()) {
            case "major":
                return "text-primary border-primary/40";
            case "patch":
                return "text-emerald-400 border-emerald-500/40";
            case "hotfix":
                return "text-amber-400 border-amber-500/40";
            case "event":
                return "text-purple-400 border-purple-500/40";
            default:
                return "text-text-muted border-border/50";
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
                return "bg-surface text-text-muted border-border/40";
        }
    };

    return (
        <div data-game-updates-section="true" className="flex flex-col gap-6">
            {/* Header & Filter Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border/20">
                <h2 className="text-xl font-bold tracking-tight text-text">
                    {t("game.updatesPatchNotesTitle")}
                </h2>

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

            {/* Patch Notes Changelog Timeline */}
            {isLoading ? (
                <div className="relative pl-8 sm:pl-9 border-l-2 border-border/30 space-y-6 my-1 ml-3 animate-fade-in">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="relative py-2">
                            <span className="absolute -left-[45px] sm:-left-[49px] top-3 w-6 h-6 rounded-full bg-background border border-border/40" />
                            <div className="flex flex-col gap-2.5">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <Skeleton step={0} className="h-4 w-20 rounded" />
                                    <Skeleton step={1} className="h-4 w-14 rounded-full" />
                                    <Skeleton step={2} className="h-4 w-24 rounded" />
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
                    <div data-game-updates-timeline="true" className="relative pl-7 sm:pl-8 border-l border-border/45 space-y-1 my-1 ml-3">
                        {patchNotes.map((note) => {
                            const summaryText = lang === "vi" ? (note.summaryVi || note.summary) : note.summary;
                            const titleText = lang === "vi" ? (note.titleVi || note.title) : note.title;
                            const cleanVersion = (note.version || "1.0.0").replace(/^v+/i, "");
                            const noteType = (note.type || "patch").toLowerCase();
                            const isExpanded = Boolean(expandedIds[note.id]);
                            const blocks = summaryText ? parsePatchNoteContent(summaryText) : [];
                            const { visibleBlocks, isTruncated } = slicePatchNotePreview(blocks);
                            const blocksToRender = isExpanded ? blocks : visibleBlocks;

                            return (
                                <article
                                    key={note.id}
                                    data-patch-entry="true"
                                    data-patch-type={noteType}
                                    className="relative group rounded-lg px-3.5 py-4 sm:py-5 hover:bg-surface/40 transition-colors duration-150 border-b border-border/25 last:border-b-0"
                                >
                                    {/* Type icon badge centered on 1px timeline rail */}
                                    <span
                                        aria-hidden="true"
                                        data-patch-node="true"
                                        data-patch-type={noteType}
                                        className={`absolute -left-[39.5px] sm:-left-[43.5px] top-[15px] sm:top-[19px] w-[22px] h-[22px] rounded-full bg-background border flex items-center justify-center ${getTypeIconStyle(noteType)}`}
                                    >
                                        <FontAwesomeIcon icon={getTypeIcon(noteType)} className="text-[11px]" />
                                    </span>

                                    <div className="flex flex-col gap-2">
                                        {/* Meta Row: Version · Type · Date */}
                                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-h-[20px]">
                                            <span
                                                data-patch-version="true"
                                                className="font-mono text-[13px] font-semibold tracking-tight text-text tabular-nums"
                                            >
                                                v{cleanVersion}
                                            </span>
                                            <span
                                                data-patch-type-badge={noteType}
                                                className={`text-[10px] font-semibold uppercase tracking-[0.08em] px-1.5 py-0.5 rounded-[4px] border leading-none ${getTypeBadgeStyle(
                                                    noteType
                                                )}`}
                                            >
                                                {getTypeLabel(noteType)}
                                            </span>
                                            {note.date && (
                                                <span className="inline-flex items-center gap-1 text-[11px] text-text-muted/80 tabular-nums">
                                                    <FontAwesomeIcon icon={faCalendarDays} className="text-[11px] opacity-80" />
                                                    <span>{note.date}</span>
                                                </span>
                                            )}
                                        </div>

                                        {titleText && (
                                            <h3 className="text-[15.5px] sm:text-[16.5px] font-semibold text-text tracking-tight leading-snug mt-0.5 group-hover:text-primary transition-colors">
                                                {titleText}
                                            </h3>
                                        )}

                                        {blocksToRender.length > 0 && (
                                            <div className="flex flex-col gap-2 pt-0.5">
                                                {blocksToRender.map((block, bIdx) => {
                                                    if (block.type === "heading") {
                                                        return (
                                                            <h4
                                                                key={`h-${bIdx}`}
                                                                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted/90 mb-0.5"
                                                            >
                                                                {block.text}
                                                            </h4>
                                                        );
                                                    }
                                                    if (block.type === "list") {
                                                        return (
                                                            <ul
                                                                key={`l-${bIdx}`}
                                                                data-patch-list="true"
                                                                className="space-y-1.5 text-[13.5px] sm:text-sm text-text-muted leading-[1.65]"
                                                            >
                                                                {block.items.map((item, iIdx) => (
                                                                    <li key={`i-${iIdx}`} className="flex items-start gap-2.5">
                                                                        <span
                                                                            aria-hidden="true"
                                                                            data-patch-bullet="true"
                                                                            className="mt-[9px] w-1.5 h-1.5 rounded-full bg-text-muted/55 shrink-0"
                                                                        />
                                                                        <span className="min-w-0 flex-1">{renderInlineText(item)}</span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        );
                                                    }
                                                    return (
                                                        <p
                                                            key={`p-${bIdx}`}
                                                            className="text-[13.5px] sm:text-sm text-text-muted leading-[1.68]"
                                                        >
                                                            {renderInlineText(block.text)}
                                                        </p>
                                                    );
                                                })}

                                                {isTruncated && (
                                                    <div>
                                                        <button
                                                            type="button"
                                                            data-patch-read-more="true"
                                                            aria-expanded={isExpanded}
                                                            onClick={() => toggleExpanded(note.id)}
                                                            className="text-xs font-semibold text-primary hover:underline cursor-pointer transition-colors"
                                                        >
                                                            {isExpanded ? t("game.showLess") : t("game.readMore")}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {note.postId && (
                                            <div className="pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => navigate({ to: "/post/$postId", params: { postId: String(note.postId) } })}
                                                    className="text-xs font-semibold text-primary hover:text-primary-hover transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                                >
                                                    <FontAwesomeIcon icon={faComments} className="text-xs" />
                                                    <span>{t("game.viewDiscussionThread")}</span>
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
                    title={t("game.noPatchNotesTitle")}
                    description={t("game.noPatchNotesDesc")}
                />
            )}
        </div>
    );
};
