import React, { Suspense, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Spinner } from "@/shared/components/ui";
import { ArrowSquareOut as faExternalLinkAlt, Bell as faBell, BellRinging as faBellRinging, ThumbsUp as faThumbsUp, Clock as faClock, Users as faUsers } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { type CommunityData } from "@/features/community/types";
import { formatCompactNumber } from "@/features/community/constants";
import { type GameData } from "../types";
import { getMetascoreDisplayMeta } from "../utils/gameHubHelpers";
import {
    ExtensionSlot,
    ExtensionSlotErrorBoundary,
    resolveExtensionTitleTypography,
    type GameExtensionThemeMode,
    type GamePageExtension,
} from "../extensions";

interface GameHeroProps {
    game: GameData;
    isFollowing: boolean;
    onToggleFollow: () => void;
    community?: CommunityData | null;
    isCommunityJoined?: boolean;
    isTogglingCommunity?: boolean;
    onCommunityAction?: () => void;
    onOpenCommunity?: () => void;
    extension?: GamePageExtension | null;
    theme?: GameExtensionThemeMode;
}

export const GameHero: React.FC<GameHeroProps> = ({
    game,
    isFollowing,
    onToggleFollow,
    community = null,
    isCommunityJoined = false,
    isTogglingCommunity = false,
    onCommunityAction,
    onOpenCommunity,
    extension = null,
    theme = "dark",
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [failedHeroUrl, setFailedHeroUrl] = useState<string | null>(null);
    const [failedHeaderUrl, setFailedHeaderUrl] = useState<string | null>(null);
    const [failedCommunityLogoUrl, setFailedCommunityLogoUrl] = useState<string | null>(null);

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

    const heroArtwork =
        game.background ||
        game.backgroundRaw ||
        game.backgroundImage ||
        game.headerImage ||
        game.bannerUrl;

    const headerArtwork =
        game.headerImage ||
        game.capsuleImage ||
        game.capsuleUrl;

    const isFree = game.isFree;

    const genresList =
        (game.genres && game.genres.length > 0)
            ? game.genres
            : (game.genre && game.genre.length > 0)
            ? game.genre
            : [];

    const hasEvaluation =
        typeof game.metacriticScore === "number" ||
        typeof game.recommendationsCount === "number";

    const scoreMeta = typeof game.metacriticScore === "number"
        ? (() => {
            const meta = getMetascoreDisplayMeta(game.metacriticScore);
            return { textColor: meta.textColor, label: t(meta.labelKey) };
        })()
        : null;
    const titleTypography = resolveExtensionTitleTypography(extension);
    const hasAmbientGlow = Boolean(extension?.themes[theme]?.heroAmbientGlow);
    const hasHeroWidget = Boolean(extension?.slots?.HeroWidget);

    const defaultHeroContent = (
        <section className="relative w-full overflow-hidden bg-background">
            {/* 1. Cinematic Ambient Artwork Background */}
            {heroArtwork && failedHeroUrl !== heroArtwork && (
                <div className="absolute inset-0 h-[480px] sm:h-[520px] lg:h-[560px] w-full overflow-hidden pointer-events-none select-none">
                    <img
                        src={heroArtwork}
                        alt=""
                        width={1280}
                        height={720}
                        decoding="async"
                        onError={() => setFailedHeroUrl(heroArtwork)}
                        className="w-full h-full object-cover object-top opacity-55 sm:opacity-70 scale-[1.03] transition-transform duration-1000"
                    />
                    {/* Natural directional gradients & vignette into page background */}
                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/15" />
                    <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/55 to-transparent" />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_60%_30%,transparent_25%,rgba(238,243,250,0.4)_100%)] dark:bg-[radial-gradient(ellipse_at_60%_30%,transparent_20%,rgba(0,0,0,0.45)_100%)]" />
                </div>
            )}

            {/* Optional Scoped Extension Ambient Glow & Atmosphere Slot */}
            {(hasAmbientGlow || extension?.slots?.HeroAtmosphere) && (
                <div
                    aria-hidden="true"
                    className="absolute inset-0 h-[480px] sm:h-[520px] lg:h-[560px] w-full overflow-hidden pointer-events-none select-none"
                >
                    {hasAmbientGlow && (
                        <div
                            className="absolute inset-0"
                            style={{ background: "var(--game-hero-ambient-glow)" }}
                        />
                    )}
                    <ExtensionSlot
                        slot={extension?.slots?.HeroAtmosphere}
                        slotName="HeroAtmosphere"
                        extensionId={extension?.id}
                        game={game}
                        theme={theme}
                    />
                </div>
            )}

            {/* 2. Hero Content Container */}
            <div className="relative z-10 max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 md:pt-16 pb-8 sm:pb-12 min-h-[340px] md:min-h-[400px] flex items-end">
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between w-full gap-8">
                    {/* Left Column: Header Image, Title, Tags, Actions */}
                    <div className="flex flex-col gap-5 max-w-2xl min-w-0">
                        {/* Header Image & Bell Toggle */}
                        <div className="flex items-start gap-2.5 self-start">
                            {headerArtwork && failedHeaderUrl !== headerArtwork && (
                                <div className="w-[220px] sm:w-[260px] md:w-[288px] aspect-[460/215] rounded-md overflow-hidden bg-surface ring-1 ring-white/15 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.75)] shrink-0">
                                    <img
                                        src={headerArtwork}
                                        alt={game.name}
                                        width={460}
                                        height={215}
                                        decoding="async"
                                        onError={() => setFailedHeaderUrl(headerArtwork)}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            )}
                            <button
                                type="button"
                                aria-pressed={isFollowing}
                                aria-label={isFollowing ? t("game.notificationsOn") : t("game.receiveNotifications")}
                                title={isFollowing ? t("game.notificationsOnHint") : t("game.receiveNotificationsHint")}
                                onClick={onToggleFollow}
                                className={`p-1.5 rounded-lg inline-flex items-center justify-center transition-colors duration-200 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 shrink-0 ${
                                    isFollowing
                                        ? "text-primary hover:text-primary-hover"
                                        : "text-text-muted hover:text-text"
                                }`}
                            >
                                <FontAwesomeIcon
                                    icon={isFollowing ? faBellRinging : faBell}
                                    weight="fill"
                                    className="text-lg drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]"
                                />
                            </button>
                        </div>

                        {/* Game Title & Category Badges */}
                        <div className="flex flex-col gap-3.5 min-w-0">
                            <h1
                                style={titleTypography.style}
                                className={[
                                    "text-3xl sm:text-4xl md:text-5xl font-black text-text tracking-tight leading-[1.15] break-words drop-shadow-[0_2px_12px_rgba(0,0,0,0.7)]",
                                    titleTypography.className,
                                ].filter(Boolean).join(" ")}
                            >
                                {game.name}
                            </h1>

                            <ExtensionSlot
                                slot={extension?.slots?.HeroTitleOrnament}
                                slotName="HeroTitleOrnament"
                                extensionId={extension?.id}
                                game={game}
                                theme={theme}
                            />

                            {/* Tag Badges: Category & Status */}
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                {/* Free badge only when free */}
                                {isFree === true && (
                                    <span className="px-2.5 py-1 rounded font-semibold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 backdrop-blur-md cursor-default select-none">
                                        {t("game.freeBadge")}
                                    </span>
                                )}

                                {/* Type if not standard game */}
                                {game.type && game.type.toLowerCase() !== "game" && (
                                    <span className="px-3 py-1 rounded font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 backdrop-blur-md">
                                        {game.type}
                                    </span>
                                )}

                                {/* Release Status */}
                                {game.releaseDateComingSoon && (
                                    <span className="px-3 py-1 rounded font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/30 backdrop-blur-md flex items-center gap-1.5 animate-pulse">
                                        <FontAwesomeIcon icon={faClock} className="text-[10px]" />
                                        <span>{t("game.comingSoon")}</span>
                                    </span>
                                )}

                                {/* Genres / Categories */}
                                {genresList.map((genreItem) => (
                                    <span
                                        key={genreItem}
                                        data-game-genre-badge="true"
                                        className="px-3 py-1 rounded font-medium bg-surface/80 text-text-muted border border-border/40 backdrop-blur-md cursor-default select-none"
                                    >
                                        {genreItem}
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Extension Hero Widget + Rating / Metacritic + Game Community Card */}
                    {(hasHeroWidget || hasEvaluation || community) && (
                        <div className="shrink-0 mb-1 self-start lg:self-end flex flex-col gap-3 w-full sm:w-[304px] lg:w-80">
                            <ExtensionSlot
                                slot={extension?.slots?.HeroWidget}
                                slotName="HeroWidget"
                                extensionId={extension?.id}
                                game={game}
                                theme={theme}
                            />

                            {hasEvaluation && (
                                <div
                                    data-game-hero-card="true"
                                    className="p-3.5 rounded-lg bg-surface/80 backdrop-blur-md border border-border/25 flex flex-col gap-2.5"
                                >
                                    {typeof game.metacriticScore === "number" && scoreMeta ? (
                                        <>
                                            <div className="flex items-center gap-3.5">
                                                <div className="flex items-baseline gap-1 shrink-0">
                                                    <span className={`text-4xl sm:text-5xl font-black tracking-tight leading-none ${scoreMeta.textColor}`}>
                                                        {game.metacriticScore}
                                                    </span>
                                                    <span className="text-xs font-semibold text-text-muted">
                                                        /100
                                                    </span>
                                                </div>

                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-[10.5px] font-bold text-text-muted uppercase tracking-wider">
                                                        {t("game.metascore")}
                                                    </span>
                                                    <span className="text-sm font-bold text-text leading-tight mt-0.5">
                                                        {scoreMeta.label}
                                                    </span>
                                                </div>
                                            </div>

                                            {typeof game.recommendationsCount === "number" && (
                                                <div className="pt-2.5 border-t border-border/30 flex items-center justify-between gap-2 text-[11px]">
                                                    <span className="inline-flex items-center gap-1.5 font-semibold text-text-muted shrink-0">
                                                        <FontAwesomeIcon icon={faThumbsUp} className="text-primary/80 text-xs" />
                                                        <span>{t("game.steamReviewsShort")}</span>
                                                    </span>
                                                    <span className="text-text/90 font-medium text-right truncate">
                                                        {t("game.recommendationsCount", { count: game.recommendationsCount.toLocaleString() })}
                                                    </span>
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        typeof game.recommendationsCount === "number" && (
                                            <div className="flex items-center gap-3.5">
                                                <div className="text-primary text-3xl font-bold shrink-0">
                                                    <FontAwesomeIcon icon={faThumbsUp} />
                                                </div>
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-[10.5px] font-bold text-text-muted uppercase tracking-wider">
                                                        {t("game.steamReviewsShort")}
                                                    </span>
                                                    <span className="text-sm font-bold text-text leading-tight mt-0.5">
                                                        {t("game.recommendationsCount", { count: game.recommendationsCount.toLocaleString() })}
                                                    </span>
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>
                            )}

                            {community && (
                                <div
                                    data-game-hero-card="true"
                                    className="p-3.5 rounded-lg bg-surface/80 backdrop-blur-md border border-border/25 flex flex-col gap-3"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        {communityLogo && failedCommunityLogoUrl !== communityLogo ? (
                                            <img
                                                src={communityLogo}
                                                alt={community.name}
                                                width={36}
                                                height={36}
                                                loading="lazy"
                                                decoding="async"
                                                onError={() => setFailedCommunityLogoUrl(communityLogo)}
                                                className="w-9 h-9 rounded-md object-cover bg-surface ring-1 ring-border/20 shrink-0"
                                            />
                                        ) : (
                                            <div className="w-9 h-9 rounded-md bg-surface ring-1 ring-border/20 shrink-0 flex items-center justify-center text-text-muted">
                                                <FontAwesomeIcon icon={faUsers} className="text-sm" />
                                            </div>
                                        )}
                                        <div className="flex flex-col min-w-0 flex-1">
                                            <button
                                                type="button"
                                                onClick={handleOpenHub}
                                                className="font-bold text-text hover:text-primary transition-colors truncate cursor-pointer text-sm text-left"
                                                title={community.name}
                                            >
                                                {community.name}
                                            </button>
                                            {memberCount > 0 && (
                                                <span className="text-xs text-text-muted">
                                                    {t("game.membersCount", { count: formatCompactNumber(memberCount) })}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {isCommunityJoined ? (
                                        <button
                                            type="button"
                                            onClick={handleOpenHub}
                                            className="w-full py-2 px-3 rounded-md text-xs font-semibold bg-surface-hover/85 text-text hover:bg-primary/15 hover:text-primary transition-colors duration-200 cursor-pointer inline-flex items-center justify-center gap-1.5 active:scale-95"
                                        >
                                            <span>{t("game.openHub")}</span>
                                            <FontAwesomeIcon icon={faExternalLinkAlt} className="text-[11px] text-text-muted" />
                                        </button>
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={isTogglingCommunity}
                                                onClick={onCommunityAction}
                                                className="flex-1 py-2 px-3 rounded-md text-xs font-semibold transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed bg-primary text-primary-foreground hover:bg-primary-hover shadow-primary/10"
                                            >
                                                {isTogglingCommunity && <Spinner size="xs" />}
                                                <span>{t("game.joinCommunity")}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleOpenHub}
                                                aria-label={t("game.openHub")}
                                                title={t("game.openHub")}
                                                className="px-2.5 py-2 rounded-md text-xs font-medium text-text-muted hover:text-text bg-surface-hover/85 hover:bg-surface-hover transition-colors cursor-pointer active:scale-95"
                                            >
                                                <FontAwesomeIcon icon={faExternalLinkAlt} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );

    const CustomHeroLayout = extension?.slots?.HeroLayout;
    if (CustomHeroLayout && extension) {
        return (
            <ExtensionSlotErrorBoundary
                resetKey={extension.id}
                slotName="HeroLayout"
                fallback={defaultHeroContent}
            >
                <Suspense fallback={defaultHeroContent}>
                    <CustomHeroLayout
                        game={game}
                        theme={theme}
                        isFollowing={isFollowing}
                        onToggleFollow={onToggleFollow}
                        community={community}
                        isCommunityJoined={isCommunityJoined}
                        isTogglingCommunity={isTogglingCommunity}
                        onCommunityAction={onCommunityAction}
                        onOpenCommunity={onOpenCommunity}
                        extension={extension}
                    />
                </Suspense>
            </ExtensionSlotErrorBoundary>
        );
    }

    return defaultHeroContent;
};
