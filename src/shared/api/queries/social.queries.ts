import { bookmarksApi, friendshipsApi, guestbookCommentsApi } from "../endpoints/social.api";
import type { BookmarkTargetType, CheckBookmarkParams, CreateBookmarkDto, CreateFriendshipRequestDto, CreateGuestbookCommentDto, GetBookmarksParams, UpdateGuestbookCommentDto } from "../types/social.types";
import { QUERY_KEYS } from "./queryKeys";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// -------------------------------------------------------------
// 10. Hooks for Guestbook Comments
// -------------------------------------------------------------
export function useGuestbookCommentsQuery(profileId: string, enabled = true) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(profileId);
    return useQuery({
        queryKey: QUERY_KEYS.guestbookComments(profileId),
        queryFn: () => guestbookCommentsApi.getByProfileId(profileId),
        enabled: isUuid && enabled,
    });
}

export function useCreateGuestbookCommentMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ profileId, data }: { profileId: string; data: CreateGuestbookCommentDto }) =>
            guestbookCommentsApi.create(profileId, data),
        onSuccess: (_data, { profileId }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.guestbookComments(profileId) });
        },
    });
}

export function useDeleteGuestbookCommentMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ profileId, id }: { profileId: string; id: string }) =>
            guestbookCommentsApi.delete(profileId, id),
        onSuccess: (_data, { profileId }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.guestbookComments(profileId) });
        },
    });
}

export function useUpdateGuestbookCommentMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ profileId, id, data }: { profileId: string; id: string; data: UpdateGuestbookCommentDto }) =>
            guestbookCommentsApi.update(profileId, id, data),
        onSuccess: (_data, { profileId }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.guestbookComments(profileId) });
        },
    });
}

// -------------------------------------------------------------
// 11. Hooks for Bookmarks
// -------------------------------------------------------------
export function useBookmarksQuery(params?: GetBookmarksParams, enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.bookmarks(params as Record<string, unknown>),
        queryFn: () => bookmarksApi.getAll(params),
        enabled,
    });
}

export function useCheckBookmarkQuery(params: CheckBookmarkParams, enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.bookmarkCheck(params.targetType, params.targetId),
        queryFn: () => bookmarksApi.check(params),
        enabled: enabled && !!params.targetType && !!params.targetId,
    });
}

export function useCreateBookmarkMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateBookmarkDto) => bookmarksApi.create(data),
        onSuccess: (_data, vars) => {
            void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bookmarkCheck(vars.targetType, vars.targetId) });
        },
    });
}

export function useDeleteBookmarkMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ targetType, targetId }: { targetType: BookmarkTargetType; targetId: string }) =>
            bookmarksApi.delete(targetType, targetId),
        onSuccess: (_data, { targetType, targetId }) => {
            void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bookmarkCheck(targetType, targetId) });
        },
    });
}

export function useToggleBookmarkMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data?: { targetType?: string; targetId?: string }) => bookmarksApi.toggle(data),
        onSuccess: (_data, vars) => {
            void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
            if (vars?.targetType && vars?.targetId) {
                void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bookmarkCheck(vars.targetType, vars.targetId) });
            }
        },
    });
}

// -------------------------------------------------------------
// 13. Hooks for Friendships
// -------------------------------------------------------------
export function useFriendsQuery(enabled = true, userId?: string) {
    return useQuery({
        queryKey: userId ? QUERY_KEYS.userFriends(userId) : QUERY_KEYS.friends,
        queryFn: () => friendshipsApi.getFriends(userId),
        enabled,
    });
}

export function useIncomingFriendRequestsQuery(enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.friendRequestsIncoming,
        queryFn: () => friendshipsApi.getIncomingRequests(),
        enabled,
    });
}

export function useOutgoingFriendRequestsQuery(enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.friendRequestsOutgoing,
        queryFn: () => friendshipsApi.getOutgoingRequests(),
        enabled,
    });
}

export function useBlockedUsersQuery(enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.friendshipsBlocked,
        queryFn: () => friendshipsApi.getBlocked(),
        enabled,
    });
}

export function useSendFriendRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateFriendshipRequestDto) => friendshipsApi.sendRequest(data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendRequestsOutgoing });
        },
    });
}

export function useAcceptFriendRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => friendshipsApi.acceptRequest(id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friends });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendRequestsIncoming });
        },
    });
}

export function useCancelFriendRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => friendshipsApi.cancelRequest(id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendRequestsOutgoing });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendRequestsIncoming });
        },
    });
}

export function useUnfriendMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => friendshipsApi.unfriend(id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friends });
        },
    });
}

export function useBlockUserMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (targetUserId: string) => friendshipsApi.block(targetUserId),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friends });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendshipsBlocked });
        },
    });
}

export function useUnblockUserMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => friendshipsApi.unblock(id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendshipsBlocked });
        },
    });
}

// -------------------------------------------------------------
// 13. Extended Friendship Hooks
// -------------------------------------------------------------
export function useRejectFriendRequestMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (requestId: string) => friendshipsApi.rejectRequest(requestId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendRequestsIncoming });
        },
    });
}

export function useFriendshipStatusQuery(targetUserId: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.friendshipStatus(targetUserId),
        queryFn: () => friendshipsApi.checkStatus(targetUserId),
        enabled: (options?.enabled ?? true) && !!targetUserId,
    });
}

export function useUnblockTargetUserMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (targetUserId: string) => friendshipsApi.unblockUser(targetUserId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.friendshipsBlocked });
            queryClient.invalidateQueries({ queryKey: ["friendships"] });
        },
    });
}
