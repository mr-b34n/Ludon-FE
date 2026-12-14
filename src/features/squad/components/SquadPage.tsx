import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { UsersThree, Plus } from "@phosphor-icons/react";
import type {
    CreateSquadDto,
    GameDto,
    SquadDto,
    SquadStatus,
    UpdateSquadAccessDto,
} from "@/shared/api/types";
import { mapGameDtoToGameData } from "@/shared/api/types";
import { useGamesQuery } from "@/shared/api/useQueries";
import { useAuthStore } from "@/features/auth";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { EmptyState, ErrorState, Pagination } from "@/shared/components/ui";
import {
    useMySquadsQuery,
    useSquadGameRailQuery,
    useSquadMutations,
    useSquadsQuery,
} from "../hooks/useSquadQueries";
import { useSquadRealtime } from "../hooks/useSquadRealtime";
import {
    extractGameRailItems,
    filterSquadsClientSide,
    mapGameSummaryToRailItems,
    resolveSquadGameVisual,
    type GameCatalogEntry,
    type SquadVoiceOption,
} from "../utils/squadHelpers";
import { SquadToolbar } from "./SquadToolbar";
import { SquadLobbyRow } from "./SquadLobbyRow";
import { SquadCreateModal } from "./SquadCreateModal";
import { SquadSkeleton } from "./SquadSkeleton";

const PAGE_LIMIT = 20;

