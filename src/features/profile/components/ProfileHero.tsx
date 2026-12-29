import React, { useMemo, useRef, useState } from "react";
import {
    Camera,
    Check,
    X,
    UserPlus,
    UserCheck,
    UserMinus as UserX,
    CaretDown as ChevronDown,
    Prohibit as Ban,
    Chat as MessageSquare,
    Clock,
    CheckCircle as CheckCircle2,
    XCircle,
    Warning as AlertTriangle,
    MapPin,
    PencilSimple,
    CalendarBlank,
    ShareNetwork,
    Medal,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useAuthStore } from "@/features/auth";
import { AppIcon } from "@/shared/components/ui/Icon";
import { Spinner, UserAvatar } from "@/shared/components/ui";
import { RankPill } from "@/shared/components/ui/RankPill";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { useThemeStore } from "@/shared/store/useThemeStore";
import { getDttProgress, getRankByLevel } from "@/shared/constants/credibilityRanks";
import type { UserBadgeDto } from "@/shared/api/types/credibility.types";
import { useUsernameAvailability } from "../hooks/useUsernameAvailability";
import { getProfileCoverGradient, getDisplayNameError } from "../utils/profileHelpers";
import {
    getCredibilityBadgeMeta,
    orderPinnedBadges,
} from "../utils/credibilityBadgeHelpers";
import { AvatarLevelRing } from "./AvatarLevelRing";
import type { ProfileIdentity } from "../types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

interface ProfileHeroProps {
    coverSrc: string;
    avatarUrl: string;
    isOwnProfile: boolean;
    identity: ProfileIdentity;
    originalUsername?: string;
    onIdentityChange: (next: Partial<ProfileIdentity>) => void;
    dttBalance?: number;
    rankLevel?: number;
    onOpenCredibilityLedger?: () => void;
    pinnedBadges?: UserBadgeDto[];
    forumRankNode?: React.ReactNode;
    isFriend: boolean;
    isBlocked: boolean;
    isPendingOutgoing?: boolean;
    isPendingIncoming?: boolean;
    onCancelRequest?: () => void;
    onAcceptRequest?: () => void;
    onDeclineRequest?: () => void;
    isFriendActionLoading?: boolean;
    onSelectCoverFile: (file: File) => void;
    onSelectAvatarFile: (file: File) => void;
    onOpenBadgeSelector?: () => void;
    isCustomizeMode?: boolean;
    onToggleCustomizeMode?: () => void;
    isEditMode?: boolean;
    isSavingEdit?: boolean;
    bioError?: string | null;
    onStartEditMode?: () => void;
    onSaveEdit?: () => void;
    onDiscardEdit?: () => void;
    onAddFriend: () => void;
    onUnfriend: () => void;
    onBlock: () => void;
    onUnblock: () => void;
    onMessage?: () => void;
    onOpenShareModal?: () => void;
    location?: string;
    joinedDate?: string;
    t: TranslateFn;
}

