import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isApiEnabled } from "../client";
import { steamApi } from "../endpoints/auth.api";
import type { SteamInitLinkDto } from "../types/auth.types";
import { QUERY_KEYS } from "./queryKeys";

/** Fetches the current user's Steam link status and optionally live Steam owned games. */
export function useMySteamStatusQuery(options?: { enabled?: boolean; includeGames?: boolean }) {
    const includeGames = options?.includeGames !== false;
    return useQuery({
        queryKey: [...QUERY_KEYS.steamStatus, includeGames ? "with-games" : "status-only"] as const,
        queryFn: () => steamApi.getStatus({ includeGames }),
        enabled: (options?.enabled ?? true) && isApiEnabled(),
        staleTime: 1000 * 60 * 5,
        retry: false,
    });
}

/** Fetches another user's live Steam library if their profile visibility permits it. */
export function useUserSteamLibraryQuery(userId?: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.userSteamLibrary(userId || ""),
        queryFn: () => steamApi.getUserLibrary(userId!, false),
        enabled: Boolean(userId) && (options?.enabled ?? true) && isApiEnabled(),
        staleTime: 1000 * 60 * 5,
        retry: false,
    });
}

/** Refreshes the user's Steam owned-games list from Steam Web API and updates cache. */
export function useRefreshSteamStatusMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => steamApi.getStatus({ refresh: true, includeGames: true }),
        onSuccess: (data) => {
            queryClient.setQueryData([...QUERY_KEYS.steamStatus, "with-games"], data);
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.steamStatus });
            void queryClient.invalidateQueries({ queryKey: ["users", "steam-library"] });
            void queryClient.invalidateQueries({ queryKey: ["profiles", "passport"] });
        },
    });
}

/** Initiates Steam OpenID 2.0 account linking and returns the redirect URL. */
export function useInitSteamLinkMutation() {
    return useMutation({
        mutationFn: (dto?: SteamInitLinkDto) => steamApi.initLink(dto),
    });
}
