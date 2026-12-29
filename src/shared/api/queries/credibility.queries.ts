import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isApiEnabled } from "../client";
import { badgesApi, credibilityApi } from "../endpoints/credibility.api";
import type {
    BrigadeIncidentQueryParams,
    DttLedgerQueryParams,
    GrantBadgeAdminDto,
    PinBadgesDto,
    ResolveBrigadeIncidentDto,
    RevokeBadgeAdminDto,
} from "../types/credibility.types";
import { QUERY_KEYS } from "./queryKeys";

export function useCredibilityRanksQuery(options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.credibilityRanks,
        queryFn: () => credibilityApi.getRanksCatalog(),
        enabled: (options?.enabled ?? true) && isApiEnabled(),
        staleTime: 1000 * 60 * 60,
    });
}

export function useMyCredibilityQuery(options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.myCredibility,
        queryFn: () => credibilityApi.getMyCredibility(),
        enabled: (options?.enabled ?? true) && isApiEnabled(),
        staleTime: 1000 * 30,
    });
}

export function useUserCredibilityQuery(userId?: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.userCredibility(userId || ""),
        queryFn: () => credibilityApi.getUserCredibility(userId!),
        enabled: Boolean(userId) && (options?.enabled ?? true) && isApiEnabled(),
        staleTime: 1000 * 60,
    });
}

export function useMyDttLedgerQuery(
    params?: DttLedgerQueryParams,
    options?: { enabled?: boolean }
) {
    return useQuery({
        queryKey: QUERY_KEYS.myDttLedger(params as Record<string, unknown> | undefined),
        queryFn: () => credibilityApi.getMyLedger(params),
        enabled: (options?.enabled ?? true) && isApiEnabled(),
        placeholderData: keepPreviousData,
        staleTime: 1000 * 30,
    });
}

export function useBadgeCatalogQuery(options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.badgeCatalog,
        queryFn: () => badgesApi.getCatalog(),
        enabled: (options?.enabled ?? true) && isApiEnabled(),
        staleTime: 1000 * 60 * 60,
    });
}

export function useUserBadgesQuery(userId?: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.userBadges(userId || ""),
        queryFn: () => badgesApi.getUserBadges(userId!),
        enabled: Boolean(userId) && (options?.enabled ?? true) && isApiEnabled(),
        staleTime: 1000 * 60,
    });
}

export function usePinBadgesMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (badgeIdsOrPayload: string[] | PinBadgesDto) =>
            badgesApi.updatePinnedBadges(badgeIdsOrPayload),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["badges", "users"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.myProfile });
            void queryClient.invalidateQueries({ queryKey: ["profiles"] });
        },
    });
}

export function useBrigadeIncidentsQuery(
    params?: BrigadeIncidentQueryParams,
    options?: { enabled?: boolean }
) {
    return useQuery({
        queryKey: QUERY_KEYS.brigadeIncidents(params as Record<string, unknown> | undefined),
        queryFn: () => credibilityApi.getBrigadeIncidents(params),
        enabled: (options?.enabled ?? true) && isApiEnabled(),
        placeholderData: keepPreviousData,
        staleTime: 1000 * 30,
    });
}

export function useResolveBrigadeIncidentMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: ResolveBrigadeIncidentDto }) =>
            credibilityApi.resolveBrigadeIncident(id, data),
        onSuccess: () => {
            void queryClient.invalidateQueries({
                queryKey: ["credibility", "moderation", "brigade-incidents"],
            });
            void queryClient.invalidateQueries({ queryKey: ["credibility"] });
            void queryClient.invalidateQueries({ queryKey: ["posts"] });
            void queryClient.invalidateQueries({ queryKey: ["comments"] });
        },
    });
}

export function useGrantBadgeAdminMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: GrantBadgeAdminDto) => badgesApi.grantBadgeAdmin(data),
        onSuccess: (_res, variables) => {
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.userBadges(variables.userId),
            });
            void queryClient.invalidateQueries({ queryKey: ["profiles"] });
            void queryClient.invalidateQueries({ queryKey: ["credibility"] });
        },
    });
}

export function useRevokeBadgeAdminMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: RevokeBadgeAdminDto) => badgesApi.revokeBadgeAdmin(data),
        onSuccess: (_res, variables) => {
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.userBadges(variables.userId),
            });
            void queryClient.invalidateQueries({ queryKey: ["profiles"] });
            void queryClient.invalidateQueries({ queryKey: ["credibility"] });
        },
    });
}
