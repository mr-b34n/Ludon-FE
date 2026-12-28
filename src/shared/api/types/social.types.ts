import type { UserProfileDto } from "./auth.types";
import type { CommunityDto } from "./community.types";
import type { GameDto } from "./game.types";
import type { PostDto } from "./post.types";

export interface PeerProfileSummaryDto {
    id: string;
    username: string;
    name: string;
    avatarUrl?: string | null;
}

export interface SquadInviteSummaryDto {
    id: string;
    title: string;
    gameName: string;
    gameSlug?: string | null;
    region: string;
    rankRequirement?: string | null;
    micRequired: boolean;
    maxMembers: number;
    memberCount: number;
    status: SquadStatus;
    isJoined: boolean;
}

export interface DirectMessageDto {
    id: string;
    conversationId: string;
    senderId: string;
    recipientId: string;
    content: string;
    messageType?: "text" | "image" | "squad_invite";
    imageUrl?: string | null;
    squadId?: string | null;
    squadInvite?: SquadInviteSummaryDto | null;
    readAt?: string | null;
    createdAt: string;
}

export interface ConversationDto {
    id: string;
    lastMessageAt: string;
    createdAt: string;
    peer: PeerProfileSummaryDto;
    isOnline: boolean;
    lastMessage: DirectMessageDto | null;
    unreadCount: number;
}

export type SquadStatus = "open" | "full" | "closed";
export type SquadVoiceChannel = "none" | "game" | "discord" | "both";
export type SquadThemeColor =
    | "blue"
    | "emerald"
    | "rose"
    | "violet"
    | "amber"
    | "cyan"
    | "indigo"
    | "teal";

export interface SquadMemberDto {
    userId: string;
    role: "leader" | "member";
    joinedAt: string;
    username: string;
    name: string;
    avatarUrl?: string | null;
    rank?: string | null;
}

export interface SquadDto {
    id: string;
    leaderId: string;
    leader: PeerProfileSummaryDto;
    gameSlug?: string | null;
    gameName: string;
    title: string;
    description?: string | null;
    region: string;
    rankRequirement?: string | null;
    micRequired: boolean;
    voiceChannel?: SquadVoiceChannel | null;
    themeColor?: SquadThemeColor | null;
    hasDiscordLink?: boolean;
    hasRoomCode?: boolean;
    discordUrl?: string | null;
    roomCode?: string | null;
    maxMembers: number;
    memberCount: number;
    status: SquadStatus;
    expiresAt?: string | null;
    isJoined: boolean;
    isLeader: boolean;
    members: SquadMemberDto[];
    createdAt: string;
    updatedAt: string;
}

export interface CreateSquadDto {
    gameSlug?: string;
    gameName: string;
    title: string;
    description?: string;
    region?: string;
    rankRequirement?: string;
    micRequired?: boolean;
    voiceChannel?: SquadVoiceChannel;
    themeColor?: SquadThemeColor;
    discordUrl?: string;
    roomCode?: string;
    maxMembers?: number;
}

export interface UpdateSquadAccessDto {
    discordUrl?: string | null;
    roomCode?: string | null;
}

export interface SquadGameSummaryDto {
    key: string;
    label: string;
    gameQuery: string;
    count: number;
    themeColor?: SquadThemeColor | null;
}

// -------------------------------------------------------------
// Guestbook Comments DTOs
// -------------------------------------------------------------
export interface GuestbookAuthorDto {
    id?: string;
    username?: string;
    name?: string;
    avatarUrl?: string;
    avatar_url?: string;
    avatar?: string;
}

export interface GuestbookCommentDto {
    id: string;
    profileId: string;
    authorId?: string;
    author?: GuestbookAuthorDto;
    authorName?: string;
    authorUsername?: string;
    authorAvatar?: string;
    content: string;
    likes?: number;
    createdAt: string;
    updatedAt?: string;
}

export interface CreateGuestbookCommentDto {
    content: string;
}

export interface UpdateGuestbookCommentDto {
    content: string;
}

// -------------------------------------------------------------
// Bookmarks DTOs
// -------------------------------------------------------------
export type BookmarkTargetType = "post" | "project" | "user" | "comment";

export interface BookmarkDto {
    id: string;
    userId: string;
    targetType: BookmarkTargetType;
    targetId: string;
    createdAt: string;
    target?: unknown;
}

export interface CreateBookmarkDto {
    targetType: BookmarkTargetType;
    targetId: string;
}

export interface GetBookmarksParams {
    targetType?: BookmarkTargetType;
    page?: number;
    limit?: number;
}

export interface CheckBookmarkParams {
    targetType: BookmarkTargetType;
    targetId: string;
}

// -------------------------------------------------------------
// Friendships DTOs
// -------------------------------------------------------------
export interface FriendshipDto {
    id: string;
    requesterId?: string;
    addresseeId?: string;
    status?: "pending" | "accepted" | "blocked";
    user?: UserProfileDto;
    friend?: UserProfileDto;
    blockedUser?: UserProfileDto;
    requester?: UserProfileDto;
    addressee?: UserProfileDto;
    createdAt?: string;
    updatedAt?: string;
}

export interface CreateFriendshipRequestDto {
    addresseeId: string;
}

export interface FriendshipStatusDto {
    status: "none" | "pending_incoming" | "pending_outgoing" | "accepted" | "friends" | "blocked";
    friendshipId?: string;
}

// -------------------------------------------------------------
// Notifications DTOs (/notifications/*)
// -------------------------------------------------------------
export interface NotificationDto {
    id: string;
    userId: string;
    type: "comment" | "reply" | "like" | "community" | "mention" | "system" | "friend_request" | "friend_accepted";
    referenceId?: string;
    title?: string;
    message: string;
    avatarUrl?: string;
    link?: string;
    read?: boolean;
    isRead?: boolean;
    createdAt: string;
}

export interface CreateNotificationDto {
    userId?: string;
    type: "comment" | "reply" | "like" | "community" | "mention" | "system" | "friend_request" | "friend_accepted";
    referenceId?: string;
    title?: string;
    message: string;
    avatarUrl?: string;
    link?: string;
}

// -------------------------------------------------------------
// Search DTOs (/search)
// -------------------------------------------------------------
export type SearchType = "game" | "community" | "profile" | "post";

export interface SearchParams {
    q: string;
    type?: SearchType;
    page?: number;
    limit?: number;
}

export interface SearchGroupMetaDto {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface SearchEntityGroupDto<T = unknown> {
    data: T[];
    meta: SearchGroupMetaDto;
}

export interface SearchApiResponseDto {
    query: string;
    results: {
        game?: SearchEntityGroupDto<GameDto>;
        community?: SearchEntityGroupDto<CommunityDto>;
        profile?: SearchEntityGroupDto<UserProfileDto>;
        post?: SearchEntityGroupDto<PostDto>;
        [key: string]: SearchEntityGroupDto | unknown;
    };
}

export interface SearchGlobalResultDto {
    games?: GameDto[];
    communities?: CommunityDto[];
    profiles?: UserProfileDto[];
    users?: UserProfileDto[];
    posts?: PostDto[];
    [key: string]: unknown;
}

export interface SearchScopedResultDto<T = unknown> {
    items?: T[];
    data?: T[];
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
    [key: string]: unknown;
}
