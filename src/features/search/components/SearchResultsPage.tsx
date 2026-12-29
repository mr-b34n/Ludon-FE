import { useState, useEffect, useRef, useTransition, useCallback, useMemo } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useHotkeys } from "@/shared/hooks/useHotkeys";
import { overlayManager } from "@/shared/utils/overlayManager";
import { toast } from "@/shared/store/useToastStore";
import { usePostsStore } from "@/features/post";
import { useCommunitiesStore } from "@/features/community";
import { useGameStore } from "@/features/game";
import { useAuthStore } from "@/features/auth";
import { extractFriendEntry, extractFriendRequest } from "@/features/profile/utils";
import { clearSearchCache, fetchSearchResults } from "../api/searchApi";
import {
    type SearchTabCategory,
    type SearchResponse,
    type SearchUser,
    normalizeTabCategory,
} from "../types";
import {
    useFriendsQuery,
    useOutgoingFriendRequestsQuery,
    useSendFriendRequestMutation,
    useCancelFriendRequestMutation,
    useUnfriendMutation,
} from "@/shared/api/useQueries";
import { EmptyState, ErrorState, Pagination, SearchInput, Skeleton, TabBar } from "@/shared/components/ui";
import { SearchGamesSection } from "./results/SearchGamesSection";
import { SearchCommunitiesSection } from "./results/SearchCommunitiesSection";
import { SearchUsersSection } from "./results/SearchUsersSection";
import { SearchPostsSection } from "./results/SearchPostsSection";

const DEFAULT_PAGE_SIZE = 10;
const EMPTY_COUNTS = {
    totalPosts: 0,
    totalUsers: 0,
    totalCommunities: 0,
    totalGames: 0,
};

function createEmptySearchResponse(query: string, type: SearchTabCategory, page: number, size: number): SearchResponse {
    return {
        success: true,
        query,
        type,
        pagination: {
            page,
            size,
            total: 0,
            totalPages: 0,
            hasMore: false,
        },
        data: {
            posts: [],
            users: [],
            communities: [],
            games: [],
        },
        meta: { ...EMPTY_COUNTS },
    };
}

