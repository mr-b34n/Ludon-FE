import { useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon } from "@/shared/components/ui/Icon";
import { Button, EmptyState, SearchInput, Skeleton, Spinner } from "@/shared/components/ui";
import {
    ArrowClockwise,
    GameController,
    CaretRight,
    MagnifyingGlass,
    Trophy,
    WarningCircle as AlertCircle,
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

type SteamLibrarySort = "playtime" | "achievements" | "name";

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
    className = "w-full h-full object-contain",
    iconClassName = "text-2xl",
}: GameArtworkBoxProps) => {
    const activeSrc = candidates.find((url) => !failedUrls[url]);

    if (!activeSrc) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-surface text-text-faint">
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
    achievements: number;
    playtimeForever: number;
    artworkCandidates: string[];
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
    const [sortBy, setSortBy] = useState<SteamLibrarySort>("playtime");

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
            return {
                id: `steam-${g.appid}`,
                gameAppid: appidKey,
                slug: appidKey,
                name: g.name,
                logo: artworkCandidates[0] || "",
                iconUrl: g.iconUrl ?? g.imgIconUrl ?? undefined,
                artworkCandidates,
                playtimeForever: g.playtimeForever ?? 0,
                hours: g.playtimeHours ?? Math.round((g.playtimeForever ?? 0) / 60),
                lastPlayed: "",
                achievements: g.achievements ?? 0,
                totalAchievements: g.totalAchievements ?? 0,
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

    const filteredAndSortedGames = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        const filtered = query
            ? displayGames.filter((game) => game.name.toLowerCase().includes(query))
            : [...displayGames];

        filtered.sort((a, b) => {
            if (sortBy === "achievements") {
                if (b.achievements !== a.achievements) return b.achievements - a.achievements;
                const aRatio = a.totalAchievements > 0 ? a.achievements / a.totalAchievements : -1;
                const bRatio = b.totalAchievements > 0 ? b.achievements / b.totalAchievements : -1;
                if (bRatio !== aRatio) return bRatio - aRatio;
                return b.playtimeForever - a.playtimeForever;
            }
            if (sortBy === "name") {
                return a.name.localeCompare(b.name);
            }
            if (b.playtimeForever !== a.playtimeForever) {
                return b.playtimeForever - a.playtimeForever;
            }
            return a.name.localeCompare(b.name);
        });

        return filtered;
    }, [displayGames, searchQuery, sortBy]);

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

    const librarySkeleton = (
        <div className="bg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col gap-2">
                    <Skeleton step={0} className="h-5 w-32 rounded-lg" />
                    <Skeleton step={1} className="h-3.5 w-24 rounded-lg" />
                </div>
                <Skeleton step={2} className="h-9 w-28 rounded-xl" />
            </div>
            <div className="flex flex-col gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="rounded-2xl bg-surface-inner p-3 flex items-center gap-3.5">
                        <Skeleton step={0} className="w-28 sm:w-32 aspect-[460/215] rounded-xl shrink-0" />
                        <Skeleton step={1} className="h-4 w-2/5 rounded-md" />
                        <Skeleton step={2} className="h-3.5 w-3.5 rounded ml-auto" />
                    </div>
                ))}
            </div>
        </div>
    );

    if (isInitialPassportAndSteamLoading) {
        return (
            <div className="flex flex-col gap-5 w-full animate-fade-in">
                <GamerPassportCard isLoading isOwnProfile={isOwnProfile} t={t} />
                {librarySkeleton}
            </div>
        );
    }

    if (!isLinked && !isPassportLoading && !isSteamLoading) {
        if (isOwnProfile && onLinkSteam) {
            return (
                <div className="flex flex-col gap-5 w-full animate-fade-in">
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
                <div className="flex flex-col gap-5 w-full animate-fade-in">
                    <GamerPassportCard
                        isError={true}
                        isOwnProfile={isOwnProfile}
                        t={t}
                    />
                </div>
            );
        }

        return (
            <div className="flex flex-col gap-5 w-full animate-fade-in">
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

    const sortOptions: { id: SteamLibrarySort; label: string }[] = [
        {
            id: "playtime",
            label: t("profile.passport.sortMostPlayed", { defaultValue: "Most played" }),
        },
        {
            id: "achievements",
            label: t("profile.passport.sortAchievements", { defaultValue: "Achievements" }),
        },
        {
            id: "name",
            label: t("profile.passport.sortName", { defaultValue: "A–Z" }),
        },
    ];

    return (
        <div className="flex flex-col gap-5 w-full animate-fade-in">
            {showPassportCard && (
                <GamerPassportCard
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
                <div className="rounded-2xl bg-amber-500/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-300">
                    <div className="flex items-start gap-2.5 min-w-0">
                        <AlertCircle className="size-4 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                            <p className="font-bold">
                                {t("profile.steam.privateTitle", {
                                    defaultValue: "Không tìm thấy game công khai trên Steam",
                                })}
                            </p>
                            <p className="text-[11px] text-amber-200/85 leading-relaxed">
                                {t("profile.steam.privateStep2", {
                                    defaultValue:
                                        'Hãy chuyển mục "Chi tiết trò chơi" (Game details) trong Cài đặt quyền riêng tư Steam sang Công khai rồi nhấn Làm mới.',
                                })}
                            </p>
                        </div>
                    </div>
                    {onRefreshSteam && (
                        <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            onClick={onRefreshSteam}
                            disabled={isSteamRefreshing}
                            className="shrink-0 self-end sm:self-center"
                        >
                            {isSteamRefreshing ? (
                                <Spinner size={12} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3.5" />
                            )}
                            <span>{t("profile.steam.retryLoadBtn", { defaultValue: "Thử tải lại" })}</span>
                        </Button>
                    )}
                </div>
            )}

            {isPrivateOrEmpty && displayGames.length === 0 ? null : isLibraryLoading ? (
                librarySkeleton
            ) : displayGames.length === 0 ? (
                <EmptyState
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
                <div className="flex flex-col gap-5 bg-surface rounded-2xl p-5 sm:p-6">
                    {/* Library Header & Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-base sm:text-lg font-extrabold text-text tracking-tight">
                                {t("profile.passport.libraryTitle", {
                                    defaultValue: "Steam Library",
                                })}
                            </h3>
                            <p className="text-xs text-text-muted tabular-nums">
                                {t("profile.libraryCountSummary", {
                                    count: displayGames.length,
                                    defaultValue: `${displayGames.length} tựa game`,
                                })}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                            {displayGames.length >= 2 && (
                                <div
                                    role="group"
                                    aria-label={t("profile.passport.sortLabel", {
                                        defaultValue: "Sort games",
                                    })}
                                    className="inline-flex items-center p-0.5 rounded-xl bg-surface-inner"
                                >
                                    {sortOptions.map((opt) => {
                                        const isActive = sortBy === opt.id;
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                aria-pressed={isActive}
                                                onClick={() => setSortBy(opt.id)}
                                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                                    isActive
                                                        ? "bg-surface text-text shadow-sm"
                                                        : "text-text-muted hover:text-text"
                                                }`}
                                            >
                                                {opt.label}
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
                                    className="w-40 sm:w-48"
                                    inputClassName="py-1.5 text-xs"
                                />
                            )}
                        </div>
                    </div>

                    {/* Search Empty State */}
                    {filteredAndSortedGames.length === 0 ? (
                        <EmptyState
                            variant="inner"
                            className="py-10 px-6"
                            icon={<AppIcon icon={MagnifyingGlass} />}
                            title={t("profile.libraryNoMatchTitle", {
                                defaultValue: "Không có game khớp bộ lọc",
                            })}
                            action={
                                searchQuery.trim() ? (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery("")}
                                        className="px-3.5 py-1.5 rounded-xl bg-surface hover:bg-surface-hover text-xs font-semibold text-primary transition-colors cursor-pointer"
                                    >
                                        {t("profile.libraryResetFilters", {
                                            defaultValue: "Xóa bộ lọc",
                                        })}
                                    </button>
                                ) : undefined
                            }
                        />
                    ) : (
                        /* List View */
                        <div className="flex flex-col gap-2">
                            {filteredAndSortedGames.map((game) => {
                                const logoKey = String(game.id ?? game.name);

                                return (
                                    <div
                                        key={logoKey}
                                        className="group rounded-2xl bg-surface-inner hover:bg-surface-hover transition-colors p-3 flex items-center gap-3.5"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleNavigateToGame(game)}
                                            className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                        >
                                            <div className="w-28 sm:w-32 aspect-[460/215] rounded-xl overflow-hidden bg-surface shrink-0 flex items-center justify-center">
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
                                                    className="w-full h-full object-contain"
                                                    iconClassName="text-lg"
                                                />
                                            </div>

                                            <h4 className="font-bold text-sm text-text group-hover:text-primary transition-colors truncate flex-1">
                                                {game.name}
                                            </h4>

                                            {game.totalAchievements > 0 && (
                                                <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted tabular-nums shrink-0">
                                                    <AppIcon icon={Trophy} className="text-xs text-amber-400" />
                                                    <span>
                                                        {game.achievements}/{game.totalAchievements}
                                                    </span>
                                                </span>
                                            )}

                                            {game.isSteamLive && game.hours > 0 && (
                                                <span className="text-xs font-medium text-text-muted tabular-nums shrink-0">
                                                    {t("profile.hoursShortUnit", {
                                                        hours: game.hours,
                                                        defaultValue: `${game.hours}h`,
                                                    })}
                                                </span>
                                            )}

                                            <AppIcon
                                                icon={CaretRight}
                                                weight="bold"
                                                className="text-xs text-text-faint group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mr-1"
                                            />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export { GamesTab as LibraryTab };
