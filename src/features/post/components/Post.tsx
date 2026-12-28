import React, { useState, useEffect, useCallback, useRef, memo, lazy, Suspense } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useBookmarksStore } from "@/features/bookmark";
import { useCommunitiesStore } from "@/features/community";

const LazyLightbox = lazy(() =>
    import("@/shared/components/ui/Lightbox").then((m) => ({ default: m.Lightbox }))
);
const LazyReportModal = lazy(() =>
    import("@/features/report/components/ReportModal").then((m) => ({ default: m.ReportModal }))
);
const LazyEditPostModal = lazy(() =>
    import("./EditPostModal").then((m) => ({ default: m.EditPostModal }))
);
const LazyDeletePostConfirmModal = lazy(() =>
    import("./post/DeletePostConfirmModal").then((m) => ({ default: m.DeletePostConfirmModal }))
);
import { getCurrentAuthor } from "../helpers/getCurrentAuthor";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { type PostData } from "../types";
import { useBookmarkInteraction } from "../api/interaction-api";
import { useFeedNavigationStore } from "../store/useFeedNavigationStore";
import { usePostsStore } from "../store/usePostsStore";
import { usePostVote } from "../hooks/usePostVote";
import { usePostOperations } from "../hooks/usePostOperations";
import { useMyCredibilityQuery } from "@/shared/api/useQueries";
import { isDownvoteFrictionExempt } from "../helpers/voteFeedback";
import { toast } from "@/shared/store/useToastStore";
import {
    PostHeader,
    type PostHeaderProps,
    PostTitle,
    type PostTitleProps,
    PostContent,
    type PostContentProps,
    PostLinkEmbed,
    type PostLinkEmbedProps,
    PostPoll,
    type PostPollProps,
    PostMedia,
    type PostMediaProps,
    PostTags,
    type PostTagsProps,
    PostActions,
    type PostActionsProps,
} from "./post";

export type { PostData };
export {
    PostHeader,
    type PostHeaderProps,
    PostTitle,
    type PostTitleProps,
    PostContent,
    type PostContentProps,
    PostLinkEmbed,
    type PostLinkEmbedProps,
    PostPoll,
    type PostPollProps,
    PostMedia,
    type PostMediaProps,
    PostTags,
    type PostTagsProps,
    PostActions,
    type PostActionsProps,
};

export interface PostProps {
    post: PostData;
    isOwner?: boolean;
    onDelete?: (id: string | number) => void;
    onEdit?: (
        id: string | number,
        data: Partial<PostData>
    ) => void;
    onUnfollowAuthor?: (author: string) => void;
    isDetailView?: boolean;
    hideCommunity?: boolean;
    showPinnedBadge?: boolean;
    deferOffscreenRendering?: boolean;
}

/* =========================================================================
   Main Post Component (Orchestrator Container)
   ========================================================================= */