export function SquadPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("squad.pageTitle"));
    const navigate = useNavigate();
    const currentUser = useAuthStore((s) => s.user);
    const isLoggedIn = Boolean(currentUser);

    const [viewMode, setViewMode] = useState<"browse" | "mine">("browse");
    const [selectedGame, setSelectedGame] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<"" | SquadStatus>("");
    const [regionFilter, setRegionFilter] = useState<string>("ALL");
    const [voiceFilter, setVoiceFilter] = useState<"" | SquadVoiceOption>("");
    const [searchQuery, setSearchQuery] = useState("");
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [page, setPage] = useState(1);
    const [expandedSquadId, setExpandedSquadId] = useState<string | null>(null);
    const [busySquadIds, setBusySquadIds] = useState<Set<string>>(() => new Set());
    const busySquadIdsRef = useRef<Set<string>>(new Set());
    const [showCreateModal, setShowCreateModal] = useState(false);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedQuery(searchQuery.trim());
        }, 200);
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    // Fetch game catalog for real artwork matching & create-modal suggestions
    const { data: rawGamesData } = useGamesQuery(
        { limit: 50 },
        { staleTime: 5 * 60_000 }
    );

    const catalogGames = useMemo<GameCatalogEntry[]>(() => {
        let items: GameDto[] = [];
        if (Array.isArray(rawGamesData)) {
            items = rawGamesData;
        } else if (rawGamesData && typeof rawGamesData === "object") {
            const obj = rawGamesData as { items?: GameDto[]; data?: GameDto[] };
            if (Array.isArray(obj.items)) items = obj.items;
            else if (Array.isArray(obj.data)) items = obj.data;
        }
        return items.map((dto) => {
            const mapped = mapGameDtoToGameData(dto);
            return {
                slug: mapped.slug,
                name: mapped.name,
            };
        });
    }, [rawGamesData]);

    // Browse query (server-filtered)
    const browseParams = useMemo(
        () => ({
            page,
            limit: PAGE_LIMIT,
            game: selectedGame || undefined,
            status: statusFilter || undefined,
            region: regionFilter !== "ALL" ? regionFilter : undefined,
            voiceChannel: voiceFilter || undefined,
            q: debouncedQuery || undefined,
        }),
        [page, selectedGame, statusFilter, regionFilter, voiceFilter, debouncedQuery]
    );

    const hasAnyFilter = Boolean(
        (viewMode === "browse" && selectedGame) ||
            statusFilter ||
            regionFilter !== "ALL" ||
            voiceFilter ||
            debouncedQuery
    );

    const isRealtimeConnected = useSquadRealtime(currentUser?.id);
    const browseQuery = useSquadsQuery(
        browseParams,
        viewMode === "browse",
        isRealtimeConnected,
        currentUser?.id
    );
    const railQuery = useSquadGameRailQuery(viewMode === "browse");
    const myQuery = useMySquadsQuery(isLoggedIn);

    const {
        createMutation,
        joinMutation,
        leaveMutation,
        kickMutation,
        toggleStatusMutation,
        updateAccessMutation,
        deleteMutation,
    } = useSquadMutations();

    const joinAsync = joinMutation.mutateAsync;
    const leaveAsync = leaveMutation.mutateAsync;
    const kickAsync = kickMutation.mutateAsync;
    const toggleStatusAsync = toggleStatusMutation.mutateAsync;
    const updateAccessAsync = updateAccessMutation.mutateAsync;
    const deleteAsync = deleteMutation.mutateAsync;

    const mySquads = useMemo(() => (Array.isArray(myQuery.data) ? myQuery.data : []), [myQuery.data]);
    const browseSquads = useMemo(
        () => (Array.isArray(browseQuery.data?.data) ? browseQuery.data.data : []),
        [browseQuery.data]
    );

    const displayedSquads = useMemo(() => {
        if (viewMode === "mine") {
            return filterSquadsClientSide(mySquads, {
                status: statusFilter,
                region: regionFilter,
                voiceChannel: voiceFilter,
                query: debouncedQuery,
            });
        }
        return browseSquads;
    }, [
        viewMode,
        mySquads,
        browseSquads,
        statusFilter,
        regionFilter,
        voiceFilter,
        debouncedQuery,
    ]);

    const gameRailItems = useMemo(() => {
        if (Array.isArray(railQuery.data) && railQuery.data.length > 0) {
            return mapGameSummaryToRailItems(railQuery.data);
        }
        return extractGameRailItems(browseSquads);
    }, [railQuery.data, browseSquads]);

    const activeQuery = viewMode === "mine" ? myQuery : browseQuery;
    const isInitialLoading = activeQuery.isLoading && displayedSquads.length === 0;
    const hasError = activeQuery.isError && displayedSquads.length === 0;
    const totalPages = viewMode === "browse" ? (browseQuery.data?.meta?.totalPages ?? 1) : 1;
    const totalItems =
        viewMode === "browse"
            ? (browseQuery.data?.meta?.total ?? displayedSquads.length)
            : displayedSquads.length;

    const handleViewModeChange = useCallback((mode: "browse" | "mine") => {
        setViewMode(mode);
        if (mode === "mine") {
            setSelectedGame(null);
        }
        setStatusFilter("");
        setRegionFilter("ALL");
        setVoiceFilter("");
        setPage(1);
        setExpandedSquadId(null);
    }, []);

    const handleSelectBrowse = useCallback(() => {
        setViewMode("browse");
        setPage(1);
        setExpandedSquadId(null);
    }, []);

    const handleSelectAll = useCallback(() => {
        setViewMode("browse");
        setSelectedGame(null);
        setPage(1);
        setExpandedSquadId(null);
    }, []);

    const handleSelectMine = useCallback(() => {
        handleViewModeChange("mine");
    }, [handleViewModeChange]);

    const handleSelectGame = useCallback((gameQuery: string) => {
        setViewMode("browse");
        setSelectedGame(gameQuery);
        setPage(1);
        setExpandedSquadId(null);
    }, []);

    const handleStatusChange = useCallback((status: "" | SquadStatus) => {
        setStatusFilter(status);
        setPage(1);
    }, []);

    const handleRegionChange = useCallback((region: string) => {
        setRegionFilter(region);
        setPage(1);
    }, []);

    const handleVoiceChange = useCallback((voice: "" | SquadVoiceOption) => {
        setVoiceFilter(voice);
        setPage(1);
    }, []);

    const handleSearchChange = useCallback((q: string) => {
        setSearchQuery(q);
        setPage(1);
    }, []);

    const handleClearAllFilters = useCallback(() => {
        setSelectedGame(null);
        setStatusFilter("");
        setRegionFilter("ALL");
        setVoiceFilter("");
        setSearchQuery("");
        setDebouncedQuery("");
        setIsSearchOpen(false);
        setPage(1);
    }, []);

    const handleOpenCreate = useCallback(() => {
        if (!currentUser) {
            navigate({ to: "/auth" });
            return;
        }
        setShowCreateModal(true);
    }, [currentUser, navigate]);

    const handleCloseCreateModal = useCallback(() => {
        setShowCreateModal(false);
    }, []);

    const createAsync = createMutation.mutateAsync;
    const handleCreateSubmit = useCallback(
        async (payload: CreateSquadDto) => {
            await createAsync(payload);
        },
        [createAsync]
    );

    const runSquadAction = useCallback(
        async (squadId: string, action: () => Promise<unknown>, rethrow = false) => {
            if (busySquadIdsRef.current.has(squadId)) return;
            busySquadIdsRef.current.add(squadId);
            setBusySquadIds(new Set(busySquadIdsRef.current));
            try {
                await action();
            } catch (err) {
                if (rethrow) throw err;
            } finally {
                busySquadIdsRef.current.delete(squadId);
                setBusySquadIds(new Set(busySquadIdsRef.current));
            }
        },
        []
    );

    const handleToggleExpand = useCallback((squadId: string) => {
        setExpandedSquadId((prev) => (prev === squadId ? null : squadId));
    }, []);

    const handleJoin = useCallback(
        (squadId: string) => {
            if (!currentUser) {
                navigate({ to: "/auth" });
                return;
            }
            void runSquadAction(squadId, async () => {
                const updated = await joinAsync(squadId);
                if (updated.discordUrl || updated.roomCode) {
                    setExpandedSquadId(squadId);
                }
            });
        },
        [currentUser, navigate, runSquadAction, joinAsync]
    );

    const handleLeave = useCallback(
        (squadId: string) => {
            void runSquadAction(squadId, () => leaveAsync(squadId));
        },
        [runSquadAction, leaveAsync]
    );

    const handleKick = useCallback(
        (squadId: string, targetUserId: string) => {
            void runSquadAction(squadId, () => kickAsync({ squadId, targetUserId }));
        },
        [runSquadAction, kickAsync]
    );

    const handleToggleStatus = useCallback(
        (squad: SquadDto) => {
            const nextStatus: SquadStatus = squad.status === "closed" ? "open" : "closed";
            void runSquadAction(squad.id, () =>
                toggleStatusAsync({ squadId: squad.id, status: nextStatus })
            );
        },
        [runSquadAction, toggleStatusAsync]
    );

    const handleUpdateAccess = useCallback(
        async (squadId: string, data: UpdateSquadAccessDto) => {
            await runSquadAction(squadId, () => updateAccessAsync({ squadId, data }), true);
        },
        [runSquadAction, updateAccessAsync]
    );

    const handleDelete = useCallback(
        (squadId: string) => {
            void runSquadAction(squadId, async () => {
                await deleteAsync(squadId);
                setExpandedSquadId((prev) => (prev === squadId ? null : prev));
            });
        },
        [runSquadAction, deleteAsync]
    );

    const handleMessageLeader = useCallback(
        (leaderId: string) => {
            navigate({
                to: "/messages",
                search: { userId: leaderId } as Record<string, unknown>,
            });
        },
        [navigate]
    );

    const handleOpenProfile = useCallback(
        (username: string) => {
            navigate({
                to: "/profile/$userId",
                params: { userId: `@${username}` },
            });
        },
        [navigate]
    );

    return (
        <div className="w-full space-y-3 text-text pb-12">
            <h1 className="sr-only">{t("common.squad", { defaultValue: "Squad Finder" })}</h1>
            {/* Compact Top Control: Visual Game Rail + Subordinate Search/Filter & Create */}
            <SquadToolbar
                viewMode={viewMode}
                isLoggedIn={isLoggedIn}
                gameRailItems={gameRailItems}
                catalogGames={catalogGames}
                selectedGame={selectedGame}
                onSelectBrowse={handleSelectBrowse}
                onSelectAll={handleSelectAll}
                onSelectMine={handleSelectMine}
                onSelectGame={handleSelectGame}
                statusFilter={statusFilter}
                onStatusFilterChange={handleStatusChange}
                regionFilter={regionFilter}
                onRegionFilterChange={handleRegionChange}
                voiceFilter={voiceFilter}
                onVoiceFilterChange={handleVoiceChange}
                searchQuery={searchQuery}
                onSearchQueryChange={handleSearchChange}
                isSearchOpen={isSearchOpen}
                onSearchOpenChange={setIsSearchOpen}
                onCreateClick={handleOpenCreate}
            />

            {/* Main Lobby Board — Immediately Visible, Borderless Game-Art Strips */}
            {isInitialLoading ? (
                <SquadSkeleton count={5} />
            ) : hasError ? (
                <ErrorState
                    variant="default"
                    title={t("squad.error.title")}
                    message={
                        activeQuery.error instanceof Error
                            ? activeQuery.error.message
                            : t("squad.error.fallback")
                    }
                    onRetry={() => void activeQuery.refetch()}
                    retryLabel={t("squad.error.retry")}
                />
            ) : displayedSquads.length === 0 ? (
                <EmptyState
                    icon={<UsersThree className="size-6" weight="fill" />}
                    iconClassName="size-11 bg-primary/15 dark:bg-white/10 text-primary dark:text-sky-300"
                    title={
                        hasAnyFilter
                            ? t("squad.empty.filteredTitle")
                            : viewMode === "mine"
                              ? t("squad.empty.mineTitle")
                              : t("squad.empty.browseTitle")
                    }
                    description={
                        hasAnyFilter
                            ? t("squad.empty.filteredDesc")
                            : t("squad.empty.defaultDesc")
                    }
                    className="bg-gradient-to-br from-brand-50 via-surface to-brand-100/40 dark:from-[#0f223d] dark:via-[#0d1524] dark:to-[#0a0d14] text-text dark:text-white p-10"
                    action={
                        <div className="flex items-center gap-2">
                            {hasAnyFilter && (
                                <button
                                    type="button"
                                    onClick={handleClearAllFilters}
                                    className="h-8 px-4 rounded-full bg-surface-hover dark:bg-white/12 hover:bg-surface-active dark:hover:bg-white/18 text-text dark:text-white text-xs font-bold cursor-pointer transition-colors"
                                >
                                    {t("squad.empty.clearFilters")}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleOpenCreate}
                                className="h-8 px-4 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                                <Plus className="size-3.5" weight="bold" />
                                <span>{t("squad.empty.createNow")}</span>
                            </button>
                        </div>
                    }
                />
            ) : (
                <div className="space-y-2.5">
                    {displayedSquads.map((squad) => {
                        const visual = resolveSquadGameVisual(
                            squad.gameName,
                            squad.gameSlug,
                            squad.themeColor
                        );
                        return (
                            <SquadLobbyRow
                                key={squad.id}
                                squad={squad}
                                visual={visual}
                                currentUserId={currentUser?.id}
                                isExpanded={expandedSquadId === squad.id}
                                isBusy={busySquadIds.has(squad.id)}
                                onToggleExpand={handleToggleExpand}
                                onJoin={handleJoin}
                                onLeave={handleLeave}
                                onKick={handleKick}
                                onToggleStatus={handleToggleStatus}
                                onUpdateAccess={handleUpdateAccess}
                                onDelete={handleDelete}
                                onMessageLeader={handleMessageLeader}
                                onOpenProfile={handleOpenProfile}
                            />
                        );
                    })}

                    {viewMode === "browse" && totalPages > 1 && (
                        <Pagination
                            currentPage={page}
                            totalPages={totalPages}
                            onPageChange={setPage}
                            totalItems={totalItems}
                            itemsPerPage={PAGE_LIMIT}
                            className="border-t-0 pt-3"
                        />
                    )}
                </div>
            )}

            {/* Create Squad Modal */}
            <SquadCreateModal
                isOpen={showCreateModal}
                onClose={handleCloseCreateModal}
                onSubmit={handleCreateSubmit}
                isSubmitting={createMutation.isPending}
                catalogGames={catalogGames}
            />
        </div>
    );
}
