import { commentsApi, postsApi, reportsApi, votesApi } from "../endpoints/post.api";
import { extractPostList } from "../extractors";
import type { CreateCommentDto, CreatePostDto, CreateReportDto, GetReportsParams, ResolveReportDto, UpdatePostDto, VoteType } from "../types/post.types";
import { QUERY_KEYS } from "./queryKeys";
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// -------------------------------------------------------------
// 1. Hooks for Posts
// -------------------------------------------------------------
export function usePostsQuery(params?: {
    feed?: "all" | "following";
    authorId?: string;
    communityId?: string;
    title?: string;
    content?: string;
    tags?: string[];
    sortBy?: string;
    page?: number;
    limit?: number;
}, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.posts(params),
        queryFn: () => postsApi.getAll(params),
        enabled: options?.enabled ?? true,
    });
}

export function useInfinitePostsQuery(
    params?: {
        feed?: "all" | "following";
        authorId?: string;
        communityId?: string;
        title?: string;
        content?: string;
        tags?: string[];
        sortBy?: string;
        limit?: number;
    },
    options?: { enabled?: boolean }
) {
    const limit = params?.limit ?? 15;
    return useInfiniteQuery({
        queryKey: ["posts", "infinite", params || {}],
        queryFn: ({ pageParam = 1 }) =>
            postsApi.getAll({
                ...params,
                page: pageParam as number,
                limit,
            }),
        initialPageParam: 1,
        maxPages: 12,
        getNextPageParam: (lastPage, _allPages, lastPageParam) => {
            if (lastPage && typeof lastPage === "object" && "meta" in lastPage && lastPage.meta) {
                const meta = (lastPage as { meta?: { page?: number; totalPages?: number } }).meta;
                if (typeof meta?.page === "number" && typeof meta?.totalPages === "number") {
                    return meta.page < meta.totalPages ? meta.page + 1 : undefined;
                }
            }
            const items = extractPostList(lastPage);
            if (items.length < limit) {
                return undefined;
            }
            return (typeof lastPageParam === "number" ? lastPageParam : 1) + 1;
        },
        enabled: options?.enabled ?? true,
    });
}

export function useTrendingPostsQuery(
    params?: { limit?: number; days?: number },
    options?: { enabled?: boolean }
) {
    return useQuery({
        queryKey: QUERY_KEYS.postsTrending(params),
        queryFn: () => postsApi.getTrending(params),
        enabled: options?.enabled ?? true,
        staleTime: 60 * 1000,
    });
}

export function useTrendingTagsQuery(
    params?: { limit?: number },
    options?: { enabled?: boolean }
) {
    return useQuery({
        queryKey: QUERY_KEYS.postsTrendingTags(params),
        queryFn: () => postsApi.getTrendingTags(params),
        enabled: options?.enabled ?? true,
        staleTime: 3 * 60 * 1000,
    });
}

export function usePostDetailQuery(postId: string) {
    return useQuery({
        queryKey: QUERY_KEYS.postById(postId),
        queryFn: () => postsApi.getPostById(postId),
        enabled: Boolean(postId),
    });
}

export function useCreatePostMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (dto: CreatePostDto) => postsApi.createPost(dto),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["posts"] });
        },
    });
}

export function useUpdatePostMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        meta: { suppressGlobalToast: true },
        mutationFn: ({ id, data }: { id: string | number; data: UpdatePostDto }) =>
            postsApi.updatePost(id, data),
        onSuccess: (_data, { id }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.postById(String(id)) });
            void queryClient.invalidateQueries({ queryKey: ["posts"] });
        },
    });
}

export function useDeletePostMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        meta: { suppressGlobalToast: true },
        mutationFn: (id: string | number) => postsApi.deletePost(id),
        onSuccess: (_data, id) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.postById(String(id)) });
            void queryClient.invalidateQueries({ queryKey: ["posts"] });
        },
    });
}

// -------------------------------------------------------------
// 4. Hooks for Comments
// -------------------------------------------------------------
export function useCommentsQuery(postId: string, page = 1, limit = 6, sortBy?: "top" | "newest") {
    return useQuery({
        queryKey: QUERY_KEYS.comments(postId, { page, limit, sortBy }),
        queryFn: () => commentsApi.getRootComments({ postId, page, limit, sortBy }),
        enabled: Boolean(postId),
        placeholderData: keepPreviousData,
    });
}

