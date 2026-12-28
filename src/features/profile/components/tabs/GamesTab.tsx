import { useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon } from "@/shared/components/ui/Icon";
import { EmptyState, SearchInput, Spinner } from "@/shared/components/ui";
import {
    ArrowClockwise,
    CaretRight,
    GameController,
    LockSimple,
    MagnifyingGlass,
    Trophy,
} from "@phosphor-icons/react";
import { isApiEnabled } from "@/shared/api/client";
import { gamesApi } from "@/shared/api/endpoints/game.api";
import type {
    CreateLibraryGameDto,
    LibraryGameDto,
    ProfilePassportDto,
    SteamStatusResponseDto,
} from "@/shared/api/types";
import { slugifyGameName } from "@/features/game";
import {
    buildSteamArtworkCandidates,
    formatSteamPlaytimeHours,
} from "@/features/steam/utils/steamLinkHelpers";
import { GamerPassportCard } from "../passport/GamerPassportCard";
import type {
    GamingProvider,
    UnifiedPassportGameMetric,
} from "../passport/passportProviders";
import type { LibraryGame } from "../../types";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";

export interface GamesTabProps {
    games?: LibraryGame[];
    rawLibraryGames?: LibraryGameDto[];
    isLoading?: boolean;
    isOwnProfile?: boolean;
    currentUserId?: string;
    passport?: ProfilePassportDto | null;
    isPassportLoading?: boolean;
    isPassportError?: boolean;
    steamStatus?: SteamStatusResponseDto;
    isSteamLoading?: boolean;
    isSteamLinking?: boolean;
    isSteamRefreshing?: boolean;
    onLinkSteam?: () => void;
    onRefreshSteam?: () => void;
    onSaveGame?: (payload: { id?: string; dto: CreateLibraryGameDto }) => Promise<void>;
    onAddGame?: (game: { name: string; hours?: number; rank?: string; logo?: string }) => Promise<void> | void;
    onDeleteGame?: (id: string | number) => Promise<void> | void;
    deletingGameId?: string | null;
    isSubmitting?: boolean;
    t?: TranslateFn;
}

interface GameArtworkBoxProps {
    candidates: string[];
    alt: string;
    failedUrls: Record<string, boolean>;
    onUrlError: (url: string) => void;
    className?: string;
    iconClassName?: string;
}

const GameArtworkBox = ({
    candidates,
    alt,
    failedUrls,
    onUrlError,
    className = "w-full h-full object-cover",
    iconClassName = "text-lg",
}: GameArtworkBoxProps) => {
    const activeSrc = candidates.find((url) => !failedUrls[url]);

    if (!activeSrc) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-surface-inner text-text-faint">
                <AppIcon icon={GameController} className={iconClassName} />
            </div>
        );
    }

    return (
        <img
            src={activeSrc}
            alt={alt}
            loading="lazy"
            className={className}
            onError={() => onUrlError(activeSrc)}
        />
    );
};

interface SteamLibraryDisplayGame extends LibraryGame {
    provider: GamingProvider;
    achievements: number;
    playtimeForever: number;
    artworkCandidates: string[];
    secondaryMetric: UnifiedPassportGameMetric | null;
}

