import { Fragment, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    ArrowSquareOut as faExternalLinkAlt,
    Bell as faBell,
    BellRinging as faBellRinging,
    Clock as faClock,
    ThumbsUp as faThumbsUp,
    Users as faUsers,
} from "@phosphor-icons/react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Spinner } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { formatCompactNumber } from "@/features/community/constants";
import { getMetascoreDisplayMeta } from "../../../utils/gameHubHelpers";
import { resolveExtensionTitleTypography } from "../../themeStyle";
import type { GameHeroLayoutProps } from "../../types";
import { HallownestAtmosphere } from "./HallownestAtmosphere";
import { HallownestStageRail } from "./HallownestStageRail";
import { HallownestTitleOrnament } from "./HallownestTitleOrnament";

export const HallownestHeroLayout = ({
    game,
    theme,
    isFollowing,
    onToggleFollow,
    community = null,
    isCommunityJoined = false,
    isTogglingCommunity = false,
    onCommunityAction,
    onOpenCommunity,
    extension,
}: GameHeroLayoutProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [failedHeroUrl, setFailedHeroUrl] = useState<string | null>(null);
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

    const isFree = game.isFree;
    const genresList =
        game.genres && game.genres.length > 0
            ? game.genres
            : game.genre && game.genre.length > 0
              ? game.genre
              : [];

    const hasEvaluation =
        typeof game.metacriticScore === "number" ||
        typeof game.recommendationsCount === "number";

    const scoreMeta = typeof game.metacriticScore === "number"
        ? (() => {
            const meta = getMetascoreDisplayMeta(game.metacriticScore);
            return {
                tier: game.metacriticScore >= 75 ? "high" : game.metacriticScore >= 50 ? "mid" : "low",
                label: t(meta.labelKey),
            };
        })()
        : null;

    const titleTypography = resolveExtensionTitleTypography(extension);
    const hasAmbientGlow = Boolean(extension.themes[theme]?.heroAmbientGlow);

    const followBellButton = (
        <button
            type="button"
            data-hk-follow-btn="true"
            aria-pressed={isFollowing}
            aria-label={isFollowing ? t("game.notificationsOn") : t("game.receiveNotifications")}
            title={isFollowing ? t("game.notificationsOnHint") : t("game.receiveNotificationsHint")}
            onClick={onToggleFollow}
            className={`hk-hub-btn px-2.5 py-2 rounded-sm text-xs inline-flex items-center justify-center transition-colors duration-200 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 shrink-0 ${
                isFollowing
                    ? "text-primary hover:text-primary-hover"
                    : "text-text-muted hover:text-text"
            }`}
        >
            <FontAwesomeIcon
                icon={isFollowing ? faBellRinging : faBell}
                weight="fill"
                className="text-sm"
            />
        </button>
    );

    return (
        <>
            <section
                id="game-stage-hero"
                data-hk-stage="hero"
                data-hk-hero-layout="hallownest"
                className="relative w-full overflow-hidden bg-background"
            >
                {/* 1. Full-bleed Atmospheric Artwork & Balanced Readability Scrims */}
                {heroArtwork && failedHeroUrl !== heroArtwork && (
                    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none">
                        <img
                            src={heroArtwork}
                            alt=""
                            width={1280}
                            height={720}
                            decoding="async"
                            onError={() => setFailedHeroUrl(heroArtwork)}
                            className="w-full h-full object-cover object-center opacity-65 sm:opacity-75 scale-[1.02]"
                        />
                        <div
                            className={`absolute inset-0 bg-gradient-to-t ${
                                theme === "light"
                                    ? "from-background via-background/55 to-background/25"
                                    : "from-background via-background/45 to-background/20"
                            }`}
                        />
                        <div
                            className="absolute inset-0"
                            style={{
                                background:
                                    theme === "light"
                                        ? "radial-gradient(ellipse 74% 72% at 50% 42%, rgba(242,244,248,0.82) 0%, rgba(242,244,248,0.58) 52%, rgba(242,244,248,0.88) 90%, var(--color-background) 100%)"
                                        : "radial-gradient(ellipse 70% 68% at 50% 40%, rgba(11,18,32,0.34) 0%, rgba(11,18,32,0.18) 52%, rgba(11,18,32,0.78) 92%, var(--color-background) 100%)",
                            }}
                        />
                    </div>
                )}

                {/* 2. Restrained City of Tears Architectural Silhouette & Rain */}
                <div
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none"
                >
                    {hasAmbientGlow && (
                        <div
                            className="absolute inset-0"
                            style={{ background: "var(--game-hero-ambient-glow)" }}
                        />
                    )}
                    <HallownestAtmosphere game={game} theme={theme} centered />
                </div>

                {/* 3. Foreground Cinematic Hero Stage */}
                <div className="relative z-10 max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-8 sm:pb-10 flex flex-col">
                    {/* Centered Title Stage — Enter Hallownest */}
                    <div className="mt-2 sm:mt-4 mb-2 flex flex-col items-center text-center max-w-2xl mx-auto gap-3.5">
                        <h1
                            style={titleTypography.style}
                            className={[
                                "text-4xl sm:text-5xl md:text-[62px] font-bold text-text leading-[1.06] tracking-[0.06em] break-words",
                                titleTypography.className,
                            ].filter(Boolean).join(" ")}
                        >
                            {game.name}
                        </h1>

                        <HallownestTitleOrnament game={game} theme={theme} centered />

                        {/* Minimal Understated Genres & Status Meta */}
                        {(genresList.length > 0 ||
                            isFree === true ||
                            (game.type && game.type.toLowerCase() !== "game") ||
                            game.releaseDateComingSoon) && (
                            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] uppercase tracking-[0.18em] text-text-muted">
                                {isFree === true && (
                                    <span className="font-semibold text-emerald-700 dark:text-emerald-300 select-none">
                                        {t("game.freeBadge")}
                                    </span>
                                )}

                                {game.type && game.type.toLowerCase() !== "game" && (
                                    <span
                                        className="font-semibold select-none"
                                        style={{ color: "var(--hk-gold)" }}
                                    >
                                        {game.type}
                                    </span>
                                )}

                                {game.releaseDateComingSoon && (
                                    <span className="inline-flex items-center gap-1 font-medium text-primary">
                                        <FontAwesomeIcon icon={faClock} className="text-[11px]" />
                                        <span>{t("game.comingSoon")}</span>
                                    </span>
                                )}

                                {genresList.map((genreItem, idx) => (
                                    <Fragment key={genreItem}>
                                        {idx > 0 && (
                                            <span
                                                aria-hidden="true"
                                                className="w-1 h-1 rotate-45 bg-current opacity-35 shrink-0"
                                            />
                                        )}
                                        <span
                                            data-game-genre-badge="true"
                                            className="font-medium text-text-muted select-none"
                                        >
                                            {genreItem}
                                        </span>
                                    </Fragment>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Restrained Horizontal Hairline Meta Strip (Evaluation · Community) */}
                    {hasEvaluation || community ? (
                        <div
                            data-hk-hero-meta="true"
                            className="mt-16 sm:mt-20 w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 border-y border-border/35 bg-surface-inner/45 backdrop-blur-sm flex flex-col md:flex-row md:items-center gap-5 md:gap-8"
                        >
                            {/* Evaluation Half */}
                            {hasEvaluation && (
                                <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 sm:gap-5">
                                    {typeof game.metacriticScore === "number" && scoreMeta ? (
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="flex items-baseline gap-1 shrink-0 tabular-nums">
                                                <span
                                                    data-hk-metascore={scoreMeta.tier}
                                                    className="text-3xl font-semibold tracking-tight leading-none"
                                                >
                                                    {game.metacriticScore}
                                                </span>
                                                <span className="text-xs font-medium text-text-muted">
                                                    /100
                                                </span>
                                            </div>
                                            <div className="flex flex-col min-w-0">
                                                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-[0.16em]">
                                                    {t("game.metascore")}
                                                </span>
                                                <span className="text-sm font-medium text-text leading-tight mt-0.5 truncate">
                                                    {scoreMeta.label}
                                                </span>
                                            </div>
                                        </div>
                                    ) : null}

                                    {typeof game.recommendationsCount === "number" && (
                                        <div className="flex flex-col items-start sm:items-end gap-0.5 text-xs shrink-0 tabular-nums">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-text-muted">
                                                <FontAwesomeIcon icon={faThumbsUp} className="text-[11px] opacity-75" />
                                                <span>{t("game.steamReviewsShort")}</span>
                                            </span>
                                            <span className="text-text/90 font-medium">
                                                {t("game.recommendationsCount", {
                                                    count: game.recommendationsCount.toLocaleString(),
                                                })}
                                            </span>
                                        </div>
                                    )}

                                    {!community && (
                                        <div className="sm:self-center shrink-0">
                                            {followBellButton}
                                        </div>
                                    )}
                                </div>
                            )}

                            {hasEvaluation && community && (
                                <div
                                    aria-hidden="true"
                                    className="h-px w-full md:h-auto md:w-px md:self-stretch bg-border/35 shrink-0"
                                />
                            )}

                            {/* Community Half */}
                            {community && (
                                <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        {communityLogo && failedCommunityLogoUrl !== communityLogo ? (
                                            <img
                                                src={communityLogo}
                                                alt={community.name}
                                                width={36}
                                                height={36}
                                                loading="lazy"
                                                decoding="async"
                                                onError={() => setFailedCommunityLogoUrl(communityLogo)}
                                                className="w-9 h-9 rounded-sm object-cover bg-surface border border-border/30 shrink-0"
                                            />
                                        ) : (
                                            <div className="w-9 h-9 rounded-sm bg-surface border border-border/30 shrink-0 flex items-center justify-center text-text-muted">
                                                <FontAwesomeIcon icon={faUsers} className="text-sm" />
                                            </div>
                                        )}
                                        <div className="flex flex-col min-w-0 flex-1">
                                            <button
                                                type="button"
                                                onClick={handleOpenHub}
                                                className="font-semibold text-text hover:text-primary transition-colors truncate cursor-pointer text-sm text-left"
                                                title={community.name}
                                            >
                                                {community.name}
                                            </button>
                                            {memberCount > 0 && (
                                                <span className="text-xs text-text-muted truncate tabular-nums">
                                                    {t("game.membersCount", { count: formatCompactNumber(memberCount) })}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                                        {isCommunityJoined ? (
                                            <button
                                                type="button"
                                                data-hk-open-hub-btn="true"
                                                onClick={handleOpenHub}
                                                className="hk-hub-btn flex-1 sm:flex-initial py-2 px-3.5 rounded-sm text-xs font-medium tracking-[0.06em] text-text hover:text-primary transition-colors duration-200 cursor-pointer inline-flex items-center justify-center gap-2 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                                            >
                                                <span>{t("game.openHub")}</span>
                                                <FontAwesomeIcon icon={faExternalLinkAlt} className="text-[11px] opacity-75" />
                                            </button>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    disabled={isTogglingCommunity}
                                                    onClick={onCommunityAction}
                                                    className="flex-1 sm:flex-initial py-2 px-3.5 rounded-sm text-xs font-semibold tracking-[0.03em] transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed bg-primary text-primary-foreground hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                                                >
                                                    {isTogglingCommunity && <Spinner size="xs" />}
                                                    <span>{t("game.joinCommunity")}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    data-hk-open-hub-btn="true"
                                                    onClick={handleOpenHub}
                                                    aria-label={t("game.openHub")}
                                                    title={t("game.openHub")}
                                                    className="hk-hub-btn px-2.5 py-2 rounded-sm text-xs text-text-muted hover:text-primary transition-colors duration-200 cursor-pointer inline-flex items-center justify-center active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                                                >
                                                    <FontAwesomeIcon icon={faExternalLinkAlt} />
                                                </button>
                                            </>
                                        )}
                                        {followBellButton}
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="mt-8 flex items-center justify-center">
                            {followBellButton}
                        </div>
                    )}
                </div>
            </section>
            <HallownestStageRail />
        </>
    );
};