export function useInfiniteCommentsQuery(postId: string, sortBy: "top" | "newest" = "top", limit = 6) {
    return useInfiniteQuery({
        queryKey: QUERY_KEYS.comments(postId, { sortBy, limit, infinite: true }),
        queryFn: ({ pageParam = 1 }) =>
            commentsApi.getRootComments({ postId, page: pageParam as number, limit, sortBy }),
        initialPageParam: 1,
        getNextPageParam: (lastPage, _allPages, lastPageParam) => {
            if (lastPage?.meta && typeof lastPage.meta.page === "number" && typeof lastPage.meta.totalPages === "number") {
                return lastPage.meta.page < lastPage.meta.totalPages ? lastPage.meta.page + 1 : undefined;
            }
            const items = Array.isArray(lastPage?.data) ? lastPage.data : [];
            if (items.length < limit) {
                return undefined;
            }
            return (typeof lastPageParam === "number" ? lastPageParam : 1) + 1;
        },
        enabled: Boolean(postId),
    });
}

export function useReplyCommentsQuery(parentId: string | number, cursor?: string, limit = 5, enabled = false) {
    const parentIdStr = String(parentId ?? "").trim();
    const isValidParentId = parentIdStr.length > 0 && !parentIdStr.startsWith("sub-") && parentIdStr !== "undefined" && parentIdStr !== "null";
    return useQuery({
        queryKey: [...QUERY_KEYS.commentReplies(parentIdStr), cursor, limit],
        queryFn: () => commentsApi.getReplyComments({ parentId: parentIdStr, cursor, limit }),
        enabled: isValidParentId && enabled,
        placeholderData: keepPreviousData,
    });
}

export function useInfiniteReplyCommentsQuery(parentId: string | number, limit = 5, enabled = false) {
    const parentIdStr = String(parentId ?? "").trim();
    const isValidParentId =
        parentIdStr.length > 0 &&
        !parentIdStr.startsWith("temp-root-") &&
        !parentIdStr.startsWith("sub-") &&
        parentIdStr !== "undefined" &&
        parentIdStr !== "null";
    return useInfiniteQuery({
        queryKey: [...QUERY_KEYS.commentReplies(parentIdStr), "infinite", limit],
        queryFn: ({ pageParam }) =>
            commentsApi.getReplyComments({
                parentId: parentIdStr,
                cursor: pageParam as string | undefined,
                limit,
            }),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (lastPage) =>
            lastPage?.meta?.hasNextPage && lastPage.meta.nextCursor
                ? lastPage.meta.nextCursor
                : undefined,
        enabled: isValidParentId && enabled,
    });
}

export function useCreateCommentMutation() {
    return useMutation({
        meta: { suppressGlobalToast: true },
        mutationFn: (data: CreateCommentDto) => commentsApi.create(data),
    });
}

export function useUpdateCommentMutation() {
    return useMutation({
        meta: { suppressGlobalToast: true },
        mutationFn: ({ id, content }: { id: string; content: string }) =>
            commentsApi.update(id, { content }),
    });
}

export function useDeleteCommentMutation() {
    return useMutation({
        meta: { suppressGlobalToast: true },
        mutationFn: (id: string) => commentsApi.delete(id),
    });
}

// -------------------------------------------------------------
// 5. Hooks for Reports
// -------------------------------------------------------------
export function useReportsQuery(
    params?: GetReportsParams,
    options?: { enabled?: boolean }
) {
    return useQuery({
        queryKey: QUERY_KEYS.reports(params as Record<string, unknown> | undefined),
        queryFn: () => reportsApi.getAll(params),
        enabled: options?.enabled ?? true,
    });
}

export function useCreateReportMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        meta: { suppressGlobalToast: true },
        mutationFn: (data: CreateReportDto) => reportsApi.create(data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reports() });
        },
    });
}

export function useDeleteReportMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => reportsApi.delete(id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reports() });
        },
    });
}

// -------------------------------------------------------------
// 7. Hooks for Votes (VoteController)
// -------------------------------------------------------------
export function useVotesListQuery() {
    return useQuery({
        queryKey: QUERY_KEYS.votesList,
        queryFn: () => votesApi.getAll(),
    });
}

