import { useState, useRef, useCallback } from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { DropdownMenu, type DropdownMenuItem } from "@/shared/components/ui";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Plus as faPlus, Check as faCheck, Star as faStar, Megaphone as faBullhorn, GameController as faGamepad, Globe as faGlobe, Bell as faBell, BellSlash as faBellSlash, CaretDown as faChevronDown, SignOut as faRightFromBracket, ShareNetwork as faShareNodes, Link as faLink, Lock as faLock, Clock as faClock } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { formatCompactNumber } from "../../constants";
import { useTimedToast } from "../../utils/communityHelpers";
import { useCommunitiesStore } from "../../store/useCommunitiesStore";

interface CommunityHubHeaderProps {
    communityId?: string;
    name: string;
    description?: string;
    coverUrl: string;
    iconUrl?: string;
    privacy?: "public" | "private" | "invite_only" | string;
    membersCount?: number;
    onlineCount?: number;
    isJoined: boolean;
    isPending?: boolean;
    isJoining?: boolean;
    onToggleJoin: () => void;
    onCancelPending?: () => void;
    isLocked?: boolean;
    announcement?: string;
    featured?: boolean;
    isVerified?: boolean;
    userRole?: "owner" | "admin" | "moderator" | "member";
    gameSlug?: string;
    gameName?: string;
}

function readCommunityPrefs(communityId?: string): { notif: "all" | "highlights" | "off"; favorite: boolean } {
    if (!communityId || typeof window === "undefined") return { notif: "off", favorite: false };
    try {
        const raw = localStorage.getItem(`ludon_comm_prefs_${communityId}`);
        if (!raw) return { notif: "off", favorite: false };
        const parsed = JSON.parse(raw) as { notif?: "all" | "highlights" | "off"; favorite?: boolean };
        return {
            notif: parsed.notif || "off",
            favorite: Boolean(parsed.favorite),
        };
    } catch {
        return { notif: "off", favorite: false };
    }
}

