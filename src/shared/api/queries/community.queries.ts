import { communitiesApi, communityMembersApi } from "../endpoints/community.api";
import type { CommunityMemberActionDto, CreateCommunityDto, CreateCommunityInviteDto, GetCommunitiesParams, GetCommunityMembersParams, SearchCommunityMembersParams, UpdateCommunityDto } from "../types/community.types";
import { QUERY_KEYS } from "./queryKeys";
import { extractMemberList } from "../extractors";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// -------------------------------------------------------------
// 3. Hooks for Communities
// -------------------------------------------------------------
export function useCommunitiesQuery(params?: GetCommunitiesParams, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.communities(params as unknown as Record<string, unknown> | undefined),
        queryFn: () => communitiesApi.getAll(params),
        ...options,
    });
}

export function useCommunityDetailQuery(id: string) {
    return useQuery({
        queryKey: QUERY_KEYS.communityById(id),
        queryFn: () => communitiesApi.getById(id),
        enabled: Boolean(id),
    });
}

export function useSearchCommunitiesQuery(params?: {
    search?: string;
    category?: string;
    featured?: boolean;
    page?: number;
    limit?: number;
}) {
    return useQuery({
        queryKey: QUERY_KEYS.communitySearch(params),
        queryFn: () => communitiesApi.getAll(params),
    });
}

export function useCreateCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateCommunityDto) => communitiesApi.create(data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useUpdateCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateCommunityDto }) =>
            communitiesApi.update(id, data),
        onSuccess: (_data, { id }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityById(id) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useDeleteCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => communitiesApi.delete(id),
        onSuccess: (_data, id) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityById(id) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useJoinCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (communityId: string) => communitiesApi.join(communityId),
        onSuccess: (_data, communityId) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityById(communityId) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useLeaveCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (communityId: string) => communitiesApi.leave(communityId),
        onSuccess: (_data, communityId) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityById(communityId) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useCommunityStatsQuery(communityId: string) {
    return useQuery({
        queryKey: QUERY_KEYS.communityStats(communityId),
        queryFn: () => communitiesApi.getStats(communityId),
        enabled: Boolean(communityId),
    });
}

export function useSuspendCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (communityId: string) => communitiesApi.suspend(communityId),
        onSuccess: (_data, communityId) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityById(communityId) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useArchiveCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (communityId: string) => communitiesApi.archive(communityId),
        onSuccess: (_data, communityId) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityById(communityId) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useReactivateCommunityMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (communityId: string) => communitiesApi.reactivate(communityId),
        onSuccess: (_data, communityId) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityById(communityId) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

export function useCommunityModerationLogsQuery(communityId: string, params?: { page?: number; limit?: number }) {
    return useQuery({
        queryKey: QUERY_KEYS.communityModerationLogs(communityId, params as Record<string, unknown>),
        queryFn: () => communityMembersApi.getModerationLogs(communityId, params),
        enabled: Boolean(communityId),
    });
}

function getNextMemberPageParam(lastPage: unknown, limit: number, lastPageParam: unknown): number | undefined {
    if (lastPage && typeof lastPage === "object" && "meta" in lastPage && lastPage.meta) {
        const meta = (lastPage as { meta?: { page?: number; totalPages?: number; hasNextPage?: boolean } }).meta;
        if (typeof meta?.hasNextPage === "boolean") {
            const currentPage = typeof meta.page === "number" ? meta.page : (typeof lastPageParam === "number" ? lastPageParam : 1);
            return meta.hasNextPage ? currentPage + 1 : undefined;
        }
        if (typeof meta?.page === "number" && typeof meta?.totalPages === "number") {
            return meta.page < meta.totalPages ? meta.page + 1 : undefined;
        }
    }
    const items = extractMemberList(lastPage);
    if (items.length < limit) return undefined;
    return (typeof lastPageParam === "number" ? lastPageParam : 1) + 1;
}

export function useCommunityMembersQuery(communityId: string, params?: GetCommunityMembersParams, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.communityMembers(communityId, params as Record<string, unknown>),
        queryFn: () => communityMembersApi.getMembers(communityId, params),
        enabled: (options?.enabled ?? true) && Boolean(communityId),
    });
}

