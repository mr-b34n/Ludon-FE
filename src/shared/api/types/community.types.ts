export interface CommunityDto {
    id: string;
    name: string;
    slug?: string;
    logo?: string;
    backdrop?: string;
    banner?: string;
    category?: string;
    description?: string;
    onlineNow?: number;
    members?: number;
    membersCount?: number;
    tags?: string[];
    featured?: boolean;
    joined?: boolean;
    isJoined?: boolean;
    privacy?: "public" | "private" | "invite_only" | string;
    rules?: string | Array<{ id?: string; num?: string; title?: string; text?: string; description?: string } | string>;
    isLocked?: boolean;
    announcement?: string;
    myRole?: string | null;
    status?: number;
    gameSlug?: string;
    gameName?: string;
    gameId?: string;
    game?: string | { name: string; slug?: string; id?: string | number };
    createdAt?: string;
    updatedAt?: string;
}

export interface CreateCommunityDto {
    name: string;
    gameId?: string;
    privacy?: "public" | "private" | "invite_only";
    rules?: string;
    logo?: string;
    backdrop?: string;
    banner?: string;
    category?: string;
    description?: string;
    tags?: string[];
}

export interface UpdateCommunityDto {
    name?: string;
    logo?: string;
    backdrop?: string;
    banner?: string;
    category?: string;
    description?: string;
    tags?: string[];
    featured?: boolean;
    privacy?: "public" | "private" | "invite_only";
    rules?: string;
}

export interface GetCommunitiesParams {
    type?: "all" | "joined";
    page?: number;
    limit?: number;
    search?: string;
}

export interface CommunityMemberDto {
    communityId: string;
    userId: string;
    role: "member" | "moderator" | "owner";
    status: "active" | "pending" | "muted" | "banned" | "left";
    mutedUntil?: string | null;
    bannedUntil?: string | null;
    joinedAt: string;
    user?: {
        id?: string;
        name?: string;
        username?: string;
        displayName?: string;
        avatar?: string;
        avatarUrl?: string;
    };
    displayName?: string;
    name?: string;
    username?: string;
    avatar?: string;
    avatarUrl?: string;
    userRole?: string;
    email?: string;
    points?: number;
}

export type CommunityMemberRoleFilter = "owner" | "moderator" | "member";

export interface CommunityMemberRoleCounts {
    owner: number;
    moderator: number;
    member: number;
}

export interface GetCommunityMembersParams {
    page?: number;
    limit?: number;
    keyword?: string;
    role?: CommunityMemberRoleFilter;
}

export interface SearchCommunityMembersParams {
    keyword: string;
    page?: number;
    limit?: number;
    role?: CommunityMemberRoleFilter;
}

export interface CommunityMemberActionDto {
    userId?: string;
    memberId?: string;
    muteMinutes?: number;
    reason?: string;
    durationMinutes?: number;
    role?: "member" | "moderator" | "owner";
    newOwnerId?: string;
    duration?: string;
}

export interface CommunityMembersResponseDto {
    items?: CommunityMemberDto[];
    data?: CommunityMemberDto[];
    total?: number;
    page?: number;
    limit?: number;
    meta?: {
        total?: number;
        page?: number;
        limit?: number;
        totalPages?: number;
        hasNextPage?: boolean;
        hasPreviousPage?: boolean;
        roleCounts?: Partial<CommunityMemberRoleCounts>;
    };
}

export interface CommunityInviteDto {
    id: string;
    communityId: string;
    userId?: string;
    email?: string;
    status: "pending" | "accepted" | "declined" | "expired";
    invitedBy?: string;
    createdAt: string;
}

export interface CreateCommunityInviteDto {
    userId?: string;
    email?: string;
}

export interface CommunityStatsDto {
    totalMembers: number;
    activeMembers: number;
    pendingMembers: number;
    bannedMembers: number;
    onlineNow: number;
}

export interface CommunityModerationLogDto {
    id: string;
    communityId: string;
    moderatorId: string;
    targetUserId?: string;
    targetPostId?: string;
    action: string;
    reason?: string;
    createdAt: string;
}

export interface CommunityModerationLogsResponseDto {
    data: CommunityModerationLogDto[];
    meta: {
        total: number;
        limit: number;
        page: number;
        totalPages: number;
    };
}