export const ProfileHero = ({
    coverSrc,
    avatarUrl,
    isOwnProfile,
    identity,
    originalUsername,
    onIdentityChange,
    dttBalance,
    rankLevel,
    onOpenCredibilityLedger,
    pinnedBadges,
    forumRankNode,
    isFriend,
    isBlocked,
    isPendingOutgoing = false,
    isPendingIncoming = false,
    onCancelRequest,
    onAcceptRequest,
    onDeclineRequest,
    isFriendActionLoading = false,
    onSelectCoverFile,
    onSelectAvatarFile,
    onOpenBadgeSelector,
    isCustomizeMode,
    onToggleCustomizeMode,
    isEditMode = false,
    isSavingEdit = false,
    bioError = null,
    onStartEditMode,
    onSaveEdit,
    onDiscardEdit,
    onAddFriend,
    onUnfriend,
    onBlock,
    onUnblock,
    onMessage,
    onOpenShareModal,
    location,
    joinedDate,
    t,
}: ProfileHeroProps) => {
    const isEditing = Boolean(isEditMode || isCustomizeMode);

    const usernameCheck = useUsernameAvailability({
        username: identity.username || "",
        currentUsername: originalUsername,
        enabled: isEditing,
    });

    const displayNameErrorKey = useMemo(() => {
        if (!isEditing) return null;
        return getDisplayNameError(identity.name || "");
    }, [isEditing, identity.name]);

    const displayNameErrorMessage = useMemo(() => {
        switch (displayNameErrorKey) {
            case "empty":
                return t("profile.displayNameRequired", { defaultValue: "Tên hiển thị không được để trống" });
            case "too_short":
                return t("profile.displayNameTooShort", { defaultValue: "Tên hiển thị tối thiểu 3 ký tự" });
            case "too_long":
                return t("profile.displayNameTooLong", { defaultValue: "Tên hiển thị tối đa 30 ký tự" });
            case "invalid_chars":
                return t("profile.displayNameInvalidChars", { defaultValue: "Chỉ gồm chữ cái không dấu, số và dấu cách" });
            default:
                return null;
        }
    }, [displayNameErrorKey, t]);

    const emptyUsernameError = isEditing && !usernameCheck.cleanUsername
        ? t("profile.usernameRequired", { defaultValue: "Username không được để trống" })
        : null;

    const isSaveDisabled = Boolean(
        isSavingEdit ||
        displayNameErrorKey ||
        bioError ||
        !usernameCheck.cleanUsername ||
        usernameCheck.isTaken ||
        !usernameCheck.isValid ||
        usernameCheck.isChecking
    );

    const [showFriendMenu, setShowFriendMenu] = useState(false);
    const [confirmFriendAction, setConfirmFriendAction] = useState<"unfriend" | "block" | null>(null);
    const [failedCoverSrc, setFailedCoverSrc] = useState<string | null>(null);
    const coverLoadFailed = Boolean(coverSrc) && failedCoverSrc === coverSrc;

    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const isLoggedIn = !!user;
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const handleProtectedAction = (actionName: string, action: () => void) => {
        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        if (!requireVerifiedEmail(actionName)) return;
        action();
    };

    const friendMenuRef = useRef<HTMLDivElement>(null);
    useClickOutside(
        friendMenuRef,
        () => {
            setShowFriendMenu(false);
            setConfirmFriendAction(null);
        },
        showFriendMenu
    );

    const fallbackGradient = getProfileCoverGradient(identity.name || identity.username);
    const language = useThemeStore((state) => state.language);

    const resolvedDttBalance =
        typeof dttBalance === "number" && Number.isFinite(dttBalance)
            ? Math.max(0, Math.floor(dttBalance))
            : typeof identity.dttBalance === "number" && Number.isFinite(identity.dttBalance)
            ? Math.max(0, Math.floor(identity.dttBalance))
            : undefined;
    const resolvedRankLevel =
        typeof rankLevel === "number" && Number.isFinite(rankLevel)
            ? rankLevel
            : identity.currentRank;

    const hasCredibilityData =
        resolvedDttBalance !== undefined || resolvedRankLevel !== undefined;
    const dttProgress = getDttProgress(resolvedDttBalance ?? 0);
    const resolvedRankConfig =
        resolvedRankLevel !== undefined
            ? getRankByLevel(resolvedRankLevel)
            : dttProgress.currentRank;
    const currentRankName = t(`profile.credibility.ranks.${resolvedRankConfig.slug}`, {
        defaultValue:
            language === "vi"
                ? resolvedRankConfig.nameVi
                : resolvedRankConfig.nameEn,
    });
    const nextRankName = dttProgress.nextRank
        ? t(`profile.credibility.ranks.${dttProgress.nextRank.slug}`, {
              defaultValue:
                  language === "vi"
                      ? dttProgress.nextRank.nameVi
                      : dttProgress.nextRank.nameEn,
          })
        : null;
    const credibilityTitle =
        dttProgress.nextRank && nextRankName && dttProgress.dttToNextRank !== null
            ? `${currentRankName} · ${t("profile.credibility.nextRankProgress", {
                  remaining: dttProgress.dttToNextRank.toLocaleString(),
                  nextRank: nextRankName,
              })}`
            : `${currentRankName} · ${t("profile.credibility.maxRankReached")}`;

    const featuredPinnedBadges = useMemo(
        () => orderPinnedBadges(pinnedBadges ?? []),
        [pinnedBadges]
    );

    const hasBottomBanner = Boolean(identity.isBanned || identity.archived);

    return (
        <section
            className="relative w-full rounded-2xl bg-surface transition-colors"
            style={{ isolation: "isolate" }}
        >
            {/* Atmospheric Cover Banner */}
            <div className="relative w-full min-h-[220px] sm:min-h-[250px] md:min-h-[268px] flex flex-col justify-end">
                {/* Clipped Cover Image & Atmospheric Scrims (kept separate so dropdowns never clip) */}
                <div
                    className={`absolute inset-0 overflow-hidden pointer-events-none ${
                        hasBottomBanner ? "rounded-t-2xl" : "rounded-2xl"
                    }`}
                    aria-hidden="true"
                >
                    {coverSrc && !coverLoadFailed ? (
                        <img
                            src={coverSrc}
                            alt={t("profile.coverAlt")}
                            onError={() => setFailedCoverSrc(coverSrc || null)}
                            className="absolute inset-0 w-full h-full object-cover object-center"
                        />
                    ) : (
                        <div className={`absolute inset-0 w-full h-full bg-gradient-to-br ${fallbackGradient}`} />
                    )}

                    {/* Smooth Atmospheric Scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15" />
                    <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/65 to-transparent" />
                </div>

                {/* Content Layer */}
                <div className="relative z-20 px-4 sm:px-6 pb-5 sm:pb-6 pt-16 flex flex-col md:flex-row md:items-end justify-between gap-4">
                    {/* Left: Avatar + Circular EXP Ring + Identity */}
                    <div className="flex items-end gap-4 sm:gap-5 min-w-0 flex-1">
                        {/* Avatar */}
                        {hasCredibilityData ? (
                            <AvatarLevelRing
                                rank={resolvedRankConfig.rank}
                                rankColor={resolvedRankConfig.color}
                                progressPercent={dttProgress.progressPercent}
                                isMaxRank={!dttProgress.nextRank}
                                title={credibilityTitle}
                                onClick={isOwnProfile ? onOpenCredibilityLedger : undefined}
                            >
                                <UserAvatar
                                    src={avatarUrl}
                                    name={identity.name || identity.username}
                                    alt={identity.name}
                                    className="w-full h-full"
                                    textClassName="text-2xl sm:text-3xl font-extrabold"
                                />

                                {isOwnProfile && !isEditing && (
                                    <label
                                        className="absolute inset-0 rounded-full bg-black/65 backdrop-blur-xs opacity-0 group-hover/avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white cursor-pointer select-none"
                                        title={t("profile.changeAvatar")}
                                    >
                                        <Camera className="size-5 mb-0.5" />
                                        <span className="text-[10px] font-bold">{t("profile.changeAvatarShort")}</span>
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) onSelectAvatarFile(f);
                                                e.target.value = "";
                                            }}
                                        />
                                    </label>
                                )}
                            </AvatarLevelRing>
                        ) : (
                            <div className="relative shrink-0 group/avatar">
                                <div className="relative w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full overflow-hidden bg-surface flex items-center justify-center ring-4 ring-black/45 shadow-2xl">
                                    <UserAvatar
                                        src={avatarUrl}
                                        name={identity.name || identity.username}
                                        alt={identity.name}
                                        className="w-full h-full"
                                        textClassName="text-2xl sm:text-3xl font-extrabold"
                                    />
                                </div>

                                {isOwnProfile && !isEditing && (
                                    <label
                                        className="absolute inset-0 rounded-full bg-black/65 backdrop-blur-xs opacity-0 group-hover/avatar:opacity-100 transition-opacity flex flex-col items-center justify-center text-white cursor-pointer select-none"
                                        title={t("profile.changeAvatar")}
                                    >
                                        <Camera className="size-5 mb-0.5" />
                                        <span className="text-[10px] font-bold">{t("profile.changeAvatarShort")}</span>
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) onSelectAvatarFile(f);
                                                e.target.value = "";
                                            }}
                                        />
                                    </label>
                                )}
                            </div>
                        )}

                        {/* Identity Text Block */}
                        <div className="flex flex-col gap-1.5 min-w-0 flex-1 pb-0.5">
                            {isEditing ? (
                                <div className="flex flex-col gap-2 max-w-lg">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <input
                                            type="text"
                                            maxLength={30}
                                            value={identity.name}
                                            onChange={(e) => onIdentityChange({ name: e.target.value })}
                                            className={`h-9 px-3 rounded-xl bg-black/55 backdrop-blur-md ring-1 text-white font-bold text-sm sm:text-base w-48 sm:w-60 focus:outline-none focus:ring-2 transition-[background-color,color,border-color,box-shadow,transform] ${
                                                displayNameErrorMessage
                                                    ? "ring-accent-400 focus:ring-accent-500"
                                                    : "ring-white/25 focus:ring-primary"
                                            }`}
                                            placeholder={t("profile.displayNameLabel", { defaultValue: "Tên hiển thị" })}
                                        />
                                        <div className="relative flex items-center">
                                            <input
                                                type="text"
                                                maxLength={17}
                                                value={identity.username}
                                                onChange={(e) => onIdentityChange({ username: e.target.value })}
                                                onBlur={() => {
                                                    if (identity.username) {
                                                        const clean = identity.username.trim().replace(/^@+/, "");
                                                        if (clean) onIdentityChange({ username: `@${clean}` });
                                                    }
                                                }}
                                                className={`h-9 px-3 pr-8 rounded-xl bg-black/55 backdrop-blur-md ring-1 text-xs sm:text-sm text-white/90 font-medium w-36 sm:w-48 focus:outline-none transition-[background-color,color,border-color,box-shadow,transform] ${
                                                    emptyUsernameError || usernameCheck.status === "taken"
                                                        ? "ring-accent-400 focus:ring-accent-500"
                                                        : usernameCheck.status === "available"
                                                        ? "ring-success-400 focus:ring-success-500"
                                                        : usernameCheck.status === "invalid"
                                                        ? "ring-gold-400 focus:ring-gold-500"
                                                        : "ring-white/25 focus:ring-primary"
                                                }`}
                                                placeholder={t("profile.usernamePlaceholder")}
                                            />
                                            <div className="absolute right-2.5 flex items-center justify-center" title={emptyUsernameError || usernameCheck.message}>
                                                {usernameCheck.status === "checking" && <Spinner size={14} className="text-primary" />}
                                                {usernameCheck.status === "current" && <Check weight="bold" className="size-3.5 text-success-400" />}
                                                {usernameCheck.status === "available" && <CheckCircle2 className="size-3.5 text-success-400" />}
                                                {(emptyUsernameError || usernameCheck.status === "taken") && <XCircle className="size-3.5 text-accent-400" />}
                                                {usernameCheck.status === "invalid" && <AlertTriangle className="size-3.5 text-gold-400" />}
                                            </div>
                                        </div>
                                    </div>
                                    {(displayNameErrorMessage || emptyUsernameError || bioError || (usernameCheck.status !== "idle" && usernameCheck.status !== "current" && usernameCheck.message)) && (
                                        <div className="flex flex-col gap-0.5 text-[11px] font-medium px-0.5">
                                            {displayNameErrorMessage && (
                                                <span className="text-accent-400">{displayNameErrorMessage}</span>
                                            )}
                                            {(emptyUsernameError || (usernameCheck.status !== "idle" && usernameCheck.status !== "current" && usernameCheck.message)) && (
                                                <span
                                                    className={
                                                        emptyUsernameError || usernameCheck.status === "taken"
                                                            ? "text-accent-400"
                                                            : usernameCheck.status === "available"
                                                            ? "text-success-400"
                                                            : usernameCheck.status === "invalid"
                                                            ? "text-gold-400"
                                                            : "text-white/80"
                                                    }
                                                >
                                                    {emptyUsernameError || usernameCheck.message}
                                                </span>
                                            )}
                                            {bioError && <span className="text-accent-400">{bioError}</span>}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight truncate drop-shadow-sm">
                                            {identity.name}
                                        </h1>

                                        {featuredPinnedBadges.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {featuredPinnedBadges.map((badge) => {
                                                    const meta = getCredibilityBadgeMeta(
                                                        badge.badgeId,
                                                        t,
                                                        language
                                                    );
                                                    return (
                                                        <button
                                                            key={badge.id || badge.badgeId}
                                                            type="button"
                                                            onClick={() =>
                                                                isOwnProfile && onOpenBadgeSelector?.()
                                                            }
                                                            disabled={!isOwnProfile || !onOpenBadgeSelector}
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/12 backdrop-blur-md text-white/95 text-[11px] font-semibold transition-colors ${
                                                                isOwnProfile && onOpenBadgeSelector
                                                                    ? "hover:bg-white/20 cursor-pointer"
                                                                    : "cursor-default"
                                                            }`}
                                                            title={
                                                                isOwnProfile && onOpenBadgeSelector
                                                                    ? t("profile.credibility.badges.editShowcase", {
                                                                          defaultValue: "Customize Badges",
                                                                      })
                                                                    : meta.name
                                                            }
                                                        >
                                                            <AppIcon
                                                                icon={meta.icon}
                                                                className="text-xs"
                                                                style={{ color: meta.color }}
                                                            />
                                                            <span>{meta.name}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {isOwnProfile &&
                                            onOpenBadgeSelector &&
                                            featuredPinnedBadges.length === 0 && (
                                                <button
                                                    type="button"
                                                    onClick={onOpenBadgeSelector}
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white/85 text-[11px] font-semibold transition-colors cursor-pointer"
                                                    title={t("profile.credibility.badges.editShowcase", {
                                                        defaultValue: "Customize Badges",
                                                    })}
                                                >
                                                    <AppIcon icon={Medal} className="text-gold-400 text-xs" />
                                                    <span>
                                                        {t("profile.credibility.badges.editShowcase", {
                                                            defaultValue: "Customize Badges",
                                                        })}
                                                    </span>
                                                </button>
                                            )}

                                        {identity.isBanned && (
                                            <span className="px-2 py-0.5 rounded-full bg-accent-500/25 text-accent-400 text-[11px] font-bold flex items-center gap-1">
                                                <Ban className="size-3" />
                                                <span>{t("profile.bannedBadge")}</span>
                                            </span>
                                        )}
                                        {identity.archived && !identity.isBanned && (
                                            <span className="px-2 py-0.5 rounded-full bg-gold-500/25 text-gold-400 text-[11px] font-bold flex items-center gap-1">
                                                <Clock className="size-3" />
                                                <span>{t("profile.archivedBadge")}</span>
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/80">
                                        <span className="font-medium text-white/85">{identity.username}</span>

                                        {hasCredibilityData && (
                                            <RankPill
                                                rankLevel={resolvedRankConfig.rank}
                                                size="sm"
                                                t={t}
                                                className="backdrop-blur-md"
                                            />
                                        )}

                                        {location && (
                                            <span className="inline-flex items-center gap-1 text-white/75">
                                                <MapPin className="size-3.5 text-white/60" />
                                                <span>{location}</span>
                                            </span>
                                        )}

                                        {joinedDate && (
                                            <span className="hidden sm:inline-flex items-center gap-1 text-white/70">
                                                <CalendarBlank className="size-3.5 text-white/60" />
                                                <span>{joinedDate}</span>
                                            </span>
                                        )}
                                    </div>

                                    {forumRankNode && (
                                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                            {forumRankNode}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 shrink-0 self-stretch md:self-end justify-end flex-wrap relative z-20">
                        {isOwnProfile ? (
                            isEditing ? (
                                <>
                                    <button
                                        type="button"
                                        disabled={isSavingEdit}
                                        onClick={() => {
                                            if (onDiscardEdit) onDiscardEdit();
                                            else if (onToggleCustomizeMode) onToggleCustomizeMode();
                                        }}
                                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/55 hover:bg-black/75 disabled:opacity-50 text-white/90 text-xs font-semibold backdrop-blur-md transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                    >
                                        <X weight="bold" className="size-3.5" />
                                        <span>{t("profile.cancel", { defaultValue: "Hủy" })}</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isSaveDisabled}
                                        onClick={() => {
                                            if (isSaveDisabled) return;
                                            if (onSaveEdit) onSaveEdit();
                                            else if (onToggleCustomizeMode) onToggleCustomizeMode();
                                        }}
                                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                        title={
                                            displayNameErrorMessage ||
                                            emptyUsernameError ||
                                            bioError ||
                                            (usernameCheck.isTaken ? usernameCheck.message : t("profile.saveChanges", { defaultValue: "Lưu thay đổi" }))
                                        }
                                    >
                                        {usernameCheck.isChecking || isSavingEdit ? (
                                            <Spinner size={14} />
                                        ) : (
                                            <Check weight="bold" className="size-3.5" />
                                        )}
                                        <span>{t("profile.saveChanges", { defaultValue: "Lưu thay đổi" })}</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (onStartEditMode) onStartEditMode();
                                            else if (onToggleCustomizeMode) onToggleCustomizeMode();
                                        }}
                                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                    >
                                        <PencilSimple className="size-3.5" />
                                        <span>{t("profile.editProfile", { defaultValue: "Chỉnh sửa hồ sơ" })}</span>
                                    </button>
                                    <label
                                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/50 hover:bg-black/70 backdrop-blur-md text-white text-xs font-semibold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer select-none active:scale-95"
                                        title={t("profile.editCoverPhoto", { defaultValue: "Đổi ảnh bìa" })}
                                    >
                                        <Camera className="size-3.5 text-white/90" />
                                        <span className="hidden sm:inline">{t("profile.editCoverPhoto", { defaultValue: "Đổi ảnh bìa" })}</span>
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            className="hidden"
                                            onChange={(e) => {
                                                const f = e.target.files?.[0];
                                                if (f) onSelectCoverFile(f);
                                                e.target.value = "";
                                            }}
                                        />
                                    </label>
                                </>
                            )
                        ) : isBlocked ? (
                            <button
                                type="button"
                                disabled={isFriendActionLoading}
                                onClick={() =>
                                    handleProtectedAction(t("profile.unblock", { defaultValue: "bỏ chặn" }), onUnblock)
                                }
                                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent-500/25 text-accent-400 hover:bg-accent-500/35 disabled:opacity-50 text-xs font-bold backdrop-blur-md transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer"
                            >
                                {isFriendActionLoading ? <Spinner size={14} /> : <Ban className="size-3.5" />}
                                <span>{t("profile.unblock")}</span>
                            </button>
                        ) : identity.isBanned ? null : (
                            <div className="relative flex items-center gap-2" ref={friendMenuRef}>
                                <button
                                    type="button"
                                    onClick={() =>
                                        handleProtectedAction(t("profile.message", { defaultValue: "gửi tin nhắn" }), () => {
                                            onMessage?.();
                                        })
                                    }
                                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/50 hover:bg-black/70 text-white backdrop-blur-md text-xs font-semibold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                >
                                    <MessageSquare className="size-3.5 text-primary" />
                                    <span>{t("profile.message", { defaultValue: "Nhắn tin" })}</span>
                                </button>

                                {isFriendActionLoading ? (
                                    <button
                                        type="button"
                                        disabled
                                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-black/50 text-white/60 backdrop-blur-md text-xs font-semibold"
                                    >
                                        <Spinner size={14} />
                                        <span>{t("common.loading", { defaultValue: "Đang xử lý..." })}</span>
                                    </button>
                                ) : isFriend ? (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleProtectedAction(t("profile.friendsWidgetTitle", { defaultValue: "quản lý bạn bè" }), () => {
                                                setConfirmFriendAction(null);
                                                setShowFriendMenu((v) => !v);
                                            })
                                        }
                                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-success-500/25 text-success-400 hover:bg-success-500/35 backdrop-blur-md text-xs font-bold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                    >
                                        <UserCheck className="size-3.5" />
                                        <span>{t("profile.friendAdded", { defaultValue: "Bạn bè" })}</span>
                                        <ChevronDown weight="bold" className={`size-3 transition-transform ${showFriendMenu ? "rotate-180" : ""}`} />
                                    </button>
                                ) : isPendingIncoming ? (
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleProtectedAction(t("profile.accept", { defaultValue: "chấp nhận kết bạn" }), () =>
                                                    onAcceptRequest?.()
                                                )
                                            }
                                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-success-500 hover:bg-success-400 text-white text-xs font-bold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                        >
                                            <UserCheck className="size-3.5" />
                                            <span>{t("profile.accept", { defaultValue: "Chấp nhận" })}</span>
                                        </button>
                                        {onDeclineRequest && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleProtectedAction(t("profile.decline", { defaultValue: "từ chối kết bạn" }), () =>
                                                        onDeclineRequest()
                                                    )
                                                }
                                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/50 hover:bg-black/70 text-white/90 backdrop-blur-md text-xs font-semibold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                            >
                                                <X weight="bold" className="size-3.5" />
                                                <span>{t("profile.decline", { defaultValue: "Từ chối" })}</span>
                                            </button>
                                        )}
                                    </div>
                                ) : isPendingOutgoing ? (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleProtectedAction(t("profile.cancelFriendRequest", { defaultValue: "hủy lời mời" }), () =>
                                                onCancelRequest?.()
                                            )
                                        }
                                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gold-500/25 hover:bg-gold-500/35 text-gold-400 backdrop-blur-md text-xs font-bold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                        title={t("profile.cancelFriendRequest", { defaultValue: "Nhấn để hủy lời mời" })}
                                    >
                                        <Clock className="size-3.5" />
                                        <span>{t("profile.friendRequestSent", { defaultValue: "Đã gửi lời mời" })}</span>
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleProtectedAction(t("profile.addFriend", { defaultValue: "kết bạn" }), onAddFriend)
                                        }
                                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                                    >
                                        <UserPlus className="size-3.5" />
                                        <span>{t("profile.addFriend", { defaultValue: "Kết bạn" })}</span>
                                    </button>
                                )}

                                {showFriendMenu && (
                                    <div className="absolute right-0 bottom-full mb-1.5 w-48 bg-surface ring-1 ring-border-subtle rounded-xl p-1.5 shadow-2xl z-50 flex flex-col gap-0.5 animate-fade-in">
                                        {isFriend && (
                                            confirmFriendAction === "unfriend" ? (
                                                <div className="flex items-center gap-1 px-2 py-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            onUnfriend();
                                                            setConfirmFriendAction(null);
                                                            setShowFriendMenu(false);
                                                        }}
                                                        className="flex-1 px-2 py-1 rounded-lg bg-accent-500 text-white text-[11px] font-bold hover:opacity-90 cursor-pointer"
                                                    >
                                                        {t("common.confirm", { defaultValue: "Xác nhận" })}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmFriendAction(null)}
                                                        className="px-2 py-1 rounded-lg bg-surface-inner text-text-muted text-[11px] font-semibold hover:text-text cursor-pointer"
                                                    >
                                                        {t("common.cancel", { defaultValue: "Hủy" })}
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmFriendAction("unfriend")}
                                                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-text hover:bg-surface-hover transition-colors text-left cursor-pointer"
                                                >
                                                    <UserX className="size-3.5 text-gold-400" />
                                                    <span>{t("profile.unfriend", { defaultValue: "Hủy kết bạn" })}</span>
                                                </button>
                                            )
                                        )}
                                        {confirmFriendAction === "block" ? (
                                            <div className="flex items-center gap-1 px-2 py-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onBlock();
                                                        setConfirmFriendAction(null);
                                                        setShowFriendMenu(false);
                                                    }}
                                                    className="flex-1 px-2 py-1 rounded-lg bg-accent-500 text-white text-[11px] font-bold hover:opacity-90 cursor-pointer"
                                                >
                                                    {t("profile.blockConfirmBtn", { defaultValue: "Chặn ngay" })}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmFriendAction(null)}
                                                    className="px-2 py-1 rounded-lg bg-surface-inner text-text-muted text-[11px] font-semibold hover:text-text cursor-pointer"
                                                >
                                                    {t("common.cancel", { defaultValue: "Hủy" })}
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setConfirmFriendAction("block")}
                                                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-accent-400 hover:bg-accent-500/12 transition-colors text-left cursor-pointer"
                                            >
                                                <Ban className="size-3.5" />
                                                <span>{t("profile.blockUser", { defaultValue: "Chặn người dùng" })}</span>
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                        {onOpenShareModal && !isEditing && !identity.isBanned && (
                            <button
                                type="button"
                                onClick={onOpenShareModal}
                                title={t("profile.shareProfile", { defaultValue: "Share Profile" })}
                                aria-label={t("profile.shareProfile", { defaultValue: "Share Profile" })}
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/50 hover:bg-black/70 backdrop-blur-md text-white text-xs font-semibold transition-[background-color,color,border-color,box-shadow,transform] cursor-pointer active:scale-95"
                            >
                                <ShareNetwork className="size-3.5 text-white/90" />
                                <span className="hidden sm:inline">
                                    {t("profile.share.button", { defaultValue: "Share" })}
                                </span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Banned / Archived Status Banner */}
            {identity.isBanned && (
                <div className="w-full bg-accent-500/12 px-4 sm:px-6 py-2.5 flex items-center gap-2.5 text-xs text-accent-400">
                    <Ban className="size-4 shrink-0" />
                    <div className="min-w-0 flex-1">
                        <span className="font-bold">{t("profile.bannedAccountTitle", { defaultValue: "Tài khoản này đã bị khóa: " })}</span>
                        <span className="text-text-muted">
                            {identity.banReason || t("profile.defaultBanReason", { defaultValue: "Vi phạm điều khoản dịch vụ và chính sách an toàn của cộng đồng." })}
                        </span>
                    </div>
                </div>
            )}
            {identity.archived && !identity.isBanned && (
                <div className="w-full bg-gold-500/12 px-4 sm:px-6 py-2.5 flex items-center gap-2.5 text-xs text-gold-400">
                    <Clock className="size-4 shrink-0" />
                    <div className="min-w-0 flex-1">
                        <span className="font-bold">{t("profile.archivedProfileTitle", { defaultValue: "Hồ sơ đã lưu trữ: " })}</span>
                        <span className="text-text-muted">
                            {t("profile.archivedProfileDesc", { defaultValue: "Tài khoản này đang ở trạng thái lưu trữ." })}
                        </span>
                    </div>
                </div>
            )}
        </section>
    );
};
