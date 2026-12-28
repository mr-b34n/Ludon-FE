import React, { memo, useCallback, useId, useMemo } from "react";
import { AppIcon as FontAwesomeIcon, type AppIconComponent as IconDefinition } from "@/shared/components/ui/Icon";
import { Chat as faComment, EyeSlash as faEyeSlash, Flag as faFlag, Lock as faLock, LockOpen as faLockOpen, Trash as faTrash, Pen as faPen, ChatSlash as faCommentSlash, PushPin as faThumbtack, Warning as faTriangleExclamation, ShieldWarning } from "@phosphor-icons/react";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { Badge, DropdownMenu, type DropdownMenuItem, UserAvatar } from "@/shared/components/ui";
import { AvatarLevelRing } from "@/features/profile/components/AvatarLevelRing";
import { CREDIBILITY_RANKS, getDttProgress, getRankByLevel } from "@/shared/constants/credibilityRanks";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";

const NOOP_MOUSE_EVENT = {
    stopPropagation: () => {},
    preventDefault: () => {},
} as unknown as React.MouseEvent;

export interface PostHeaderProps {
    authorName: string;
    authorUsername?: string;
    authorAvatar?: string;
    authorRankLevel?: number;
    authorDttBalance?: number;
    isShielded?: boolean;
    badge?: {
        label: string;
        classes: string;
        icon: IconDefinition;
    } | null;
    authorBadge?: string;
    gameBadge?: string;
    postCommunity?: {
        id: string | number;
        name: string;
        logo?: string;
        avatar?: string;
        backdrop?: string;
    } | null;
    gameTag?: string;
    timeAgo: string;
    timestamp?: string | number;
    onAuthorClick: (e: React.MouseEvent) => void;
    onCommunityClick?: (e: React.MouseEvent) => void;
    isOwner: boolean;
    canDelete?: boolean;
    showActionMenu: boolean;
    setShowActionMenu: React.Dispatch<React.SetStateAction<boolean>>;
    setShowShareMenu: React.Dispatch<React.SetStateAction<boolean>>;
    handleEdit: (e: React.MouseEvent) => void;
    handleDelete: (e: React.MouseEvent) => void;
    handleReport: (e: React.MouseEvent) => void;
    allowComments?: boolean;
    onToggleAllowComments?: (e: React.MouseEvent) => void;
    locked?: boolean;
    onToggleLock?: (e: React.MouseEvent) => void;
    isSpoiler?: boolean;
    onToggleSpoiler?: (e: React.MouseEvent) => void;
    isNsfw?: boolean;
    onToggleNsfw?: (e: React.MouseEvent) => void;
    pinned?: boolean;
    showPinnedBadge?: boolean;
    onTogglePin?: (e: React.MouseEvent) => void;
    t: (key: string, options?: Record<string, unknown>) => string;
    language?: string;
}

