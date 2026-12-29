import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    CaretUp as faCaretUp,
    CaretDown as faCaretDown,
    ArrowBendUpLeft as faReply,
    Trash as faTrash,
    Flag as faFlag,
    Copy as faCopy,
    Check as faCheck,
    Pen as faPen,
    PushPin as faThumbtack,
    Warning as faTriangleExclamation,
    CaretUp as faChevronUp,
    ShieldWarning,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { DropdownMenu, type DropdownMenuItem, Spinner, UserAvatar } from "@/shared/components/ui";
import { Lightbox } from "@/shared/components/ui/Lightbox";
import { AvatarLevelRing } from "@/features/profile/components/AvatarLevelRing";
import { CREDIBILITY_RANKS, getDttProgress, getRankByLevel } from "@/shared/constants/credibilityRanks";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";
import { toast } from "@/shared/store/useToastStore";
import { useAuthStore } from "@/features/auth";
import { useCommunitiesStore } from "@/features/community";
import { usePostsStore } from "../../store/usePostsStore";
import { ReportModal } from "@/features/report";
import { DeletePostConfirmModal } from "../post/DeletePostConfirmModal";
import { getCurrentAuthor } from "../../helpers/getCurrentAuthor";
import {
    saveCommentDraft,
    loadCommentDraft,
    clearCommentDraft,
} from "../../helpers/draftStorage";
import { useInfiniteReplyCommentsQuery, useMyCredibilityQuery } from "@/shared/api/useQueries";
import { votesApi } from "@/shared/api";
import { getVoteErrorMessage, isDownvoteFrictionExempt } from "../../helpers/voteFeedback";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import type { CommentData, CommentItemProps } from "./types";
import {
    applyCommentPatches,
    canReplyToComment,
    DELETED_COMMENT_TOMBSTONE,
    extractCommentList,
    isDeletedCommentContent,
    mapCommentEntityToCommentData,
} from "./commentHelpers";
import { renderCommentContent } from "./CommentContentText";
import {
    COMMENT_MAX_LENGTH,
    COMMENT_MIN_LENGTH,
    CommentComposer,
} from "./CommentComposer";
import { useCommentImageAttachment } from "./useCommentImageAttachment";

