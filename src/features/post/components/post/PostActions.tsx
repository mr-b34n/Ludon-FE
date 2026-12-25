import React, { memo, useCallback, useId, useRef } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Chat as faComment, BookmarkSimple as faBookmarkOutline, BookmarkSimple as faBookmarkSolid, CaretUp as faCaretUp, CaretDown as faCaretDown, Link as faLink, Lock as faLock, ArrowSquareOut as faArrowUpRightFromSquare } from "@phosphor-icons/react";
import { TwitterBrandIcon as faTwitter, FacebookBrandIcon as faFacebook } from "@/shared/components/ui/BrandIcons";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";
import { useClickOutside } from "@/shared/hooks/useClickOutside";

export interface PostActionsProps {
    score: number;
    isLiked: boolean;
    isDownvoted: boolean;
    onLike: (e: React.MouseEvent) => void;
    onDownvote: (e: React.MouseEvent) => void;
    commentsCount: number;
    allowComments?: boolean;
    onCommentClick: (e: React.MouseEvent) => void;
    showShareMenu: boolean;
    setShowShareMenu: React.Dispatch<React.SetStateAction<boolean>>;
    onBeforeOpenShare?: () => void;
    handleCopyLink: (e: React.MouseEvent) => void;
    handleShareX: (e: React.MouseEvent) => void;
    handleShareFacebook: (e: React.MouseEvent) => void;
    linkCopied: boolean;
    bookmarked: boolean;
    onToggleBookmark: (e: React.MouseEvent) => void;
    showDownvoteFrictionWarning?: boolean;
    isDetailView?: boolean;
    t: (key: string, options?: Record<string, unknown>) => string;
}