export const CommunityHubHeader = ({
    communityId,
    name,
    description,
    coverUrl,
    privacy,
    membersCount = 0,
    onlineCount = 1,
    isJoined,
    isPending = false,
    isJoining = false,
    onToggleJoin,
    onCancelPending,
    isLocked = false,
    announcement,
    featured,
    gameSlug,
    gameName,
}: CommunityHubHeaderProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const storedPrivacy = useCommunitiesStore((s) =>
        communityId ? s.getCommunityById(communityId)?.privacy : undefined
    );
    const normalizedPrivacy = (privacy || storedPrivacy || "public").toLowerCase();
    const privacyBadge =
        normalizedPrivacy === "private"
            ? { icon: faLock, label: t("hub.privateBadge", { defaultValue: "Private" }) }
            : normalizedPrivacy === "invite_only" || normalizedPrivacy === "invite-only"
              ? { icon: faLock, label: t("hub.inviteOnlyBadge", { defaultValue: "Invite Only" }) }
              : { icon: faGlobe, label: t("hub.publicBadge", { defaultValue: "Public" }) };

    // Menu States
    const [isJoinedMenuOpen, setIsJoinedMenuOpen] = useState(false);
    const [pendingConfirm, setPendingConfirm] = useState<null | "cancelPending" | "leave">(null);
    const [notificationLevel, setNotificationLevel] = useState<"all" | "highlights" | "off">(() => readCommunityPrefs(communityId).notif);
    const [isFavorite, setIsFavorite] = useState(() => readCommunityPrefs(communityId).favorite);
    const { message: toastMessage, showToast } = useTimedToast(2500);

    const joinedMenuRef = useRef<HTMLDivElement>(null);

    const [prevCommunityId, setPrevCommunityId] = useState(communityId);
    if (prevCommunityId !== communityId) {
        const prefs = readCommunityPrefs(communityId);
        setPrevCommunityId(communityId);
        setNotificationLevel(prefs.notif);
        setIsFavorite(prefs.favorite);
        setIsJoinedMenuOpen(false);
        setPendingConfirm(null);
    }

    const savePrefs = (next: { notif: "all" | "highlights" | "off"; favorite: boolean }) => {
        if (!communityId || typeof window === "undefined") return;
        try {
            localStorage.setItem(`ludon_comm_prefs_${communityId}`, JSON.stringify(next));
        } catch {
            // Ignore storage errors
        }
    };

    const closeJoinedMenu = useCallback(() => setIsJoinedMenuOpen(false), []);
    useClickOutside(joinedMenuRef, closeJoinedMenu, isJoinedMenuOpen);

    const handleCopyLink = async () => {
        if (typeof window === "undefined") return;
        try {
            await navigator.clipboard.writeText(window.location.href);
            showToast(t("hub.toastLinkCopied"));
        } catch {
            showToast(t("common.copyFailed", { defaultValue: "Không thể sao chép liên kết." }), true);
        }
        setIsJoinedMenuOpen(false);
    };

    const handleToggleFavorite = () => {
        const nextFav = !isFavorite;
        setIsFavorite(nextFav);
        savePrefs({ notif: notificationLevel, favorite: nextFav });
        showToast(nextFav ? t("hub.toastFavoriteAdded") : t("hub.toastFavoriteRemoved"));
    };

    const moreMenuItems: DropdownMenuItem[] = [
        {
            id: "favorite",
            label: isFavorite ? t("hub.removeFromFavorites") : t("hub.addToFavorites"),
            icon: (
                <FontAwesomeIcon
                    icon={faStar}
                    className={`text-xs w-4 ${isFavorite ? "text-amber-400" : "text-text-muted"}`}
                />
            ),
            onClick: handleToggleFavorite,
        },
        {
            id: "copy-link",
            label: t("hub.copyLink"),
            icon: <FontAwesomeIcon icon={faLink} className="text-text-muted text-xs w-4" />,
            onClick: () => void handleCopyLink(),
        },
        ...(gameSlug
            ? [
                  {
                      id: "view-game",
                      label: t("hub.viewGamePage"),
                      icon: <FontAwesomeIcon icon={faGamepad} className="text-text-muted text-xs w-4" />,
                      onClick: () => navigate({ to: `/game/${gameSlug}` as string }),
                  },
              ]
            : []),
    ];

    const handleNotificationChange = (level: "all" | "highlights" | "off") => {
        setNotificationLevel(level);
        savePrefs({ notif: level, favorite: isFavorite });
        showToast(
            level === "all"
                ? t("hub.toastNotifAll")
                : level === "highlights"
                ? t("hub.toastNotifHighlights")
                : t("hub.toastNotifMuted")
        );
        setIsJoinedMenuOpen(false);
    };

    return (
        <div className="w-full flex flex-col gap-2 select-none relative">
            {/* Toast Feedback Popup */}
            {toastMessage && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-surface-active/95 border border-border shadow-2xl text-xs font-semibold text-text backdrop-blur-md animate-slide-up flex items-center gap-2">
                    <FontAwesomeIcon icon={faCheck} className="text-emerald-400 text-xs" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Optional Announcement Strip */}
            {announcement && (
                <div className="w-full px-3.5 py-2 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs font-medium flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-2 min-w-0">
                        <FontAwesomeIcon icon={faBullhorn} className="text-rose-400 text-xs shrink-0" />
                        <span className="truncate">{announcement}</span>
                    </div>
                </div>
            )}

            {/* 1. CINEMATIC COVER BANNER (Full-width Game Key-Art) */}
            <div className="relative w-full h-48 sm:h-56 md:h-64 rounded-2xl overflow-hidden border border-border/60 bg-surface-inner shadow-sm group">
                <img
                    src={coverUrl}
                    alt={name}
                    className="w-full h-full object-cover brightness-[0.9] saturate-[1.1]"
                />
                {/* Multi-layered cinematic gradients */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35 pointer-events-none" />

                {/* Top Metadata Pills inside Banner */}
                <div className="absolute top-3 left-3 sm:top-3.5 sm:left-4 z-10 flex items-center gap-2 flex-wrap">
                    {/* Privacy status pill */}
                    <div className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white/95 text-[11px] font-semibold flex items-center gap-1.5 shadow-sm">
                        <FontAwesomeIcon icon={privacyBadge.icon} className="text-[10px] text-white/80" />
                        <span>{privacyBadge.label}</span>
                    </div>

                    {/* Official Game Hub Pill */}
                    <div className="px-2.5 py-1 rounded-full bg-primary/20 backdrop-blur-md border border-primary/40 text-primary-light text-[11px] font-bold flex items-center gap-1.5 shadow-sm">
                        <FontAwesomeIcon icon={faGamepad} className="text-[10px]" />
                        <span>{t("community.officialHub")}</span>
                    </div>

                    {isLocked && (
                        <div className="px-2.5 py-1 rounded-full bg-rose-600/80 backdrop-blur-md border border-rose-400/40 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm">
                            <FontAwesomeIcon icon={faLock} className="text-[10px]" />
                            <span>{t("community.lockedBadge")}</span>
                        </div>
                    )}
                </div>

                {/* Optional Top-Right Shortcut to Game */}
                {gameSlug && (
                    <div className="absolute top-3 right-3 sm:top-3.5 sm:right-4 z-10">
                        <button
                            type="button"
                            onClick={() => navigate({ to: `/game/${gameSlug}` as string })}
                            className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md hover:bg-black/80 border border-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                            title={t("hub.viewGameTooltip", { name: gameName || "" })}
                        >
                            <FontAwesomeIcon icon={faGamepad} className="text-[10px] text-primary" />
                            <span className="truncate max-w-[140px]">{gameName || t("hub.gameFallback")}</span>
                        </button>
                    </div>
                )}
            </div>

            {/* 2. COMMUNITY IDENTITY & ACTIONS (Avatar removed - Facebook/Steam Style) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-1 sm:px-2 pt-1 pb-1">
                {/* Left: Community Title, Badges & Meta Stats */}
                <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-normal sm:tracking-tight text-text uppercase leading-tight truncate">
                            {name}
                        </h1>

                        {featured && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono font-bold text-[9px] tracking-wider uppercase flex items-center gap-1 shrink-0">
                                <FontAwesomeIcon icon={faStar} className="text-[8px]" />
                                <span>{t("hub.featuredBadge")}</span>
                            </span>
                        )}
                    </div>

                    {/* Meta Stats: Members + Online count */}
                    <div className="flex items-center gap-2 sm:gap-2.5 text-xs text-text-muted mt-1.5 flex-wrap font-medium">
                        <span>{formatCompactNumber(membersCount)} {t("community.membersCount")}</span>
                        {onlineCount > 0 && (
                            <>
                                <span className="text-border-strong" aria-hidden="true">·</span>
                                <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                                    {formatCompactNumber(onlineCount)} {t("hub.onlineStatus")}
                                </span>
                            </>
                        )}
                        {gameName && (
                            <>
                                <span className="text-border-strong hidden sm:inline" aria-hidden="true">·</span>
                                <span className="hidden sm:inline-flex items-center gap-1 text-text-faint">
                                    <FontAwesomeIcon icon={faGamepad} className="text-[10px]" />
                                    <span>{gameName}</span>
                                </span>
                            </>
                        )}
                    </div>

                    {/* Optional Tagline / Description (shown here below xl; desktop xl renders About in right rail) */}
                    {description && (
                        <p className="xl:hidden text-xs text-text-muted/90 mt-1 line-clamp-2 max-w-3xl leading-relaxed">
                            {description}
                        </p>
                    )}
                </div>

                {/* Right: Actions Cluster (Trang Game + Join/Joined + More options) */}
                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center flex-wrap">
                    {/* Dual CTA: Direct Button to Game Page */}
                    {gameSlug && (
                        <button
                            type="button"
                            onClick={() => navigate({ to: `/game/${gameSlug}` as string })}
                            className="h-9 px-3.5 rounded-full text-xs font-semibold bg-surface-inner hover:bg-surface-hover text-text border border-border/80 transition-[background-color,color,border-color,box-shadow] cursor-pointer flex items-center gap-1.5 shadow-xs"
                            title={t("hub.goToGamePage", { game: gameName || "" })}
                        >
                            <FontAwesomeIcon icon={faGamepad} className="text-xs text-primary" />
                            <span>{t("hub.gamePageBtn")}</span>
                        </button>
                    )}
                    {/* Joined / Pending State with Facebook-style Dropdown Menu */}
                    <div className="relative" ref={joinedMenuRef}>
                        {isJoined ? (
                            <button
                                type="button"
                                disabled={isJoining}
                                onClick={() => setIsJoinedMenuOpen((prev) => !prev)}
                                className="h-9 px-3.5 rounded-full text-xs font-semibold bg-surface-inner hover:bg-surface-hover disabled:opacity-60 text-text border border-border/80 transition-[background-color,color,border-color,box-shadow] cursor-pointer flex items-center gap-1.5 shadow-xs"
                            >
                                <FontAwesomeIcon icon={faCheck} className="text-xs text-emerald-400" />
                                <span>{t("hub.communityhubheader_25")}</span>
                                <FontAwesomeIcon weight="bold"
                                    icon={faChevronDown}
                                    className={`text-[9px] text-text-muted transition-transform duration-200 ${
                                        isJoinedMenuOpen ? "rotate-180" : ""
                                    }`}
                                />
                            </button>
                        ) : isPending ? (
                            <button
                                type="button"
                                disabled={isJoining}
                                onClick={() => {
                                    if (onCancelPending) setPendingConfirm("cancelPending");
                                }}
                                className="h-9 px-3.5 rounded-full text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-60 text-amber-300 border border-amber-500/40 transition-[background-color,color,border-color,box-shadow] cursor-pointer flex items-center gap-1.5 shadow-xs"
                                title={t("hub.cancelPendingTooltip", { defaultValue: "Nhấn để hủy yêu cầu tham gia" })}
                            >
                                <FontAwesomeIcon icon={faClock} className="text-xs" />
                                <span>{t("hub.pendingApprovalBadge", { defaultValue: "Đang chờ duyệt" })}</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled={isJoining}
                                onClick={onToggleJoin}
                                className="h-9 px-4 rounded-full text-xs font-bold bg-primary hover:bg-primary/90 disabled:opacity-60 text-white border border-primary shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                            >
                                <FontAwesomeIcon icon={faPlus} className="text-xs" />
                                <span>{t("hub.communityhubheader_26")}</span>
                            </button>
                        )}

                        {/* Facebook-style Joined Dropdown Menu */}
                        {isJoined && isJoinedMenuOpen && (
                            <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-surface border border-border/80 shadow-2xl py-1.5 z-50 animate-dropdown text-xs font-medium">
                                <div className="px-3.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-text-faint border-b border-border/40">
                                    {t("hub.membershipOptions")}
                                </div>

                                {/* Manage Notifications */}
                                <div className="px-1 py-1">
                                    <button
                                        type="button"
                                        onClick={() => handleNotificationChange(notificationLevel === "off" ? "all" : "off")}
                                        className="w-full px-3 py-2 rounded-lg text-left hover:bg-surface-hover text-text flex items-center justify-between transition-colors cursor-pointer"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <FontAwesomeIcon
                                                icon={notificationLevel === "off" ? faBellSlash : faBell}
                                                className="text-text-muted text-xs w-4"
                                            />
                                            <span>{t("hub.communityNotifications")}</span>
                                        </div>
                                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-surface-inner text-text-faint">
                                            {notificationLevel === "off" ? t("hub.notifMuted") : t("hub.notifActive")}
                                        </span>
                                    </button>

                                    {/* Share Group */}
                                    <button
                                        type="button"
                                        onClick={handleCopyLink}
                                        className="w-full px-3 py-2 rounded-lg text-left hover:bg-surface-hover text-text flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faShareNodes} className="text-text-muted text-xs w-4" />
                                        <span>{t("hub.shareCommunity")}</span>
                                    </button>
                                </div>

                                <div className="border-t border-border/40 my-0.5" />

                                {/* Leave Group */}
                                <div className="px-1 py-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsJoinedMenuOpen(false);
                                            setPendingConfirm("leave");
                                        }}
                                        className="w-full px-3 py-2 rounded-lg text-left text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 font-semibold transition-colors cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faRightFromBracket} className="text-xs w-4" />
                                        <span>{t("hub.leaveGroup")}</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* More Options Menu ("...") */}
                    <DropdownMenu
                        items={moreMenuItems}
                        triggerAriaLabel={t("hub.moreOptions")}
                        triggerClassName="w-9 h-9 bg-surface-inner hover:bg-surface-hover border border-border/80 shadow-xs"
                        menuClassName="w-52 rounded-2xl"
                    />
                </div>
            </div>

            <ConfirmDialog
                isOpen={pendingConfirm !== null}
                onClose={() => setPendingConfirm(null)}
                onConfirm={() => {
                    const action = pendingConfirm;
                    setPendingConfirm(null);
                    if (action === "cancelPending") {
                        onCancelPending?.();
                    } else if (action === "leave") {
                        onToggleJoin();
                    }
                }}
                title={
                    pendingConfirm === "cancelPending"
                        ? t("hub.pendingApprovalBadge", { defaultValue: "Đang chờ duyệt" })
                        : t("hub.leaveGroup")
                }
                description={
                    pendingConfirm === "cancelPending"
                        ? t("hub.confirmCancelPending", { defaultValue: "Hủy yêu cầu tham gia cộng đồng này?" })
                        : t("hub.confirmLeaveGroup", {
                              defaultValue: `Bạn có chắc muốn rời khỏi cộng đồng ${name}?`,
                              name,
                          })
                }
                confirmLabel={
                    pendingConfirm === "cancelPending"
                        ? t("common.confirm", { defaultValue: "Xác nhận" })
                        : t("hub.leaveGroup")
                }
                cancelLabel={t("common.cancel", { defaultValue: "Hủy" })}
                variant="danger"
                isLoading={isJoining}
            />
        </div>
    );
};
