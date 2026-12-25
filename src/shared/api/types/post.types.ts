export type PostType = "standard" | "poll" | "link";

export interface PostPollOptionDto {
    id: string;
    label: string;
    position: number;
    votesCount: number;
    recentVoterAvatars?: Array<string | null>;
}

export interface PostPollDto {
    allowMultiple: boolean;
    expiresAt: string | null;
    isExpired: boolean;
    totalVoters: number;
    userVotedOptionIds: string[];
    options: PostPollOptionDto[];
}

export interface CreatePostPollDto {
    options: string[];
    allowMultiple?: boolean;
    durationHours?: number | null;
}

export interface VotePostPollDto {
    optionIds: string[];
}

export interface PostCommunityDto {
    id: string;
    name: string;
    logo?: string;
    backdrop?: string;
}

export interface PostDto {
    id: string;
    type?: PostType;
    authorId: string;
    communityId: string;
    community?: PostCommunityDto | null;
    user?: {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        avatar?: string;
        avatarUrl?: string;
        rank?: string;
        currentRank?: number;
        dttBalance?: number;
        isShielded?: boolean;
    };
    isShielded?: boolean;
    title?: string;
    content: string;
    linkUrl?: string | null;
    poll?: PostPollDto | null;
    images?: string[];
    tags?: string[];
    gameTag?: string;
    likes?: number;
    upvotes?: number;
    downvotes?: number;
    score?: number;
    status?: string;
    commentsCount?: number;
    visibility?: number;
    pinned?: boolean;
    locked?: boolean;
    allowComments?: boolean;
    createdAt: string;
    updatedAt: string;
    deletedAt?: string | null;
    currentUserVoteType?: number | null;
    isBookmarked?: boolean;
}

export interface CreatePostDto {
    communityId: string;
    type?: PostType;
    title?: string;
    content?: string;
    linkUrl?: string;
    poll?: CreatePostPollDto;
    images?: string[];
    tags?: string[];
    gameTag?: string;
    pinned?: boolean;
    allowComments?: boolean;
}

export interface UpdatePostDto {
    title?: string;
    content?: string;
    linkUrl?: string;
    images?: string[];
    tags?: string[];
    gameTag?: string;
    pinned?: boolean;
    allowComments?: boolean;
    locked?: boolean;
}

export interface CommentAuthor {
    id: string;
    username?: string;
    name?: string;
    avatarUrl?: string;
    coverUrl?: string;
    bio?: string;
    rank?: string;
    currentRank?: number;
    dttBalance?: number;
    status?: string;
    archived?: boolean;
    platformStatus?: number;
    createdAt?: string;
    updatedAt?: string;
    // fallback aliases
    avatar?: string;
    avatar_url?: string;
}

export interface CommentEntity {
    id: string;
    postId: string;
    authorId: string;
    author?: string | CommentAuthor;
    parentId?: string | null;
    parent?: string | CommentEntity | null;
    children?: (string | CommentEntity)[];
    depth?: number;
    content: string;
    score?: number;
    upvotes?: number;
    downvotes?: number;
    isShielded?: boolean;
    deletedAt?: string | null;
    createdAt: string;
    updatedAt: string;

    // legacy / UI properties
    likes?: number;
    likesCount?: number;
    replyCount?: string[] | number;
    repliesCount?: number;
    pinned?: boolean;
    image?: string;
    imageUrl?: string | null;
    userVote?: number | null;
}

export interface RootCommentsMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface RootCommentsResponse {
    data: CommentEntity[];
    meta: RootCommentsMeta;
}

export interface ReplyCommentsMeta {
    limit: number;
    hasNextPage: boolean;
    nextCursor: string | null;
}

export interface ReplyCommentsResponse {
    data: CommentEntity[];
    meta: ReplyCommentsMeta;
}

export interface CreateCommentDto {
    postId: string;
    parentId?: string | null;
    content: string;
    imageUrl?: string;
}

export interface UpdateCommentDto {
    content: string;
}

export type ReportTargetType = "post" | "comment";
export type ReportStatus = "pending" | "in_review" | "resolved" | "dismissed";
export type ModerationAction = "none" | "warning" | "content_removed" | "user_banned" | "no_action";
export type ViolationSeverity = "minor" | "moderate" | "severe" | "critical";

export interface ReportHistoryItemDto {
    id: string;
    reportId?: string;
    action: string;
    status?: ReportStatus;
    moderatorId?: string;
    moderatorNote?: string;
    moderator?: {
        id?: string;
        username?: string;
        name?: string;
        avatarUrl?: string;
    };
    createdAt: string;
}

export interface ReportDto {
    id: string;
    targetType?: ReportTargetType;
    targetId?: string;
    postId?: string;
    commentId?: string;
    reporterId?: string;
    status?: ReportStatus;
    reason: string;
    description?: string;
    communityId?: string;
    communityName?: string;
    moderatorNote?: string;
    moderationAction?: ModerationAction;
    violationSeverity?: ViolationSeverity;
    createdAt?: string;
    updatedAt?: string;
    reporter?: {
        id?: string;
        username?: string;
        name?: string;
        avatarUrl?: string;
        avatar?: string;
    };
    post?: {
        id?: string;
        title?: string;
        content?: string;
    };
    comment?: {
        id?: string;
        content?: string;
    };
    targetUser?: {
        id?: string;
        name?: string;
        username?: string;
        avatarUrl?: string;
    };
    history?: ReportHistoryItemDto[];
}

export interface CreateReportDto {
    targetType?: ReportTargetType | string;
    targetId?: string;
    postId?: string;
    commentId?: string;
    userId?: string;
    type?: "post" | "comment" | "user" | string;
    reason: string;
    description?: string;
}

export interface UpdateReportDto {
    reason: string;
}

export interface ResolveReportDto {
    status: ReportStatus;
    moderationAction?: ModerationAction;
    moderatorNote?: string;
    violationSeverity?: ViolationSeverity;
}

export interface GetReportsParams {
    communityId?: string;
    targetType?: ReportTargetType | string;
    targetId?: string;
    postId?: string;
    reporterId?: string;
    status?: ReportStatus | string;
    reason?: string;
    page?: number;
    limit?: number;
}

export interface GetPostsParams {
    authorId?: string;
    communityId?: string;
    title?: string;
    content?: string;
    tags?: string[];
    page?: number;
    limit?: number;
}

export interface CommunitySearchParams {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    featured?: boolean;
}

export type VoteType = 1 | -1;

export interface VotePostDto {
    voteType: VoteType;
}

export interface VoteCommentDto {
    voteType: VoteType;
}

export interface PostActionResponse {
    message?: string;
    success?: boolean;
    pinned?: boolean;
    locked?: boolean;
}

export interface VoteDto {
    id?: string;
    postId?: string;
    commentId?: string;
    userId?: string;
    type?: "up" | "down" | number;
    voteType?: VoteType;
    createdAt?: string;
    [key: string]: unknown;
}

export interface VoteResponse {
    success?: boolean;
    message?: string;
    data?: VoteDto | VoteDto[];
    [key: string]: unknown;
}
