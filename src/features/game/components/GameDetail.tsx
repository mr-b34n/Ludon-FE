import { useState, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, GameController } from "@phosphor-icons/react";
import { ErrorState, Skeleton, Spinner } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useGameStore } from "../store/useGameStore";
import { usePostsStore, type PostData } from "@/features/post";
import { useCreatePostModalStore } from "@/features/feed/store/useCreatePostModalStore";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useCommunitiesStore, type CommunityData } from "@/features/community";
import { useAuthStore } from "@/features/auth";
import { isApiEnabled } from "@/shared/api/client";
import { extractPostList } from "@/shared/api/extractors";
import {
    useGameDetailBySlugQuery,
    useUnifiedGameDetailQuery,
    useGamesQuery,
    useMyLibraryGamesQuery,
    useCommunityDetailQuery,
    usePostsQuery,
} from "@/shared/api/useQueries";
import { mapCommunityDtoToCommunityData, mapGameDtoToGameData, mapPostDtoToPostData } from "@/shared/api/types";
import { toast } from "@/shared/store/useToastStore";
import { GAME_APPID_MAP, getGameBySlug as fallbackGetGameBySlug } from "../constants";
import { useUpsertLibraryGame } from "../hooks/useUpsertLibraryGame";
import {
    buildGameAliases,
    buildLibraryGameDto,
    extractGamesList,
    filterRelatedGamePosts,
    findMatchingCommunityForGame,
    isLibraryGameOwned,
    isValidPositiveAppid,
} from "../utils/gameHubHelpers";
import { type GameData, type GameTabType } from "../types";
import { GameHero } from "./GameHero";
import { GameTabs } from "./GameTabs";
import { GameOverviewTab } from "./GameOverviewTab";
import { GamePatchNotesTab } from "./GamePatchNotesTab";
import { GameDiscussionsTab } from "./GameDiscussionsTab";
import { GameSidebar } from "./GameSidebar";
import { LibraryGameModal } from "./LibraryGameModal";

interface GameDetailProps {
    slug: string;
    initialTab?: GameTabType;
}

const VALID_TABS = new Set<GameTabType>(["overview", "updates", "discussions"]);

