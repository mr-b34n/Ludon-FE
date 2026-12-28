import { apiRequest } from "../client";
import { sanitizePaginationParams } from "../extractors";
import type { UserProfileDto } from "../types/auth.types";
import type { CommentEntity, CreateCommentDto, CreatePostDto, CreateReportDto, GetReportsParams, PostActionResponse, PostDto, PostPollDto, PostType, ReplyCommentsResponse, ReportDto, ReportHistoryItemDto, ResolveReportDto, RootCommentsResponse, UpdatePostDto, VoteDto, VoteType } from "../types/post.types";

// =========================================================================
// 6. POST SERVICES (/posts/*)
// =========================================================================
export const postsApi = {
    getAll: (params?: {
        feed?: "all" | "following";
        type?: PostType;
        authorId?: string;
        communityId?: string;
        title?: string;
        content?: string;
        tags?: string[];
        sortBy?: string;
        page?: number;
        limit?: number;
    }) =>
        apiRequest<PostDto[] | { data?: PostDto[]; items?: PostDto[]; total?: number }>("/posts", {
            method: "GET",
            params: sanitizePaginationParams(params, 50),
        }),

    getTrending: (params?: { limit?: number; days?: number }) =>
        apiRequest<PostDto[]>("/posts/trending", {
            method: "GET",
            params: params ? sanitizePaginationParams(params, 20) : undefined,
        }),

    getTrendingTags: (params?: { limit?: number }) =>
        apiRequest<Array<{ id: string; name: string; count: number; isHot: boolean }>>("/posts/tags/trending", {
            method: "GET",
            params: params ? sanitizePaginationParams(params, 30) : undefined,
        }),

    getFeed: (params?: { page?: number; limit?: number; tab?: string }) =>
        apiRequest<PostDto[] | { items: PostDto[]; total?: number }>("/posts/feed", {
                method: "GET",
                params: sanitizePaginationParams(params, 50),
            }),

    getByCommunity: (communityId: string, params?: { page?: number; limit?: number }) =>
        apiRequest<PostDto[] | { items: PostDto[]; total?: number }>(
                `/posts/community/${encodeURIComponent(communityId)}`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    getByAuthor: (authorId: string, params?: { page?: number; limit?: number }) =>
        apiRequest<PostDto[] | { items: PostDto[]; total?: number }>(
                `/posts/author/${encodeURIComponent(authorId)}`,
                { method: "GET", params: sanitizePaginationParams(params, 50) }
            ),

    getOne: (id: string | number) =>
        apiRequest<PostDto>(`/posts/${encodeURIComponent(String(id))}`, { method: "GET" }),

    getPostById: (id: string | number) =>
        apiRequest<PostDto>(`/posts/${encodeURIComponent(String(id))}`, { method: "GET" }),

    getById: (id: string | number) =>
        apiRequest<PostDto>(`/posts/${encodeURIComponent(String(id))}`, { method: "GET" }),

    create: (data: CreatePostDto) =>
        apiRequest<PostDto>("/posts", { method: "POST", body: data }),

    createPost: (data: CreatePostDto) =>
        apiRequest<PostDto>("/posts", { method: "POST", body: data }),

    update: (id: string | number, data: UpdatePostDto) =>
        apiRequest<PostDto>(`/posts/${encodeURIComponent(String(id))}`, { method: "PATCH", body: data }),

    updatePost: (id: string | number, data: UpdatePostDto) =>
        apiRequest<PostDto>(`/posts/${encodeURIComponent(String(id))}`, { method: "PATCH", body: data }),

    delete: (id: string | number) =>
        apiRequest<void>(`/posts/${encodeURIComponent(String(id))}`, { method: "DELETE" }),

    deletePost: (id: string | number) =>
        apiRequest<void>(`/posts/${encodeURIComponent(String(id))}`, { method: "DELETE" }),

    pinPost: (id: string | number) =>
        apiRequest<PostActionResponse>(`/posts/${encodeURIComponent(String(id))}/pin`, { method: "PATCH" }),

    unpinPost: (id: string | number) =>
        apiRequest<PostActionResponse>(`/posts/${encodeURIComponent(String(id))}/unpin`, { method: "PATCH" }),

    lockPost: (id: string | number) =>
        apiRequest<PostActionResponse>(`/posts/${encodeURIComponent(String(id))}/lock`, { method: "PATCH" }),

    unlockPost: (id: string | number) =>
        apiRequest<PostActionResponse>(`/posts/${encodeURIComponent(String(id))}/unlock`, { method: "PATCH" }),

    getPostVoters: (id: string | number) =>
        apiRequest<UserProfileDto[]>(`/posts/${encodeURIComponent(String(id))}/voters`, { method: "GET" }),

    votePoll: (id: string | number, optionIds: string[]) =>
        apiRequest<PostPollDto>(`/posts/${encodeURIComponent(String(id))}/poll/vote`, {
            method: "POST",
            body: { optionIds },
        }),
};

// =========================================================================
// 7. COMMENT SERVICES (/comments/*)
// =========================================================================
export const commentsApi = {
    create: (data: CreateCommentDto) =>
        apiRequest<CommentEntity>("/comments", { method: "POST", body: data }),

    getOne: (id: string) =>
        apiRequest<CommentEntity>(`/comments/${encodeURIComponent(id)}`, { method: "GET" }),

    update: (id: string, payload: { content: string }) =>
        apiRequest<CommentEntity>(`/comments/${encodeURIComponent(id)}`, { method: "PATCH", body: payload }),

    delete: (id: string) =>
        apiRequest<{ message?: string }>(`/comments/${encodeURIComponent(id)}`, { method: "DELETE" }),

    getRootComments: (params: { postId: string | number; page?: number; limit?: number; sortBy?: "top" | "newest" }) => {
        const { postId, sortBy, ...pagination } = params;
        const queryParams = {
            ...sanitizePaginationParams(pagination, 50),
            ...(sortBy ? { sortBy } : {}),
        };
        return apiRequest<RootCommentsResponse>(
            `/comments/post/${encodeURIComponent(String(postId))}/root`,
            { method: "GET", params: queryParams }
        ).catch(async (err) => {
            if ((err as { status?: number })?.status === 404) {
                return apiRequest<RootCommentsResponse>(
                    `/comments/post/${encodeURIComponent(String(postId))}`,
                    { method: "GET", params: queryParams }
                );
            }
            throw err;
        });
    },

    getReplyComments: (params: { parentId: string | number; cursor?: string; limit?: number }) =>
        apiRequest<ReplyCommentsResponse>("/comments/replies", { method: "GET", params: sanitizePaginationParams(params, 5) }),

    getReplies: (parentId: string | number, params?: { limit?: number; cursor?: string }) =>
        commentsApi.getReplyComments({ parentId, ...params }),

    pinComment: (id: string | number) =>
        apiRequest<{ message?: string; success?: boolean }>(`/comments/${encodeURIComponent(String(id))}/pin`, { method: "PATCH" }),

    unpinComment: (id: string | number) =>
        apiRequest<{ message?: string; success?: boolean }>(`/comments/${encodeURIComponent(String(id))}/unpin`, { method: "PATCH" }),

    getPostComments: (postId: string, params?: { page?: number; limit?: number }) =>
        apiRequest<CommentEntity[] | { data: CommentEntity[]; total?: number }>(
            `/comments/post/${encodeURIComponent(postId)}/root`,
            { method: "GET", params: sanitizePaginationParams(params, 50) }
        ).catch(async (err) => {
            if ((err as { status?: number })?.status === 404) {
                try {
                    return await apiRequest<CommentEntity[] | { data: CommentEntity[]; total?: number }>(
                        `/comments/post/${encodeURIComponent(postId)}`,
                        { method: "GET", params: sanitizePaginationParams(params, 50) }
                    );
                } catch {
                    return [];
                }
            }
            return [];
        }),
};

// =========================================================================
// 8. REPORT SERVICES (/reports/*)
// =========================================================================
export const reportsApi = {
    getAll: (params?: GetReportsParams) =>
        apiRequest<ReportDto[]>("/reports", { method: "GET", params: params as Record<string, unknown> }),

    create: (data: CreateReportDto) =>
        apiRequest<ReportDto>("/reports", { method: "POST", body: data }),

    getOne: (id: string) =>
        apiRequest<ReportDto>(`/reports/${encodeURIComponent(id)}`, { method: "GET" }),

    getHistory: (id: string) =>
        apiRequest<ReportHistoryItemDto[]>(`/reports/${encodeURIComponent(id)}/history`, { method: "GET" }),

    update: (id: string, reason: string) =>
        apiRequest<ReportDto>(`/reports/${encodeURIComponent(id)}`, { method: "PATCH", body: { reason } }),

    resolve: (id: string, data: ResolveReportDto | string) =>
        apiRequest<{ message?: string; success?: boolean }>(
                `/reports/${encodeURIComponent(id)}/resolve`,
                { method: "PATCH", body: typeof data === "string" ? { status: "resolved", moderatorNote: data } : data }
            ),

    dismiss: (id: string) =>
        reportsApi.resolve(id, { status: "dismissed" }),

    reportPost: (postId: string, reason: string) =>
        reportsApi.create({ targetType: "post", targetId: postId, reason }),

    reportComment: (commentId: string, reason: string) =>
        reportsApi.create({ targetType: "comment", targetId: commentId, reason }),

    reportUser: (userId: string, reason: string) =>
        reportsApi.create({ targetType: "user", targetId: userId, reason }),

    delete: (id: string) =>
        apiRequest<{ message?: string }>(`/reports/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// =========================================================================
// 9. VOTE SERVICES (/votes/*)
// =========================================================================
export const votesApi = {
    getAll: () =>
        apiRequest<VoteDto[]>("/votes", { method: "GET" }),

    getByPost: (postId: string | number) =>
        apiRequest<VoteDto | { hasVoted?: boolean; score?: number }>(`/votes/post/${encodeURIComponent(String(postId))}`, { method: "GET" }),

    getMyPostVote: (postId: string | number) =>
        apiRequest<{ hasVoted?: boolean; voteType?: VoteType | 0; score?: number }>(`/votes/post/${encodeURIComponent(String(postId))}`, { method: "GET" }),

    votePost: (postId: string | number, voteType: VoteType = 1) =>
        apiRequest<{ message?: string; success?: boolean; score?: number; voteType?: VoteType }>(`/votes/post/${encodeURIComponent(String(postId))}`, { method: "POST", body: { voteType } }),

    upVotePost: (postId: string | number) =>
        votesApi.votePost(postId, 1),

    downVotePost: (postId: string | number) =>
        votesApi.votePost(postId, -1),

    deleteVotePost: (postId: string | number) =>
        apiRequest<{ message?: string; success?: boolean }>(`/votes/${encodeURIComponent(String(postId))}/post`, { method: "DELETE" }),

    getByComment: (commentId: string | number) =>
        apiRequest<VoteDto | { hasVoted?: boolean; score?: number }>(`/votes/comment/${encodeURIComponent(String(commentId))}`, { method: "GET" }),

    getMyCommentVote: (commentId: string | number) =>
        apiRequest<{ hasVoted?: boolean; voteType?: VoteType | 0; score?: number }>(`/votes/comment/${encodeURIComponent(String(commentId))}`, { method: "GET" }),

    voteComment: (commentId: string | number, voteType: VoteType = 1) =>
        apiRequest<{ message?: string; success?: boolean; score?: number; voteType?: VoteType }>(`/votes/comment/${encodeURIComponent(String(commentId))}`, { method: "POST", body: { voteType } }),

    upVoteComment: (commentId: string | number) =>
        votesApi.voteComment(commentId, 1),

    downVoteComment: (commentId: string | number) =>
        votesApi.voteComment(commentId, -1),

    deleteVoteComment: (commentId: string | number) =>
        apiRequest<{ message?: string; success?: boolean }>(`/votes/${encodeURIComponent(String(commentId))}/comment`, { method: "DELETE" }),
};
