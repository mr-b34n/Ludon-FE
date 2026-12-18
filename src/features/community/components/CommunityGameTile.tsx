import React, { useState, useMemo } from "react";
import { Lock, GameController as Gamepad2, ArrowRight, Plus } from "@phosphor-icons/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { CommunityData } from "../types";
import { formatCompactNumber } from "../constants";
import { useCommunitiesStore } from "../store/useCommunitiesStore";
import { useAuthStore } from "@/features/auth";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { formatCommunityTags, getRestrictedPrivacyType, isCommunityJoinedMatch } from "../utils/communityHelpers";

interface CommunityGameTileProps {
    community: CommunityData;
}

export const CommunityGameTile: React.FC<CommunityGameTileProps> = ({ community }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const toggleJoin = useCommunitiesStore((state) => state.toggleJoin);
    const joinedCommunityIds = useCommunitiesStore((state) => state.joinedCommunityIds);
    const user = useAuthStore((state) => state.user);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const isJoined = isCommunityJoinedMatch(community, joinedCommunityIds);

    const artworkUrl = community.backdrop || community.bannerUrl || community.logo || community.avatarUrl;
    const [imageError, setImageError] = useState(false);
    const [isJoining, setIsJoining] = useState(false);

    const rawGame = community.gameName || (typeof community.game === "object" ? community.game?.name : undefined);
    const hasDistinctGameContext = Boolean(
        rawGame && !community.name.toLowerCase().includes(rawGame.toLowerCase())
    );

    const tagsList = useMemo(
        () => formatCommunityTags(community.tags, community.category),
        [community.tags, community.category]
    );

    const communityParams = { communityId: String(community.id || community.slug) };

    const handleCardClick = () => {
        navigate({
            to: "/community/$communityId",
            params: communityParams,
        });
    };

    const handleActionClick = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (isJoined) {
            handleCardClick();
            return;
        }
        if (isJoining) return;
        if (!user) {
            navigate({ to: "/auth" });
            return;
        }
        if (!requireVerifiedEmail(t("community.verifyEmailJoin"))) return;
        setIsJoining(true);
        try {
            const ok = await toggleJoin(community.id);
            if (ok) {
                await queryClient.invalidateQueries({ queryKey: ["communities"] });
            } else {
                toast.error(t("community.joinError", { defaultValue: "Không thể tham gia cộng đồng lúc này. Vui lòng thử lại." }));
            }
        } finally {
            setIsJoining(false);
        }
    };

    const memberCount = community.members || community.membersCount || 0;
    const onlineCount = community.onlineNow || community.onlineCount || 0;
    const restrictedPrivacy = getRestrictedPrivacyType(community.privacy);
    const privacyLabel =
        restrictedPrivacy === "private"
            ? t("hub.privateBadge", { defaultValue: "Riêng tư" })
            : restrictedPrivacy === "invite_only"
              ? t("hub.inviteOnlyBadge", { defaultValue: "Chỉ theo lời mời" })
              : null;

    return (
        <div className="relative w-full flex flex-col rounded-2xl bg-surface p-2.5 sm:p-3 select-none">
            {/* 1. Artwork Layer (16:9 Aspect Ratio, clickable to open community) */}
            <Link
                to="/community/$communityId"
                params={communityParams}
                className="relative block w-full aspect-[16/9] overflow-hidden rounded-xl bg-surface-inner cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
            >
                {artworkUrl && !imageError ? (
                    <img
                        src={artworkUrl}
                        alt={community.name}
                        width={460}
                        height={259}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImageError(true)}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-4 text-center bg-gradient-to-br from-sky-100/90 via-slate-50 to-slate-100 dark:from-sky-950/80 dark:via-slate-900 dark:to-slate-950 select-none">
                        <Gamepad2 className="w-6 h-6 text-slate-400 dark:text-white/35 shrink-0" aria-hidden="true" />
                        <span className="text-xs font-semibold text-slate-700 dark:text-white/80 line-clamp-2">
                            {community.name}
                        </span>
                    </div>
                )}

                {/* Subtle dark gradient fading artwork into card body */}
                <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />

                {/* Privacy Pill (Top Left) */}
                {privacyLabel && (
                    <div className="absolute top-2 left-2 z-10 flex items-center">
                        <span className="font-sans text-[10px] font-semibold text-white bg-black/65 backdrop-blur-md px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                            <Lock className="w-2.5 h-2.5" />
                            <span>{privacyLabel}</span>
                        </span>
                    </div>
                )}

                {/* Badges Overlay (Top Right): Vibrant solid pills */}
                {community.isLocked && (
                    <div className="absolute top-2 right-2 z-10 flex items-center gap-1.5">
                        <span className="font-sans text-[10px] font-bold text-white bg-rose-600 px-2 py-0.5 rounded-md flex items-center gap-1 shadow-sm">
                            <Lock className="w-2.5 h-2.5" />
                            <span>{t("community.lockedBadge")}</span>
                        </span>
                    </div>
                )}
            </Link>

            {/* 2. Content Body - High-contrast typography & vibrant tags */}
            <div className="pt-2.5 px-0.5 flex flex-col justify-between flex-1 gap-2">
                <div className="flex flex-col min-w-0">
                    {hasDistinctGameContext && (
                        <span className="text-xs font-medium text-text-faint truncate pb-0.5">
                            {rawGame}
                        </span>
                    )}

                    <Link
                        to="/community/$communityId"
                        params={communityParams}
                        className="block w-fit max-w-full rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        <h3
                            className="text-sm sm:text-base font-semibold text-text line-clamp-1 leading-snug"
                            title={community.name}
                        >
                            {community.name}
                        </h3>
                    </Link>

                    {/* Vibrant accent hashtags */}
                    {tagsList.length > 0 ? (
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 min-h-[1.25rem] pt-1">
                            {tagsList.slice(0, 4).map((tag, idx) => (
                                <span
                                    key={`${tag}-${idx}`}
                                    className="text-xs text-primary dark:text-sky-400 hover:text-primary-hover dark:hover:text-sky-300 font-medium transition-colors"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    ) : (
                        <div className="min-h-[1.25rem]" />
                    )}
                </div>

                {/* 3. Community Metadata & Action Layer */}
                <div className="pt-2 mt-auto flex items-center justify-between gap-2 text-xs">
                    {/* Members & Online Count */}
                    <div className="flex items-center gap-1.5 min-w-0 text-xs text-text-muted tabular-nums">
                        <span className="truncate">
                            {formatCompactNumber(memberCount)} {t("community.membersCount")}
                        </span>
                        {onlineCount > 0 && (
                            <>
                                <span className="text-text-faint/60" aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" aria-hidden="true" />
                                    <span>
                                        {formatCompactNumber(onlineCount)} {t("community.onlineCount")}
                                    </span>
                                </span>
                            </>
                        )}
                    </div>

                    {/* Action Button: Blue primary for Join, subtle emerald green for Joined */}
                    <div className="shrink-0">
                        {isJoined ? (
                            <button
                                type="button"
                                onClick={handleActionClick}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/25 rounded-full cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                                title={t("community.joinedBadge")}
                            >
                                <span>{t("community.accessButton")}</span>
                                <ArrowRight weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled={isJoining}
                                onClick={handleActionClick}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-60 rounded-full cursor-pointer shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <Plus weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t("community.join")}</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