export const PostActions = memo(({
    score,
    isLiked,
    isDownvoted,
    onLike,
    onDownvote,
    commentsCount,
    allowComments = true,
    onCommentClick,
    showShareMenu,
    setShowShareMenu,
    onBeforeOpenShare,
    handleCopyLink,
    handleShareX,
    handleShareFacebook,
    linkCopied,
    bookmarked,
    onToggleBookmark,
    showDownvoteFrictionWarning = false,
    isDetailView = false,
    t,
}: PostActionsProps) => {
    const shareMenuId = useId();
    const shareMenuRef = useRef<HTMLDivElement>(null);

    const closeShareMenu = useCallback(() => setShowShareMenu(false), [setShowShareMenu]);

    useRegisterOverlay({
        id: `post-share-menu-${shareMenuId}`,
        isOpen: showShareMenu,
        onClose: closeShareMenu,
        priority: 40,
    });

    useClickOutside(shareMenuRef, closeShareMenu, showShareMenu, { listenEscape: false });

    return (
        <div className="flex flex-row items-center gap-3 sm:gap-5 text-[13px] sm:text-[14px] text-text-muted">
            {/* Vote Capsule: [up] (score) [down] */}
            <div className="flex flex-row items-center rounded-full bg-surface-hover/40 border border-border/40 hover:border-border/70 transition-colors p-0.5">
                <button
                    type="button"
                    onClick={onLike}
                    aria-pressed={isLiked}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-[color,background-color,transform] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                        isLiked
                            ? "text-primary bg-primary/10 scale-105"
                            : "text-text-muted hover:text-text hover:bg-surface-hover/60"
                    }`}
                    title={isLiked ? t('post.unupvote') : t('post.upvote')}
                    aria-label={t('post.upvote')}
                >
                    <FontAwesomeIcon icon={faCaretUp} className="text-base sm:text-lg" />
                </button>

                <span
                    className={`text-xs sm:text-[13px] font-semibold tabular-nums px-1.5 min-w-[1.5rem] text-center select-none transition-colors ${
                        isLiked
                            ? "text-primary font-bold"
                            : isDownvoted
                            ? "text-rose-500 font-bold"
                            : "text-text-muted"
                    }`}
                >
                    {score}
                </span>

                <button
                    type="button"
                    onClick={onDownvote}
                    aria-pressed={isDownvoted}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-[color,background-color,transform] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                        isDownvoted
                            ? "text-rose-500 bg-rose-500/10 scale-105"
                            : "text-text-muted hover:text-text hover:bg-surface-hover/60"
                    }`}
                    title={
                        isDownvoted
                            ? t('post.undownvote')
                            : showDownvoteFrictionWarning
                            ? t('profile.credibility.voting.downvoteFrictionWarning')
                            : t('post.downvote')
                    }
                    aria-label={t('post.downvote')}
                >
                    <FontAwesomeIcon icon={faCaretDown} className="text-base sm:text-lg" />
                </button>
            </div>

            {isDetailView && showDownvoteFrictionWarning && !isDownvoted && (
                <span
                    className="hidden sm:inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 select-none"
                    title={t('profile.credibility.voting.downvoteFrictionWarning')}
                >
                    {t('profile.credibility.voting.downvoteFrictionConfirm')}
                </span>
            )}

            {/* Comment Button: 💬 24 */}
            {allowComments === false ? (
                <div
                    className="flex flex-row items-center gap-1.5 text-text-faint cursor-not-allowed text-xs sm:text-[13px] px-2 py-1"
                    title={t('post.commentsDisabledTitle')}
                >
                    <FontAwesomeIcon icon={faLock} className="text-xs" />
                    <span>{t('post.commentsDisabled')}</span>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={onCommentClick}
                    className="h-8 sm:h-9 px-2.5 rounded-full hover:bg-surface-hover/60 flex items-center gap-1.5 font-semibold text-text-muted hover:text-text transition-colors cursor-pointer text-xs sm:text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    title={t('post.comment')}
                >
                    <FontAwesomeIcon icon={faComment} className="text-sm sm:text-base text-text-muted" />
                    <span className="tabular-nums">{commentsCount}</span>
                </button>
            )}

            {/* Share Button: ↗ */}
            <div className="relative" ref={shareMenuRef}>
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!showShareMenu) onBeforeOpenShare?.();
                        setShowShareMenu((prev) => !prev);
                    }}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full hover:bg-surface-hover/60 flex items-center justify-center font-semibold text-text-muted hover:text-text transition-colors cursor-pointer text-xs sm:text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    title={t('post.share')}
                    aria-label={t('post.share')}
                    aria-expanded={showShareMenu}
                    aria-haspopup="menu"
                >
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-sm" />
                </button>

                {showShareMenu && (
                    <div
                        role="menu"
                        className={`absolute left-0 ${isDetailView ? "top-full mt-1 origin-top-left" : "bottom-full mb-1 origin-bottom-left"} w-44 bg-surface border border-border/80 rounded-xl shadow-xl z-50 overflow-hidden animate-popover py-1`}
                        onClick={(e) => e.stopPropagation()}
                    >
                            <button
                                type="button"
                                onClick={handleCopyLink}
                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text-muted hover:bg-surface-hover hover:text-text transition-colors text-left cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faLink} className="w-3.5" />
                                {linkCopied ? t('post.copied') : t('post.copyLink')}
                            </button>
                            <button
                                type="button"
                                onClick={handleShareX}
                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text-muted hover:bg-surface-hover hover:text-text transition-colors text-left cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faTwitter} className="w-3.5 text-[#1DA1F2]" />
                                {t('post.shareX')}
                            </button>
                            <button
                                type="button"
                                onClick={handleShareFacebook}
                                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-text-muted hover:bg-surface-hover hover:text-text transition-colors text-left cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faFacebook} className="w-3.5 text-[#1877F2]" />
                                {t('post.shareFB')}
                            </button>
                    </div>
                )}
            </div>

            {/* Bookmark Button: 🔖 */}
            <button
                type="button"
                onClick={onToggleBookmark}
                aria-pressed={bookmarked}
                className={`ml-auto w-8 h-8 sm:w-9 sm:h-9 rounded-full hover:bg-surface-hover/60 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                    bookmarked
                        ? "text-primary font-bold"
                        : "text-text-faint hover:text-text"
                }`}
                title={bookmarked ? t('post.saved') : t('post.save')}
                aria-label={bookmarked ? t('post.saved') : t('post.save')}
            >
                <FontAwesomeIcon
                    icon={bookmarked ? faBookmarkSolid : faBookmarkOutline}
                    weight={bookmarked ? "fill" : "regular"}
                    className="text-sm"
                />
            </button>
        </div>
    );
});
