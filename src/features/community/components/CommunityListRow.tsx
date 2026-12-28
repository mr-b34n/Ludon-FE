import React, { useState, useMemo } from "react";
import { Lock, ArrowRight, Plus, GameController as Gamepad2 } from "@phosphor-icons/react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { CommunityData } from "../types";
import { formatCompactNumber } from "../constants";
import { useCommunitiesStore } from "../store/useCommunitiesStore";
import { useAuthStore } from "@/features/auth";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { formatCommunityTags, getRestrictedPrivacyType, isCommunityJoinedMatch } from "../utils/communityHelpers";

interface CommunityListRowProps {
    community: CommunityData;
}

export const CommunityListRow: React.FC<CommunityListRowProps> = ({ community }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const toggleJoin = useCommunitiesStore((state) => state.toggleJoin);
    const joinedCommunityIds = useCommunitiesStore((state) => state.joinedCommunityIds);
    const user = useAuthStore((state) => state.user);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const isJoined = isCommunityJoinedMatch(community, joinedCommunityIds);

    const logoUrl = community.logo || community.avatarUrl || community.backdrop || community.bannerUrl;
    const [logoError, setLogoError] = useState(false);
    const [isJoining, setIsJoining] = useState(false);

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
        <div className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-inner/60 select-none">
            {/* Left: Thumbnail + Details */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
                {/* Thumbnail (clickable to open community) */}
                <Link
                    to="/community/$communityId"
                    params={communityParams}
                    className="relative shrink-0 w-12 h-12 rounded-xl overflow-hidden bg-surface-inner flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    {logoUrl && !logoError ? (
                        <img
                            src={logoUrl}
                            alt={community.name}
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                            onError={() => setLogoError(true)}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <Gamepad2 className="w-5 h-5 text-text-faint/50" />
                    )}
                </Link>

                {/* Info Column */}
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <Link
                            to="/community/$communityId"
                            params={communityParams}
                            className="min-w-0 max-w-full rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <h3 className="text-sm font-semibold text-text truncate">
                                {community.name}
                            </h3>
                        </Link>

                        {privacyLabel && (
                            <span className="font-sans text-[10px] font-semibold text-text-muted bg-surface px-2 py-0.5 rounded-full flex items-center gap-1">
                                <Lock className="w-2.5 h-2.5" />
                                <span>{privacyLabel}</span>
                            </span>
                        )}

                        {community.isLocked && (
                            <span className="font-sans text-[10px] font-bold text-white bg-rose-600 px-2 py-0.5 rounded-md flex items-center gap-0.5 shadow-sm">
                                <Lock className="w-2.5 h-2.5" />
                                {t("community.lockedBadge")}
                            </span>
                        )}
                    </div>

                    {/* Vibrant accent hashtags */}
                    {tagsList.length > 0 && (
                        <div className="hidden sm:flex items-center gap-2 flex-wrap pt-0.5">
                            {tagsList.slice(0, 4).map((tag, idx) => (
                                <span
                                    key={`${tag}-${idx}`}
                                    className="text-xs text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300 font-medium transition-colors"
                                >
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Right: Stats & Action */}
            <div className="flex items-center gap-3 shrink-0">
                <div className="hidden md:flex flex-col items-end text-xs leading-tight">
                    <span className="text-text font-medium">
                        {formatCompactNumber(memberCount)} <span className="text-text-faint text-[11px]">{t("community.membersCount")}</span>
                    </span>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 mt-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                        <span>{formatCompactNumber(onlineCount)} {t("community.onlineCount")}</span>
                    </span>
                </div>

                <div className="shrink-0">
                    {isJoined ? (
                        <button
                            type="button"
                            onClick={handleActionClick}
                            title={t("community.joinedBadge")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/25 rounded-full cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                        >
                            <span>{t("community.accessButton")}</span>
                            <ArrowRight weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            disabled={isJoining}
                            onClick={handleActionClick}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-60 rounded-full cursor-pointer shadow-sm transition-colors"
                        >
                            <Plus weight="bold" className="w-3.5 h-3.5" />
                            <span>{t("community.join")}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