export function useInfiniteCommunityMembersQuery(
    communityId: string,
    params?: Omit<GetCommunityMembersParams, "page">,
    options?: { enabled?: boolean },
) {
    const limit = params?.limit ?? 20;
    return useInfiniteQuery({
        queryKey: ["communities", communityId, "members", "infinite", params || {}],
        queryFn: ({ pageParam = 1 }) =>
            communityMembersApi.getMembers(communityId, {
                ...params,
                page: pageParam as number,
                limit,
            }),
        initialPageParam: 1,
        getNextPageParam: (lastPage, _allPages, lastPageParam) =>
            getNextMemberPageParam(lastPage, limit, lastPageParam),
        enabled: (options?.enabled ?? true) && Boolean(communityId),
    });
}

export function usePendingMembersQuery(communityId: string, params?: GetCommunityMembersParams, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: ["communities", communityId, "members", "pending", params || {}],
        queryFn: () => communityMembersApi.getPendingMembers(communityId, params),
        enabled: (options?.enabled ?? true) && Boolean(communityId),
    });
}

export function useMutedMembersQuery(communityId: string, params?: GetCommunityMembersParams, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: ["communities", communityId, "members", "muted", params || {}],
        queryFn: () => communityMembersApi.getMutedMembers(communityId, params),
        enabled: (options?.enabled ?? true) && Boolean(communityId),
    });
}

export function useBannedMembersQuery(communityId: string, params?: GetCommunityMembersParams, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: ["communities", communityId, "members", "banned", params || {}],
        queryFn: () => communityMembersApi.getBannedMembers(communityId, params),
        enabled: (options?.enabled ?? true) && Boolean(communityId),
    });
}

export function useCommunityMemberMeQuery(communityId: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.communityMemberMe(communityId),
        queryFn: () => communityMembersApi.me(communityId),
        enabled: (options?.enabled ?? true) && Boolean(communityId),
        staleTime: 1000 * 60 * 5, // 5 mins cache
    });
}

export function useSearchCommunityMembersQuery(communityId: string, params: SearchCommunityMembersParams, options?: { enabled?: boolean }) {
    const keyword = params.keyword.trim();
    return useQuery({
        queryKey: QUERY_KEYS.communityMembersSearch(communityId, keyword, params as unknown as Record<string, unknown>),
        queryFn: () => communityMembersApi.search(communityId, params),
        enabled: (options?.enabled ?? true) && Boolean(communityId) && keyword.length >= 1,
    });
}

export function useInfiniteSearchCommunityMembersQuery(
    communityId: string,
    params: Omit<SearchCommunityMembersParams, "page">,
    options?: { enabled?: boolean },
) {
    const limit = params.limit ?? 20;
    const keyword = params.keyword.trim();
    return useInfiniteQuery({
        queryKey: ["communities", communityId, "members", "search", "infinite", keyword, params],
        queryFn: ({ pageParam = 1 }) =>
            communityMembersApi.search(communityId, {
                ...params,
                keyword,
                page: pageParam as number,
                limit,
            }),
        initialPageParam: 1,
        getNextPageParam: (lastPage, _allPages, lastPageParam) =>
            getNextMemberPageParam(lastPage, limit, lastPageParam),
        enabled: (options?.enabled ?? true) && Boolean(communityId) && keyword.length >= 1,
    });
}

export function useApproveJoinRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId, data }: { communityId: string; memberId?: string; data?: CommunityMemberActionDto }) =>
            communityMembersApi.approveJoinRequest(communityId, memberId || data?.memberId || data?.userId || ""),
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(communityId) });
        },
    });
}

export function useRejectJoinRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId, data }: { communityId: string; memberId?: string; data?: CommunityMemberActionDto }) =>
            communityMembersApi.rejectJoinRequest(communityId, memberId || data?.memberId || data?.userId || ""),
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(communityId) });
        },
    });
}