function scrollResultsToTop() {
    const scrollContainer = document.querySelector("[data-scroll-container]") as HTMLElement | null;
    if (scrollContainer) {
        scrollContainer.scrollTo({ top: 0, behavior: "smooth" });
        return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function SearchResultsSkeleton({ activeTab }: { activeTab: SearchTabCategory }) {
    const showGames = activeTab === "all" || activeTab === "games";
    const showCommunities = activeTab === "all" || activeTab === "communities";
    const showUsers = activeTab === "all" || activeTab === "users";
    const showPosts = activeTab === "all" || activeTab === "posts";
    const rowCount = activeTab === "all" ? 2 : 4;

    return (
        <div className="flex flex-col gap-8 animate-fade-in">
            {showGames && (
                <div className="flex flex-col gap-2.5">
                    <Skeleton step={0} className="h-3.5 w-20 rounded" />
                    <div className="flex flex-col gap-1.5">
                        {Array.from({ length: rowCount }).map((_, idx) => (
                            <div
                                key={`sg-skel-${idx}`}
                                className="flex items-center justify-between p-2.5 rounded-xl bg-surface"
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <Skeleton step={0} className="w-14 h-9 sm:w-16 sm:h-10 rounded-lg shrink-0" />
                                    <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                                        <Skeleton step={1} className="h-3.5 w-40 max-w-[70%] rounded" />
                                        <Skeleton step={2} className="h-3 w-28 max-w-[55%] rounded" />
                                    </div>
                                </div>
                                <Skeleton step={3} className="h-7 w-16 rounded-lg shrink-0" />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {showCommunities && (
                <div className="flex flex-col gap-2.5">
                    <Skeleton step={0} className="h-3.5 w-24 rounded" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {Array.from({ length: rowCount }).map((_, idx) => (
                            <div
                                key={`sc-skel-${idx}`}
                                className="flex items-center justify-between p-3 rounded-xl bg-surface"
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <Skeleton step={0} className="w-10 h-10 rounded-xl shrink-0" />
                                    <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                                        <Skeleton step={1} className="h-3.5 w-32 max-w-[75%] rounded" />
                                        <Skeleton step={2} className="h-3 w-24 max-w-[60%] rounded" />
                                    </div>
                                </div>
                                <Skeleton step={3} className="h-7 w-16 rounded-lg shrink-0" />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {showUsers && (
                <div className="flex flex-col gap-2.5">
                    <Skeleton step={0} className="h-3.5 w-20 rounded" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {Array.from({ length: rowCount }).map((_, idx) => (
                            <div
                                key={`su-skel-${idx}`}
                                className="flex items-center justify-between p-3 rounded-xl bg-surface"
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <Skeleton step={0} className="w-10 h-10 rounded-full shrink-0" />
                                    <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                                        <Skeleton step={1} className="h-3.5 w-28 max-w-[70%] rounded" />
                                        <Skeleton step={2} className="h-3 w-24 max-w-[60%] rounded" />
                                    </div>
                                </div>
                                <Skeleton step={3} className="h-7 w-20 rounded-lg shrink-0" />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {showPosts && (
                <div className="flex flex-col gap-2.5">
                    <Skeleton step={0} className="h-3.5 w-20 rounded" />
                    <div className="flex flex-col gap-2">
                        {Array.from({ length: rowCount }).map((_, idx) => (
                            <div
                                key={`sp-skel-${idx}`}
                                className="flex flex-col p-4 rounded-xl bg-surface gap-2"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Skeleton step={0} className="w-6 h-6 rounded-full shrink-0" />
                                        <Skeleton step={1} className="h-3 w-28 rounded" />
                                    </div>
                                    <Skeleton step={2} className="h-3 w-12 rounded" />
                                </div>
                                <Skeleton step={1} className="h-4 w-3/4 rounded" />
                                <div className="flex flex-col gap-1">
                                    <Skeleton step={2} className="h-3 w-full rounded" />
                                    <Skeleton step={3} className="h-3 w-5/6 rounded" />
                                </div>
                                <div className="flex items-center justify-between pt-1">
                                    <div className="flex items-center gap-3">
                                        <Skeleton step={3} className="h-3 w-8 rounded" />
                                        <Skeleton step={4} className="h-3 w-8 rounded" />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Skeleton step={4} className="h-3 w-12 rounded" />
                                        <Skeleton step={5} className="h-3 w-12 rounded" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export const SearchResultsPage = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const sendFriendRequestMutation = useSendFriendRequestMutation();
    const cancelFriendRequestMutation = useCancelFriendRequestMutation();
    const unfriendMutation = useUnfriendMutation();

    const searchParams = useSearch({ strict: false }) as {
        q?: string;
        tab?: SearchTabCategory;
        type?: SearchTabCategory;
        page?: number;
        size?: number;
    };

    const initialQuery = searchParams.q || "";
    const cleanQuery = initialQuery.trim();
    const activeTab = normalizeTabCategory(searchParams.type || searchParams.tab || "all");
    const currentPage = Math.max(1, Number(searchParams.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(searchParams.size) || DEFAULT_PAGE_SIZE));

    const [, startTransition] = useTransition();

    const [draftQuery, setDraftQuery] = useState(initialQuery);
    const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
    if (initialQuery !== prevInitialQuery) {
        setPrevInitialQuery(initialQuery);
        setDraftQuery(initialQuery);
    }

    const handleSearchSubmit = useCallback(
        (e: React.FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            const trimmed = draftQuery.trim();
            startTransition(() => {
                navigate({
                    to: "/search",
                    search: { q: trimmed, tab: activeTab, type: activeTab, page: 1, size: pageSize },
                });
            });
        },
        [draftQuery, activeTab, pageSize, navigate]
    );

    const handleSearchClear = useCallback(() => {
        setDraftQuery("");
        startTransition(() => {
            navigate({
                to: "/search",
                search: { q: "", tab: "all", type: "all", page: 1, size: pageSize },
            });
        });
    }, [pageSize, navigate]);

    // Data stores for client fallback context & live UI state
    const posts = usePostsStore((state) => state.posts);
    const storeCommunities = useCommunitiesStore((state) => state.communities);
    const joinedCommunityIds = useCommunitiesStore((state) => state.joinedCommunityIds);
    const toggleJoinCommunity = useCommunitiesStore((state) => state.toggleJoinCommunity);
    const followedSlugs = useGameStore((state) => state.followedSlugs);
    const toggleFollowGame = useGameStore((state) => state.toggleFollowGame);
    const currentUser = useAuthStore((state) => state.user);
    const isLoggedIn = Boolean(currentUser);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const { data: rawMyFriends = [] } = useFriendsQuery(isLoggedIn);
    const { data: rawOutgoingRequests = [] } = useOutgoingFriendRequestsQuery(isLoggedIn);

    const [localFriendOverrides, setLocalFriendOverrides] = useState<
        Record<string, { isFriend: boolean; isPending: boolean; friendshipId?: string; outgoingRequestId?: string }>
    >({});
    const [pendingFriendUserIds, setPendingFriendUserIds] = useState<Set<string>>(() => new Set());
    const [retryNonce, setRetryNonce] = useState(0);
    const forceRefreshRef = useRef(false);

    // Keep client context in ref to avoid re-triggering search effect on background store changes
    const clientContextRef = useRef({ posts, communities: storeCommunities, users: [] as SearchUser[] });
    useEffect(() => {
        clientContextRef.current = { posts, communities: storeCommunities, users: [] };
    }, [posts, storeCommunities]);

    // Response state from API
    const [searchData, setSearchData] = useState<SearchResponse>(() =>
        createEmptySearchResponse(initialQuery, activeTab, currentPage, pageSize)
    );

    // Persistent category counts across tab switches for current query
    const [categoryCounts, setCategoryCounts] = useState(EMPTY_COUNTS);
    const lastQueryForCountsRef = useRef(cleanQuery);

    const [isLoading, setIsLoading] = useState(false);

    // Fetch search results from /api/search
    useEffect(() => {
        let isMounted = true;

        if (!cleanQuery || cleanQuery.length < 2) {
            Promise.resolve().then(() => {
                if (!isMounted) return;
                lastQueryForCountsRef.current = cleanQuery;
                setSearchData(createEmptySearchResponse(cleanQuery, activeTab, currentPage, pageSize));
                setCategoryCounts(EMPTY_COUNTS);
                setIsLoading(false);
            });
            return () => {
                isMounted = false;
            };
        }

        const shouldForceRefresh = forceRefreshRef.current;
        forceRefreshRef.current = false;

        Promise.resolve().then(() => {
            if (isMounted) setIsLoading(true);
        });

        fetchSearchResults(
            cleanQuery,
            activeTab,
            currentPage,
            pageSize,
            clientContextRef.current,
            shouldForceRefresh ? { forceRefresh: true } : undefined
        )
            .then((res) => {
                if (!isMounted) return;
                setSearchData(res);
                setIsLoading(false);

                if (!res.success) return;

                setCategoryCounts((prev) => {
                    if (cleanQuery !== lastQueryForCountsRef.current) {
                        lastQueryForCountsRef.current = cleanQuery;
                        return {
                            totalGames: res.meta.totalGames,
                            totalCommunities: res.meta.totalCommunities,
                            totalUsers: res.meta.totalUsers,
                            totalPosts: res.meta.totalPosts,
                        };
                    }
                    return {
                        totalGames:
                            activeTab === "all" || activeTab === "games"
                                ? res.meta.totalGames
                                : prev.totalGames || res.meta.totalGames,
                        totalCommunities:
                            activeTab === "all" || activeTab === "communities"
                                ? res.meta.totalCommunities
                                : prev.totalCommunities || res.meta.totalCommunities,
                        totalUsers:
                            activeTab === "all" || activeTab === "users"
                                ? res.meta.totalUsers
                                : prev.totalUsers || res.meta.totalUsers,
                        totalPosts:
                            activeTab === "all" || activeTab === "posts"
                                ? res.meta.totalPosts
                                : prev.totalPosts || res.meta.totalPosts,
                    };
                });
            })
            .catch(() => {
                if (isMounted) {
                    setIsLoading(false);
                }
            });

        return () => {
            isMounted = false;
        };
    }, [cleanQuery, activeTab, currentPage, pageSize, retryNonce]);

    const handleTabChange = useCallback(
        (type: SearchTabCategory) => {
            if (!cleanQuery) return;
            const normalized = normalizeTabCategory(type);
            startTransition(() => {
                navigate({
                    to: "/search",
                    search: { q: cleanQuery, tab: normalized, type: normalized, page: 1, size: pageSize },
                });
            });
        },
        [cleanQuery, pageSize, navigate]
    );

    const handleHotkeyTabChange = useCallback(
        (type: SearchTabCategory) => {
            if (!cleanQuery || overlayManager.getTopOverlay()) return;
            handleTabChange(type);
        },
        [cleanQuery, handleTabChange]
    );

    // Quick tab switching: 1 - 5 (disabled when modals/overlays are open)
    useHotkeys(["1"], () => handleHotkeyTabChange("all"));
    useHotkeys(["2"], () => handleHotkeyTabChange("games"));
    useHotkeys(["3"], () => handleHotkeyTabChange("communities"));
    useHotkeys(["4"], () => handleHotkeyTabChange("users"));
    useHotkeys(["5"], () => handleHotkeyTabChange("posts"));

    const handlePageChange = (newPage: number) => {
        if (newPage === currentPage || newPage < 1 || newPage > searchData.pagination.totalPages) return;
        startTransition(() => {
            navigate({
                to: "/search",
                search: { q: cleanQuery, tab: activeTab, type: activeTab, page: newPage, size: pageSize },
            });
        });
        scrollResultsToTop();
    };

    // Derive live community joined state from Zustand store
    const joinedCommunitySet = useMemo(
        () => new Set(joinedCommunityIds.map((id) => String(id).toLowerCase())),
        [joinedCommunityIds]
    );
    const storeCommunitiesMap = useMemo(() => {
        const map = new Map<string, boolean>();
        storeCommunities.forEach((c) => {
            map.set(String(c.id).toLowerCase(), Boolean(c.joined));
        });
        return map;
    }, [storeCommunities]);

    const resCommunities = useMemo(
        () =>
            searchData.data.communities.map((comm) => {
                const idLower = String(comm.id).toLowerCase();
                const slugLower = comm.slug ? comm.slug.toLowerCase() : "";
                const inStore = storeCommunitiesMap.get(idLower);
                const isJoined =
                    inStore !== undefined
                        ? inStore
                        : joinedCommunitySet.has(idLower) ||
                          (slugLower ? joinedCommunitySet.has(slugLower) : false) ||
                          (!isLoggedIn && Boolean(comm.joined));
                return isJoined === comm.joined ? comm : { ...comm, joined: isJoined };
            }),
        [searchData.data.communities, storeCommunitiesMap, joinedCommunitySet, isLoggedIn]
    );

    // Derive live friendship & outgoing request status for users
    const friendByUserIdMap = useMemo(() => {
        const map = new Map<string, string>();
        if (!Array.isArray(rawMyFriends)) return map;
        rawMyFriends.forEach((item) => {
            const entry = extractFriendEntry(item, currentUser?.id);
            if (entry) {
                const uid = entry.userId || entry.id;
                const fid = entry.friendshipId || entry.id;
                if (uid && fid) map.set(uid, fid);
            }
        });
        return map;
    }, [rawMyFriends, currentUser?.id]);

    const outgoingByUserIdMap = useMemo(() => {
        const map = new Map<string, string>();
        const rawList = Array.isArray(rawOutgoingRequests)
            ? rawOutgoingRequests
            : rawOutgoingRequests && typeof rawOutgoingRequests === "object"
              ? (rawOutgoingRequests as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).items ||
                (rawOutgoingRequests as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).data ||
                (rawOutgoingRequests as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).requests ||
                []
              : [];
        rawList.forEach((item) => {
            const req = extractFriendRequest(item);
            if (req?.userId && req.id) {
                map.set(req.userId, req.id);
            }
        });
        return map;
    }, [rawOutgoingRequests]);

    const resUsers = useMemo(
        () =>
            searchData.data.users.map((user) => {
                const override = localFriendOverrides[user.id];
                if (override) {
                    return {
                        ...user,
                        isFriend: override.isFriend,
                        isPending: override.isPending,
                        friendshipId: override.friendshipId,
                    };
                }
                const friendshipId = friendByUserIdMap.get(user.id) || user.friendshipId;
                const outgoingId = outgoingByUserIdMap.get(user.id);
                const isFriend = Boolean(friendshipId || user.isFriend);
                const isPending = !isFriend && Boolean(outgoingId || user.isPending);
                return {
                    ...user,
                    isFriend,
                    isPending,
                    friendshipId,
                };
            }),
        [searchData.data.users, localFriendOverrides, friendByUserIdMap, outgoingByUserIdMap]
    );

    const toggleFriendStatus = async (targetUser: SearchUser) => {
        if (!requireVerifiedEmail(t("search.addFriend"))) return;
        if (currentUser?.id && targetUser.id === currentUser.id) return;
        if (pendingFriendUserIds.has(targetUser.id)) return;

        const override = localFriendOverrides[targetUser.id];
        const isFriend = Boolean(targetUser.isFriend);
        const isPending = Boolean(targetUser.isPending);
        const friendshipId = override?.friendshipId || friendByUserIdMap.get(targetUser.id) || targetUser.friendshipId;
        const outgoingRequestId = override?.outgoingRequestId || outgoingByUserIdMap.get(targetUser.id);

        setPendingFriendUserIds((prev) => new Set(prev).add(targetUser.id));

        try {
            if (isFriend) {
                if (!friendshipId) {
                    throw new Error(t("common.error"));
                }
                setLocalFriendOverrides((prev) => ({
                    ...prev,
                    [targetUser.id]: { isFriend: false, isPending: false },
                }));
                await unfriendMutation.mutateAsync(friendshipId);
            } else if (isPending) {
                if (!outgoingRequestId) {
                    throw new Error(t("common.error"));
                }
                setLocalFriendOverrides((prev) => ({
                    ...prev,
                    [targetUser.id]: { isFriend: false, isPending: false },
                }));
                await cancelFriendRequestMutation.mutateAsync(outgoingRequestId);
            } else {
                setLocalFriendOverrides((prev) => ({
                    ...prev,
                    [targetUser.id]: { isFriend: false, isPending: true },
                }));
                const created = await sendFriendRequestMutation.mutateAsync({ addresseeId: targetUser.id });
                setLocalFriendOverrides((prev) => ({
                    ...prev,
                    [targetUser.id]: {
                        isFriend: false,
                        isPending: true,
                        outgoingRequestId: created?.id,
                    },
                }));
            }
            clearSearchCache();
        } catch (err) {
            setLocalFriendOverrides((prev) => {
                const next = { ...prev };
                delete next[targetUser.id];
                return next;
            });
            const message = err instanceof Error && err.message ? err.message : t("common.error");
            toast.error(message);
        } finally {
            setPendingFriendUserIds((prev) => {
                const next = new Set(prev);
                next.delete(targetUser.id);
                return next;
            });
        }
    };

    const tabsList: {
        key: SearchTabCategory;
        label: string;
    }[] = [
        { key: "all", label: t("search.tabAll") },
        { key: "games", label: t("search.tabGames") },
        { key: "communities", label: t("search.tabCommunities") },
        { key: "users", label: t("search.tabUsers") },
        { key: "posts", label: t("search.tabPosts") },
    ];

    const { posts: resPosts, games: resGames } = searchData.data;
    const hasVisibleItems =
        resGames.length > 0 || resCommunities.length > 0 || resUsers.length > 0 || resPosts.length > 0;

    return (
        <div className="flex flex-col gap-6 w-full max-w-5xl mx-auto py-4 sm:py-6 px-3 sm:px-6">
            {/* Page Heading + Inline Search Input (always visible when empty, mobile-only when query is active) */}
            <div className="flex flex-col gap-3">
                <h1 className="text-lg sm:text-xl font-bold text-text tracking-tight break-words">
                    {cleanQuery
                        ? `${t("search.resultsFor")} "${cleanQuery}"`
                        : t("common.search", { defaultValue: "Search" })}
                </h1>
                <form
                    onSubmit={handleSearchSubmit}
                    role="search"
                    className={cleanQuery ? "sm:hidden w-full" : "w-full max-w-lg"}
                >
                    <SearchInput
                        value={draftQuery}
                        onChange={setDraftQuery}
                        onClear={handleSearchClear}
                        placeholder={t("search.placeholder", { defaultValue: "Search..." })}
                        ariaLabel={t("common.search", { defaultValue: "Search" })}
                    />
                </form>
            </div>

            {/* Segmented Category Filter Tabs - Only shown when there is a valid search query */}
            {cleanQuery.length >= 2 && (
                <div className="flex items-center">
                    <TabBar<SearchTabCategory>
                        items={tabsList.map((tab) => ({
                            id: tab.key,
                            label: tab.label,
                        }))}
                        value={activeTab}
                        onChange={handleTabChange}
                        ariaLabel={t("search.tabsAria", { defaultValue: "Search categories" })}
                        variant="segmented"
                        layout="scroll"
                    />
                </div>
            )}

            {/* Header when viewing a specific category tab */}
            {activeTab !== "all" && cleanQuery.length >= 2 && !isLoading && searchData.success && (
                <div className="flex items-center justify-between pb-1">
                    <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                        {tabsList.find((tabItem) => tabItem.key === activeTab)?.label} · {searchData.pagination.total} {t("common.results")}
                    </span>
                </div>
            )}

            {/* Loading Indicator - Card-Matched Skeletons */}
            {isLoading && <SearchResultsSkeleton activeTab={activeTab} />}

            {/* Results Section */}
            {!isLoading && (
                !cleanQuery ? (
                    <EmptyState
                        variant="plain"
                        title={t("search.emptyPromptTitle")}
                        description={t("search.emptyPromptDesc")}
                    />
                ) : cleanQuery.length < 2 ? (
                    <EmptyState
                        variant="plain"
                        title={t("search.queryTooShort")}
                    />
                ) : !searchData.success ? (
                    <ErrorState
                        variant="plain"
                        message={searchData.error || t("common.error")}
                        retryLabel={t("common.retry")}
                        onRetry={() => {
                            forceRefreshRef.current = true;
                            setRetryNonce((n) => n + 1);
                        }}
                    />
                ) : searchData.pagination.total === 0 ? (
                    <EmptyState
                        variant="plain"
                        title={t("search.noResultsTitle")}
                        description={t("search.noResultsDesc")}
                    />
                ) : !hasVisibleItems ? (
                    <EmptyState
                        variant="plain"
                        title={t("search.noResultsTitle")}
                        action={
                            currentPage > 1 ? (
                                <button
                                    type="button"
                                    onClick={() => handlePageChange(1)}
                                    className="px-4 py-1.5 rounded-lg bg-surface-inner hover:bg-surface-hover text-xs font-semibold text-text transition-colors cursor-pointer"
                                >
                                    {t("pagination.pageSummary", { page: 1, totalPages: Math.max(1, searchData.pagination.totalPages) })}
                                </button>
                            ) : undefined
                        }
                    />
                ) : (
                    <div className="flex flex-col gap-10">
                        {(activeTab === "all" || activeTab === "games") && (
                            <SearchGamesSection
                                games={resGames}
                                followedSlugs={followedSlugs}
                                showViewAll={activeTab === "all" && resGames.length < categoryCounts.totalGames}
                                totalGames={categoryCounts.totalGames}
                                onViewAll={() => handleTabChange("games")}
                                onOpenGame={(slug) => navigate({ to: "/game/$gameSlug", params: { gameSlug: slug } })}
                                onToggleFollow={(slug) => {
                                    if (!isLoggedIn) {
                                        navigate({ to: "/auth" });
                                        return;
                                    }
                                    toggleFollowGame(slug);
                                }}
                                t={t}
                            />
                        )}

                        {(activeTab === "all" || activeTab === "communities") && (
                            <SearchCommunitiesSection
                                communities={resCommunities}
                                showViewAll={activeTab === "all" && resCommunities.length < categoryCounts.totalCommunities}
                                totalCommunities={categoryCounts.totalCommunities}
                                onViewAll={() => handleTabChange("communities")}
                                onOpenCommunity={(communityId) =>
                                    navigate({ to: "/community/$communityId", params: { communityId } })
                                }
                                onToggleJoin={(id) => {
                                    if (!requireVerifiedEmail(t("searchExtra.actionJoinCommunity"))) return;
                                    toggleJoinCommunity(id);
                                }}
                                t={t}
                            />
                        )}

                        {(activeTab === "all" || activeTab === "users") && (
                            <SearchUsersSection
                                users={resUsers}
                                currentUserId={currentUser?.id}
                                pendingActionUserIds={pendingFriendUserIds}
                                showViewAll={activeTab === "all" && resUsers.length < categoryCounts.totalUsers}
                                totalUsers={categoryCounts.totalUsers}
                                onViewAll={() => handleTabChange("users")}
                                onOpenProfile={(profileParam) =>
                                    navigate({ to: "/profile/$userId", params: { userId: profileParam } })
                                }
                                onToggleFriend={toggleFriendStatus}
                                t={t}
                            />
                        )}

                        {(activeTab === "all" || activeTab === "posts") && (
                            <SearchPostsSection
                                posts={resPosts}
                                showViewAll={activeTab === "all" && resPosts.length < categoryCounts.totalPosts}
                                totalPosts={categoryCounts.totalPosts}
                                onViewAll={() => handleTabChange("posts")}
                                onOpenPost={(postId) => navigate({ to: "/post/$postId", params: { postId: String(postId) } })}
                                t={t}
                            />
                        )}

                        {/* Pagination Bar (Only for specific category tabs) */}
                        {activeTab !== "all" && searchData.pagination.totalPages > 1 && (
                            <Pagination
                                currentPage={searchData.pagination.page}
                                totalPages={searchData.pagination.totalPages}
                                onPageChange={handlePageChange}
                                totalItems={searchData.pagination.total}
                                itemsPerPage={pageSize}
                            />
                        )}
                    </div>
                )
            )}
        </div>
    );
};
