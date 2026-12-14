import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { CreateLibraryGameDto, LibraryGameDto } from "@/shared/api/types";
import { mapGameDtoToGameData } from "@/shared/api/types";
import { extractPaginationMeta } from "@/shared/api/extractors";
import {
    useDeleteLibraryGameMutation,
    useGamesQuery,
    useMyLibraryGamesQuery,
    useSearchGamesQuery,
} from "@/shared/api/useQueries";
import { useAuthStore } from "@/features/auth";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { useGameStore } from "../store/useGameStore";
import type { GameData } from "../types";
import {
    type CatalogFilterType,
    type CatalogSortType,
    type LibraryFilterType,
    type LibrarySortType,
    type MyGamesTabType,
    buildLibraryGameDto,
    createLibraryOwnershipIndex,
    extractGamesList,
    filterAndSortLibraryGames,
    filterCatalogGames,
    resolveSlugsToGames,
} from "../utils/gameHubHelpers";
import { useUpsertLibraryGame } from "./useUpsertLibraryGame";

export const DISCOVER_PAGE_LIMIT = 24;

export function useMyGamesHub() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const currentUser = useAuthStore((s) => s.user);
    const isLoggedIn = Boolean(currentUser);

    const followedSlugs = useGameStore((s) => s.followedSlugs);
    const quickAccessSlugs = useGameStore((s) => s.quickAccessSlugs);

    const [selectedTab, setSelectedTab] = useState<MyGamesTabType | null>(null);
    const activeTab: MyGamesTabType = selectedTab ?? (isLoggedIn ? "library" : "discover");
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [libraryFilter, setLibraryFilter] = useState<LibraryFilterType>("all");
    const [librarySort, setLibrarySort] = useState<LibrarySortType>("hours_desc");
    const [catalogFilter, setCatalogFilter] = useState<CatalogFilterType>("all");
    const [catalogSort, setCatalogSort] = useState<CatalogSortType>("default");
    const [discoverPage, setDiscoverPage] = useState(1);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [addingSlugs, setAddingSlugs] = useState<string[]>([]);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(searchQuery.trim());
        }, 250);
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    // 1. Personal Library
    const {
        data: rawLibraryGames = [],
        isLoading: isLibraryLoading,
        isError: isLibraryError,
        refetch: refetchLibrary,
    } = useMyLibraryGamesQuery({ enabled: isLoggedIn });

    const libraryGames = useMemo<LibraryGameDto[]>(() => {
        return Array.isArray(rawLibraryGames) ? rawLibraryGames : [];
    }, [rawLibraryGames]);

    // 2. Discover Catalog
    const {
        data: apiGamesData,
        isLoading: isCatalogLoading,
        isError: isCatalogError,
        refetch: refetchCatalog,
    } = useGamesQuery({ page: discoverPage, limit: DISCOVER_PAGE_LIMIT });

    const catalogGames = useMemo<GameData[]>(() => {
        return extractGamesList(apiGamesData).map((item) => mapGameDtoToGameData(item));
    }, [apiGamesData]);

    const discoverPagination = useMemo(
        () => extractPaginationMeta(apiGamesData, catalogGames.length, discoverPage, DISCOVER_PAGE_LIMIT),
        [apiGamesData, catalogGames.length, discoverPage]
    );

    // 3. Remote Unified Search (Discover tab)
    const isRemoteDiscoverSearch = activeTab === "discover" && debouncedSearch.length >= 2;
    const { data: remoteSearchData, isFetching: isDiscoverSearching } = useSearchGamesQuery(
        debouncedSearch,
        1,
        DISCOVER_PAGE_LIMIT,
        { enabled: isRemoteDiscoverSearch }
    );

    const discoverSourceGames = useMemo<GameData[]>(() => {
        if (isRemoteDiscoverSearch && remoteSearchData) {
            return extractGamesList(remoteSearchData).map((item) => mapGameDtoToGameData(item));
        }
        return catalogGames;
    }, [isRemoteDiscoverSearch, remoteSearchData, catalogGames]);

    // Merge all cached game lists/details from React Query so Following resolves cross-page/search games
    const allKnownCatalogGames = useMemo<GameData[]>(() => {
        const byKey = new Map<string, GameData>();
        const addGame = (game: GameData) => {
            const key = game.appid ? `app:${game.appid}` : `slug:${game.slug.toLowerCase()}`;
            if (!byKey.has(key)) byKey.set(key, game);
        };

        for (const g of catalogGames) addGame(g);
        for (const g of discoverSourceGames) addGame(g);

        const cachedQueries = queryClient.getQueriesData({ queryKey: ["games"] });
        for (const [, cachedData] of cachedQueries) {
            if (!cachedData) continue;
            const list = extractGamesList(cachedData);
            if (list.length > 0) {
                for (const item of list) addGame(mapGameDtoToGameData(item));
            } else if (typeof cachedData === "object" && "name" in (cachedData as Record<string, unknown>)) {
                addGame(mapGameDtoToGameData(cachedData as Record<string, unknown>));
            }
        }

        return Array.from(byKey.values());
    }, [catalogGames, discoverSourceGames, queryClient]);

    // 4. O(1) Lookups & Derived Views
    const addingSlugSet = useMemo(() => new Set(addingSlugs), [addingSlugs]);
    const ownershipIndex = useMemo(
        () => createLibraryOwnershipIndex(libraryGames),
        [libraryGames]
    );

    const filteredLibraryGames = useMemo(
        () =>
            filterAndSortLibraryGames(libraryGames, {
                search: searchQuery,
                filter: libraryFilter,
                sort: librarySort,
                catalogGames: allKnownCatalogGames,
            }),
        [libraryGames, searchQuery, libraryFilter, librarySort, allKnownCatalogGames]
    );

    const followingGames = useMemo<GameData[]>(
        () => resolveSlugsToGames(followedSlugs, allKnownCatalogGames, libraryGames),
        [followedSlugs, allKnownCatalogGames, libraryGames]
    );

    const filteredFollowingGames = useMemo(
        () =>
            filterCatalogGames(followingGames, {
                search: searchQuery,
                filter: catalogFilter === "followed" ? "all" : catalogFilter,
                sort: catalogSort,
                followedSlugs,
                quickAccessSlugs,
            }),
        [followingGames, searchQuery, catalogFilter, catalogSort, followedSlugs, quickAccessSlugs]
    );

    const filteredDiscoverGames = useMemo(
        () =>
            filterCatalogGames(discoverSourceGames, {
                search: isRemoteDiscoverSearch ? "" : searchQuery,
                filter: catalogFilter,
                sort: catalogSort,
                followedSlugs,
                quickAccessSlugs,
            }),
        [
            discoverSourceGames,
            isRemoteDiscoverSearch,
            searchQuery,
            catalogFilter,
            catalogSort,
            followedSlugs,
            quickAccessSlugs,
        ]
    );

    const hasActiveFilters = useMemo(() => {
        if (searchQuery.trim().length > 0) return true;
        if (activeTab === "library") return libraryFilter !== "all";
        return catalogFilter !== "all";
    }, [activeTab, searchQuery, libraryFilter, catalogFilter]);

    const resetFilters = () => {
        setSearchQuery("");
        setLibraryFilter("all");
        setCatalogFilter("all");
        setDiscoverPage(1);
    };

    // 5. Mutations & Handlers
    const { saveLibraryGame, isSaving: isSavingModal } = useUpsertLibraryGame();
    const deleteLibraryMutation = useDeleteLibraryGameMutation();

    const handleTabChange = (tab: MyGamesTabType) => {
        setSelectedTab(tab);
        setSearchQuery("");
        setLibraryFilter("all");
        setCatalogFilter("all");
    };

    const handleSearchChange = (value: string) => {
        setSearchQuery(value);
        if (activeTab === "discover" && discoverPage !== 1) {
            setDiscoverPage(1);
        }
    };

    const handleCatalogFilterChange = (filter: CatalogFilterType) => {
        setCatalogFilter(filter);
        if (activeTab === "discover" && discoverPage !== 1) {
            setDiscoverPage(1);
        }
    };

    const handleQuickAddToLibrary = async (game: GameData) => {
        if (!isLoggedIn) {
            toast.info(t("game.myGames.loginRequiredAction"));
            navigate({ to: "/auth" });
            return;
        }

        const key = game.slug.toLowerCase();
        if (addingSlugSet.has(key)) return;

        setAddingSlugs((prev) => (prev.includes(key) ? prev : [...prev, key]));
        try {
            await saveLibraryGame({ dto: buildLibraryGameDto(game) });
            toast.success(t("game.myGames.addedToLibraryToast", { name: game.name }));
        } catch (err: unknown) {
            const msg = (err as { message?: string })?.message || t("game.myGames.saveError");
            toast.error(msg);
        } finally {
            setAddingSlugs((prev) => prev.filter((item) => item !== key));
        }
    };

    const handleSaveModal = async ({ id, dto }: { id?: string; dto: CreateLibraryGameDto }) => {
        await saveLibraryGame({ id, dto });
        toast.success(
            id
                ? t("game.myGames.updatedSuccess")
                : t("game.myGames.addedToLibraryToast", { name: dto.name })
        );
    };

    const handleDeleteLibraryGame = async (id: string) => {
        setDeletingId(id);
        try {
            await deleteLibraryMutation.mutateAsync(id);
            toast.success(t("game.myGames.removedSuccess"));
        } catch (err: unknown) {
            const msg = (err as { message?: string })?.message || t("game.myGames.removeError");
            toast.error(msg);
        } finally {
            setDeletingId(null);
        }
    };

    const [editingEntry, setEditingEntry] = useState<LibraryGameDto | null>(null);

    const openAddModal = () => {
        if (!isLoggedIn) {
            toast.info(t("game.myGames.loginRequiredAction"));
            navigate({ to: "/auth" });
            return;
        }
        setEditingEntry(null);
        setIsModalOpen(true);
    };

    const openEditModal = (entry: LibraryGameDto) => {
        if (!isLoggedIn) {
            toast.info(t("game.myGames.loginRequiredAction"));
            navigate({ to: "/auth" });
            return;
        }
        setEditingEntry(entry);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (isSavingModal) return;
        setIsModalOpen(false);
        setEditingEntry(null);
    };

    return {
        isLoggedIn,
        activeTab,
        handleTabChange,
        searchQuery,
        setSearchQuery: handleSearchChange,
        libraryFilter,
        setLibraryFilter,
        librarySort,
        setLibrarySort,
        catalogFilter,
        setCatalogFilter: handleCatalogFilterChange,
        catalogSort,
        setCatalogSort,
        discoverPage,
        setDiscoverPage,
        followedSlugs,
        quickAccessSlugs,
        addingSlugSet,
        ownershipIndex,
        hasActiveFilters,
        resetFilters,
        libraryGames,
        filteredLibraryGames,
        isLibraryLoading,
        isLibraryError,
        refetchLibrary,
        catalogGames: allKnownCatalogGames,
        discoverPagination,
        isCatalogLoading,
        isCatalogError,
        refetchCatalog,
        isRemoteDiscoverSearch,
        isDiscoverSearching,
        hasRemoteSearchData: Boolean(remoteSearchData),
        filteredFollowingGames,
        filteredDiscoverGames,
        deletingId,
        isModalOpen,
        editingEntry,
        isSavingModal,
        openAddModal,
        openEditModal,
        closeModal,
        handleQuickAddToLibrary,
        handleSaveModal,
        handleDeleteLibraryGame,
    };
}
