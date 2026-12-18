import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isApiEnabled } from "@/shared/api/client";
import { useMySteamStatusQuery } from "@/shared/api/queries/steam.queries";
import type { LibraryGameDto, SteamOwnedGameDto } from "@/shared/api/types";
import { mapGameDtoToGameData } from "@/shared/api/types";
import {
    useGamesQuery,
    useMyLibraryGamesQuery,
} from "@/shared/api/useQueries";
import { useAuthStore } from "@/features/auth";
import { useGameStore } from "../store/useGameStore";
import type { GameData } from "../types";
import {
    type CatalogFilterType,
    type CatalogSortType,
    type LibraryFilterType,
    type LibrarySortType,
    type MyGamesTabType,
    extractGamesList,
    filterAndSortLibraryGames,
    filterCatalogGames,
    filterSyncedSteamLibraryGames,
    isSteamCatalogGame,
    resolveSlugsToGames,
} from "../utils/gameHubHelpers";
import { isLowResSteamIconUrl } from "@/features/steam/utils/steamLinkHelpers";

const CATALOG_QUERY_LIMIT = 24;

export function useMyGamesHub() {
    const queryClient = useQueryClient();

    const currentUser = useAuthStore((s) => s.user);
    const isLoggedIn = Boolean(currentUser);

    const followedSlugs = useGameStore((s) => s.followedSlugs);
    const quickAccessSlugs = useGameStore((s) => s.quickAccessSlugs);

    const [activeTab, setActiveTab] = useState<MyGamesTabType>("library");
    const [searchQuery, setSearchQuery] = useState("");
    const [libraryFilter, setLibraryFilter] = useState<LibraryFilterType>("all");
    const [librarySort, setLibrarySort] = useState<LibrarySortType>("hours_desc");
    const [catalogFilter, setCatalogFilter] = useState<CatalogFilterType>("all");
    const [catalogSort, setCatalogSort] = useState<CatalogSortType>("default");

    // 1. Personal Library & Linked Steam Account
    const {
        data: rawLibraryGames = [],
        isLoading: isRawLibraryLoading,
        isError: isLibraryError,
        refetch: refetchLibrary,
    } = useMyLibraryGamesQuery({ enabled: isLoggedIn });

    const { data: steamStatus, isLoading: isSteamLoading } = useMySteamStatusQuery({
        enabled: isLoggedIn,
        includeGames: true,
    });

    const syncedSteamAppidSet = useMemo(() => {
        if (!steamStatus) return null;
        if (!steamStatus.linked || !Array.isArray(steamStatus.games)) {
            return new Set<string>();
        }
        return new Set(steamStatus.games.map((g) => String(g.appid)));
    }, [steamStatus]);

    const steamGamesByAppid = useMemo(() => {
        const map = new Map<string, SteamOwnedGameDto>();
        if (steamStatus?.linked && Array.isArray(steamStatus.games)) {
            for (const game of steamStatus.games) {
                map.set(String(game.appid), game);
            }
        }
        return map;
    }, [steamStatus]);

    const libraryGames = useMemo<LibraryGameDto[]>(() => {
        const list = Array.isArray(rawLibraryGames) ? rawLibraryGames : [];
        return filterSyncedSteamLibraryGames(list, syncedSteamAppidSet).map((entry) => {
            const steamMatch = entry.gameAppid ? steamGamesByAppid.get(String(entry.gameAppid).trim()) : undefined;
            if (steamMatch?.logoUrl && !isLowResSteamIconUrl(steamMatch.logoUrl)) {
                return { ...entry, logo: steamMatch.logoUrl };
            }
            return entry;
        });
    }, [rawLibraryGames, syncedSteamAppidSet, steamGamesByAppid]);

    const isLibraryLoading =
        isRawLibraryLoading || (isLoggedIn && isApiEnabled() && isSteamLoading && !steamStatus);

    // 2. Catalog metadata for artwork/community matching & Following resolution
    const { data: apiGamesData } = useGamesQuery({ page: 1, limit: CATALOG_QUERY_LIMIT });

    const catalogGames = useMemo<GameData[]>(() => {
        return extractGamesList(apiGamesData).map((item) => mapGameDtoToGameData(item));
    }, [apiGamesData]);

    // Merge all cached game lists/details from React Query so Following resolves cross-page/search games
    const allKnownCatalogGames = useMemo<GameData[]>(() => {
        const byKey = new Map<string, GameData>();
        const addGame = (game: GameData) => {
            const key = game.appid ? `app:${game.appid}` : `slug:${game.slug.toLowerCase()}`;
            if (!byKey.has(key)) byKey.set(key, game);
        };

        for (const g of catalogGames) addGame(g);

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
    }, [catalogGames, queryClient]);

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

    const steamGamesList = useMemo(
        () => (steamStatus?.linked && Array.isArray(steamStatus.games) ? steamStatus.games : []),
        [steamStatus]
    );

    const followingGames = useMemo<GameData[]>(
        () =>
            resolveSlugsToGames(
                followedSlugs,
                allKnownCatalogGames,
                libraryGames,
                undefined,
                steamGamesList
            ).filter(isSteamCatalogGame),
        [followedSlugs, allKnownCatalogGames, libraryGames, steamGamesList]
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

    const hasActiveFilters = useMemo(() => {
        if (searchQuery.trim().length > 0) return true;
        if (activeTab === "library") return libraryFilter !== "all";
        return catalogFilter !== "all";
    }, [activeTab, searchQuery, libraryFilter, catalogFilter]);

    const resetFilters = () => {
        setSearchQuery("");
        setLibraryFilter("all");
        setCatalogFilter("all");
    };

    const handleTabChange = (tab: MyGamesTabType) => {
        setActiveTab(tab);
        setSearchQuery("");
        setLibraryFilter("all");
        setCatalogFilter("all");
    };

    return {
        isLoggedIn,
        activeTab,
        handleTabChange,
        searchQuery,
        setSearchQuery,
        libraryFilter,
        setLibraryFilter,
        librarySort,
        setLibrarySort,
        catalogFilter,
        setCatalogFilter,
        catalogSort,
        setCatalogSort,
        followedSlugs,
        followingGamesCount: followingGames.length,
        hasActiveFilters,
        resetFilters,
        libraryGames,
        filteredLibraryGames,
        isLibraryLoading,
        isLibraryError,
        refetchLibrary,
        catalogGames: allKnownCatalogGames,
        filteredFollowingGames,
    };
}