export const GameDetail = ({ slug, initialTab }: GameDetailProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const cleanSlug = (slug || "").trim().toLowerCase();
    const isNumericSlug = /^\d+$/.test(cleanSlug);
    const parsedNumeric = isNumericSlug ? Number(cleanSlug) : undefined;
    const isInvalidNumericSlug = isNumericSlug && !isValidPositiveAppid(parsedNumeric);

    // 1. Resolve numeric AppID if known or passed directly (0 and overflow values are rejected)
    const knownAppid = isNumericSlug
        ? (isValidPositiveAppid(parsedNumeric) ? parsedNumeric : undefined)
        : GAME_APPID_MAP[cleanSlug];

    // 2. If appid is not known yet, query backend by slug
    const {
        data: slugGameDto,
        isLoading: isSlugLoading,
        isError: isSlugError,
        error: slugError,
        refetch: refetchSlug,
    } = useGameDetailBySlugQuery(!isInvalidNumericSlug && knownAppid === undefined ? cleanSlug : "");

    const resolvedDtoAppid = slugGameDto?.appid ? Number(slugGameDto.appid) : undefined;
    const effectiveAppid =
        knownAppid !== undefined
            ? knownAppid
            : isValidPositiveAppid(resolvedDtoAppid)
              ? resolvedDtoAppid
              : undefined;

    // 3. Query rich unified game detail (Steam store data + platform data)
    const {
        data: unifiedData,
        isLoading: isUnifiedLoading,
        isError: isUnifiedError,
        error: unifiedError,
        refetch: refetchUnified,
    } = useUnifiedGameDetailQuery(!isInvalidNumericSlug ? effectiveAppid : undefined);

    // 4. Construct merged GameData
    const localFallback = useMemo(() => fallbackGetGameBySlug(cleanSlug), [cleanSlug]);
    const hasServerData = Boolean(unifiedData || slugGameDto);

    const game: GameData = useMemo(() => {
        if (unifiedData) {
            const mapped = mapGameDtoToGameData(unifiedData);
            return {
                ...localFallback,
                ...mapped,
                appid: effectiveAppid,
                slug: mapped.slug || cleanSlug,
                // Preserve system requirements if local has them and steam doesn't
                systemReqs: mapped.systemReqs || localFallback.systemReqs,
            };
        }

        if (slugGameDto) {
            const mapped = mapGameDtoToGameData(slugGameDto);
            return {
                ...localFallback,
                ...mapped,
                appid: effectiveAppid,
                slug: mapped.slug || cleanSlug,
            };
        }

        return localFallback;
    }, [unifiedData, slugGameDto, effectiveAppid, cleanSlug, localFallback]);

    const isResolvingInitial =
        !isInvalidNumericSlug &&
        !hasServerData &&
        isApiEnabled() &&
        (isSlugLoading || (Boolean(effectiveAppid) && isUnifiedLoading));

    const isNotFoundOrFailed =
        isInvalidNumericSlug ||
        (isApiEnabled() && !isResolvingInitial && !hasServerData && (!cleanSlug || isSlugError || isUnifiedError));

    const is404Error =
        isInvalidNumericSlug ||
        !cleanSlug ||
        (slugError as { status?: number } | null)?.status === 404 ||
        (unifiedError as { status?: number } | null)?.status === 404;

    useDocumentTitle(isNotFoundOrFailed ? t("game.notFoundTitle") : (game.name || game.tag || cleanSlug));

    // Following state (checks cleanSlug, resolved game.slug, appid, and static aliases)
    const followedSlugs = useGameStore((state) => state.followedSlugs);
    const toggleFollowGame = useGameStore((state) => state.toggleFollowGame);
    const followAliases = useMemo(
        () => buildGameAliases(cleanSlug, game?.slug, effectiveAppid),
        [cleanSlug, game?.slug, effectiveAppid]
    );
    const isFollowing = useMemo(() => {
        if (followAliases.length === 0) return false;
        const followedSet = new Set(followedSlugs.map((s) => s.trim().toLowerCase()));
        return followAliases.some((alias) => followedSet.has(alias));
    }, [followedSlugs, followAliases]);

    // Auth & Community connection
    const communities = useCommunitiesStore((state) => state.communities);
    const joinedCommunityIds = useCommunitiesStore((state) => state.joinedCommunityIds);
    const toggleJoin = useCommunitiesStore((state) => state.toggleJoin);
    const currentUser = useAuthStore((state) => state.user);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const handleToggleFollow = () => {
        if (!currentUser) {
            toast.info(t("game.myGames.loginRequiredAction"));
            navigate({ to: "/auth" });
            return;
        }
        const canonicalSlug = (game?.slug || cleanSlug).trim().toLowerCase();
        if (!canonicalSlug) return;
        toggleFollowGame(canonicalSlug, followAliases);
    };

    // Personal Library two-way sync
    const {
        data: myLibraryGames = [],
        isLoading: isLibraryLoading,
    } = useMyLibraryGamesQuery({ enabled: Boolean(currentUser) });
    const { saveLibraryGame, isSaving: isSavingLibrary } = useUpsertLibraryGame();
    const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);

    const ownedLibraryEntry = useMemo(() => {
        return isLibraryGameOwned(
            game,
            Array.isArray(myLibraryGames) ? myLibraryGames : []
        );
    }, [game, myLibraryGames]);
    const isInLibrary = Boolean(ownedLibraryEntry);

    const handleLibraryAction = async () => {
        if (!currentUser) {
            toast.info(t("game.myGames.loginRequiredAction"));
            navigate({ to: "/auth" });
            return;
        }
        if (isResolvingInitial || isLibraryLoading) {
            return;
        }
        if (isInLibrary && ownedLibraryEntry) {
            setIsLibraryModalOpen(true);
            return;
        }
        if (isSavingLibrary) return;
        try {
            await saveLibraryGame({ dto: buildLibraryGameDto(game, effectiveAppid) });
            toast.success(t("game.myGames.addedToLibraryToast", { name: game.name }));
        } catch (err: unknown) {
            const msg = (err as { message?: string })?.message || t("game.myGames.saveError");
            toast.error(msg);
        }
    };

    const matchingCommunity = useMemo(
        () => findMatchingCommunityForGame(communities, game, cleanSlug),
        [communities, game, cleanSlug]
    );

    const resolvedCommunityId = matchingCommunity
        ? String(matchingCommunity.id)
        : game?.communityId
          ? String(game.communityId)
          : undefined;

    const isCommunityJoined = resolvedCommunityId
        ? joinedCommunityIds.some((id) => String(id).toLowerCase() === resolvedCommunityId.toLowerCase())
        : false;

    // Fetch community metadata when user lands directly on game detail & store doesn't have it yet
    const { data: remoteCommunityDto } = useCommunityDetailQuery(
        !matchingCommunity && resolvedCommunityId && isApiEnabled() ? resolvedCommunityId : ""
    );

    const sidebarCommunity: CommunityData | null = useMemo(() => {
        if (matchingCommunity) return matchingCommunity;
        if (remoteCommunityDto) return mapCommunityDtoToCommunityData(remoteCommunityDto);
        if (game.community?.id) {
            return {
                id: game.community.id,
                name: game.community.name || game.name,
                logo: game.community.logo || game.logoUrl || "",
                backdrop: game.community.backdrop || game.bannerUrl || "",
                category: game.genres?.[0] || "",
                description: "",
                members: 0,
                onlineNow: 0,
                tags: [],
                joined: isCommunityJoined,
            };
        }
        return null;
    }, [matchingCommunity, remoteCommunityDto, game, isCommunityJoined]);

    const [isTogglingCommunity, setIsTogglingCommunity] = useState(false);

    const handleToggleJoinCommunity = async () => {
        if (!resolvedCommunityId) {
            navigate({ to: "/community" });
            return;
        }
        if (!requireVerifiedEmail(t("game.actionJoinCommunity"))) return;
        if (isTogglingCommunity) return;
        setIsTogglingCommunity(true);
        try {
            await toggleJoin(resolvedCommunityId);
        } finally {
            setIsTogglingCommunity(false);
        }
    };

    const handleOpenCommunityHub = () => {
        if (!resolvedCommunityId) {
            navigate({ to: "/community" });
            return;
        }
        navigate({ to: "/community/$communityId", params: { communityId: String(resolvedCommunityId) } });
    };

    const handleCommunityAction = () => {
        if (!resolvedCommunityId) {
            navigate({ to: "/community" });
            return;
        }
        if (isCommunityJoined) {
            handleOpenCommunityHub();
        } else {
            void handleToggleJoinCommunity();
        }
    };

    // Related discussions: fetch from API and merge with local store posts (deduped)
    const allPosts = usePostsStore((state) => state.posts);
    const postOverrides = usePostsStore((state) => state.overrides);
    const postsQueryParams = useMemo(() => {
        if (resolvedCommunityId) {
            return { communityId: String(resolvedCommunityId), limit: 20 };
        }
        if (hasServerData && game.tag) {
            return { tags: [game.tag], limit: 20 };
        }
        return undefined;
    }, [resolvedCommunityId, hasServerData, game.tag]);

    const {
        data: remotePostsData,
        isLoading: isDiscussionsLoading,
        isError: isDiscussionsError,
        refetch: refetchDiscussions,
    } = usePostsQuery(postsQueryParams, {
        enabled: isApiEnabled() && !isNotFoundOrFailed && Boolean(postsQueryParams),
    });

    const relatedPosts = useMemo(() => {
        const mergedMap = new Map<string, PostData>();

        for (const p of allPosts) {
            const key = String(p.id);
            const patch = postOverrides[key];
            mergedMap.set(key, patch ? { ...p, ...patch } : p);
        }

        const remoteDtos = extractPostList(remotePostsData);
        for (const dto of remoteDtos) {
            const mapped = mapPostDtoToPostData(dto);
            const key = String(mapped.id);
            if (!mergedMap.has(key)) {
                const patch = postOverrides[key];
                mergedMap.set(key, patch ? { ...mapped, ...patch } : mapped);
            }
        }

        return filterRelatedGamePosts(Array.from(mergedMap.values()), game, resolvedCommunityId).slice(0, 20);
    }, [allPosts, postOverrides, remotePostsData, game, resolvedCommunityId]);

    const handleCreateDiscussionPost = () => {
        if (!requireVerifiedEmail(t("feed.actionCreatePost"))) return;
        useCreatePostModalStore.getState().openCreatePost(resolvedCommunityId || null);
    };

    // Related games for overview tab (filtered by genre, excluding current game)
    const { data: allGamesData } = useGamesQuery({ limit: 24 });
    const relatedGames = useMemo(() => {
        if (!game) return [];
        type RawGameRecord = Parameters<typeof mapGameDtoToGameData>[0] & { appid?: number | string; slug?: string };
        const rawGames = extractGamesList(allGamesData) as RawGameRecord[];
        if (!rawGames.length) return [];

        const currentGenres = (game.genres || []).map((g) => g.toLowerCase());
        const currentSlugLower = (game.slug || "").trim().toLowerCase();

        return rawGames
            .filter((item) => {
                const sameAppid = effectiveAppid && String(item.appid) === String(effectiveAppid);
                const itemSlug = typeof item.slug === "string" ? item.slug.trim().toLowerCase() : "";
                const sameSlug = Boolean(itemSlug && (itemSlug === cleanSlug || (currentSlugLower && itemSlug === currentSlugLower)));
                return !sameAppid && !sameSlug;
            })
            .map((item) => mapGameDtoToGameData(item))
            .filter((item: GameData) => {
                if (currentGenres.length === 0) return true;
                return item.genres?.some((genre) => currentGenres.includes(genre.toLowerCase()));
            })
            .slice(0, 4);
    }, [allGamesData, game, effectiveAppid, cleanSlug]);

    // Active Tab state synced with URL search parameter (?tab=...)
    const resolvedInitialTab: GameTabType =
        initialTab && VALID_TABS.has(initialTab) ? initialTab : "overview";
    const [activeTab, setActiveTab] = useState<GameTabType>(resolvedInitialTab);
    const [prevInitialTab, setPrevInitialTab] = useState<GameTabType>(resolvedInitialTab);
    if (resolvedInitialTab !== prevInitialTab) {
        setPrevInitialTab(resolvedInitialTab);
        setActiveTab(resolvedInitialTab);
    }

    const handleTabChange = (nextTab: GameTabType) => {
        setActiveTab(nextTab);
        navigate({
            to: "/game/$gameSlug",
            params: { gameSlug: slug || cleanSlug },
            search: { tab: nextTab === "overview" ? undefined : nextTab },
            replace: true,
        });
    };

    const handleRetryLoad = () => {
        if (knownAppid === undefined) void refetchSlug();
        if (effectiveAppid) void refetchUnified();
    };

    if (isResolvingInitial) {
        return (
            <div className="w-full pb-24 animate-fade-in bg-background min-h-screen text-text">
                <div className="w-full py-1.5 bg-primary/10 text-primary text-xs font-medium text-center flex items-center justify-center gap-2">
                    <Spinner size="xs" />
                    <span>{t("game.syncingGameData")}</span>
                </div>
                <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 flex flex-col gap-8">
                    <Skeleton className="h-72 rounded-2xl border border-border/15" />
                    <Skeleton className="h-10 w-80 rounded-lg" />
                    <div className="flex flex-col lg:flex-row gap-10">
                        <Skeleton className="flex-1 h-80 rounded-xl" />
                        <Skeleton className="w-full lg:w-80 h-64 rounded-xl" />
                    </div>
                </div>
            </div>
        );
    }

    if (isNotFoundOrFailed) {
        return (
            <div className="w-full pb-24 animate-fade-in bg-background min-h-[70vh] flex items-center justify-center px-4">
                <div className="max-w-md w-full flex flex-col items-center gap-3">
                    <ErrorState
                        variant="default"
                        icon={is404Error ? <GameController className="w-6 h-6" /> : undefined}
                        title={is404Error ? t("game.notFoundTitle") : t("game.myGames.loadErrorTitle")}
                        message={is404Error ? t("game.notFoundDesc") : t("game.loadErrorDesc")}
                        onRetry={!is404Error ? handleRetryLoad : undefined}
                        retryLabel={t("game.myGames.retry")}
                    />
                    <button
                        type="button"
                        onClick={() => navigate({ to: "/game" })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface hover:bg-surface-hover text-text border border-border/30 text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
                        <span>{t("game.backToHub")}</span>
                    </button>
                </div>
            </div>
        );
    }

    const isSyncingUnified = !unifiedData && isUnifiedLoading;

    return (
        <div className="w-full pb-24 animate-fade-in bg-background min-h-screen text-text">
            {/* Syncing Indicator when partial DB data is ready and Steam detail is loading */}
            {isSyncingUnified && (
                <div className="w-full py-1.5 bg-primary/10 text-primary text-xs font-medium text-center flex items-center justify-center gap-2">
                    <Spinner size="xs" />
                    <span>{t("game.syncingGameData")}</span>
                </div>
            )}

            {/* Back to Games Navigation */}
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-1">
                <button
                    type="button"
                    onClick={() => navigate({ to: "/game" })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                >
                    <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
                    <span>{t("game.backToHub", { defaultValue: "Back to Games" })}</span>
                </button>
            </div>

            {/* 1. GAME HERO */}
            <GameHero
                game={game}
                isFollowing={isFollowing}
                onToggleFollow={handleToggleFollow}
                isInLibrary={isInLibrary}
                isAddingToLibrary={isSavingLibrary}
                onLibraryAction={handleLibraryAction}
                isCommunityJoined={isCommunityJoined}
                isTogglingCommunity={isTogglingCommunity}
                onCommunityAction={handleCommunityAction}
            />

            {/* 2. SUB-TABS NAVIGATION */}
            <GameTabs
                activeTab={activeTab}
                onTabChange={handleTabChange}
            />

            {/* 3. MAIN CONTENT: TWO-COLUMN LAYOUT (~70% Main, ~30% Sidebar) */}
            <div className="flex flex-col lg:flex-row gap-10 max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
                {/* Left Column: Active Tab Content */}
                <div
                    role="tabpanel"
                    id={`game-panel-${activeTab}`}
                    aria-labelledby={`game-tab-${activeTab}`}
                    className="flex-1 min-w-0"
                >
                    {activeTab === "overview" && (
                        <GameOverviewTab
                            game={game}
                            relatedPosts={relatedPosts}
                            relatedGames={relatedGames}
                            onViewCommunity={resolvedCommunityId ? handleOpenCommunityHub : undefined}
                            onNavigateToTab={handleTabChange}
                        />
                    )}

                    {activeTab === "updates" && (
                        <GamePatchNotesTab game={game} gameAppid={effectiveAppid || 0} />
                    )}

                    {activeTab === "discussions" && (
                        <GameDiscussionsTab
                            game={game}
                            posts={relatedPosts}
                            communityId={resolvedCommunityId || game.communityId}
                            isLoading={isDiscussionsLoading}
                            isError={isDiscussionsError}
                            onRetry={() => void refetchDiscussions()}
                            onCreatePost={handleCreateDiscussionPost}
                            onViewCommunityFeed={resolvedCommunityId ? handleOpenCommunityHub : undefined}
                        />
                    )}
                </div>

                {/* Right Column: Game Info & Community Widget Sidebar */}
                <GameSidebar
                    game={game}
                    community={sidebarCommunity}
                    isCommunityJoined={isCommunityJoined}
                    isTogglingCommunity={isTogglingCommunity}
                    onCommunityAction={handleToggleJoinCommunity}
                    onOpenCommunity={resolvedCommunityId ? handleOpenCommunityHub : undefined}
                />
            </div>

            {isLibraryModalOpen && ownedLibraryEntry && (
                <LibraryGameModal
                    isOpen={isLibraryModalOpen}
                    onClose={() => {
                        if (!isSavingLibrary) setIsLibraryModalOpen(false);
                    }}
                    editingEntry={ownedLibraryEntry}
                    catalogGames={[game]}
                    existingLibraryGames={Array.isArray(myLibraryGames) ? myLibraryGames : []}
                    isSubmitting={isSavingLibrary}
                    onSave={async ({ id, dto }) => {
                        await saveLibraryGame({ id, dto });
                        toast.success(t("game.myGames.updatedSuccess"));
                    }}
                />
            )}
        </div>
    );
};