export const CommentItem = ({
    postId,
    comment,
    isLoggedIn,
    isCommentsAllowed = true,
    sortBy = "top",
    depth = 0,
    commentPatches,
    onAddReply,
    onDeleteComment,
    onEditComment,
    onTogglePinComment,
}: CommentItemProps) => {
    const voteSyncSig = `${comment.userVote}:${comment.upvotes}:${comment.downvotes}:${comment.likes}`;
    const [voteOverride, setVoteOverride] = useState<{
        sig: string;
        userVote: number;
        upvotes: number;
        downvotes: number;
    } | null>(null);

    const activeVote = voteOverride && voteOverride.sig === voteSyncSig ? voteOverride : null;
    const liked = activeVote ? activeVote.userVote === 1 : comment.userVote === 1;
    const downvoted = activeVote ? activeVote.userVote === -1 : comment.userVote === -1;
    const likeCount = activeVote ? activeVote.upvotes : (comment.upvotes ?? comment.likes ?? 0);
    const downvoteCount = activeVote ? activeVote.downvotes : (comment.downvotes ?? 0);

    const [isReplying, setIsReplying] = useState(false);
    const [replyText, setReplyText] = useState("");
    const [isSubmittingReply, setIsSubmittingReply] = useState(false);
    const [showAllReplies, setShowAllReplies] = useState(
        depth > 0 && (comment.replies?.length ?? 0) > 0
    );
    const replyImage = useCommentImageAttachment();
    const navigate = useNavigate();
    const { t, language } = useTranslation();

    const [showMenu, setShowMenu] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [showImageLightbox, setShowImageLightbox] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editText, setEditText] = useState(comment.content);
    const [copied, setCopied] = useState(false);
    const isVotingRef = useRef(false);
    const overlayId = useId();
    const isPendingComment =
        String(comment.id).startsWith("temp-root-") || String(comment.id).startsWith("sub-");

    const closeMenu = useCallback(() => setShowMenu(false), []);

    useRegisterOverlay({
        id: `comment-menu-${overlayId}`,
        isOpen: showMenu,
        onClose: closeMenu,
        priority: 40,
    });

    useRegisterOverlay({
        id: `comment-edit-${overlayId}`,
        isOpen: isEditing,
        onClose: () => setIsEditing(false),
        priority: 40,
    });

    // Reply comments query on demand (cursor-based infinite pagination)
    const [shouldFetchReplies, setShouldFetchReplies] = useState(false);
    const parentIdStr = String(comment.id ?? "").trim();
    const {
        data: remoteRepliesData,
        isLoading: isRepliesLoading,
        isFetching: isRepliesFetching,
        isFetchingNextPage: isFetchingNextReplyPage,
        hasNextPage: hasNextReplyPage,
        fetchNextPage: fetchNextReplyPage,
    } = useInfiniteReplyCommentsQuery(parentIdStr, 5, shouldFetchReplies);

    const combinedReplies = useMemo(() => {
        const local = comment.replies || [];
        const pages = remoteRepliesData?.pages;
        if (!pages || pages.length === 0) {
            return applyCommentPatches(local, commentPatches);
        }
        const merged = [...local];
        const seen = new Set(local.map((m) => String(m.id)));
        for (const page of pages) {
            for (const entity of extractCommentList(page)) {
                const mapped = mapCommentEntityToCommentData(entity, depth);
                const idKey = String(mapped.id);
                if (!seen.has(idKey)) {
                    seen.add(idKey);
                    merged.push(mapped);
                }
            }
        }
        return applyCommentPatches(merged, commentPatches);
    }, [comment.replies, remoteRepliesData, depth, commentPatches]);

    const user = useAuthStore((state) => state.user);
    const { data: myCredibility } = useMyCredibilityQuery({ enabled: Boolean(isLoggedIn && user) });
    const showDownvoteFrictionWarning = Boolean(
        isLoggedIn && myCredibility && !isDownvoteFrictionExempt(myCredibility)
    );
    const currentAuthor = getCurrentAuthor();
    const isAuthor = Boolean(
        (user?.id && comment.authorId && String(user.id) === String(comment.authorId)) ||
        (user?.username && comment.authorUsername && user.username.toLowerCase() === comment.authorUsername.toLowerCase()) ||
        (currentAuthor && comment.author === currentAuthor) ||
        comment.author === "You" ||
        comment.author === t("comment.you")
    );
    const postFromStore = usePostsStore((s) => s.posts.find((p) => String(p.id) === String(postId)));
    const communityFromStore = useCommunitiesStore((s) =>
        postFromStore?.communityId ? s.getCommunityById(postFromStore.communityId) : undefined
    );
    const commRole = (communityFromStore as { myRole?: string | null } | undefined)?.myRole?.toUpperCase();
    const isCommunityStaff = commRole === "OWNER" || commRole === "MODERATOR";
    const isTombstone = isDeletedCommentContent(comment.content) && !comment.image;
    const canEdit = isAuthor && isCommentsAllowed && !isTombstone;
    const canDelete = (isAuthor || user?.role === "admin" || isCommunityStaff) && !isTombstone;
    const canReply = isCommentsAllowed && !isTombstone && canReplyToComment(depth, comment.depth);

    const handleAuthorClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        const profileTarget = comment.authorUsername || comment.authorId || comment.author;
        if (
            profileTarget &&
            profileTarget !== "Thành viên" &&
            profileTarget !== "Member" &&
            profileTarget !== "You" &&
            profileTarget !== t("comment.memberFallback") &&
            profileTarget !== t("comment.you")
        ) {
            navigate({ to: "/profile/$userId", params: { userId: profileTarget } });
        }
    };

    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const toggleVote = async (targetVote: 1 | -1) => {
        if (isPendingComment || isVotingRef.current) return;
        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        const actionKey = targetVote === 1 ? "comment.actionUpvote" : "comment.actionDownvote";
        if (!requireVerifiedEmail(t(actionKey))) return;

        isVotingRef.current = true;
        const commentId = comment.id;
        const prevState = {
            sig: voteSyncSig,
            userVote: liked ? 1 : downvoted ? -1 : 0,
            upvotes: likeCount,
            downvotes: downvoteCount,
        };

        const isSameVote = (targetVote === 1 && liked) || (targetVote === -1 && downvoted);
        let nextUp = likeCount;
        let nextDown = downvoteCount;

        if (targetVote === 1) {
            if (liked) {
                nextUp = Math.max(0, likeCount - 1);
            } else {
                nextUp = likeCount + 1;
                if (downvoted) nextDown = Math.max(0, downvoteCount - 1);
            }
        } else {
            if (downvoted) {
                nextDown = Math.max(0, downvoteCount - 1);
            } else {
                nextDown = downvoteCount + 1;
                if (liked) nextUp = Math.max(0, likeCount - 1);
            }
        }

        setVoteOverride({
            sig: voteSyncSig,
            userVote: isSameVote ? 0 : targetVote,
            upvotes: nextUp,
            downvotes: nextDown,
        });

        try {
            if (isSameVote) {
                await votesApi.deleteVoteComment(commentId);
            } else {
                await votesApi.voteComment(commentId, targetVote);
            }
        } catch (err) {
            setVoteOverride(prevState);
            toast.error(getVoteErrorMessage(err, t, "comment.voteFailed"));
        } finally {
            isVotingRef.current = false;
        }
    };

    const userId = user?.id ? String(user.id) : undefined;
    const replyHandle = comment.authorUsername || comment.author;
    const mentionPrefix = depth >= 1 ? `@${replyHandle}` : "";

    // Debounced auto-save of user's reply draft to localStorage
    useEffect(() => {
        if (!isReplying || !userId) return;
        const timer = window.setTimeout(() => {
            const trimmed = replyText.trim();
            if (!trimmed || (mentionPrefix && trimmed === mentionPrefix)) {
                clearCommentDraft(userId, postId, comment.id);
                return;
            }
            saveCommentDraft(userId, postId, replyText, comment.id);
        }, 300);
        return () => window.clearTimeout(timer);
    }, [isReplying, userId, postId, comment.id, replyText, mentionPrefix]);

    const handleReplyClick = () => {
        if (isPendingComment) return;
        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        if (!requireVerifiedEmail(t("comment.actionReply"))) return;
        setIsReplying((prev) => {
            const next = !prev;
            if (next && !replyText.trim()) {
                const savedReply = loadCommentDraft(userId, postId, comment.id);
                if (savedReply) {
                    setReplyText(savedReply);
                } else if (depth >= 1) {
                    setReplyText(`@${replyHandle} `);
                }
            }
            return next;
        });
    };

    const handleSubmitSubReply = async () => {
        if (isPendingComment || isSubmittingReply) return;
        if (!requireVerifiedEmail(t("comment.actionPostComment"))) return;
        const textLen = replyText.trim().length;
        if (textLen > 0 && textLen < COMMENT_MIN_LENGTH) return;
        if (textLen === 0 && !replyImage.previewUrl) return;
        if (textLen > COMMENT_MAX_LENGTH) return;

        setIsSubmittingReply(true);
        try {
            const imageUrl = await replyImage.uploadForPost(postId);
            await onAddReply(comment.id, replyText.trim(), imageUrl);
            setReplyText("");
            clearCommentDraft(userId, postId, comment.id);
            replyImage.clear();
            setIsReplying(false);
            setShowAllReplies(true);
        } catch (err) {
            if (err instanceof Error && err.message) {
                toast.error(err.message);
            }
        } finally {
            setIsSubmittingReply(false);
        }
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(comment.content);
            setCopied(true);
            setTimeout(() => {
                setCopied(false);
                setShowMenu(false);
            }, 1500);
        } catch {
            setShowMenu(false);
        }
    };

    const handleSaveEdit = () => {
        if (!requireVerifiedEmail(t("comment.actionEdit"))) return;
        const editLen = editText.trim().length;
        if (editLen < COMMENT_MIN_LENGTH || editLen > COMMENT_MAX_LENGTH) return;
        if (onEditComment) {
            void onEditComment(comment.id, editText.trim());
        }
        setIsEditing(false);
    };

    const handleDelete = () => {
        if (!requireVerifiedEmail(t("comment.actionDelete"))) return;
        const hasReplies = (comment.replyCount ?? 0) > 0 || combinedReplies.length > 0;
        if (onDeleteComment) {
            void onDeleteComment(comment.id, hasReplies);
        }
        setShowMenu(false);
    };

    const handleTogglePin = () => {
        if (!requireVerifiedEmail(t("comment.actionPin"))) return;
        if (onTogglePinComment) {
            onTogglePinComment(comment.id);
        }
        setShowMenu(false);
    };

    const resolvedDttBalance =
        typeof comment.authorDttBalance === "number" && Number.isFinite(comment.authorDttBalance)
            ? Math.max(0, Math.floor(comment.authorDttBalance))
            : undefined;
    const resolvedRankLevel =
        typeof comment.authorRankLevel === "number" && Number.isFinite(comment.authorRankLevel)
            ? comment.authorRankLevel
            : undefined;
    const hasRankInfo =
        resolvedRankLevel !== undefined || resolvedDttBalance !== undefined;
    const dttProgress = getDttProgress(resolvedDttBalance ?? 0);
    const resolvedRankConfig =
        resolvedRankLevel !== undefined
            ? getRankByLevel(resolvedRankLevel)
            : dttProgress.currentRank;
    const isMaxRank =
        resolvedRankConfig.rank >= CREDIBILITY_RANKS.length || !dttProgress.nextRank;
    const ringProgressPercent =
        resolvedDttBalance !== undefined
            ? dttProgress.progressPercent
            : isMaxRank
              ? 100
              : 0;
    const rankTitle = t(`profile.credibility.ranks.${resolvedRankConfig.slug}`, {
        defaultValue:
            language === "vi" ? resolvedRankConfig.nameVi : resolvedRankConfig.nameEn,
    });
    const rankTooltip = `${t("profile.credibility.rankLabel", {
        rank: resolvedRankConfig.rank,
        defaultValue: `Rank ${resolvedRankConfig.rank}`,
    })}: ${rankTitle}`;

    const avatarSize = depth === 0 ? "w-9 h-9" : depth === 1 ? "w-7 h-7" : "w-6 h-6";
    const nameSize = depth === 0 ? "text-[14px]" : depth === 1 ? "text-[13px]" : "text-[12.5px]";
    const contentSize = depth === 0 ? "text-[14px]" : depth === 1 ? "text-[13.5px]" : "text-[13px]";
    const hasNestedBranch =
        (canReplyToComment(depth, comment.depth) || combinedReplies.length > 0) &&
        (combinedReplies.length > 0 || shouldFetchReplies || (comment.replyCount !== undefined && comment.replyCount > 0));

    const trunkLeftClass = depth === 0
        ? "left-[17px]"
        : depth === 1
        ? "left-[13px]"
        : hasRankInfo
        ? "left-[13px]"
        : "left-[11px]";

    const parentTrunkTopClass = depth === 0
        ? (hasRankInfo ? "top-[48px]" : "top-[42px]")
        : depth === 1
        ? (hasRankInfo ? "top-[39px]" : "top-[34px]")
        : (hasRankInfo ? "top-[39px]" : "top-[30px]");

    const parentMinHeightClass = depth === 0
        ? (hasRankInfo ? "min-h-[52px]" : "min-h-[46px]")
        : depth === 1
        ? (hasRankInfo ? "min-h-[43px]" : "min-h-[38px]")
        : (hasRankInfo ? "min-h-[43px]" : "min-h-[34px]");

    return (
        <div className={`flex flex-col w-full animate-fade-in group ${showMenu ? "relative z-[100]" : "relative has-[.menu-dropdown]:z-[100]"}`}>
            <div className={`relative flex flex-row items-start gap-3 sm:gap-3.5 w-full ${hasNestedBranch ? parentMinHeightClass : ""}`}>
                {hasNestedBranch && (
                    <span
                        aria-hidden="true"
                        className={`absolute ${trunkLeftClass} ${parentTrunkTopClass} bottom-0 border-l-2 border-border-strong pointer-events-none`}
                    />
                )}
                <button
                    type="button"
                    onClick={handleAuthorClick}
                    aria-label={comment.author}
                    className="block shrink-0 mt-0.5 cursor-pointer hover:opacity-90 transition-opacity rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    {hasRankInfo ? (
                        <AvatarLevelRing
                            size={depth === 0 ? "sm" : "xs"}
                            containerClassName={depth === 0 ? "w-9 h-9" : undefined}
                            rank={resolvedRankConfig.rank}
                            rankColor={resolvedRankConfig.color}
                            progressPercent={ringProgressPercent}
                            isMaxRank={isMaxRank}
                            title={rankTooltip}
                        >
                            <UserAvatar
                                src={comment.authorAvatar}
                                name={comment.author}
                                className="w-full h-full"
                                textClassName={depth === 0 ? "text-xs" : "text-[10px]"}
                            />
                        </AvatarLevelRing>
                    ) : (
                        <UserAvatar
                            src={comment.authorAvatar}
                            name={comment.author}
                            className={avatarSize}
                            textClassName={depth === 0 ? "text-xs" : "text-[10px]"}
                        />
                    )}
                </button>

                <div className="flex flex-col flex-1 gap-1 min-w-0">
                    <div className="flex flex-col">
                        <div className="flex flex-row items-center justify-between gap-2">
                            <div className="flex flex-row items-center gap-2 flex-wrap">
                                <button
                                    type="button"
                                    onClick={handleAuthorClick}
                                    className={`font-bold ${nameSize} hover:underline cursor-pointer text-text text-left rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70`}
                                >
                                    {comment.author}
                                </button>
                                <span className="text-xs text-text-faint tabular-nums">
                                    · {isPendingComment ? t("comment.sending", { defaultValue: "Sending..." }) : formatTimeAgo(comment.timeAgo, t)}
                                </span>
                                {comment.pinned && (
                                    <span
                                        className="inline-flex items-center justify-center w-5 h-5 text-primary bg-primary/10 rounded-full"
                                        title={t("comment.pinnedBadge")}
                                    >
                                        <FontAwesomeIcon icon={faThumbtack} className="text-[10px]" />
                                    </span>
                                )}
                            </div>

                            {/* Actions */}
                            <DropdownMenu
                                className={`shrink-0 ${showMenu ? "z-[100]" : ""}`}
                                open={showMenu}
                                onOpenChange={setShowMenu}
                                stopPropagation
                                triggerAriaLabel={t("comment.options")}
                                triggerClassName="w-7 h-7 text-text-faint hover:text-text hover:bg-surface-hover opacity-70 group-hover:opacity-100 focus:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                menuClassName="menu-dropdown w-44"
                                items={(() => {
                                    const items: DropdownMenuItem[] = [
                                        {
                                            id: "copy",
                                            label: copied ? t("comment.copied") : t("comment.copy"),
                                            icon: (
                                                <FontAwesomeIcon
                                                    icon={copied ? faCheck : faCopy}
                                                    className={`w-3.5 ${copied ? "text-success-500" : ""}`}
                                                />
                                            ),
                                            onClick: () => void handleCopy(),
                                        },
                                    ];

                                    if (canEdit && !isPendingComment) {
                                        items.push({
                                            id: "edit",
                                            label: t("comment.edit"),
                                            icon: <FontAwesomeIcon icon={faPen} className="w-3.5" />,
                                            onClick: () => {
                                                setEditText(comment.content);
                                                setIsEditing(true);
                                            },
                                        });
                                    }

                                    if (onTogglePinComment && user?.role === "admin" && !isPendingComment) {
                                        items.push({
                                            id: "pin",
                                            label: comment.pinned ? t("comment.unpin") : t("comment.pin"),
                                            icon: <FontAwesomeIcon icon={faThumbtack} className="w-3.5" />,
                                            onClick: handleTogglePin,
                                        });
                                    }

                                    if (!isAuthor && !isPendingComment) {
                                        items.push({
                                            id: "report",
                                            label: t("comment.report"),
                                            icon: <FontAwesomeIcon icon={faFlag} className="w-3.5" />,
                                            dividerBefore: true,
                                            onClick: () => {
                                                if (!isLoggedIn) {
                                                    navigate({ to: "/auth" });
                                                    return;
                                                }
                                                setShowReportModal(true);
                                            },
                                        });
                                    }

                                    if (canDelete && !isPendingComment) {
                                        items.push({
                                            id: "delete",
                                            label: t("comment.delete"),
                                            icon: <FontAwesomeIcon icon={faTrash} className="w-3.5" />,
                                            tone: "danger",
                                            dividerBefore: true,
                                            onClick: () => setShowDeleteConfirm(true),
                                        });
                                    }

                                    return items;
                                })()}
                            />
                        </div>

                        {isEditing ? (
                            <div className="flex flex-col gap-2 mt-1.5 p-2.5 bg-surface-hover/50 border border-border/80 rounded-xl animate-fade-in">
                                <textarea
                                    ref={(el) => {
                                        if (el) {
                                            el.style.height = "auto";
                                            el.style.height = `${el.scrollHeight}px`;
                                        }
                                    }}
                                    value={editText}
                                    onChange={(e) => {
                                        setEditText(e.target.value);
                                        e.target.style.height = "auto";
                                        e.target.style.height = `${e.target.scrollHeight}px`;
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === "Escape") {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setIsEditing(false);
                                            return;
                                        }
                                        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                                            e.preventDefault();
                                            handleSaveEdit();
                                        }
                                    }}
                                    className="w-full bg-transparent text-sm text-text resize-none overflow-hidden focus:outline-none min-h-12"
                                    rows={2}
                                    autoFocus
                                />
                                {editText.trim().length > 0 && editText.trim().length < COMMENT_MIN_LENGTH && (
                                    <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 my-1">
                                        <FontAwesomeIcon icon={faTriangleExclamation} />
                                        <span>{t("comment.minLenError", { min: COMMENT_MIN_LENGTH, current: editText.trim().length })}</span>
                                    </p>
                                )}
                                {editText.trim().length > COMMENT_MAX_LENGTH && (
                                    <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 my-1">
                                        <FontAwesomeIcon icon={faTriangleExclamation} />
                                        <span>{t("comment.maxLenError", { max: COMMENT_MAX_LENGTH })}</span>
                                    </p>
                                )}
                                <div className="flex justify-end gap-2 pt-1 border-t border-border/40">
                                    <button
                                        type="button"
                                        onClick={() => setIsEditing(false)}
                                        className="px-3 py-1 rounded-full text-xs font-semibold text-text-muted hover:bg-surface transition-colors cursor-pointer"
                                    >
                                        {t("comment.cancel")}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSaveEdit}
                                        disabled={editText.trim().length < COMMENT_MIN_LENGTH || editText.trim().length > COMMENT_MAX_LENGTH}
                                        className="px-3 py-1 rounded-full text-xs font-bold bg-primary text-white hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                        {t("comment.save")}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <p className={`${contentSize} ${isTombstone ? "text-text-faint italic" : "text-text"} mt-0.5 leading-snug whitespace-pre-wrap break-words`}>
                                {isTombstone
                                    ? t("comment.deletedTombstone", { defaultValue: DELETED_COMMENT_TOMBSTONE })
                                    : renderCommentContent(comment.content)}
                            </p>
                        )}
                        {comment.isShielded && !isTombstone && (
                            <div
                                role="status"
                                className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-700 dark:text-amber-300 w-fit"
                            >
                                <FontAwesomeIcon
                                    icon={ShieldWarning}
                                    className="text-xs text-amber-600 dark:text-amber-400 shrink-0"
                                />
                                <span>
                                    <strong className="mr-1 font-bold text-amber-800 dark:text-amber-200">
                                        {t("profile.credibility.shield.shieldedNoticeTitle")}:
                                    </strong>
                                    {t("profile.credibility.shield.shieldedCommentNotice")}
                                </span>
                            </div>
                        )}
                        {comment.image && !isTombstone && (
                            <button
                                type="button"
                                onClick={() => setShowImageLightbox(true)}
                                aria-label={t("comment.attachedImage")}
                                className="mt-2 self-start rounded-xl overflow-hidden border border-border cursor-pointer hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <img
                                    src={comment.image}
                                    alt={t("comment.attachedImage")}
                                    className="max-w-[220px] max-h-56 object-cover block"
                                />
                            </button>
                        )}
                    </div>

                    {/* Actions */}
                    {!isTombstone && (
                        <div className={`flex flex-row items-center gap-2.5 mt-1 text-xs font-medium text-text-faint ${isPendingComment ? "opacity-50 pointer-events-none" : ""}`}>
                            <div className="flex flex-row items-center gap-0.5 px-2 py-0.5 min-h-7 rounded-full bg-surface-hover/40 border border-border/40 hover:border-border/70 transition-colors">
                                <button
                                    type="button"
                                    onClick={() => void toggleVote(1)}
                                    aria-pressed={liked}
                                    className={`p-1 rounded-full hover:text-primary transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${liked ? "text-primary font-bold scale-110" : ""}`}
                                    title={liked ? t("post.upvoted") : t("post.upvote")}
                                    aria-label={t("post.upvote")}
                                >
                                    <FontAwesomeIcon icon={faCaretUp} className="text-xs sm:text-sm" />
                                </button>

                                <span className={`text-[11px] font-bold px-1 min-w-[1rem] text-center select-none tabular-nums ${
                                    liked ? "text-primary" : downvoted ? "text-rose-500" : "text-text-muted"
                                }`}>
                                    {likeCount - downvoteCount}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => void toggleVote(-1)}
                                    aria-pressed={downvoted}
                                    className={`p-1 rounded-full hover:text-rose-500 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${downvoted ? "text-rose-500 font-bold scale-110" : ""}`}
                                    title={
                                        downvoted
                                            ? t("post.downvoted")
                                            : showDownvoteFrictionWarning
                                            ? t("profile.credibility.voting.downvoteFrictionWarning")
                                            : t("post.downvote")
                                    }
                                    aria-label={t("post.downvote")}
                                >
                                    <FontAwesomeIcon icon={faCaretDown} className="text-xs sm:text-sm" />
                                </button>
                            </div>

                            {canReply && (
                                <button
                                    type="button"
                                    onClick={handleReplyClick}
                                    className={`flex flex-row items-center gap-1.5 px-2.5 py-1 min-h-7 rounded-full hover:bg-surface-hover hover:text-primary transition-colors cursor-pointer ${isReplying ? "text-primary bg-primary/10 font-semibold" : ""}`}
                                >
                                    <FontAwesomeIcon icon={faReply} className="text-xs" />
                                    <span>{t("comment.replyBtn")}</span>
                                </button>
                            )}
                        </div>
                    )}

                    {/* Reply Input */}
                    {isReplying && canReply && (
                        <div className="mt-3">
                            <CommentComposer
                                value={replyText}
                                onChange={setReplyText}
                                onSubmit={handleSubmitSubReply}
                                onCancel={() => {
                                    setIsReplying(false);
                                    setReplyText("");
                                    clearCommentDraft(userId, postId, comment.id);
                                    replyImage.clear();
                                }}
                                placeholder={t("comment.placeholderReply", { author: comment.author })}
                                submitLabel={t("comment.replyBtn")}
                                imageAttachment={replyImage}
                                autoFocus
                                isSubmitting={isSubmittingReply}
                                textareaClassName="text-sm"
                                containerClassName="bg-surface hover:bg-surface-hover/30 border border-border/60 rounded-xl p-3 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20 shadow-sm animate-fade-in"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Nested Replies - Curved Facebook/Reddit-style thread connectors (depth 1 -> 2 -> 3) */}
            {hasNestedBranch && (() => {
                let allReplies = combinedReplies;

                if (depth === 2) {
                    const flatten = (replies: CommentData[]): CommentData[] => {
                        let res: CommentData[] = [];
                        for (const r of replies) {
                            res.push(r);
                            if (r.replies && r.replies.length > 0) {
                                res = res.concat(flatten(r.replies));
                            }
                        }
                        return res;
                    };
                    allReplies = flatten(combinedReplies);
                }

                const visibleReplies = showAllReplies ? allReplies : [];
                const hasMoreReplies = Boolean(hasNextReplyPage);
                const isLoadingRepliesNow = isRepliesLoading || isRepliesFetching || isFetchingNextReplyPage;

                const branchPadClass = depth === 0
                    ? "pl-[42px] sm:pl-[46px]"
                    : depth === 1
                    ? "pl-[34px] sm:pl-[38px]"
                    : "pl-[30px] sm:pl-[34px]";

                const armWidthClass = depth === 0
                    ? "w-[21px] sm:w-[25px]"
                    : depth === 1
                    ? "w-[17px] sm:w-[21px]"
                    : "w-[15px] sm:w-[19px]";

                const childCurveTopClass = depth === 0 ? "top-[15px]" : "top-[13px]";

                return (
                    <div className="flex flex-col">
                        {visibleReplies.map((subCmt) => (
                            <div key={subCmt.id} className={`relative pt-2.5 ${branchPadClass}`}>
                                <span
                                    aria-hidden="true"
                                    className={`absolute ${trunkLeftClass} top-0 bottom-0 border-l-2 border-border-strong pointer-events-none`}
                                />
                                <span
                                    aria-hidden="true"
                                    className={`absolute ${trunkLeftClass} ${childCurveTopClass} h-[12px] ${armWidthClass} border-l-2 border-b-2 border-border-strong rounded-bl-[12px] pointer-events-none`}
                                />
                                <CommentItem
                                    postId={postId}
                                    comment={subCmt}
                                    depth={depth + 1}
                                    isLoggedIn={isLoggedIn}
                                    isCommentsAllowed={isCommentsAllowed}
                                    sortBy={sortBy}
                                    commentPatches={commentPatches}
                                    onAddReply={onAddReply}
                                    onDeleteComment={onDeleteComment}
                                    onEditComment={onEditComment}
                                    onTogglePinComment={onTogglePinComment}
                                />
                            </div>
                        ))}

                        <div className={`relative pt-2 ${branchPadClass} flex flex-wrap items-center gap-3`}>
                            <span
                                aria-hidden="true"
                                className={`absolute ${trunkLeftClass} top-0 h-[21px] ${armWidthClass} border-l-2 border-b-2 border-border-strong rounded-bl-[12px] pointer-events-none`}
                            />
                            {!showAllReplies ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAllReplies(true);
                                        setShouldFetchReplies(true);
                                    }}
                                    className="inline-flex items-center gap-2 text-xs font-semibold text-text-muted hover:text-primary transition-colors py-1 pl-1 cursor-pointer group/expand"
                                >
                                    {isLoadingRepliesNow ? (
                                        <Spinner size="xs" className="text-primary" />
                                    ) : (
                                        <FontAwesomeIcon
                                            icon={faReply}
                                            className="rotate-180 text-[10px] text-text-faint group-hover/expand:text-primary transition-transform"
                                        />
                                    )}
                                    <span>
                                        {comment.replyCount && comment.replyCount > 0
                                            ? t("comment.viewRepliesCount", { count: comment.replyCount })
                                            : t("comment.viewMoreReplies")}
                                    </span>
                                </button>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setShowAllReplies(false)}
                                        className="inline-flex items-center gap-1.5 text-xs font-medium text-text-faint hover:text-text-muted transition-colors py-1 pl-1 cursor-pointer"
                                    >
                                        <FontAwesomeIcon weight="bold" icon={faChevronUp} className="text-[10px]" />
                                        <span>{t("comment.hideReplies")}</span>
                                    </button>

                                    {hasMoreReplies && !isLoadingRepliesNow && (
                                        <button
                                            type="button"
                                            onClick={() => void fetchNextReplyPage()}
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline py-1 cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faReply} className="rotate-180 text-[10px]" />
                                            <span>{t("comment.loadMoreReplies")}</span>
                                        </button>
                                    )}

                                    {isLoadingRepliesNow && (
                                        <div className="flex items-center gap-1.5 text-xs text-text-muted">
                                            <Spinner size="xs" className="text-primary" />
                                            <span>{t("comment.loadingMoreReplies")}</span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                );
            })()}

            {showImageLightbox && comment.image && (
                <Lightbox
                    images={[comment.image]}
                    initialIndex={0}
                    onClose={() => setShowImageLightbox(false)}
                />
            )}

            {showReportModal && (
                <ReportModal
                    targetType="comment"
                    targetId={comment.id}
                    author={comment.author}
                    onClose={() => setShowReportModal(false)}
                />
            )}

            {showDeleteConfirm && (
                <DeletePostConfirmModal
                    overlayId={`delete-comment-confirm-${overlayId}`}
                    title={t("comment.confirmDeleteTitle", { defaultValue: "Xóa bình luận?" })}
                    description={t("comment.confirmDeleteDesc", { defaultValue: "Bình luận này sẽ bị xóa. Hành động này không thể hoàn tác." })}
                    cancelLabel={t("comment.cancel")}
                    confirmLabel={t("comment.delete")}
                    onCancel={() => setShowDeleteConfirm(false)}
                    onConfirm={() => {
                        setShowDeleteConfirm(false);
                        handleDelete();
                    }}
                />
            )}
        </div>
    );
};
