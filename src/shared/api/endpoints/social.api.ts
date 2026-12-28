import { apiRequest } from "../client";
import { sanitizePaginationParams, type ApiPaginationMeta } from "../extractors";
import type { BookmarkDto, BookmarkTargetType, CheckBookmarkParams, ConversationDto, CreateBookmarkDto, CreateFriendshipRequestDto, CreateGuestbookCommentDto, CreateSquadDto, DirectMessageDto, FriendshipDto, FriendshipStatusDto, GuestbookCommentDto, SquadDto, SquadGameSummaryDto, SquadStatus, SquadVoiceChannel, UpdateGuestbookCommentDto, UpdateSquadAccessDto } from "../types/social.types";

// =========================================================================
// 14. GUESTBOOK SERVICES (/profiles/{profileId}/guestbook-comments/*)
// =========================================================================
export const guestbookCommentsApi = {
    getByProfileId: (profileId: string) =>
        apiRequest<GuestbookCommentDto[]>(`/profiles/${encodeURIComponent(profileId)}/guestbook-comments`, { method: "GET" }),

    create: (profileId: string, data: CreateGuestbookCommentDto) =>
        apiRequest<GuestbookCommentDto>(`/profiles/${encodeURIComponent(profileId)}/guestbook-comments`, { method: "POST", body: data }),

    update: (profileId: string, id: string, data: UpdateGuestbookCommentDto) =>
        apiRequest<GuestbookCommentDto>(`/profiles/${encodeURIComponent(profileId)}/guestbook-comments/${encodeURIComponent(id)}`, { method: "PATCH", body: data }),

    like: (profileId: string, id: string) =>
        apiRequest<{ message?: string; success?: boolean }>(`/profiles/${encodeURIComponent(profileId)}/guestbook-comments/${encodeURIComponent(id)}/like`, { method: "PATCH" }),

    delete: (profileId: string, id: string) =>
        apiRequest<void>(`/profiles/${encodeURIComponent(profileId)}/guestbook-comments/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// =========================================================================
// 15. BOOKMARKS SERVICES (/bookmarks/*)
// =========================================================================
export const bookmarksApi = {
    create: (data: CreateBookmarkDto) =>
        apiRequest<BookmarkDto>("/bookmarks", { method: "POST", body: data }),

    getAll: async (params?: { targetType?: string; page?: number; limit?: number }): Promise<BookmarkDto[]> => {
        const res = await apiRequest<BookmarkDto[] | { data?: BookmarkDto[]; items?: BookmarkDto[] }>("/bookmarks", {
            method: "GET",
            params,
        });
        if (Array.isArray(res)) return res;
        if (res && typeof res === "object") {
            if (Array.isArray(res.data)) return res.data;
            if (Array.isArray(res.items)) return res.items;
        }
        return [];
    },

    getMyBookmarks: (params?: { targetType?: string; page?: number; limit?: number }) =>
        bookmarksApi.getAll(params),

    check: (params: CheckBookmarkParams) =>
        apiRequest<{ bookmarked: boolean; id?: string }>("/bookmarks/check", { method: "GET", params }),

    toggle: (data?: { targetType?: string; targetId?: string }) =>
        apiRequest<{ bookmarked: boolean; id?: string }>("/bookmarks/toggle", { method: "POST", body: data }),

    deleteById: (id: string) =>
        apiRequest<void>(`/bookmarks/${encodeURIComponent(id)}`, { method: "DELETE" }),

    delete: (targetType: BookmarkTargetType, targetId: string) =>
        apiRequest<void>(`/bookmarks/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`, { method: "DELETE" }),
};

// =========================================================================
// 17. FRIENDSHIP SERVICES (/friendships/*)
// =========================================================================
export const friendshipsApi = {
    sendRequest: (data: CreateFriendshipRequestDto) =>
        apiRequest<FriendshipDto>("/friendships/requests", { method: "POST", body: data }),

    acceptRequest: (id: string) =>
        apiRequest<FriendshipDto>(`/friendships/${encodeURIComponent(id)}/accept`, { method: "PATCH" }),

    rejectRequest: (id: string) =>
        apiRequest<void>(`/friendships/${encodeURIComponent(id)}/request`, { method: "DELETE" }),

    cancelRequest: (id: string) =>
        apiRequest<void>(`/friendships/${encodeURIComponent(id)}/request`, { method: "DELETE" }),

    unfriend: (id: string) =>
        apiRequest<void>(`/friendships/${encodeURIComponent(id)}/unfriend`, { method: "DELETE" }),

    block: (targetUserId: string) =>
        apiRequest<FriendshipDto>(`/friendships/block/${encodeURIComponent(targetUserId)}`, { method: "POST" }),

    unblock: (id: string) =>
        apiRequest<void>(`/friendships/${encodeURIComponent(id)}/unblock`, { method: "DELETE" }),

    unblockUser: (targetUserId: string) =>
        apiRequest<void>(`/friendships/block/${encodeURIComponent(targetUserId)}`, { method: "DELETE" }),

    checkStatus: (targetUserId: string) =>
        apiRequest<FriendshipStatusDto>(`/friendships/status/${encodeURIComponent(targetUserId)}`, { method: "GET" }),

    getFriends: (userId?: string) =>
        apiRequest<FriendshipDto[]>("/friendships/friends", {
            method: "GET",
            params: userId ? { userId } : undefined,
        }),

    getIncomingRequests: () =>
        apiRequest<FriendshipDto[]>("/friendships/requests/incoming", { method: "GET" }),

    getOutgoingRequests: () =>
        apiRequest<FriendshipDto[]>("/friendships/requests/outgoing", { method: "GET" }),

    getBlocked: () =>
        apiRequest<FriendshipDto[]>("/friendships/blocked", { method: "GET" }),
};

// =========================================================================
// 22. DIRECT MESSAGES & PRESENCE SERVICES (/messages/*)
// =========================================================================
export const messagesApi = {
    getConversations: () =>
        apiRequest<ConversationDto[]>("/messages/conversations", { method: "GET" }),

    getOrCreateConversation: (targetUserId: string) =>
        apiRequest<ConversationDto>("/messages/conversations", {
            method: "POST",
            body: { targetUserId },
        }),

    getMessages: (conversationId: string, params?: { page?: number; limit?: number }) =>
        apiRequest<{ data: DirectMessageDto[]; meta: ApiPaginationMeta }>(
            `/messages/conversations/${encodeURIComponent(conversationId)}`,
            { method: "GET", params: sanitizePaginationParams(params, 50) }
        ),

    sendMessage: (
        conversationId: string,
        content: string,
        options?: string | { squadId?: string; imageUrl?: string }
    ) => {
        const opts = typeof options === "string" ? { squadId: options } : options;
        const body: { content: string; squadId?: string; imageUrl?: string } = { content };
        if (opts?.squadId) body.squadId = opts.squadId;
        if (opts?.imageUrl) body.imageUrl = opts.imageUrl;
        return apiRequest<DirectMessageDto>(
            `/messages/conversations/${encodeURIComponent(conversationId)}/messages`,
            {
                method: "POST",
                body,
            }
        );
    },

    markAsRead: (conversationId: string) =>
        apiRequest<{ success: boolean }>(
            `/messages/conversations/${encodeURIComponent(conversationId)}/read`,
            { method: "PATCH" }
        ),

    getUnreadCount: () =>
        apiRequest<{ count: number }>("/messages/unread-count", { method: "GET" }),

    getPresence: (userIds: string[]) =>
        apiRequest<{ onlineUserIds: string[] }>("/messages/presence", {
            method: "GET",
            params: { userIds: userIds.join(",") },
        }),
};

// =========================================================================
// 23. SQUAD / LFG SERVICES (/squads/*)
// =========================================================================
export const squadsApi = {
    getAll: (params?: {
        page?: number;
        limit?: number;
        game?: string;
        region?: string;
        q?: string;
        status?: SquadStatus;
        voiceChannel?: SquadVoiceChannel;
    }) =>
        apiRequest<{ data: SquadDto[]; meta: ApiPaginationMeta }>("/squads", {
            method: "GET",
            params: sanitizePaginationParams(params, 50),
        }),

    getGamesSummary: () =>
        apiRequest<SquadGameSummaryDto[]>("/squads/games", { method: "GET" }),

    getMine: () =>
        apiRequest<SquadDto[]>("/squads/me", { method: "GET" }),

    create: (data: CreateSquadDto) =>
        apiRequest<SquadDto>("/squads", { method: "POST", body: data }),

    join: (id: string) =>
        apiRequest<SquadDto>(`/squads/${encodeURIComponent(id)}/join`, { method: "POST" }),

    leave: (id: string) =>
        apiRequest<{ success: boolean; closed: boolean; squad?: SquadDto }>(
            `/squads/${encodeURIComponent(id)}/leave`,
            { method: "POST" }
        ),

    kickMember: (id: string, targetUserId: string) =>
        apiRequest<SquadDto>(
            `/squads/${encodeURIComponent(id)}/members/${encodeURIComponent(targetUserId)}`,
            { method: "DELETE" }
        ),

    updateStatus: (id: string, status: SquadStatus) =>
        apiRequest<SquadDto>(`/squads/${encodeURIComponent(id)}/status`, {
            method: "PATCH",
            body: { status },
        }),

    updateAccess: (id: string, data: UpdateSquadAccessDto) =>
        apiRequest<SquadDto>(`/squads/${encodeURIComponent(id)}/access`, {
            method: "PATCH",
            body: data,
        }),

    remove: (id: string) =>
        apiRequest<{ success: boolean }>(`/squads/${encodeURIComponent(id)}`, {
            method: "DELETE",
        }),
};
