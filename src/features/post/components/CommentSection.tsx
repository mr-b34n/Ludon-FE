import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    Lock as faLock,
    ShieldWarning,
    Chats as faCommentsIcon,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { ErrorState, Skeleton, Spinner, TabBar, UserAvatar } from "@/shared/components/ui";
import { toast } from "@/shared/store/useToastStore";
import { useAuthStore } from "@/features/auth";
import { usePostsStore } from "../store/usePostsStore";
import { getCurrentAuthor } from "../helpers/getCurrentAuthor";
import {
    saveCommentDraft,
    loadCommentDraft,
    clearCommentDraft,
} from "../helpers/draftStorage";
import {
    QUERY_KEYS,
    useCreateCommentMutation,
    useDeleteCommentMutation,
    useInfiniteCommentsQuery,
    useMyCredibilityQuery,
    useUpdateCommentMutation,
} from "@/shared/api/useQueries";
import type { CommentData, CommentPatch, CommentPatchMap, CommentSectionProps } from "./comments/types";
import {
    applyCommentPatches,
    extractCommentList,
    findCommentInTree,
    mapCommentEntityToCommentData,
} from "./comments/commentHelpers";
import {
    COMMENT_MAX_LENGTH,
    COMMENT_MIN_LENGTH,
    CommentComposer,
} from "./comments/CommentComposer";
import { useCommentImageAttachment } from "./comments/useCommentImageAttachment";
import { CommentItem } from "./comments/CommentItem";

export type { CommentData };

const COMMENTS_PAGE_SIZE = 10;