export function useKickMemberMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId, reason }: { communityId: string; memberId: string; reason?: string }) =>
            communityMembersApi.kickMember(communityId, memberId, reason),
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(communityId) });
        },
    });
}

export function useMuteMemberMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId, data }: { communityId: string; memberId?: string; data?: CommunityMemberActionDto | { muteMinutes?: number; durationMinutes?: number } }) => {
            const targetId = memberId || (data as CommunityMemberActionDto)?.memberId || (data as CommunityMemberActionDto)?.userId || "";
            return communityMembersApi.muteMember(communityId, targetId, data);
        },
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(communityId) });
        },
    });
}

export function useUnmuteMemberMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId }: { communityId: string; memberId: string }) =>
            communityMembersApi.unmuteMember(communityId, memberId),
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(communityId) });
        },
    });
}

export function useBanMemberMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId, data }: { communityId: string; memberId?: string; data?: CommunityMemberActionDto | { reason?: string; durationMinutes?: number } }) => {
            const targetId = memberId || (data as CommunityMemberActionDto)?.memberId || (data as CommunityMemberActionDto)?.userId || "";
            return communityMembersApi.banMember(communityId, targetId, data);
        },
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(communityId) });
        },
    });
}

export function useUnbanMemberMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId, reason }: { communityId: string; memberId: string; reason?: string }) =>
            communityMembersApi.unbanMember(communityId, memberId, reason),
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(communityId) });
        },
    });
}

export function useChangeMemberRoleMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, memberId, role }: { communityId: string; memberId: string; role: "member" | "moderator" | "owner" }) =>
            communityMembersApi.changeRole(communityId, memberId, role),
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
        },
    });
}

export function useTransferCommunityOwnershipMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ communityId, newOwnerId }: { communityId: string; newOwnerId: string }) =>
            communityMembersApi.transferOwnership(communityId, newOwnerId),
        onSuccess: (_data, { communityId }) => {
            void queryClient.invalidateQueries({ queryKey: ["communities", communityId] });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
        },
    });
}

// -------------------------------------------------------------
// 12. Extended Community & Members Hooks
// -------------------------------------------------------------
export function useKickCommunityMemberMutation(communityId?: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (args: string | { communityId?: string; memberId: string; reason?: string }) => {
            const cId = typeof args === "string" ? (communityId || "") : (args.communityId || communityId || "");
            const mId = typeof args === "string" ? args : args.memberId;
            const reason = typeof args === "object" ? args.reason : undefined;
            return communityMembersApi.kickMember(cId, mId, reason);
        },
        onSuccess: (_data, args) => {
            const cId = typeof args === "string" ? communityId : (args.communityId || communityId);
            if (cId) {
                void queryClient.invalidateQueries({ queryKey: ["communities", cId, "members"] });
                void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityStats(cId) });
            }
        },
    });
}

export function useCommunityBannedMembersQuery(communityId: string, params?: GetCommunityMembersParams) {
    return useQuery({
        queryKey: QUERY_KEYS.communityBannedMembers(communityId, params as unknown as Record<string, unknown> | undefined),
        queryFn: () => communityMembersApi.getBannedMembers(communityId),
        enabled: !!communityId,
    });
}

export function useCommunityMutedMembersQuery(communityId: string, params?: GetCommunityMembersParams) {
    return useQuery({
        queryKey: QUERY_KEYS.communityMutedMembers(communityId, params as unknown as Record<string, unknown> | undefined),
        queryFn: () => communityMembersApi.getMutedMembers(communityId),
        enabled: !!communityId,
    });
}

export function useCommunityInvitesQuery(communityId: string) {
    return useQuery({
        queryKey: QUERY_KEYS.communityInvites(communityId),
        queryFn: () => communityMembersApi.getInvites(communityId),
        enabled: !!communityId,
    });
}

export function useSendCommunityInviteMutation(communityId: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateCommunityInviteDto) => communityMembersApi.sendInvite(communityId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityInvites(communityId) });
        },
    });
}
