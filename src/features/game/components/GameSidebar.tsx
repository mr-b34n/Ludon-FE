import React, { useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { SectionHeader, Spinner } from "@/shared/components/ui";
import { ArrowSquareOut as faExternalLinkAlt, Check as faCheck, Calendar as faCalendarAlt, Code as faCode, GameController as faGamepad, Users as faUsers } from "@phosphor-icons/react";
import { WindowsBrandIcon as faWindows, AppleBrandIcon as faApple, LinuxBrandIcon as faLinux, PlaystationBrandIcon as faPlaystation, XboxBrandIcon as faXbox } from "@/shared/components/ui/BrandIcons";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { type GameData } from "../types";
import { type CommunityData } from "@/features/community/types";
import { formatCompactNumber } from "@/features/community/constants";

interface GameSidebarProps {
    game: GameData;
    community?: CommunityData | null;
    isCommunityJoined: boolean;
    isTogglingCommunity?: boolean;
    onCommunityAction: () => void;
    onOpenCommunity?: () => void;
}

const getPlatformIcon = (platform: string) => {
    const p = platform.toLowerCase();
    if (p.includes("win") || p.includes("pc")) {
        return { icon: faWindows, title: "Windows", colorClass: "text-[#00adef]" };
    }
    if (p.includes("mac") || p.includes("apple") || p.includes("osx")) {
        return { icon: faApple, title: "macOS", colorClass: "text-zinc-200" };
    }
    if (p.includes("linux")) {
        return { icon: faLinux, title: "Linux", colorClass: "text-[#fcc624]" };
    }
    if (p.includes("ps") || p.includes("playstation")) {
        return { icon: faPlaystation, title: "PlayStation", colorClass: "text-[#0070d1]" };
    }
    if (p.includes("xbox")) {
        return { icon: faXbox, title: "Xbox", colorClass: "text-[#107c10]" };
    }
    return null;
};

export const GameSidebar: React.FC<GameSidebarProps> = ({
    game,
    community,
    isCommunityJoined,
    isTogglingCommunity = false,
    onCommunityAction,
    onOpenCommunity,
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);

    const isFree = game.isFree;
    const categoriesList = game.categories || [];
    const communityLogo = community?.logo || community?.avatarUrl || game.logoUrl;
    const memberCount = community?.members ?? community?.membersCount ?? 0;

    const handleOpenHub = () => {
        if (onOpenCommunity) {
            onOpenCommunity();
            return;
        }
        if (community) {
            navigate({ to: "/community/$communityId", params: { communityId: String(community.id) } });
        }
    };

    return (
        <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-6 text-sm">
            {/* 1. LUDON COMMUNITY WIDGET CARD */}
            {community && (
                <div className="p-4 rounded-md bg-surface/40 border border-border/20 flex flex-col gap-3">
                    <SectionHeader title={t("game.gameCommunity")} />

                    <div className="flex items-center gap-3">
                        {communityLogo && failedLogoUrl !== communityLogo ? (
                            <img
                                src={communityLogo}
                                alt={community.name}
                                onError={() => setFailedLogoUrl(communityLogo)}
                                className="w-10 h-10 rounded-md object-cover bg-surface ring-1 ring-border/20 shrink-0"
                            />
                        ) : (
                            <div className="w-10 h-10 rounded-md bg-surface ring-1 ring-border/20 shrink-0 flex items-center justify-center text-text-muted">
                                <FontAwesomeIcon icon={faUsers} className="text-sm" />
                            </div>
                        )}
                        <div className="flex flex-col min-w-0">
                            <button
                                type="button"
                                onClick={handleOpenHub}
                                className="font-bold text-text hover:text-primary transition-colors truncate cursor-pointer text-sm text-left"
                                title={community.name}
                            >
                                {community.name}
                            </button>
                            {memberCount > 0 && (
                                <span className="text-xs text-text-muted mt-0.5">
                                    {t("game.membersCount", { count: formatCompactNumber(memberCount) })}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="button"
                            disabled={isTogglingCommunity}
                            aria-pressed={isCommunityJoined}
                            onClick={onCommunityAction}
                            title={isCommunityJoined ? t("game.leaveCommunityHint") : undefined}
                            className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
                                isCommunityJoined
                                    ? "bg-surface-hover text-emerald-400 border border-emerald-500/25 hover:border-rose-500/35 hover:text-rose-400"
                                    : "bg-primary text-white hover:bg-primary-hover shadow-primary/10"
                            }`}
                        >
                            {isTogglingCommunity ? (
                                <Spinner size="xs" />
                            ) : (
                                isCommunityJoined && <FontAwesomeIcon icon={faCheck} className="text-xs" />
                            )}
                            <span>
                                {isCommunityJoined
                                    ? t("game.joined")
                                    : t("game.joinCommunity")}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={handleOpenHub}
                            aria-label={t("game.openHub")}
                            className="px-2.5 py-1.5 rounded-md text-xs font-medium text-text-muted hover:text-text bg-surface hover:bg-surface-hover border border-border/30 transition-all cursor-pointer active:scale-95"
                            title={t("game.openHub")}
                        >
                            <FontAwesomeIcon icon={faExternalLinkAlt} />
                        </button>
                    </div>
                </div>
            )}

            {/* 2. GAME DETAILS CARD (Simplified title, restrained radius & border, achievements/appid/distribution removed) */}
            <div className="p-4 rounded-md bg-surface/35 border border-border/20 flex flex-col gap-3">
                <SectionHeader title={t("game.gameDetailsTitle")} />

                <div className="flex flex-col divide-y divide-border/15 text-xs">
                    {/* Developer */}
                    {game.developer && (
                        <div className="py-2 flex justify-between items-baseline gap-3 first:pt-0">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <FontAwesomeIcon icon={faCode} className="text-[11px] text-text-muted/60" />
                                <span>{t("game.developer")}</span>
                            </span>
                            <span className="text-text font-medium text-right break-words">{game.developer}</span>
                        </div>
                    )}

                    {/* Publisher */}
                    {game.publisher && (
                        <div className="py-2 flex justify-between items-baseline gap-3">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <FontAwesomeIcon icon={faGamepad} className="text-[11px] text-text-muted/60" />
                                <span>{t("game.publisher")}</span>
                            </span>
                            <span className="text-text font-medium text-right break-words">{game.publisher}</span>
                        </div>
                    )}

                    {/* Release Date */}
                    {game.releaseDate && (
                        <div className="py-2 flex justify-between items-baseline gap-3">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <FontAwesomeIcon icon={faCalendarAlt} className="text-[11px] text-text-muted/60" />
                                <span>{t("game.releaseDate")}</span>
                            </span>
                            <div className="flex items-center gap-1.5 text-right">
                                <span className="text-text font-medium">{game.releaseDate}</span>
                                {game.releaseDateComingSoon && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-500/15 text-blue-400">
                                        {t("game.soonBadge")}
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Price */}
                    <div className="py-2 flex justify-between items-baseline gap-3">
                        <span className="text-text-muted">{t("game.price")}</span>
                        <span className="text-text font-medium text-right">
                            {isFree === undefined ? "—" : isFree ? t("game.freeToPlay") : t("game.paidFull")}
                        </span>
                    </div>

                    {/* Supported Platforms */}
                    {game.platforms && game.platforms.length > 0 && (
                        <div className="py-2 flex justify-between items-center gap-3 last:pb-0">
                            <span className="text-text-muted">{t("game.platforms")}</span>
                            <div className="flex items-center gap-2">
                                {game.platforms.map((platform, idx) => {
                                    const info = getPlatformIcon(platform);
                                    return info ? (
                                        <span
                                            key={`${platform}-${idx}`}
                                            title={info.title}
                                            className={`text-sm cursor-default ${info.colorClass}`}
                                        >
                                            <FontAwesomeIcon icon={info.icon} />
                                        </span>
                                    ) : (
                                        <span
                                            key={`${platform}-${idx}`}
                                            className="text-xs text-text font-medium"
                                        >
                                            {platform}
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 3. FEATURES CARD (Simplified title, restrained radius & border, icon removed) */}
            {categoriesList.length > 0 && (
                <div className="p-4 rounded-md bg-surface/35 border border-border/20 flex flex-col gap-3">
                    <SectionHeader title={t("game.featuresShort")} />

                    <div className="flex flex-wrap gap-1.5">
                        {categoriesList.map((cat, idx) => (
                            <span
                                key={`${cat.id}-${idx}`}
                                className="px-2.5 py-1 rounded text-xs font-medium bg-surface/60 text-text-muted border border-border/20 cursor-default"
                            >
                                {cat.description}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </aside>
    );
};