export const GamesTab = ({
    isLoading = false,
    isOwnProfile = false,
    currentUserId,
    passport,
    isPassportLoading = false,
    isPassportError = false,
    steamStatus,
    isSteamLoading = false,
    isSteamLinking = false,
    isSteamRefreshing = false,
    onLinkSteam,
    onRefreshSteam,
    t: propT,
}: GamesTabProps) => {
    const { t: hookT } = useTranslation();
    const t = propT || hookT;
    const navigate = useNavigate();

    const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
    const [resolvedHeaders, setResolvedHeaders] = useState<Record<string, string>>({});
    const requestedExternalRef = useRef<Set<string>>(new Set());

    const [searchQuery, setSearchQuery] = useState("");
    const [activeProvider, setActiveProvider] = useState<"all" | GamingProvider>("all");

    const handleNavigateToGame = (game: LibraryGame) => {
        const targetSlug =
            game.slug ||
            (game.gameAppid ? String(game.gameAppid).trim() : "") ||
            slugifyGameName(game.name);
        navigate({ to: "/game/$gameSlug", params: { gameSlug: targetSlug } });
    };

    const resolveExternalArtwork = (appidStr?: string | null) => {
        if (!appidStr || !isApiEnabled()) return;
        const appidNum = Number(appidStr);
        if (!Number.isInteger(appidNum) || appidNum <= 0) return;
        if (requestedExternalRef.current.has(appidStr)) return;
        requestedExternalRef.current.add(appidStr);

        void gamesApi
            .getExternalData(appidNum)
            .then((data) => {
                const candidate =
                    (typeof data?.headerImage === "string" && data.headerImage.trim()) ||
                    (typeof data?.capsuleImage === "string" && data.capsuleImage.trim()) ||
                    "";
                if (candidate) {
                    setResolvedHeaders((prev) =>
                        prev[appidStr] === candidate ? prev : { ...prev, [appidStr]: candidate }
                    );
                }
            })
            .catch(() => {
                // Keep remaining Steam icon/header fallbacks without disrupting list render
            });
    };

    const handleArtworkError = (appidStr: string | undefined, failedUrl: string) => {
        setFailedUrls((prev) => (prev[failedUrl] ? prev : { ...prev, [failedUrl]: true }));
        resolveExternalArtwork(appidStr);
    };

    const displayGames = useMemo<SteamLibraryDisplayGame[]>(() => {
        if (!steamStatus?.linked || !Array.isArray(steamStatus.games)) return [];
        return steamStatus.games.map((g) => {
            const appidKey = String(g.appid);
            const artworkCandidates = buildSteamArtworkCandidates({
                appid: g.appid,
                logoUrl: g.logoUrl,
                iconUrl: g.iconUrl,
                imgIconUrl: g.imgIconUrl,
                resolvedHeaderUrl: resolvedHeaders[appidKey],
            });
            const totalAchievements = g.totalAchievements ?? 0;
            const achievements = g.achievements ?? 0;
            return {
                id: `steam-${g.appid}`,
                provider: "steam" as const,
                gameAppid: appidKey,
                slug: appidKey,
                name: g.name,
                logo: artworkCandidates[0] || "",
                iconUrl: g.iconUrl ?? g.imgIconUrl ?? undefined,
                artworkCandidates,
                playtimeForever: g.playtimeForever ?? 0,
                hours: g.playtimeHours ?? Math.round((g.playtimeForever ?? 0) / 60),
                lastPlayed: "",
                achievements,
                totalAchievements,
                secondaryMetric:
                    totalAchievements > 0
                        ? { kind: "achievements" as const, label: `${achievements}/${totalAchievements}` }
                        : null,
                keyStat: `${formatSteamPlaytimeHours(g.playtimeForever)}h`,
                rank: "",
                mvpCount: "0",
                kdRatio: "1.0",
                tagColor: "bg-primary",
                isFeatured: false,
                isSteamLive: true,
            };
        });
    }, [steamStatus, resolvedHeaders]);

    const distinctProviders = useMemo<GamingProvider[]>(() => {
        const seen = new Set<GamingProvider>();
        for (const game of displayGames) seen.add(game.provider);
        return Array.from(seen);
    }, [displayGames]);

    const showProviderFilters = distinctProviders.length >= 2;

    const filteredAndSortedGames = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        const filtered = displayGames.filter((game) => {
            if (showProviderFilters && activeProvider !== "all" && game.provider !== activeProvider) {
                return false;
            }
            if (query && !game.name.toLowerCase().includes(query)) return false;
            return true;
        });

        filtered.sort((a, b) => {
            if (b.playtimeForever !== a.playtimeForever) {
                return b.playtimeForever - a.playtimeForever;
            }
            return a.name.localeCompare(b.name);
        });

        return filtered;
    }, [displayGames, searchQuery, activeProvider, showProviderFilters]);

    const steamLinkedAccount = steamStatus?.linked ? steamStatus : null;
    const isLinked = Boolean(passport?.linked || steamLinkedAccount);
    const isInitialPassportAndSteamLoading =
        isPassportLoading && !passport && !steamStatus && displayGames.length === 0;
    const isLibraryLoading =
        isLoading || (isSteamLoading && !steamStatus && displayGames.length === 0);
    const isPrivateOrEmpty = Boolean(
        passport?.isPrivateOrEmpty || steamLinkedAccount?.isPrivateOrEmpty
    );
    const showPassportCard = Boolean(passport || isPassportLoading || isPassportError);
    const showStandalonePrivateFallback =
        !showPassportCard && Boolean(isOwnProfile && steamLinkedAccount?.isPrivateOrEmpty);
    const hasLibrarySection = !(isPrivateOrEmpty && displayGames.length === 0);

    const librarySkeleton = (
        <div className="flex flex-col gap-4 animate-pulse">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-border-subtle">
                <div className="flex items-baseline gap-2.5">
                    <div className="h-5 w-28 rounded bg-surface-inner" />
                    <div className="h-3.5 w-16 rounded bg-surface-inner" />
                </div>
                <div className="h-7 w-40 rounded-lg bg-surface-inner" />
            </div>
            <div className="flex flex-col divide-y divide-border-subtle/50">
                {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-3.5 py-2.5">
                        <div className="w-24 sm:w-[104px] aspect-[460/215] rounded-md bg-surface-inner shrink-0" />
                        <div className="h-4 w-2/5 rounded bg-surface-inner" />
                        <div className="h-3.5 w-14 rounded bg-surface-inner ml-auto" />
                    </div>
                ))}
            </div>
        </div>
    );

    if (isInitialPassportAndSteamLoading) {
        return (
            <div className="bg-surface rounded-xl p-5 sm:p-7 flex flex-col w-full animate-fade-in">
                <GamerPassportCard embedded isLoading isOwnProfile={isOwnProfile} t={t} />
                <div className="border-t border-border-subtle my-5" />
                {librarySkeleton}
            </div>
        );
    }

    if (!isLinked && !isPassportLoading && !isSteamLoading) {
        if (isOwnProfile && onLinkSteam) {
            return (
                <div className="flex flex-col w-full animate-fade-in">
                    <GamerPassportCard
                        passport={
                            passport ?? {
                                userId: currentUserId ?? "",
                                linked: false,
                                isPrivateOrEmpty: false,
                                steam: null,
                                stats: null,
                                recentlyPlayed: [],
                                topGames: [],
                                topAchievementGames: [],
                            }
                        }
                        isError={isPassportError}
                        isOwnProfile={true}
                        isLinking={isSteamLinking}
                        onLinkSteam={onLinkSteam}
                        t={t}
                    />
                </div>
            );
        }

        if (isPassportError && !passport) {
            return (
                <div className="flex flex-col w-full animate-fade-in">
                    <GamerPassportCard
                        isError={true}
                        isOwnProfile={isOwnProfile}
                        t={t}
                    />
                </div>
            );
        }

        return (
            <div className="flex flex-col w-full animate-fade-in">
                <EmptyState
                    icon={<AppIcon icon={GameController} />}
                    title={t("profile.passport.unlinkedVisitorTitle", {
                        defaultValue: "No Steam account linked",
                    })}
                    description={t("profile.passport.unlinkedVisitorDesc", {
                        defaultValue:
                            "This player hasn't linked a Steam account to their Gamer Passport yet.",
                    })}
                />
            </div>
        );
    }

    return (
        <div className="bg-surface rounded-xl p-5 sm:p-7 flex flex-col w-full animate-fade-in">
            {showPassportCard && (
                <GamerPassportCard
                    embedded
                    passport={passport}
                    isLoading={isPassportLoading}
                    isError={isPassportError}
                    isOwnProfile={isOwnProfile}
                    isLinking={isSteamLinking}
                    isRefreshing={isSteamRefreshing}
                    onLinkSteam={onLinkSteam}
                    onRefreshSteam={onRefreshSteam}
                    t={t}
                />
            )}

            {showStandalonePrivateFallback && (
                <div className="py-4 px-4 rounded-lg border border-border-subtle bg-surface-inner/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-text-muted leading-relaxed">
                    <div className="flex items-start gap-2.5 min-w-0">
                        <LockSimple className="size-4 shrink-0 mt-0.5 text-text-faint" />
                        <div className="space-y-0.5 min-w-0">
                            <p className="font-semibold text-text">
                                {t("profile.steam.privateTitle", {
                                    defaultValue: "No public Steam games found",
                                })}
                            </p>
                            <p className="text-xs text-text-muted leading-relaxed">
                                {t("profile.steam.privateStep2", {
                                    defaultValue:
                                        'Set "Game details" to Public in your Steam Privacy Settings, then click Retry.',
                                })}
                            </p>
                        </div>
                    </div>
                    {onRefreshSteam && (
                        <button
                            type="button"
                            onClick={onRefreshSteam}
                            disabled={isSteamRefreshing}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong hover:bg-surface-hover/70 disabled:opacity-60 text-text text-xs font-medium transition-colors cursor-pointer shrink-0 self-end sm:self-center"
                        >
                            {isSteamRefreshing ? (
                                <Spinner size={12} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3.5" />
                            )}
                            <span>
                                {t("profile.steam.retryLoadBtn", { defaultValue: "Retry" })}
                            </span>
                        </button>
                    )}
                </div>
            )}

            {(showPassportCard || showStandalonePrivateFallback) && hasLibrarySection && (
                <div className="border-t border-border-subtle my-5" />
            )}

            {!hasLibrarySection ? null : isLibraryLoading ? (
                librarySkeleton
            ) : displayGames.length === 0 ? (
                <EmptyState
                    variant="inner"
                    className="py-10 px-6"
                    icon={<AppIcon icon={GameController} />}
                    title={t("profile.empty.gamesTitle", { defaultValue: "Thư viện trống" })}
                    description={
                        isOwnProfile
                            ? t("profile.empty.gamesDesc", {
                                  defaultValue: "Chưa có tựa game nào trong thư viện của bạn.",
                              })
                            : t("profile.empty.gamesDescOther", {
                                  defaultValue: "Người dùng này chưa thêm game vào thư viện.",
                              })
                    }
                />
            ) : (
                <section className="flex flex-col">
                    {/* Collection Header & Integrated Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-4 border-b border-border-subtle">
                        <div className="flex items-baseline gap-2.5 min-w-0">
                            <h3 className="text-base font-bold tracking-tight text-text">
                                {t("profile.passport.libraryTitle", {
                                    defaultValue: "Games",
                                })}
                            </h3>
                            <span className="text-xs text-text-faint tabular-nums shrink-0">
                                {displayGames.length}
                            </span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-2.5 w-full sm:w-auto sm:ml-auto">
                            {showProviderFilters && (
                                <div role="group" className="flex items-center gap-2">
                                    {(["all", ...distinctProviders] as const).map((provider) => {
                                        const isActive = activeProvider === provider;
                                        const label =
                                            provider === "all"
                                                ? t("common.all", { defaultValue: "All" })
                                                : provider.charAt(0).toUpperCase() + provider.slice(1);
                                        return (
                                            <button
                                                key={provider}
                                                type="button"
                                                aria-pressed={isActive}
                                                onClick={() => setActiveProvider(provider)}
                                                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                                                    isActive
                                                        ? "bg-surface-active text-text"
                                                        : "text-text-faint hover:text-text-muted"
                                                }`}
                                            >
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            {displayGames.length >= 3 && (
                                <SearchInput
                                    value={searchQuery}
                                    onChange={setSearchQuery}
                                    placeholder={t("profile.librarySearchPlaceholder", {
                                        defaultValue: "Tìm game...",
                                    })}
                                    className="w-full sm:w-44 rounded-lg bg-transparent border-border-subtle"
                                    inputClassName="py-1 pl-8 pr-7 text-xs"
                                />
                            )}
                        </div>
                    </div>

                    {/* Search Empty State */}
                    {filteredAndSortedGames.length === 0 ? (
                        <EmptyState
                            variant="inner"
                            className="py-10 px-6 mt-4"
                            icon={<AppIcon icon={MagnifyingGlass} />}
                            title={t("profile.libraryNoMatchTitle", {
                                defaultValue: "Không có game khớp bộ lọc",
                            })}
                            action={
                                searchQuery.trim() ? (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery("")}
                                        className="px-3.5 py-1.5 rounded-lg border border-border-strong hover:bg-surface-hover/70 text-xs font-medium text-text transition-colors cursor-pointer"
                                    >
                                        {t("profile.libraryResetFilters", {
                                            defaultValue: "Xóa bộ lọc",
                                        })}
                                    </button>
                                ) : undefined
                            }
                        />
                    ) : (
                        /* Compact Artwork-Led Editorial List */
                        <div className="flex flex-col divide-y divide-border-subtle/50 pt-1">
                            {filteredAndSortedGames.map((game) => {
                                const logoKey = String(game.id ?? game.name);
                                const hoursText =
                                    game.isSteamLive && game.hours > 0
                                        ? t("profile.hoursShortUnit", {
                                              hours: game.hours,
                                              defaultValue: `${game.hours}h`,
                                          })
                                        : null;
                                const secondaryMetric = game.secondaryMetric;

                                return (
                                    <button
                                        key={logoKey}
                                        type="button"
                                        onClick={() => handleNavigateToGame(game)}
                                        className="group flex items-center gap-3.5 py-2.5 px-2.5 -mx-2.5 w-[calc(100%+1.25rem)] rounded-lg hover:bg-surface-hover/70 transition-colors text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                        <div className="w-24 sm:w-[104px] aspect-[460/215] rounded-md overflow-hidden bg-surface-inner shrink-0 flex items-center justify-center">
                                            <GameArtworkBox
                                                candidates={game.artworkCandidates}
                                                alt={game.name}
                                                failedUrls={failedUrls}
                                                onUrlError={(failedUrl) =>
                                                    handleArtworkError(
                                                        game.gameAppid ?? undefined,
                                                        failedUrl
                                                    )
                                                }
                                                className="w-full h-full object-cover"
                                                iconClassName="text-base"
                                            />
                                        </div>

                                        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                                            <h4 className="font-semibold text-sm text-text group-hover:text-primary transition-colors truncate">
                                                {game.name}
                                            </h4>
                                            {(hoursText || secondaryMetric) && (
                                                <div className="sm:hidden flex items-center gap-2.5 text-[11px] tabular-nums">
                                                    {hoursText && (
                                                        <span className="text-text-muted">
                                                            {hoursText}
                                                        </span>
                                                    )}
                                                    {secondaryMetric && (
                                                        <span className="inline-flex items-center gap-1 text-text-faint">
                                                            {secondaryMetric.kind === "achievements" && (
                                                                <Trophy className="size-3 shrink-0 text-text-faint" />
                                                            )}
                                                            <span>{secondaryMetric.label}</span>
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div className="hidden sm:flex items-center gap-5 shrink-0 tabular-nums">
                                            <span className="min-w-[4.5rem] inline-flex items-center justify-end gap-1 text-xs text-text-faint">
                                                {secondaryMetric && (
                                                    <>
                                                        {secondaryMetric.kind === "achievements" && (
                                                            <Trophy className="size-3 shrink-0 text-text-faint" />
                                                        )}
                                                        <span>{secondaryMetric.label}</span>
                                                    </>
                                                )}
                                            </span>
                                            <span className="w-16 text-right text-xs font-medium text-text-muted">
                                                {hoursText ?? "—"}
                                            </span>
                                        </div>

                                        <AppIcon
                                            icon={CaretRight}
                                            weight="bold"
                                            className="text-xs text-text-disabled group-hover:text-text-muted group-hover:translate-x-0.5 transition-all shrink-0"
                                        />
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}
        </div>
    );
};

export { GamesTab as LibraryTab };