export function usePostVoteQuery(postId: string | number) {
    const id = String(postId);
    return useQuery({
        queryKey: QUERY_KEYS.postVote(id),
        queryFn: () => votesApi.getByPost(id),
        enabled: Boolean(id),
    });
}

export function useVotePostMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ postId, voteType }: { postId: string | number; voteType: VoteType }) =>
            votesApi.votePost(postId, voteType),
        onSuccess: (_data, variables) => {
            queryClient.setQueryData(QUERY_KEYS.postVote(variables.postId), {
                voteType: variables.voteType,
                type: variables.voteType === 1 ? "up" : "down",
            });
        },
    });
}

export function useUpVotePostMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (postId: string | number) => votesApi.votePost(postId, 1),
        onSuccess: (_data, postId) => {
            queryClient.setQueryData(QUERY_KEYS.postVote(postId), {
                voteType: 1,
                type: "up",
            });
        },
    });
}

export function useDownVotePostMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (postId: string | number) => votesApi.votePost(postId, -1),
        onSuccess: (_data, postId) => {
            queryClient.setQueryData(QUERY_KEYS.postVote(postId), {
                voteType: -1,
                type: "down",
            });
        },
    });
}

export function useDeleteVotePostMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (postId: string | number) => votesApi.deleteVotePost(postId),
        onSuccess: (_data, postId) => {
            queryClient.setQueryData(QUERY_KEYS.postVote(postId), null);
        },
    });
}

export function useCommentVoteQuery(commentId: string | number) {
    const id = String(commentId);
    return useQuery({
        queryKey: QUERY_KEYS.commentVote(id),
        queryFn: () => votesApi.getByComment(id),
        enabled: Boolean(id),
    });
}

export function useUpVoteCommentMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (commentId: string | number) => votesApi.upVoteComment(commentId),
        onSuccess: (_data, commentId) => {
            queryClient.setQueryData(QUERY_KEYS.commentVote(commentId), {
                type: "up",
                voteType: 1,
            });
        },
    });
}

export function useDeleteVoteCommentMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (commentId: string | number) => votesApi.deleteVoteComment(commentId),
        onSuccess: (_data, commentId) => {
            queryClient.setQueryData(QUERY_KEYS.commentVote(commentId), null);
        },
    });
}

// -------------------------------------------------------------
// 11. Extended Hooks for Posts Feed, Pin, Lock & Voters
// -------------------------------------------------------------
export function usePostsFeedQuery(params?: { page?: number; limit?: number; filter?: string }) {
    return useQuery({
        queryKey: QUERY_KEYS.postsFeed(params),
        queryFn: () => postsApi.getFeed(params),
    });
}

export function usePinPostMutation(postId: string | number) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => postsApi.pinPost(postId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["posts"] });
        },
    });
}

export function useLockPostMutation(postId: string | number) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => postsApi.lockPost(postId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["posts"] });
        },
    });
}

export function useUnlockPostMutation(postId: string | number) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => postsApi.unlockPost(postId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["posts"] });
        },
    });
}

export function useVoteCommentMutation(commentId: string | number) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (voteType: VoteType) => votesApi.voteComment(commentId, voteType),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.commentVote(commentId) });
        },
    });
}

// -------------------------------------------------------------
// 16. Extended Reports, Votes Me & Steam External Game Hooks
// -------------------------------------------------------------
export function useReportHistoryQuery(reportId: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.reportHistory(reportId),
        queryFn: () => reportsApi.getHistory(reportId),
        enabled: (options?.enabled ?? true) && !!reportId,
    });
}

export function useResolveReportMutation(reportId: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: ResolveReportDto | string) => reportsApi.resolve(reportId, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reportById(reportId) });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reportHistory(reportId) });
            queryClient.invalidateQueries({ queryKey: ["reports"] });
        },
    });
}

export function useMyPostVoteQuery(postId: string | number, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.postVoteMe(postId),
        queryFn: () => votesApi.getMyPostVote(postId),
        enabled: (options?.enabled ?? true) && !!postId,
    });
}

export function useMyCommentVoteQuery(commentId: string | number, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.commentVoteMe(commentId),
        queryFn: () => votesApi.getMyCommentVote(commentId),
        enabled: (options?.enabled ?? true) && !!commentId,
    });
}
