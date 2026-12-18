import { apiRequest } from "../client";
import { sanitizePaginationParams } from "../extractors";
import type { CommunityDto, CommunityInviteDto, CommunityMemberActionDto, CommunityMemberDto, CommunityMembersResponseDto, CommunityModerationLogsResponseDto, CommunityStatsDto, CreateCommunityDto, CreateCommunityInviteDto, GetCommunitiesParams, GetCommunityMembersParams, SearchCommunityMembersParams, UpdateCommunityDto } from "../types/community.types";

// =========================================================================
// 4. COMMUNITIES SERVICES (/communities/*)
// =========================================================================
export const communitiesApi = {
    create: (data: CreateCommunityDto) =>
        apiRequest<CommunityDto>("/communities", { method: "POST", body: data }),

    getAll: (params?: GetCommunitiesParams) =>
        apiRequest<CommunityDto[] | { items: CommunityDto[]; total?: number }>("/communities", {
                method: "GET",
                params: sanitizePaginationParams(params, 50),
            }),

    getFeatured: () =>
        apiRequest<CommunityDto[]>("/communities/featured", { method: "GET" }),

    getPopular: () =>
        apiRequest<CommunityDto[]>("/communities/popular", { method: "GET" }),

    getRecent: () =>
        apiRequest<CommunityDto[]>("/communities/recent", { method: "GET" }),

    getMyCommunities: () =>
        apiRequest<CommunityDto[]>("/communities/my", { method: "GET" }),

    getById: (id: string) =>
        apiRequest<CommunityDto>(`/communities/${encodeURIComponent(id)}`, { method: "GET" }),

    getBySlug: (slug: string) =>
        apiRequest<CommunityDto>(`/communities/slug/${encodeURIComponent(slug)}`, { method: "GET" }),

    update: (id: string, data: UpdateCommunityDto) =>
        apiRequest<CommunityDto>(`/communities/${encodeURIComponent(id)}`, { method: "PATCH", body: data }),

    delete: (id: string) =>
        apiRequest<void>(`/communities/${encodeURIComponent(id)}`, { method: "DELETE" }),

    getStats: (id: string) =>
        apiRequest<CommunityStatsDto>(`/communities/${encodeURIComponent(id)}/stats`, { method: "GET" }),

    suspend: (id: string) =>
        apiRequest<CommunityDto>(`/communities/${encodeURIComponent(id)}/suspend`, { method: "PATCH" }),

    archive: (id: string) =>
        apiRequest<CommunityDto>(`/communities/${encodeURIComponent(id)}/archive`, { method: "PATCH" }),

    reactivate: (id: string) =>
        apiRequest<CommunityDto>(`/communities/${encodeURIComponent(id)}/reactivate`, { method: "PATCH" }),

    join: (id: string) => communityMembersApi.join(id),
    leave: (id: string) => communityMembersApi.leave(id),
};

