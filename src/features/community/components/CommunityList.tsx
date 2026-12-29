import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    GameController as Gamepad2,
    ArrowCounterClockwise as RotateCcw,
    SignIn as LogIn,
} from "@phosphor-icons/react";
import { useCommunitiesStore } from "../store/useCommunitiesStore";
import type { CommunityTabKey } from "../types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useAuthStore } from "@/features/auth";
import { Pagination, EmptyState, ErrorState, Spinner } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { CommunityNavigator } from "./CommunityNavigator";
import { CommunityGameTile } from "./CommunityGameTile";
import { CommunityListRow } from "./CommunityListRow";
import { CommunityGridSkeleton, CommunityListSkeleton } from "./CommunitySkeleton";
import { useCommunitiesQuery, useCreateCommunityMutation, useGamesQuery } from "@/shared/api/useQueries";
import { canCreatePlatformCommunity, isCommunityJoinedMatch } from "../utils/communityHelpers";
import { toast } from "@/shared/store/useToastStore";
import {
    extractCommunityList,
    extractPaginationMeta,
    isGenericTestCommunity,
    mapCommunityDtoToCommunityData,
} from "@/shared/api";

export const CommunityList = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const isLoggedIn = !!user;
    const canCreateCommunity = canCreatePlatformCommunity(user);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);
    const createCommunityMutation = useCreateCommunityMutation();

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [newCommName, setNewCommName] = useState("");
    const [newCommGameId, setNewCommGameId] = useState("");
    const [newCommDescription, setNewCommDescription] = useState("");
    const [newCommPrivacy, setNewCommPrivacy] = useState<"public" | "private" | "invite_only">("public");

    const { data: gamesListData } = useGamesQuery({ limit: 50 });
    const availableGames = useMemo(() => {
        if (!gamesListData) return [] as Array<{ id: string; name: string }>;
        const raw = Array.isArray(gamesListData)
            ? gamesListData
            : ((gamesListData as { data?: unknown[]; items?: unknown[] }).data ??
               (gamesListData as { items?: unknown[] }).items ??
               []);
        return (raw as Array<{ appid?: number | string; id?: number | string; name?: string }>)
            .map((g) => ({
                id: String(g.appid ?? g.id ?? ""),
                name: String(g.name || ""),
            }))
            .filter((g) => g.id && g.name);
    }, [gamesListData]);

    const [currentPage, setCurrentPage] = useState(1);
    const [activeTab, setActiveTab] = useState<CommunityTabKey>("discover");
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [viewMode, setViewMode] = useState<"grid" | "list">(() => {
        try {
            return (
                (localStorage.getItem("ludon_community_view_mode") as "grid" | "list") ||
                "grid"
            );
        } catch {
            return "grid";
        }
    });

    const ITEMS_PER_PAGE = 8;

    const communities = useCommunitiesStore((state) => state.communities);
    const storeLoading = useCommunitiesStore((state) => state.isLoading);
    const addCommunity = useCommunitiesStore((state) => state.addCommunity);
    const mergeCommunities = useCommunitiesStore((state) => state.mergeCommunities);
    const syncJoinedCommunities = useCommunitiesStore((state) => state.syncJoinedCommunities);
    const joinedCommunityIds = useCommunitiesStore((state) => state.joinedCommunityIds);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // 1. Keep joined communities updated in store
    const { data: rawJoinedData } = useCommunitiesQuery(
        { type: "joined", limit: 50 },
        { enabled: isLoggedIn }
    );

    useEffect(() => {
        if (rawJoinedData) {
            syncJoinedCommunities(rawJoinedData);
        }
    }, [rawJoinedData, syncJoinedCommunities]);

    // 2. Query for current tab / pagination
    const shouldFetchPage = activeTab !== "joined" || isLoggedIn;
    const {
        data: rawCommunitiesData,
        isLoading: isQueryLoading,
        isError: isQueryError,
        refetch: refetchCommunities,
    } = useCommunitiesQuery(
        {
            page: currentPage,
            limit: ITEMS_PER_PAGE,
            type: activeTab === "joined" ? "joined" : "all",
            search: debouncedSearch || undefined,
        },
        { enabled: shouldFetchPage }
    );

    useEffect(() => {
        if (rawCommunitiesData) {
            mergeCommunities(rawCommunitiesData, activeTab === "joined");
        }
    }, [rawCommunitiesData, mergeCommunities, activeTab]);

    const showSkeleton =
        (shouldFetchPage && isQueryLoading && !rawCommunitiesData) ||
        (storeLoading && communities.length === 0);
    const showError = shouldFetchPage && isQueryError && !rawCommunitiesData;

    const handleViewModeChange = (mode: "grid" | "list") => {
        setViewMode(mode);
        try {
            localStorage.setItem("ludon_community_view_mode", mode);
        } catch {
            // Ignore storage error
        }
    };

    const isCommunityJoined = useCallback(
        (c: { id: string | number; slug?: string; joined?: boolean }) =>
            isCommunityJoinedMatch(c, joinedCommunityIds),
        [joinedCommunityIds]
    );

    const categories = useMemo(() => {
        const catSet = new Set<string>();
        communities.forEach((c) => {
            if (isGenericTestCommunity(c)) return;
            if (c.category && c.category.trim() && c.category.trim().toLowerCase() !== "indie") {
                catSet.add(c.category.trim());
            }
        });
        return Array.from(catSet);
    }, [communities]);

    const filtered = useMemo(() => {
        let list = communities.filter((c) => !isGenericTestCommunity(c));

        if (activeTab === "joined") {
            list = list.filter((c) => isCommunityJoined(c));
        }

        if (activeCategory) {
            const catLower = activeCategory.toLowerCase();
            list = list.filter((c) => {
                const matchCategory = c.category && c.category.toLowerCase() === catLower;
                const matchTags = c.tags && c.tags.some((t) => t.toLowerCase() === catLower);
                return Boolean(matchCategory || matchTags);
            });
        }

        const q = searchQuery.trim().toLowerCase();
        if (q) {
            list = list.filter((c) => {
                const inName = c.name?.toLowerCase().includes(q);
                const inCategory = c.category?.toLowerCase().includes(q);
                const inDesc = c.description?.toLowerCase().includes(q);
                const inGame = c.gameName?.toLowerCase().includes(q);
                const inTags = c.tags?.some((tag) => tag.toLowerCase().includes(q));
                return Boolean(inName || inCategory || inDesc || inGame || inTags);
            });
        }

        return list;
    }, [communities, activeTab, activeCategory, searchQuery, isCommunityJoined]);

    const serverPageItems = useMemo(() => {
        if (!rawCommunitiesData) return null;
        const storeById = new Map(communities.map((c) => [String(c.id), c]));
        return extractCommunityList(rawCommunitiesData).map((dto) => {
            const mapped = mapCommunityDtoToCommunityData(dto);
            const stored = storeById.get(String(mapped.id));
            const joined = isCommunityJoined(stored ?? mapped);
            return {
                ...mapped,
                joined,
                members: stored?.members ?? mapped.members,
                membersCount: stored?.membersCount ?? mapped.membersCount,
            };
        });
    }, [rawCommunitiesData, communities, isCommunityJoined]);

    const serverMeta = useMemo(() => {
        if (!rawCommunitiesData) return null;
        return extractPaginationMeta(
            rawCommunitiesData,
            serverPageItems?.length ?? 0,
            currentPage,
            ITEMS_PER_PAGE
        );
    }, [rawCommunitiesData, serverPageItems, currentPage]);

    const useServerPagination =
        !activeCategory && shouldFetchPage && serverPageItems !== null && serverMeta !== null;

    const { paginatedCommunities, totalItems, totalPages } = useMemo(() => {
        if (activeTab === "joined" && !isLoggedIn) {
            return { paginatedCommunities: [], totalItems: 0, totalPages: 1 };
        }
        if (useServerPagination) {
            return {
                paginatedCommunities: serverPageItems,
                totalItems: serverMeta.total,
                totalPages: serverMeta.totalPages,
            };
        }
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        return {
            paginatedCommunities: filtered.slice(start, start + ITEMS_PER_PAGE),
            totalItems: filtered.length,
            totalPages: Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE)),
        };
    }, [
        activeTab,
        isLoggedIn,
        useServerPagination,
        serverPageItems,
        serverMeta,
        filtered,
        currentPage,
    ]);

    const handleTabChange = (tab: CommunityTabKey) => {
        setActiveTab(tab);
        setCurrentPage(1);
    };

    const handleCategoryChange = (cat: string | null) => {
        setActiveCategory(cat);
        setCurrentPage(1);
    };

    const handleSearchChange = (q: string) => {
        setSearchQuery(q);
        setCurrentPage(1);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        if (typeof document !== "undefined") {
            const container = document.querySelector<HTMLElement>("[data-scroll-container]");
            if (container) {
                container.scrollTo({ top: 0, behavior: "smooth" });
                return;
            }
        }
        if (typeof window !== "undefined") {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    };

    const handleOpenCreateModal = () => {
        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        if (!canCreateCommunity) {
            toast.error(t("community.createPermissionDenied", { defaultValue: "Chỉ quản trị viên nền tảng mới có quyền tạo cộng đồng." }));
            return;
        }
        if (!requireVerifiedEmail(t("community.actionCreate", { defaultValue: "create a community" }))) {
            return;
        }
        setIsCreateModalOpen(true);
    };

    const handleCreateCommunitySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canCreateCommunity) {
            toast.error(t("community.createPermissionDenied", { defaultValue: "Chỉ quản trị viên nền tảng mới có quyền tạo cộng đồng." }));
            setIsCreateModalOpen(false);
            return;
        }
        const trimmedName = newCommName.trim();
        if (trimmedName.length < 2) {
            toast.error(t("community.nameMinLengthError", { defaultValue: "Community name must be at least 2 characters." }));
            return;
        }
        const resolvedGameId = newCommGameId.trim() || availableGames[0]?.id || "";
        if (!resolvedGameId) {
            toast.error(t("community.gameRequiredError", { defaultValue: "Please select a game for this community." }));
            return;
        }
        try {
            const created = await createCommunityMutation.mutateAsync({
                name: trimmedName,
                gameId: resolvedGameId,
                description: newCommDescription.trim() || undefined,
                privacy: newCommPrivacy,
            } as unknown as Parameters<typeof createCommunityMutation.mutateAsync>[0]);
            if (created && created.id) {
                const mapped = {
                    ...mapCommunityDtoToCommunityData(created),
                    joined: true,
                };
                addCommunity(mapped);
                toast.success(t("community.createdSuccess", { defaultValue: "Community created!" }));
                setIsCreateModalOpen(false);
                setNewCommName("");
                setNewCommGameId("");
                setNewCommDescription("");
                setNewCommPrivacy("public");
                navigate({ to: "/community/$communityId", params: { communityId: String(created.id) } });
            }
        } catch (err) {
            toast.error(
                err instanceof Error && err.message
                    ? err.message
                    : t("community.createError", { defaultValue: "Failed to create community. Please try again." })
            );
        }
    };

    return (
        <div className="w-full flex flex-col gap-4 pb-16 select-none">
            <h1 className="sr-only">{t("common.community", { defaultValue: "Communities" })}</h1>
            {/* Community Navigator (2 tabs, search, create CTA, category filter, view toggle) */}
            <CommunityNavigator
                activeTab={activeTab}
                onTabChange={handleTabChange}
                categories={categories}
                activeCategory={activeCategory}
                onCategoryChange={handleCategoryChange}
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                viewMode={viewMode}
                onViewModeChange={handleViewModeChange}
                onCreateClick={canCreateCommunity ? handleOpenCreateModal : undefined}
            />

            {/* Directory Content: Grid / List / Skeletons / Auth Required / Error / Empty State */}
            {activeTab === "joined" && !isLoggedIn ? (
                <EmptyState
                    variant="inner"
                    icon={<LogIn weight="bold" />}
                    title={t("community.loginRequiredJoinedTitle", { defaultValue: "Đăng nhập để xem cộng đồng đã tham gia" })}
                    description={t("community.loginRequiredJoinedDesc", { defaultValue: "Hãy đăng nhập tài khoản Ludon để theo dõi và truy cập nhanh các cộng đồng bạn đã tham gia." })}
                    action={
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/auth" })}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary hover:bg-primary-hover text-white font-semibold text-xs cursor-pointer transition-colors"
                        >
                            <LogIn weight="bold" className="w-3.5 h-3.5" />
                            <span>{t("auth.login", { defaultValue: "Đăng nhập" })}</span>
                        </button>
                    }
                />
            ) : showSkeleton ? (
                <div className="w-full">
                    {viewMode === "grid" ? (
                        <CommunityGridSkeleton count={ITEMS_PER_PAGE} />
                    ) : (
                        <CommunityListSkeleton count={ITEMS_PER_PAGE} />
                    )}
                </div>
            ) : showError ? (
                <ErrorState
                    variant="default"
                    icon={<Gamepad2 className="w-6 h-6" />}
                    message={t("community.loadError")}
                    onRetry={() => void refetchCommunities()}
                    retryLabel={t("common.retry", { defaultValue: "Thử lại" })}
                />
            ) : paginatedCommunities.length > 0 ? (
                <div className="flex flex-col gap-4">
                    {viewMode === "grid" ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                            {paginatedCommunities.map((community) => (
                                <CommunityGameTile
                                    key={String(community.id || community.slug)}
                                    community={community}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-1.5">
                            {paginatedCommunities.map((community) => (
                                <CommunityListRow
                                    key={String(community.id || community.slug)}
                                    community={community}
                                />
                            ))}
                        </div>
                    )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="pt-2">
                            <Pagination
                                currentPage={currentPage}
                                totalPages={totalPages}
                                onPageChange={handlePageChange}
                                totalItems={totalItems}
                                itemsPerPage={ITEMS_PER_PAGE}
                            />
                        </div>
                    )}
                </div>
            ) : (
                /* Empty / No Results State */
                <EmptyState
                    variant="inner"
                    icon={<Gamepad2 />}
                    title={t('community.emptyTitle')}
                    description={t('community.emptyDesc')}
                    action={
                        <button
                            type="button"
                            onClick={() => {
                                setActiveCategory(null);
                                setSearchQuery("");
                                setDebouncedSearch("");
                                setActiveTab("discover");
                                setCurrentPage(1);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-hover hover:bg-surface-active text-text border border-border font-medium text-xs cursor-pointer transition-colors"
                        >
                            <RotateCcw weight="bold" className="w-3.5 h-3.5" />
                            <span>{t('community.viewAll')}</span>
                        </button>
                    }
                />
            )}

            {/* Create Community Modal */}
            <AppModal
                isOpen={isCreateModalOpen && canCreateCommunity}
                onClose={() => {
                    if (!createCommunityMutation.isPending) setIsCreateModalOpen(false);
                }}
                title={t("community.createCommunity", { defaultValue: "Create Community" })}
                maxWidth="md"
                closeOnBackdrop={!createCommunityMutation.isPending}
                showCloseButton={!createCommunityMutation.isPending}
                footer={
                    <>
                        <button
                            type="button"
                            onClick={() => setIsCreateModalOpen(false)}
                            disabled={createCommunityMutation.isPending}
                            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                        >
                            {t("common.cancel", { defaultValue: "Cancel" })}
                        </button>
                        <button
                            type="submit"
                            form="create-community-form"
                            disabled={createCommunityMutation.isPending || newCommName.trim().length < 2}
                            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                        >
                            {createCommunityMutation.isPending && <Spinner size="xs" />}
                            <span>{t("community.createSubmit", { defaultValue: "Create" })}</span>
                        </button>
                    </>
                }
            >
                <form
                    id="create-community-form"
                    onSubmit={(e) => void handleCreateCommunitySubmit(e)}
                    className="flex flex-col gap-3.5 select-text"
                >
                    <div className="flex flex-col gap-1">
                        <label htmlFor="create-comm-name" className="text-xs font-semibold text-text">
                            {t("community.nameLabel", { defaultValue: "Community Name" })} *
                        </label>
                        <input
                            id="create-comm-name"
                            type="text"
                            required
                            minLength={2}
                            maxLength={80}
                            value={newCommName}
                            onChange={(e) => setNewCommName(e.target.value)}
                            placeholder={t("community.namePlaceholder", { defaultValue: "e.g. Hollow Knight Speedrunners" })}
                            className="w-full px-3 py-2 rounded-xl bg-surface-inner border border-border text-xs text-text placeholder:text-text-faint focus:outline-none focus:border-primary"
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="create-comm-game" className="text-xs font-semibold text-text">
                            {t("community.gameLabel", { defaultValue: "Game" })} *
                        </label>
                        {availableGames.length > 0 ? (
                            <select
                                id="create-comm-game"
                                required
                                value={newCommGameId || availableGames[0]?.id || ""}
                                onChange={(e) => setNewCommGameId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-surface-inner border border-border text-xs text-text focus:outline-none focus:border-primary"
                            >
                                {availableGames.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.name}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                id="create-comm-game"
                                type="text"
                                required
                                value={newCommGameId}
                                onChange={(e) => setNewCommGameId(e.target.value)}
                                placeholder={t("community.gameIdPlaceholder", { defaultValue: "Game App ID (e.g. 730)" })}
                                className="w-full px-3 py-2 rounded-xl bg-surface-inner border border-border text-xs text-text placeholder:text-text-faint focus:outline-none focus:border-primary"
                            />
                        )}
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="create-comm-privacy" className="text-xs font-semibold text-text">
                            {t("community.privacyLabel", { defaultValue: "Privacy" })}
                        </label>
                        <select
                            id="create-comm-privacy"
                            value={newCommPrivacy}
                            onChange={(e) => setNewCommPrivacy(e.target.value as "public" | "private" | "invite_only")}
                            className="w-full px-3 py-2 rounded-xl bg-surface-inner border border-border text-xs text-text focus:outline-none focus:border-primary"
                        >
                            <option value="public">{t("hub.publicBadge", { defaultValue: "Public" })}</option>
                            <option value="private">{t("hub.privateBadge", { defaultValue: "Private" })}</option>
                            <option value="invite_only">{t("hub.inviteOnlyBadge", { defaultValue: "Invite Only" })}</option>
                        </select>
                    </div>

                    <div className="flex flex-col gap-1">
                        <label htmlFor="create-comm-desc" className="text-xs font-semibold text-text">
                            {t("community.descriptionLabel", { defaultValue: "Description" })}
                        </label>
                        <textarea
                            id="create-comm-desc"
                            rows={3}
                            maxLength={500}
                            value={newCommDescription}
                            onChange={(e) => setNewCommDescription(e.target.value)}
                            placeholder={t("community.descriptionPlaceholder", { defaultValue: "What is this community about?" })}
                            className="w-full px-3 py-2 rounded-xl bg-surface-inner border border-border text-xs text-text placeholder:text-text-faint focus:outline-none focus:border-primary resize-none"
                        />
                    </div>
                </form>
            </AppModal>
        </div>
    );
};