const PostComponent = ({
    post,
    isOwner: explicitIsOwner,
    onDelete,
    onEdit,
    isDetailView = false,
    hideCommunity = false,
    showPinnedBadge = false,
    deferOffscreenRendering = false,
}: PostProps) => {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);
    const isLoggedIn = !!user;

    const isStoredBookmarked = useBookmarksStore((state) => state.isBookmarked(post.id));
    const addBookmark = useBookmarksStore((state) => state.addBookmark);
    const removeBookmark = useBookmarksStore((state) => state.removeBookmark);
    const [bookmarkOverride, setBookmarkOverride] = useState<{
        postId: string | number;
        value: boolean;
    } | null>(null);
    const hasServerBookmark = typeof (post as { isBookmarked?: boolean }).isBookmarked === "boolean";
    const bookmarked =
        bookmarkOverride && String(bookmarkOverride.postId) === String(post.id)
            ? bookmarkOverride.value
            : hasServerBookmark
              ? Boolean((post as { isBookmarked?: boolean }).isBookmarked)
              : isStoredBookmarked;
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [showActionMenu, setShowActionMenu] = useState(false);
    const [showShareMenu, setShowShareMenu] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [linkCopied, setLinkCopied] = useState(false);
    const copyTimerRef = useRef<number | null>(null);
    const hasNsfwTag = Array.isArray(post.tags) && post.tags.some((tag) => tag.replace(/^#/, "").toLowerCase() === "nsfw");
    const hasNsfwTitle = /\bnsfw\b/i.test(post.title || "");
    const effectiveIsNsfw = Boolean(post.isNsfw || hasNsfwTag || hasNsfwTitle);
    const warningSig = `${post.id}:${Boolean(post.isSpoiler)}:${effectiveIsNsfw}`;
    const [revealedSig, setRevealedSig] = useState<string | null>(null);
    const isRevealed = !(post.isSpoiler || effectiveIsNsfw) || revealedSig === warningSig;
    const [isContentExpanded, setIsContentExpanded] = useState(isDetailView);

    const getCommunityById = useCommunitiesStore((state) => state.getCommunityById);
    const postCommunity = post.community
        || (post.communityId ? getCommunityById(post.communityId) : null)
        || (post.communityName ? { id: post.communityId || "", name: post.communityName } : null)
        || (post.gameTag ? { id: post.communityId || "", name: post.gameTag } : null);

    const { score, isLiked, isDownvoted, handleLike, handleDownvote } = usePostVote({ post });
    const { data: myCredibility } = useMyCredibilityQuery({ enabled: isLoggedIn });
    const showDownvoteFrictionWarning = Boolean(
        isLoggedIn && myCredibility && !isDownvoteFrictionExempt(myCredibility)
    );

    const {
        handleDelete,
        handleEdit,
        handleSaveEdit,
        handleToggleAllowComments,
        handleToggleSpoiler,
        handleToggleNsfw,
        handleTogglePin,
        handleToggleLock,
    } = usePostOperations({
        post,
        onDelete,
        onEdit,
        setShowActionMenu,
        setShowEditModal,
    });

    const navigate = useNavigate();
    const { mutateAsync: mutateBookmark } = useBookmarkInteraction(post.id);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const isFocused = useFeedNavigationStore(
        (state) => state.focusedPostId !== null && String(state.focusedPostId) === String(post.id)
    );
    const setFocusedPostId = useFeedNavigationStore((state) => state.setFocusedPostId);
    const registerPostActions = useFeedNavigationStore((state) => state.registerPostActions);

    const handleToggleBookmark = useCallback(async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        if (!requireVerifiedEmail(t("post.actionBookmark"))) return;

        const prevBookmarked = bookmarked;
        const nextBookmarked = !prevBookmarked;
        setBookmarkOverride({ postId: post.id, value: nextBookmarked });
        if (nextBookmarked) {
            addBookmark(post.id);
        } else {
            removeBookmark(post.id);
        }
        usePostsStore.getState().updatePost(post.id, { isBookmarked: nextBookmarked });
        try {
            await mutateBookmark(nextBookmarked);
        } catch (err) {
            setBookmarkOverride({ postId: post.id, value: prevBookmarked });
            if (prevBookmarked) {
                addBookmark(post.id);
            } else {
                removeBookmark(post.id);
            }
            usePostsStore.getState().updatePost(post.id, { isBookmarked: prevBookmarked });
            toast.error(err instanceof Error && err.message ? err.message : t("post.bookmarkFailed"));
        }
    }, [isLoggedIn, navigate, requireVerifiedEmail, t, bookmarked, addBookmark, removeBookmark, post.id, mutateBookmark]);

    const postUrl = typeof window !== "undefined" ? `${window.location.origin}/post/${post.id}` : "";

    const authorObj = typeof post.author === "object" && post.author !== null ? post.author : null;
    const authorName = authorObj?.name || (authorObj as { displayName?: string })?.displayName || authorObj?.username || (typeof post.author === "string" ? post.author : t('post.memberFallback'));
    const authorUsername = authorObj?.username || (typeof post.author === "object" ? (post.author as { handle?: string })?.handle : undefined);
    const authorAvatar = authorObj ? (authorObj.avatar || authorObj.avatarUrl || post.authorAvatar) : post.authorAvatar;
    const myAuthorName = getCurrentAuthor();

    const userDisplayName = (user as { displayName?: string })?.displayName || user?.name;
    const isMe = Boolean(
        user && (
            (authorObj?.id && String(authorObj.id) === String(user.id)) ||
            (authorUsername && user.username && authorUsername.replace(/^@/, "").toLowerCase() === user.username.replace(/^@/, "").toLowerCase()) ||
            (authorName && userDisplayName && authorName.toLowerCase() === userDisplayName.toLowerCase()) ||
            (authorName && user.username && authorName.toLowerCase() === user.username.toLowerCase()) ||
            (authorName && authorName === myAuthorName) ||
            (authorUsername && authorUsername === myAuthorName)
        )
    );
    const isOwner = explicitIsOwner !== undefined ? explicitIsOwner : isMe;

    const handleNavigate = () => {
        if (isDetailView) return;
        if (typeof window !== "undefined") {
            const container = document.querySelector('[data-scroll-container]') as HTMLElement | null;
            if (container && container.scrollTop > 0) {
                sessionStorage.setItem(`scroll_pos_${window.location.pathname}`, String(container.scrollTop));
            }
            sessionStorage.setItem('returning_from_post_id', post.id.toString());
        }
        navigate({ to: '/post/$postId', params: { postId: post.id.toString() } });
    };

    const handleAuthorClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        let targetUserId = "me";
        if (!isMe) {
            if (authorUsername) {
                targetUserId = authorUsername.startsWith("@") ? authorUsername : `@${authorUsername}`;
            } else if (authorObj?.id) {
                targetUserId = authorObj.id;
            } else {
                targetUserId = authorName.startsWith("@") ? authorName : `@${authorName}`;
            }
        }
        navigate({ to: "/profile/$userId", params: { userId: targetUserId } });
    };

    useEffect(() => {
        return () => {
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const handleCopyLink = async (e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            await navigator.clipboard.writeText(postUrl);
            setLinkCopied(true);
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
            copyTimerRef.current = window.setTimeout(() => {
                setLinkCopied(false);
                setShowShareMenu(false);
            }, 1500);
        } catch {
            setShowShareMenu(false);
            toast.error(t("post.clipboardError"));
        }
    };

    const handleShareX = (e: React.MouseEvent) => {
        e.stopPropagation();
        const text = encodeURIComponent(post.title || "");
        const url = encodeURIComponent(postUrl);
        window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, "_blank", "noopener,noreferrer");
        setShowShareMenu(false);
    };

    const handleShareFacebook = (e: React.MouseEvent) => {
        e.stopPropagation();
        const url = encodeURIComponent(postUrl);
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, "_blank", "noopener,noreferrer");
        setShowShareMenu(false);
    };

    const storedCommunity = post.communityId ? getCommunityById(post.communityId) : undefined;
    const storedCommRole = (storedCommunity as { myRole?: string | null } | undefined)?.myRole?.toUpperCase();
    const userIdentifiers = new Set(
        [user?.id, user?.username, user?.name]
            .filter((v): v is string => Boolean(v))
            .map((v) => v.replace(/^@/, "").toLowerCase())
    );
    const isCommunityStaff = Boolean(
        user &&
            storedCommunity &&
            (storedCommRole === "OWNER" ||
                storedCommRole === "MODERATOR" ||
                storedCommRole === "ADMIN" ||
                (storedCommunity.owner &&
                    userIdentifiers.has(storedCommunity.owner.replace(/^@/, "").toLowerCase())) ||
                (Array.isArray(storedCommunity.admins) &&
                    storedCommunity.admins.some((a) => userIdentifiers.has(a.replace(/^@/, "").toLowerCase()))) ||
                (Array.isArray(storedCommunity.mods) &&
                    storedCommunity.mods.some((m) => userIdentifiers.has(m.replace(/^@/, "").toLowerCase()))))
    );
    const canPin = user?.role === "admin" || isCommunityStaff;

    useEffect(() => {
        if (!isFocused && !isDetailView) return;
        return registerPostActions(post.id, {
            upvote: () => handleLike({ stopPropagation: () => {} } as React.MouseEvent),
            downvote: () => handleDownvote({ stopPropagation: () => {} } as React.MouseEvent),
            bookmark: () => handleToggleBookmark({ stopPropagation: () => {} } as React.MouseEvent),
            pin: () => {
                if (canPin) void handleTogglePin();
            },
        });
    }, [
        isFocused,
        isDetailView,
        post.id,
        canPin,
        registerPostActions,
        handleLike,
        handleDownvote,
        handleToggleBookmark,
        handleTogglePin,
    ]);

    return (
        <article
            id={`post-article-${post.id}`}
            tabIndex={isDetailView ? undefined : 0}
            onClick={() => {
                setFocusedPostId(post.id);
                handleNavigate();
            }}
            onKeyDown={(e) => {
                if (!isDetailView && e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setFocusedPostId(post.id);
                    handleNavigate();
                }
            }}
            className={`
                w-full transition-colors duration-150
                ${(showActionMenu || showShareMenu) ? "!overflow-visible z-[100]" : "z-0"}
                ${deferOffscreenRendering && !isDetailView && !showActionMenu && !showShareMenu ? "[content-visibility:auto] [contain-intrinsic-size:auto_360px]" : ""}
                ${isFocused && !isDetailView ? "ring-2 ring-primary/60 shadow-lg rounded-2xl" : ""}
                ${isDetailView 
                    ? "py-4 pb-5 mb-0 relative border-none" 
                    : "cursor-pointer group px-4 sm:px-5 py-4 relative bg-surface border border-border/80 rounded-2xl dark:bg-transparent dark:border-none dark:rounded-none dark:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                }
            `}
        >
            {/* Hover Background Layer */}
            {!isDetailView && (
                <div className="pointer-events-none absolute inset-0 z-0 rounded-2xl bg-slate-900/[0.025] opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 dark:bg-white/[0.08]" />
            )}

            <div className="relative z-10 w-full flex flex-col">
                {/* 1. Header (Avatar 40x40, Name, Community, @username, Time, More 32x32) */}
                <PostHeader
                    authorName={authorName}
                    authorUsername={authorUsername}
                    authorAvatar={authorAvatar}
                    authorRankLevel={authorObj?.currentRank}
                    authorDttBalance={authorObj?.dttBalance}
                    isShielded={Boolean(post.isShielded)}
                    postCommunity={hideCommunity ? undefined : postCommunity}
                    gameTag={post.gameTag}
                    timeAgo={post.timeAgo || ""}
                    timestamp={post.timestamp ?? (post as { createdAt?: string | number }).createdAt}
                    onAuthorClick={handleAuthorClick}
                    onCommunityClick={(e) => {
                        e?.stopPropagation();
                        const targetId = postCommunity?.id || post.communityId;
                        if (targetId) {
                            navigate({ to: `/community/${targetId}` });
                        }
                    }}
                    isOwner={isOwner}
                    canDelete={isOwner || canPin}
                    showActionMenu={showActionMenu}
                    setShowActionMenu={setShowActionMenu}
                    setShowShareMenu={setShowShareMenu}
                    handleEdit={handleEdit}
                    handleDelete={(e) => {
                        e.stopPropagation();
                        setShowActionMenu(false);
                        setShowDeleteConfirm(true);
                    }}
                    handleReport={(e) => {
                        e.stopPropagation();
                        setShowActionMenu(false);
                        if (!isLoggedIn) {
                            navigate({ to: "/auth" });
                            return;
                        }
                        setShowReportModal(true);
                    }}
                    allowComments={post.allowComments !== false}
                    onToggleAllowComments={handleToggleAllowComments}
                    locked={Boolean(post.locked)}
                    onToggleLock={canPin ? handleToggleLock : undefined}
                    isSpoiler={post.isSpoiler}
                    onToggleSpoiler={handleToggleSpoiler}
                    isNsfw={post.isNsfw}
                    onToggleNsfw={handleToggleNsfw}
                    pinned={post.pinned}
                    showPinnedBadge={showPinnedBadge}
                    onTogglePin={canPin ? handleTogglePin : undefined}
                    t={t}
                />

                {/* 2. Title + Poll (merged for poll posts) */}
                {post.type === "poll" && post.poll ? (
                    <PostPoll
                        postId={post.id}
                        poll={post.poll}
                        title={post.title}
                        isDetailView={isDetailView}
                        isSpoiler={post.isSpoiler}
                        isNsfw={effectiveIsNsfw}
                        locked={Boolean(post.locked)}
                        onPollChange={(nextPoll) => {
                            usePostsStore.getState().updatePost(post.id, { poll: nextPoll });
                            onEdit?.(post.id, { poll: nextPoll });
                        }}
                    />
                ) : (
                    <PostTitle
                        title={post.title}
                        isDetailView={isDetailView}
                        isSpoiler={post.isSpoiler}
                        isNsfw={effectiveIsNsfw}
                    />
                )}

                {/* 3. Content (14–15px / 1.5 leading / max 3–5 lines / ...more) */}
                <PostContent
                    content={post.content}
                    isDetailView={isDetailView}
                    isExpanded={isContentExpanded}
                    onExpand={(e) => {
                        e.stopPropagation();
                        setIsContentExpanded(true);
                    }}
                    onCollapse={(e) => {
                        e.stopPropagation();
                        setIsContentExpanded(false);
                    }}
                />

                {/* 3.5 Link / Clip Embed */}
                {post.type === "link" && post.linkUrl && (
                    <PostLinkEmbed
                        url={post.linkUrl}
                        isSpoiler={post.isSpoiler}
                        isNsfw={effectiveIsNsfw}
                        isRevealed={isRevealed}
                        onRevealWarning={(e) => {
                            e.stopPropagation();
                            setRevealedSig(warningSig);
                        }}
                    />
                )}

                {/* 4. Media (1 ảnh full width, 2 ảnh 50/50, 3+ gallery, radius 8–10px) */}
                <PostMedia
                    images={post.images}
                    isDetailView={isDetailView}
                    isSpoiler={post.isSpoiler}
                    isNsfw={effectiveIsNsfw}
                    isRevealed={isRevealed}
                    onRevealWarning={(e) => {
                        e.stopPropagation();
                        setRevealedSig(warningSig);
                    }}
                    onImageClick={setLightboxIndex}
                    t={t}
                />

                {/* 5. Tags (#CS2 #Clutch #Premier / 12px / accent color / max 3–5 tags) */}
                <PostTags
                    tags={post.tags}
                    onTagClick={(tag) => {
                        navigate({
                            to: "/search",
                            search: { q: tag, tab: "all", type: "all", page: 1, size: 10 },
                        });
                    }}
                />

                {/* 6. Actions ([↑] (score) [↓]   💬 24   ↗   🔖) */}
                <PostActions
                    score={score}
                    isLiked={isLiked}
                    isDownvoted={isDownvoted}
                    onLike={handleLike}
                    onDownvote={handleDownvote}
                    commentsCount={post.commentsCount ?? post.comments ?? 0}
                    allowComments={post.allowComments !== false && !post.locked}
                    onCommentClick={(e) => {
                        e.stopPropagation();
                        if (!isDetailView) {
                            handleNavigate();
                            return;
                        }
                        const commentsEl = document.getElementById("post-comments");
                        commentsEl?.scrollIntoView({ behavior: "smooth", block: "start" });
                        const composerInput = document.querySelector<HTMLTextAreaElement>(
                            "[data-main-comment-input]"
                        );
                        if (composerInput) {
                            window.setTimeout(() => composerInput.focus(), 200);
                        }
                    }}
                    showShareMenu={showShareMenu}
                    setShowShareMenu={setShowShareMenu}
                    onBeforeOpenShare={() => setShowActionMenu(false)}
                    handleCopyLink={handleCopyLink}
                    handleShareX={handleShareX}
                    handleShareFacebook={handleShareFacebook}
                    linkCopied={linkCopied}
                    bookmarked={bookmarked}
                    onToggleBookmark={handleToggleBookmark}
                    showDownvoteFrictionWarning={showDownvoteFrictionWarning && !isOwner}
                    isDetailView={isDetailView}
                    t={t}
                />
            </div>

            {lightboxIndex !== null && post.images && (
                <Suspense fallback={null}>
                    <LazyLightbox
                        images={post.images}
                        initialIndex={lightboxIndex}
                        onClose={() => setLightboxIndex(null)}
                    />
                </Suspense>
            )}

            {showReportModal && (
                <Suspense fallback={null}>
                    <LazyReportModal
                        targetType="post"
                        targetId={post.id}
                        author={authorName}
                        onClose={() => setShowReportModal(false)}
                    />
                </Suspense>
            )}

            {showDeleteConfirm && (
                <Suspense fallback={null}>
                    <LazyDeletePostConfirmModal
                        title={t("post.confirmDeleteTitle")}
                        description={t("post.confirmDeleteDesc")}
                        cancelLabel={t("common.cancel")}
                        confirmLabel={t("post.delete")}
                        onCancel={() => setShowDeleteConfirm(false)}
                        onConfirm={() => {
                            setShowDeleteConfirm(false);
                            void handleDelete();
                        }}
                    />
                </Suspense>
            )}

            {showEditModal && (
                <Suspense fallback={null}>
                    <LazyEditPostModal
                        postType={post.type ?? "standard"}
                        initialTitle={post.title}
                        initialContent={post.content}
                        initialLinkUrl={post.linkUrl ?? ""}
                        initialAttachments={post}
                        initialPrivacy={post.privacy}
                        initialAllowComments={post.allowComments !== false}
                        initialPinned={post.pinned ?? false}
                        initialSpoiler={post.isSpoiler ?? false}
                        initialNsfw={post.isNsfw ?? false}
                        onClose={() => setShowEditModal(false)}
                        onSave={handleSaveEdit}
                    />
                </Suspense>
            )}
        </article>
    );
};

export const Post = memo(PostComponent);