// =========================================================================
// 5. COMMUNITY MEMBERS SERVICES (/communities/{id}/members/*)
// =========================================================================
export const communityMembersApi = {
    getMembers: (communityId: string, params?: GetCommunityMembersParams) =>
        apiRequest<CommunityMembersResponseDto | CommunityMemberDto[]>(
                `/communities/${encodeURIComponent(communityId)}/members`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    searchMembers: (communityId: string, params: SearchCommunityMembersParams) =>
        apiRequest<CommunityMembersResponseDto | CommunityMemberDto[]>(
                `/communities/${encodeURIComponent(communityId)}/members/search`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    // Alias for search
    search: (communityId: string, params: SearchCommunityMembersParams) =>
        communityMembersApi.searchMembers(communityId, params),

    getPendingMembers: (communityId: string, params?: GetCommunityMembersParams) =>
        apiRequest<CommunityMembersResponseDto | CommunityMemberDto[]>(
                `/communities/${encodeURIComponent(communityId)}/members/pending`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    getModerationLogs: (communityId: string, params?: { page?: number; limit?: number }) =>
        apiRequest<CommunityModerationLogsResponseDto>(
                `/communities/${encodeURIComponent(communityId)}/members/moderation-logs`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    approveJoinRequest: (communityId: string, memberId?: string, _data?: unknown) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId || "")}/approve`,
                { method: "PATCH" }
            ),

    rejectJoinRequest: (communityId: string, memberId?: string, _data?: unknown) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId || "")}/reject`,
                { method: "PATCH" }
            ),

    approveMember: (communityId: string, memberId?: string, data?: unknown) =>
        communityMembersApi.approveJoinRequest(communityId, memberId, data),

    rejectMember: (communityId: string, memberId?: string, data?: unknown) =>
        communityMembersApi.rejectJoinRequest(communityId, memberId, data),

    me: (communityId: string) =>
        apiRequest<{ role?: string; status?: string; userId?: string; communityId?: string }>(
                `/communities/${encodeURIComponent(communityId)}/members/me`,
                { method: "GET" }
            ),

    getMyRole: (communityId: string) =>
        apiRequest<{ role: string; status: string }>(
                `/communities/${encodeURIComponent(communityId)}/members/me`,
                { method: "GET" }
            ),

    getBannedMembers: (communityId: string, params?: GetCommunityMembersParams) =>
        apiRequest<CommunityMembersResponseDto | CommunityMemberDto[]>(
                `/communities/${encodeURIComponent(communityId)}/members/banned`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    getMutedMembers: (communityId: string, params?: GetCommunityMembersParams) =>
        apiRequest<CommunityMembersResponseDto | CommunityMemberDto[]>(
                `/communities/${encodeURIComponent(communityId)}/members/muted`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    sendInvite: (communityId: string, data: CreateCommunityInviteDto | { userId?: string; username?: string }) =>
        apiRequest<{ success: boolean; userId: string; communityId: string; status: string }>(
                `/communities/${encodeURIComponent(communityId)}/members/invite`,
                { method: "POST", body: data }
            ),

    getInvites: (communityId: string) =>
        apiRequest<CommunityInviteDto[]>(
                `/communities/${encodeURIComponent(communityId)}/members/invites`,
                { method: "GET" }
            ),

    join: (communityId: string) =>
        apiRequest<{ message?: string; joined?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members`,
                { method: "POST" }
            ),

    leave: (communityId: string) =>
        apiRequest<{ message?: string; joined?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members`,
                { method: "PATCH" }
            ),

    cancelJoinRequest: (communityId: string) =>
        apiRequest<{ message?: string }>(
                `/communities/${encodeURIComponent(communityId)}/members/me/cancel`,
                { method: "PATCH" }
            ),

    assignRole: (communityId: string, memberId: string, role: string) =>
        apiRequest<CommunityMemberDto>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId)}/role`,
                { method: "PATCH", body: { role } }
            ),

    // Alias for role change
    changeRole: (communityId: string, memberId: string, role: string) =>
        communityMembersApi.assignRole(communityId, memberId, role),

    performAction: (communityId: string, data: CommunityMemberActionDto) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/actions`,
                { method: "POST", body: data }
            ),

    kickMember: (communityId: string, memberId: string, reason?: string) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId)}/kick`,
                { method: "PATCH", body: reason ? { reason } : undefined }
            ),

    banMember: (communityId: string, memberId: string, dataOrReason?: string | { reason?: string; durationMinutes?: number }) => {
        const body =
            typeof dataOrReason === "string"
                ? { reason: dataOrReason }
                : dataOrReason
                  ? {
                        ...(dataOrReason.reason !== undefined ? { reason: dataOrReason.reason } : {}),
                        ...(dataOrReason.durationMinutes !== undefined
                            ? { durationMinutes: dataOrReason.durationMinutes }
                            : {}),
                    }
                  : undefined;
        return apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId)}/ban`,
                { method: "PATCH", body }
            );
    },

    unbanMember: (communityId: string, memberId: string, reason?: string) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId)}/unban`,
                { method: "PATCH", body: reason ? { reason } : undefined }
            ),

    muteMember: (communityId: string, memberId: string, muteMinutesOrData?: number | { muteMinutes?: number; durationMinutes?: number }) => {
        let muteMinutes: number | undefined;
        if (typeof muteMinutesOrData === "number") {
            muteMinutes = muteMinutesOrData;
        } else if (muteMinutesOrData) {
            muteMinutes = muteMinutesOrData.muteMinutes ?? muteMinutesOrData.durationMinutes;
        }
        return apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId)}/mute`,
                { method: "PATCH", body: muteMinutes ? { muteMinutes } : {} }
            );
    },

    unmuteMember: (communityId: string, memberId: string) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/${encodeURIComponent(memberId)}/unmute`,
                { method: "PATCH" }
            ),

    transferOwnership: (communityId: string, newOwnerIdOrData: string | { newOwnerId: string }) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/communities/${encodeURIComponent(communityId)}/members/transfer-ownership`,
                { method: "PATCH", body: typeof newOwnerIdOrData === "string" ? { newOwnerId: newOwnerIdOrData } : newOwnerIdOrData }
            ),
};