export const CommentSection = ({ postId, allowComments: allowCommentsProp }: CommentSectionProps) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const storedPost = usePostsStore((state) =>
        state.posts.find((p) => String(p.id) === String(postId))
    );
    const postOverride = usePostsStore((state) => state.overrides[String(postId)]);
    const post = useMemo(
        () => (storedPost && postOverride ? { ...storedPost, ...postOverride } : storedPost),
        [storedPost, postOverride]
    );
    const isCommentsAllowed =
        allowCommentsProp !== undefined
            ? allowCommentsProp
            : post?.allowComments !== false && !post?.locked;
    const [isSubmittingMain, setIsSubmittingMain] = useState(false);
    const [sortBy, setSortBy] = useState<"top" | "newest">("top");
    const mainImage = useCommentImageAttachment();
    const user = useAuthStore((state) => state.user);
    const userId = user?.id ? String(user.id) : undefined;
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);
    const isLoggedIn = !!user;
    const { data: myCredibility } = useMyCredibilityQuery({ enabled: Boolean(isLoggedIn && user) });
    const navigate = useNavigate();

    const scopeKey = userId ? `${userId}:${String(postId)}` : "";
    const initialDraft = useMemo(
        () => (userId ? loadCommentDraft(userId, postId) : ""),
        [userId, postId]
    );
    const [draftOverrides, setDraftOverrides] = useState<Record<string, string>>({});
    const commentText = scopeKey ? (draftOverrides[scopeKey] ?? initialDraft) : "";
    const hasDraftOverride = Boolean(scopeKey && draftOverrides[scopeKey] !== undefined);

    const setCommentText = (updater: string | ((prev: string) => string)) => {
        if (!scopeKey) return;
        setDraftOverrides((prev) => {
            const current = prev[scopeKey] ?? initialDraft;
            const next = typeof updater === "function" ? updater(current) : updater;
            return { ...prev, [scopeKey]: next };
        });
    };

    // Debounced auto-save + immediate flush on unmount/post switch
    const latestDraftRef = useRef({ userId, postId, commentText, hasDraftOverride });
    useEffect(() => {
        latestDraftRef.current = { userId, postId, commentText, hasDraftOverride };
    }, [userId, postId, commentText, hasDraftOverride]);

    useEffect(() => {
        if (!userId || !hasDraftOverride) return;
        const timer = window.setTimeout(() => {
            saveCommentDraft(userId, postId, commentText);
        }, 300);
        return () => window.clearTimeout(timer);
    }, [userId, postId, commentText, hasDraftOverride]);

    useEffect(() => {
        return () => {
            const latest = latestDraftRef.current;
            if (latest.userId && latest.hasDraftOverride) {
                saveCommentDraft(latest.userId, latest.postId, latest.commentText);
            }
        };
    }, [userId, postId]);

    const pendingDeleteIdsRef = useRef<Set<string>>(new Set());

    const {
        data: infiniteCommentsData,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isLoading: isCommentsLoading,
        isError: isCommentsError,
        refetch: refetchComments,
    } = useInfiniteCommentsQuery(postId, sortBy, COMMENTS_PAGE_SIZE);

    const createCommentMutation = useCreateCommentMutation();
    const updateCommentMutation = useUpdateCommentMutation();
    const deleteCommentMutation = useDeleteCommentMutation();

    // Scoped by postId so switching posts never leaks optimistic state
    const [optimisticRootsByPost, setOptimisticRootsByPost] = useState<Record<string, CommentData[]>>({});
    const [patchesByPost, setPatchesByPost] = useState<Record<string, CommentPatchMap>>({});

    const postKey = String(postId);
    const optimisticRoots = useMemo(
        () => optimisticRootsByPost[postKey] ?? [],
        [optimisticRootsByPost, postKey]
    );
    const commentPatches = useMemo(
        () => patchesByPost[postKey] ?? {},
        [patchesByPost, postKey]
    );

    const remotePages = infiniteCommentsData?.pages;
    const firstPageTotal = remotePages?.[0]?.meta?.total;

    const remoteComments: CommentData[] = useMemo(() => {
        if (!remotePages) return [];
        const seen = new Set<string>();
        const mapped: CommentData[] = [];
        for (const page of remotePages) {
            for (const entity of extractCommentList(page)) {
                const item = mapCommentEntityToCommentData(entity);
                const idKey = String(item.id);
                if (!seen.has(idKey)) {
                    seen.add(idKey);
                    mapped.push(item);
                }
            }
        }
        return mapped;
    }, [remotePages]);

    const displayedComments = useMemo(() => {
        const remoteIds = new Set(remoteComments.map((c) => String(c.id)));
        const pendingOrNew = optimisticRoots.filter((c) => !remoteIds.has(String(c.id)));
        const combined = [...pendingOrNew, ...remoteComments];
        return applyCommentPatches(combined, commentPatches);
    }, [optimisticRoots, remoteComments, commentPatches]);

    const totalCommentsDisplay =
        post?.commentsCount ?? post?.comments ?? firstPageTotal ?? displayedComments.length;

    const adjustPostCommentsCount = (delta: number) => {
        const currentPost = usePostsStore.getState().getPostById(postId);
        if (!currentPost) return;
        const currentCount = currentPost.commentsCount ?? currentPost.comments ?? 0;
        const nextCount = Math.max(0, currentCount + delta);
        usePostsStore.getState().updatePost(postId, {
            commentsCount: nextCount,
            comments: nextCount,
        });
    };

    const setPatchForComment = (
        targetId: string | number,
        updater: (prev: CommentPatch | undefined) => CommentPatch | undefined
    ) => {
        const key = String(targetId);
        setPatchesByPost((prev) => {
            const currentMap = prev[postKey] ?? {};
            const nextPatch = updater(currentMap[key]);
            const nextMap = { ...currentMap };
            if (nextPatch === undefined) {
                delete nextMap[key];
            } else {
                nextMap[key] = nextPatch;
            }
            return { ...prev, [postKey]: nextMap };
        });
    };

    const invalidatePostAndComments = () => {
        void queryClient.invalidateQueries({ queryKey: ["comments", String(postId)] });
        void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.postById(String(postId)) });
    };

    const buildOptimisticComment = (
        id: string,
        content: string,
        depth: number,
        image?: string,
        parentId?: string
    ): CommentData => {
        const authorName = user?.name || user?.username || getCurrentAuthor() || t("comment.you");
        const authorAvatar =
            user?.avatarUrl ||
            user?.avatar_url ||
            (user?.user_metadata?.avatar_url as string | undefined) ||
            "";
        return {
            id,
            postId: String(postId),
            ...(parentId ? { parentId } : {}),
            authorId: user?.id ? String(user.id) : undefined,
            author: authorName,
            authorUsername: user?.username,
            authorAvatar,
            authorRankLevel:
                typeof myCredibility?.currentRank?.rank === "number"
                    ? myCredibility.currentRank.rank
                    : undefined,
            authorDttBalance:
                typeof myCredibility?.dttBalance === "number"
                    ? myCredibility.dttBalance
                    : undefined,
            content,
            timeAgo: t("comment.justNow"),
            score: 0,
            upvotes: 0,
            downvotes: 0,
            likes: 0,
            depth,
            image,
        };
    };

    const handleMainReplySubmit = async () => {
        if (isSubmittingMain) return;
        if (!requireVerifiedEmail(t("comment.actionPostComment"))) return;
        const textLen = commentText.trim().length;
        if (textLen > 0 && textLen < COMMENT_MIN_LENGTH) return;
        if (textLen === 0 && !mainImage.previewUrl) return;
        if (textLen > COMMENT_MAX_LENGTH) return;

        setIsSubmittingMain(true);
        const textContent = commentText.trim();

        let uploadedImageUrl: string | undefined;
        try {
            uploadedImageUrl = await mainImage.uploadForPost(postId);
        } catch (err) {
            const message = err instanceof Error && err.message ? err.message : t("post.imageUploadFailed");
            toast.error(message);
            setIsSubmittingMain(false);
            return;
        }

        const remoteImageUrl = uploadedImageUrl && /^https?:\/\//i.test(uploadedImageUrl) ? uploadedImageUrl : undefined;
        const tempId = `temp-root-${postId}-${Date.now()}`;
        const newComment = buildOptimisticComment(tempId, textContent, 1, uploadedImageUrl);

        setOptimisticRootsByPost((prev) => ({
            ...prev,
            [postKey]: [newComment, ...(prev[postKey] ?? [])],
        }));
        setCommentText("");
        clearCommentDraft(userId, postId);
        mainImage.clear();
        adjustPostCommentsCount(1);

        try {
            const createdRes = await createCommentMutation.mutateAsync({
                postId: String(postId),
                content: textContent || t("comment.imageAttachmentPlaceholder"),
                ...(remoteImageUrl ? { imageUrl: remoteImageUrl } : {}),
            });
            const realId = createdRes?.id || (createdRes as unknown as { _id?: string } | undefined)?._id;
            if (realId) {
                setOptimisticRootsByPost((prev) => ({
                    ...prev,
                    [postKey]: (prev[postKey] ?? []).map((c) =>
                        c.id === tempId ? { ...c, id: realId, createdAt: createdRes.createdAt } : c
                    ),
                }));
            }
            invalidatePostAndComments();
        } catch (err) {
            setOptimisticRootsByPost((prev) => ({
                ...prev,
                [postKey]: (prev[postKey] ?? []).filter((c) => c.id !== tempId),
            }));
            adjustPostCommentsCount(-1);
            setCommentText((prev) => prev || textContent);
            const message = err instanceof Error && err.message ? err.message : t("comment.createFailed");
            toast.error(message);
        } finally {
            setIsSubmittingMain(false);
        }
    };

    const isTempCommentId = (id: string | number) => {
        const str = String(id);
        return str.startsWith("temp-root-") || str.startsWith("sub-");
    };

    const handleAddSubReply = async (parentId: string | number, text: string, image?: string) => {
        if (isTempCommentId(parentId)) return;
        const parentComment = findCommentInTree(displayedComments, parentId);
        const parentDepth = parentComment ? (parentComment.depth ?? 1) : 1;
        const nextDepth = Math.min(parentDepth + 1, 3);

        const tempSubId = `sub-${Date.now()}`;
        const newSubReply = buildOptimisticComment(tempSubId, text, nextDepth, image, String(parentId));

        setPatchForComment(parentId, (prev) => ({
            ...prev,
            addedReplies: [...(prev?.addedReplies ?? []), newSubReply],
        }));
        adjustPostCommentsCount(1);

        try {
            const remoteSubImageUrl = image && /^https?:\/\//i.test(image) ? image : undefined;
            const createdRes = await createCommentMutation.mutateAsync({
                postId: String(postId),
                parentId: String(parentId),
                content: text || t("comment.imageAttachmentPlaceholder"),
                ...(remoteSubImageUrl ? { imageUrl: remoteSubImageUrl } : {}),
            });
            const realId = createdRes?.id || (createdRes as unknown as { _id?: string } | undefined)?._id;
            if (realId) {
                setPatchForComment(parentId, (prev) => ({
                    ...prev,
                    addedReplies: (prev?.addedReplies ?? []).map((r) =>
                        r.id === tempSubId ? { ...r, id: realId, createdAt: createdRes.createdAt } : r
                    ),
                }));
            }
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.commentReplies(String(parentId)) });
            invalidatePostAndComments();
        } catch (err) {
            setPatchForComment(parentId, (prev) => {
                const remaining = (prev?.addedReplies ?? []).filter((r) => r.id !== tempSubId);
                if (!prev?.content && !prev?.deleted && !prev?.tombstoned && remaining.length === 0) {
                    return undefined;
                }
                return { ...prev, addedReplies: remaining };
            });
            adjustPostCommentsCount(-1);
            const message = err instanceof Error && err.message ? err.message : t("comment.createFailed");
            toast.error(message);
            throw err;
        }
    };

    const handleDeleteComment = async (commentId: string | number, hasReplies = false) => {
        const idStr = String(commentId);
        if (isTempCommentId(idStr) || pendingDeleteIdsRef.current.has(idStr)) return;
        pendingDeleteIdsRef.current.add(idStr);

        const target = findCommentInTree(displayedComments, commentId);
        const targetHasReplies =
            hasReplies || (target?.replyCount ?? 0) > 0 || (target?.replies?.length ?? 0) > 0;
        const prevPatch = commentPatches[idStr];

        setPatchForComment(commentId, (prev) => ({
            ...prev,
            ...(targetHasReplies ? { tombstoned: true } : { deleted: true }),
        }));
        adjustPostCommentsCount(-1);

        try {
            await deleteCommentMutation.mutateAsync(idStr);
            invalidatePostAndComments();
            void queryClient.invalidateQueries({ queryKey: ["comments", "replies"] });
        } catch (err) {
            setPatchForComment(commentId, () => prevPatch);
            adjustPostCommentsCount(1);
            const message = err instanceof Error && err.message ? err.message : t("comment.deleteFailed");
            toast.error(message);
        } finally {
            pendingDeleteIdsRef.current.delete(idStr);
        }
    };

    const handleEditComment = async (commentId: string | number, newContent: string) => {
        const idStr = String(commentId);
        if (isTempCommentId(idStr)) return;
        const prevPatch = commentPatches[idStr];
        setPatchForComment(commentId, (prev) => ({
            ...prev,
            content: newContent,
        }));

        try {
            await updateCommentMutation.mutateAsync({
                id: idStr,
                content: newContent,
            });
            invalidatePostAndComments();
            void queryClient.invalidateQueries({ queryKey: ["comments", "replies"] });
        } catch (err) {
            setPatchForComment(commentId, () => prevPatch);
            const message = err instanceof Error && err.message ? err.message : t("comment.editFailed");
            toast.error(message);
        }
    };

    return (
        <section
            id="post-comments"
            aria-label={t("comment.title")}
            className={`w-full flex flex-col mt-1 border-t border-border ${
                isCommentsAllowed ? "pt-5 gap-5" : "pt-4 gap-3.5"
            }`}
        >
            <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold text-lg text-text flex items-center gap-2">
                    <span>{t("comment.title")}</span>
                    <span className="text-text-muted font-medium text-sm tabular-nums">{totalCommentsDisplay}</span>
                </h2>
                {!isCommentsLoading && !isCommentsError && (displayedComments.length > 0 || sortBy !== "top") && (
                    <TabBar<"top" | "newest">
                        items={[
                            { id: "top", label: t("comment.sortTop") },
                            { id: "newest", label: t("comment.sortNewest") },
                        ]}
                        value={sortBy}
                        onChange={setSortBy}
                        variant="segmented"
                        size="sm"
                        ariaLabel={t("comment.title")}
                    />
                )}
            </div>

            {/* Input */}
            <div className="flex flex-row gap-3">
                {!isCommentsAllowed ? (
                    <div
                        role="status"
                        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 bg-surface-inner/70 rounded-xl border border-border/60 text-xs sm:text-[13px]"
                    >
                        <span className="w-6 h-6 rounded-full bg-surface-hover flex items-center justify-center text-text-muted shrink-0">
                            <FontAwesomeIcon icon={faLock} className="text-[11px]" />
                        </span>
                        <div className="min-w-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                            <span className="font-semibold text-text">{t("comment.disabledTitle")}</span>
                            <span className="text-text-faint hidden sm:inline" aria-hidden="true">·</span>
                            <span className="text-text-muted">{t("comment.disabledDesc")}</span>
                        </div>
                    </div>
                ) : user && user.isVerified === false ? (
                    <>
                        <UserAvatar
                            src={user?.avatarUrl || user?.avatar_url}
                            name={user?.name || user?.username || getCurrentAuthor()}
                            className="w-9 h-9 sm:w-10 sm:h-10 ring-1 ring-border shrink-0"
                            textClassName="text-xs sm:text-sm"
                        />
                        <button
                            type="button"
                            onClick={() => requireVerifiedEmail(t("comment.actionPostComment"))}
                            className="flex-1 flex items-center justify-between gap-3 px-4 py-2.5 rounded-full bg-surface-hover hover:bg-surface-active transition-colors cursor-pointer group min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70"
                        >
                            <span className="flex items-center gap-2.5 min-w-0">
                                <span className="relative inline-flex items-center justify-center shrink-0">
                                    <span className="w-1.5 h-2.5 bg-white rounded-full absolute" aria-hidden="true" />
                                    <ShieldWarning weight="fill" className="w-4 h-4 text-red-400 relative" />
                                </span>
                                <span className="text-xs sm:text-sm text-text-muted group-hover:text-text transition-colors truncate">
                                    {t("auth.emailNotVerifiedShort")}
                                </span>
                            </span>
                            <span className="text-xs font-semibold text-red-400 shrink-0">
                                {t("auth.verifyNow")}
                            </span>
                        </button>
                    </>
                ) : isLoggedIn ? (
                    <>
                        <UserAvatar
                            src={user?.avatarUrl || user?.avatar_url}
                            name={user?.name || user?.username || getCurrentAuthor()}
                            className="w-9 h-9 sm:w-10 sm:h-10 ring-1 ring-border shrink-0"
                            textClassName="text-xs sm:text-sm"
                        />
                        <CommentComposer
                            value={commentText}
                            onChange={setCommentText}
                            onSubmit={handleMainReplySubmit}
                            placeholder={t("comment.placeholderMain")}
                            submitLabel={t("comment.submitBtn", { defaultValue: t("comment.replyBtn") })}
                            imageAttachment={mainImage}
                            isSubmitting={isSubmittingMain}
                            rows={2}
                            isMainComposer
                        />
                    </>
                ) : (
                    <div className="w-full flex flex-col items-center justify-center p-6 bg-surface-hover/50 rounded-xl border border-border text-center">
                        <p className="font-semibold text-text mb-1.5">{t("comment.joinTitle")}</p>
                        <p className="text-sm text-text-muted mb-4">{t("comment.joinDesc")}</p>
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/auth" })}
                            className="px-6 py-2 bg-primary text-white text-sm font-bold rounded-full hover:bg-primary-hover transition-colors shadow-sm cursor-pointer"
                        >
                            {t("comment.loginSign")}
                        </button>
                    </div>
                )}
            </div>

            {/* List */}
            {(isCommentsLoading || isCommentsError || displayedComments.length > 0) && (
                <div className="flex flex-col gap-5">
                    {isCommentsLoading ? (
                        <div className="flex flex-col gap-5 py-2 animate-fade-in">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="flex items-start gap-3">
                                    <Skeleton step={0} className="w-9 h-9 rounded-full shrink-0" />
                                    <div className="flex-1 flex flex-col gap-2 pt-0.5">
                                        <div className="flex items-center gap-2">
                                            <Skeleton step={1} className="h-3.5 w-28 rounded" />
                                            <Skeleton step={2} className="h-3 w-12 rounded" />
                                        </div>
                                        <Skeleton step={2} className="h-3.5 w-4/5 rounded" />
                                        <Skeleton step={3} className="h-3.5 w-3/5 rounded" />
                                        <div className="flex items-center gap-3 pt-0.5">
                                            <Skeleton step={4} className="h-5 w-14 rounded-full" />
                                            <Skeleton step={5} className="h-5 w-12 rounded-full" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : isCommentsError ? (
                        <ErrorState
                            variant="rose"
                            message={t("comment.loadFailed")}
                            onRetry={() => void refetchComments()}
                            retryLabel={t("comment.retry")}
                            className="my-2 py-8"
                        />
                    ) : (
                        <>
                            {displayedComments.map((cmt) => (
                                <CommentItem
                                    key={cmt.id}
                                    postId={postId}
                                    comment={cmt}
                                    isLoggedIn={isLoggedIn}
                                    isCommentsAllowed={isCommentsAllowed}
                                    sortBy={sortBy}
                                    commentPatches={commentPatches}
                                    onAddReply={handleAddSubReply}
                                    onDeleteComment={handleDeleteComment}
                                    onEditComment={handleEditComment}
                                />
                            ))}

                            {(hasNextPage || isFetchingNextPage) && (
                                <div className="flex justify-center pt-3 pb-2">
                                    <button
                                        type="button"
                                        onClick={() => void fetchNextPage()}
                                        disabled={isFetchingNextPage}
                                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 rounded-full transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                                    >
                                        {isFetchingNextPage ? (
                                            <>
                                                <Spinner size="xs" />
                                                <span>{t("comment.loadingMore")}</span>
                                            </>
                                        ) : (
                                            <>
                                                <FontAwesomeIcon icon={faCommentsIcon} className="text-xs" />
                                                <span>{t("comment.loadMoreComments")}</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </section>
    );
};