export const PostHeader = memo(({
    authorName,
    authorUsername,
    authorAvatar,
    authorRankLevel,
    authorDttBalance,
    isShielded = false,
    postCommunity,
    timeAgo,
    timestamp,
    onAuthorClick,
    onCommunityClick,
    isOwner,
    canDelete,
    showActionMenu,
    setShowActionMenu,
    setShowShareMenu,
    handleEdit,
    handleDelete,
    handleReport,
    allowComments = true,
    onToggleAllowComments,
    locked = false,
    onToggleLock,
    isSpoiler = false,
    onToggleSpoiler,
    isNsfw = false,
    onToggleNsfw,
    pinned = false,
    showPinnedBadge = false,
    onTogglePin,
    t,
    language,
}: PostHeaderProps) => {
    const menuId = useId();
    const fullTimestamp = (() => {
        if (timestamp === undefined || timestamp === null || timestamp === "") return undefined;
        const parsed = new Date(timestamp);
        return Number.isNaN(parsed.getTime()) ? undefined : parsed.toLocaleString();
    })();

    const handleCloseMenu = useCallback(() => setShowActionMenu(false), [setShowActionMenu]);

    useRegisterOverlay({
        id: `post-action-menu-${menuId}`,
        isOpen: showActionMenu,
        onClose: handleCloseMenu,
        priority: 40,
    });

    const menuItems = useMemo<DropdownMenuItem[]>(() => {
        const items: DropdownMenuItem[] = [];
        if (isOwner) {
            items.push({
                id: "edit",
                label: t('post.edit'),
                icon: <FontAwesomeIcon icon={faPen} className="w-3.5 text-text-faint" />,
                onClick: () => handleEdit(NOOP_MOUSE_EVENT),
            });

            let hasDividerAfterEdit = false;
            const takeDivider = () => {
                if (hasDividerAfterEdit) return false;
                hasDividerAfterEdit = true;
                return true;
            };

            if (onToggleAllowComments) {
                items.push({
                    id: "toggle-comments",
                    label: allowComments ? t('post.disableComments') : t('post.enableComments'),
                    icon: (
                        <FontAwesomeIcon
                            icon={allowComments ? faCommentSlash : faComment}
                            className={`w-3.5 ${allowComments ? "text-text-faint" : "text-primary"}`}
                        />
                    ),
                    trailing: !allowComments ? (
                        <Badge variant="danger" size="xs">{t('post.disabled')}</Badge>
                    ) : undefined,
                    dividerBefore: takeDivider(),
                    onClick: () => onToggleAllowComments(NOOP_MOUSE_EVENT),
                });
            }

            if (onToggleSpoiler) {
                items.push({
                    id: "toggle-spoiler",
                    label: isSpoiler ? t('post.unmarkSpoiler') : t('post.markSpoiler'),
                    icon: (
                        <FontAwesomeIcon
                            icon={faEyeSlash}
                            className={`w-3.5 ${isSpoiler ? "text-amber-400" : "text-text-faint"}`}
                        />
                    ),
                    trailing: isSpoiler ? (
                        <Badge variant="warning" size="xs">{t('post.spoilerBadge')}</Badge>
                    ) : undefined,
                    dividerBefore: takeDivider(),
                    onClick: () => onToggleSpoiler(NOOP_MOUSE_EVENT),
                });
            }

            if (onToggleNsfw) {
                items.push({
                    id: "toggle-nsfw",
                    label: isNsfw ? t('post.unmarkNsfw') : t('post.markNsfw'),
                    icon: (
                        <FontAwesomeIcon
                            icon={faTriangleExclamation}
                            className={`w-3.5 ${isNsfw ? "text-rose-400" : "text-text-faint"}`}
                        />
                    ),
                    trailing: isNsfw ? (
                        <Badge variant="danger" size="xs">{t('post.nsfwMiniBadge')}</Badge>
                    ) : undefined,
                    dividerBefore: takeDivider(),
                    onClick: () => onToggleNsfw(NOOP_MOUSE_EVENT),
                });
            }

            if (onTogglePin) {
                items.push({
                    id: "toggle-pin",
                    label: pinned ? t('post.unpin') : t('post.pin'),
                    icon: (
                        <FontAwesomeIcon
                            icon={faThumbtack}
                            className={`w-3.5 ${pinned ? "text-primary" : "text-text-faint"}`}
                        />
                    ),
                    trailing: pinned ? (
                        <Badge variant="primary" size="xs">{t('post.pinned')}</Badge>
                    ) : undefined,
                    dividerBefore: takeDivider(),
                    onClick: () => onTogglePin(NOOP_MOUSE_EVENT),
                });
            }

            if (onToggleLock) {
                items.push({
                    id: "toggle-lock",
                    label: locked
                        ? t('post.unlockPost', { defaultValue: 'Unlock post' })
                        : t('post.lockPost', { defaultValue: 'Lock post' }),
                    icon: (
                        <FontAwesomeIcon
                            icon={locked ? faLockOpen : faLock}
                            className={`w-3.5 ${locked ? "text-amber-400" : "text-text-faint"}`}
                        />
                    ),
                    trailing: locked ? (
                        <Badge variant="warning" size="xs">
                            {t('post.locked', { defaultValue: 'Locked' })}
                        </Badge>
                    ) : undefined,
                    dividerBefore: takeDivider(),
                    onClick: () => onToggleLock(NOOP_MOUSE_EVENT),
                });
            }

            items.push({
                id: "delete",
                label: t('post.delete'),
                icon: <FontAwesomeIcon icon={faTrash} className="w-3.5" />,
                tone: "danger",
                dividerBefore: true,
                onClick: () => handleDelete(NOOP_MOUSE_EVENT),
            });
        } else {
            if (onTogglePin) {
                items.push({
                    id: "toggle-pin",
                    label: pinned ? t('post.unpin') : t('post.pin'),
                    icon: (
                        <FontAwesomeIcon
                            icon={faThumbtack}
                            className={`w-3.5 ${pinned ? "text-primary" : "text-text-faint"}`}
                        />
                    ),
                    trailing: pinned ? (
                        <Badge variant="primary" size="xs">{t('post.pinned')}</Badge>
                    ) : undefined,
                    onClick: () => onTogglePin(NOOP_MOUSE_EVENT),
                });
            }

            if (onToggleLock) {
                items.push({
                    id: "toggle-lock",
                    label: locked
                        ? t('post.unlockPost', { defaultValue: 'Unlock post' })
                        : t('post.lockPost', { defaultValue: 'Lock post' }),
                    icon: (
                        <FontAwesomeIcon
                            icon={locked ? faLockOpen : faLock}
                            className={`w-3.5 ${locked ? "text-amber-400" : "text-text-faint"}`}
                        />
                    ),
                    trailing: locked ? (
                        <Badge variant="warning" size="xs">
                            {t('post.locked', { defaultValue: 'Locked' })}
                        </Badge>
                    ) : undefined,
                    onClick: () => onToggleLock(NOOP_MOUSE_EVENT),
                });
            }

            if (canDelete) {
                items.push({
                    id: "delete",
                    label: t('post.delete'),
                    icon: <FontAwesomeIcon icon={faTrash} className="w-3.5" />,
                    tone: "danger",
                    onClick: () => handleDelete(NOOP_MOUSE_EVENT),
                });
            }

            items.push({
                id: "report",
                label: t('post.report'),
                icon: <FontAwesomeIcon icon={faFlag} className="w-3.5" />,
                dividerBefore: items.length > 0,
                onClick: () => handleReport(NOOP_MOUSE_EVENT),
            });
        }

        return items;
    }, [
        isOwner,
        canDelete,
        allowComments,
        isSpoiler,
        isNsfw,
        pinned,
        locked,
        handleEdit,
        handleDelete,
        handleReport,
        onToggleAllowComments,
        onToggleSpoiler,
        onToggleNsfw,
        onTogglePin,
        onToggleLock,
        t,
    ]);

    const resolvedDttBalance =
        typeof authorDttBalance === "number" && Number.isFinite(authorDttBalance)
            ? Math.max(0, Math.floor(authorDttBalance))
            : undefined;
    const resolvedRankLevel =
        typeof authorRankLevel === "number" && Number.isFinite(authorRankLevel)
            ? authorRankLevel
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

    return (
        <div className="flex flex-col gap-2 mb-3">
        <div className={`flex flex-row items-start sm:items-center justify-between gap-3 ${hasRankInfo ? "pb-0.5" : ""}`}>
            <div className="flex flex-row items-center gap-3.5 min-w-0">
                {/* Avatar: 40x40 */}
                <button
                    type="button"
                    className="relative shrink-0 cursor-pointer hover:opacity-90 transition-opacity rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    onClick={onAuthorClick}
                    aria-label={authorName || authorUsername}
                >
                    {hasRankInfo ? (
                        <AvatarLevelRing
                            size="sm"
                            rank={resolvedRankConfig.rank}
                            rankColor={resolvedRankConfig.color}
                            progressPercent={ringProgressPercent}
                            isMaxRank={isMaxRank}
                            title={rankTooltip}
                        >
                            <UserAvatar
                                src={authorAvatar}
                                name={authorName || authorUsername}
                                className="w-full h-full"
                                textClassName="text-sm"
                            />
                        </AvatarLevelRing>
                    ) : (
                        <UserAvatar
                            src={authorAvatar}
                            name={authorName || authorUsername}
                            className="w-10 h-10 ring-1 ring-border/80"
                            textClassName="text-sm"
                        />
                    )}
                </button>

                {/* Author Information */}
                <div className="flex flex-col min-w-0 leading-tight">
                    {/* Line 1: Name & Community */}
                    <div className="flex flex-row items-center gap-x-2 gap-y-0.5 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                            <button
                                type="button"
                                onClick={onAuthorClick}
                                className="min-h-[24px] py-0.5 inline-flex items-center text-[15px] font-semibold tracking-[-0.01em] text-text hover:underline cursor-pointer truncate text-left rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                {authorName}
                            </button>
                        </span>

                        {postCommunity && (
                            <>
                                <span aria-hidden="true" className="hidden sm:inline text-text-muted/50 text-xs select-none mx-0.5">·</span>
                                <button
                                    type="button"
                                    onClick={onCommunityClick}
                                    title={postCommunity.name}
                                    className="min-h-[24px] py-0.5 text-xs sm:text-[13px] text-text/80 hover:text-primary transition-colors cursor-pointer font-medium truncate flex items-center gap-1.5 max-w-[200px] text-left rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                >
                                    {postCommunity.logo ? (
                                        <img
                                            src={postCommunity.logo}
                                            alt={postCommunity.name}
                                            width={16}
                                            height={16}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-4 h-4 rounded-[4px] object-cover shrink-0 ring-1 ring-border/60"
                                            onError={(e) => {
                                                (e.currentTarget as HTMLImageElement).style.display = "none";
                                            }}
                                        />
                                    ) : (
                                        <span className="w-4 h-4 rounded-[4px] bg-primary/20 text-primary flex items-center justify-center font-bold text-[10px] shrink-0">
                                            {postCommunity.name?.charAt(0)?.toUpperCase() || "C"}
                                        </span>
                                    )}
                                    <span className="truncate">{postCommunity.name}</span>
                                </button>
                            </>
                        )}
                    </div>

                    {/* Line 2: @username · Time */}
                    <div className="flex flex-row items-center gap-1.5 text-xs text-text-muted/80 mt-0.5 flex-wrap">
                        {authorUsername && (
                            <button
                                type="button"
                                onClick={onAuthorClick}
                                className="min-h-[24px] py-0.5 inline-flex items-center hover:underline cursor-pointer truncate text-left rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                @{authorUsername.replace(/^@/, "")}
                            </button>
                        )}

                        {authorUsername && <span className="select-none opacity-60">·</span>}
                        <span className="text-xs text-text-muted/80 shrink-0 tabular-nums" title={fullTimestamp}>
                            {formatTimeAgo(timeAgo, t)}
                        </span>
                        {pinned && showPinnedBadge && (
                            <Badge
                                variant="primary"
                                size="xs"
                                icon={<FontAwesomeIcon icon={faThumbtack} className="text-[10px]" />}
                                title={t('post.pinned')}
                            >
                                {t('post.pinned')}
                            </Badge>
                        )}
                    </div>
                </div>
            </div>

            {/* More button: 32x32 */}
            <DropdownMenu
                className="shrink-0"
                items={menuItems}
                open={showActionMenu}
                onOpenChange={(open) => {
                    setShowActionMenu(open);
                    if (open) setShowShareMenu(false);
                }}
                stopPropagation
                triggerAriaLabel={t('post.moreOptions')}
                triggerClassName="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                menuClassName="w-52 sm:w-56"
            />
        </div>

        {isShielded && (
            <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
            >
                <FontAwesomeIcon
                    icon={ShieldWarning}
                    className="mt-0.5 shrink-0 text-sm text-amber-600 dark:text-amber-400"
                />
                <div className="min-w-0 leading-snug">
                    <span className="font-bold text-amber-800 dark:text-amber-200 mr-1.5">
                        {t("profile.credibility.shield.shieldedNoticeTitle")}
                    </span>
                    <span className="opacity-90">
                        {t("profile.credibility.shield.shieldedPostNotice")}
                    </span>
                </div>
            </div>
        )}
        </div>
    );
});
