import { lazy, Suspense, useState, useMemo } from "react";
import { useNavigate, useLocation } from "@tanstack/react-router";
import {
    House as Home,
    GameController as Gamepad2,
    Users,
    UsersThree,
    CaretDown as ChevronDown,
    ShieldCheck,
    Flag,
    CaretRight as ChevronRight,
} from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useCommunitiesStore } from "@/features/community/store/useCommunitiesStore";
import { useAuthStore } from "@/features/auth";
import { useShortcutsStore } from "@/shared/store/useShortcutsStore";
import { useGameStore } from "@/features/game/store/useGameStore";
import { extractGamesList, resolveLeftBarShortcutGames } from "@/features/game/utils/gameHubHelpers";
import { type GameData } from "@/features/game/types";
import { useReportsQuery, useGamesQuery, useMyLibraryGamesQuery, useMySteamStatusQuery } from "@/shared/api/useQueries";
import { extractReportList, isApiEnabled } from "@/shared/api";
import { mapGameDtoToGameData } from "@/shared/api/types";
import { cn } from "@/shared/utils/cn";
import { getAdminAppUrl, isMainProductionHost } from "@/shared/config/adminHost";
import { type LegalDocType } from "@/shared/constants/legal";

const LazyLegalModal = lazy(() =>
    import("@/shared/components/legal/LegalModal").then((m) => ({ default: m.LegalModal }))
);

export const LeftBar = () => {
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const { t } = useTranslation();

    const isLoggedIn = useAuthStore((state) => Boolean(state.user));
    const userRole = useAuthStore((state) => state.user?.role?.toLowerCase());
    const isAdmin = userRole === "admin";
    const isModerator = userRole === "moderator";
    const canAccessStaffModeration = isAdmin || isModerator;
    const [legalModalOpen, setLegalModalOpen] = useState(false);
    const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType>("terms");

    // Collapsible state for Favorite Games within Game tab
    const [isGamesExpanded, setIsGamesExpanded] = useState<boolean>(true);

    // Communities Store
    const communities = useCommunitiesStore((state) => state.communities);
    const joinedCommunityIds = useCommunitiesStore((state) => state.joinedCommunityIds);

    // Games Store - only display games the user has explicitly pinned or followed
    const quickAccessSlugs = useGameStore((state) => state.quickAccessSlugs);

    const userGameSlugs = useMemo(() => {
        if (!isLoggedIn) return [];
        return Array.isArray(quickAccessSlugs) ? quickAccessSlugs : [];
    }, [isLoggedIn, quickAccessSlugs]);

    // Fetch Steam link status first so pinned shortcuts only resolve when Steam is linked
    const { data: steamStatus } = useMySteamStatusQuery({
        enabled: isLoggedIn && userGameSlugs.length > 0,
        includeGames: true,
    });

    const isSteamLinked = Boolean(steamStatus?.linked);

    // Fetch live games from API only if the user has shortcuts to resolve and Steam is linked
    const { data: rawGamesData } = useGamesQuery(
        userGameSlugs.length > 0 ? { limit: 50 } : undefined,
        { enabled: userGameSlugs.length > 0 && isSteamLinked && isApiEnabled() }
    );

    const { data: myLibraryGames = [] } = useMyLibraryGamesQuery({
        enabled: isLoggedIn && userGameSlugs.length > 0 && isSteamLinked,
    });

    const serverGames = useMemo<GameData[]>(() => {
        if (!rawGamesData || userGameSlugs.length === 0) return [];
        const items = extractGamesList(rawGamesData);
        if (items.length === 0) return [];
        return items.map((item) => mapGameDtoToGameData(item));
    }, [rawGamesData, userGameSlugs]);

    // Favorite / Pinned games list - only shown when Steam is linked
    const displayedGames = useMemo<GameData[]>(() => {
        if (!steamStatus?.linked) return [];
        return resolveLeftBarShortcutGames(
            userGameSlugs,
            serverGames,
            Array.isArray(myLibraryGames) ? myLibraryGames : [],
            steamStatus.games ?? []
        );
    }, [userGameSlugs, serverGames, myLibraryGames, steamStatus]);

    const hasGames = displayedGames.length > 0;

    // Active Route flags
    const isHomeActive = pathname === "/";
    const isGameActive = pathname.startsWith("/game");
    const isGameHubActive = pathname === "/game";
    const isCommunityActive = pathname.startsWith("/community") && !pathname.includes("manage-");
    const isSquadActive = pathname.startsWith("/squad");
    const activeAdminTab =
        typeof (search as { tab?: unknown })?.tab === "string"
            ? (search as { tab?: string }).tab
            : undefined;
    const isAdminReportsActive = pathname.startsWith("/admin") && activeAdminTab === "reports";
    const isAdminDashboardActive = pathname.startsWith("/admin") && activeAdminTab !== "reports";

    const { data: reportsData } = useReportsQuery({ status: "pending", limit: 50 }, { enabled: isAdmin });
    const pendingReportsCount = useMemo(() => {
        if (!isAdmin) return 0;
        return extractReportList(reportsData).filter((r) => r.status === "pending").length;
    }, [isAdmin, reportsData]);

    // Joined communities list
    const joinedCommunities = useMemo(() => {
        if (!isLoggedIn) return [];
        const joinedSet = new Set(joinedCommunityIds.map((id) => String(id).toLowerCase()));
        return communities.filter(
            (c) => c.joined || c.isJoined || joinedSet.has(String(c.id).toLowerCase())
        );
    }, [communities, joinedCommunityIds, isLoggedIn]);



    return (
        <div className="w-full h-full flex flex-col justify-between select-none py-1 min-h-0 text-text">
            {/* SCROLLABLE TOP CONTENT: NAV, SHORTCUTS, ADMIN */}
            <div className="flex-1 overflow-y-auto scrollbar-none min-h-0 flex flex-col gap-0 pr-1">
                
                {/* 1. PRIMARY NAVIGATION */}
                <div className="flex flex-col gap-0.5 px-1 pb-3">
                    {/* HOME TAB */}
                    <button
                        type="button"
                        aria-current={isHomeActive ? "page" : undefined}
                        onClick={() => navigate({ to: "/" })}
                        className={cn(
                            "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                            isHomeActive
                                ? "bg-surface dark:bg-surface-active text-primary dark:text-text font-semibold shadow-xs"
                                : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                        )}
                    >
                        <Home className={cn("w-4 h-4 shrink-0", isHomeActive ? "text-primary dark:text-text" : "text-text-muted")} />
                        <span className="flex-1 text-left">{t("common.home", { defaultValue: "Trang chủ" })}</span>
                    </button>

                    {/* GAME TAB (Shows collapsible games & arrow down ONLY when server data exists) */}
                    {hasGames ? (
                        <div className="flex flex-col">
                            <div
                                className={cn(
                                    "w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 cursor-pointer select-none",
                                    isGameHubActive
                                        ? "bg-surface dark:bg-surface-active text-primary dark:text-text font-semibold shadow-xs"
                                        : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                                )}
                            >
                                {/* Click on Game Label -> Navigates to /game */}
                                <button
                                    type="button"
                                    aria-current={isGameHubActive ? "page" : undefined}
                                    onClick={() => {
                                        navigate({ to: "/game" });
                                        if (!isGamesExpanded) setIsGamesExpanded(true);
                                    }}
                                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                >
                                    <Gamepad2 className={cn("w-4 h-4 shrink-0", isGameActive ? "text-primary dark:text-text" : "text-text-muted")} />
                                    <span className="truncate">{t("common.game", { defaultValue: "Trò chơi" })}</span>
                                </button>

                                {/* Arrow to toggle favorite games (No count number) */}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsGamesExpanded((prev) => !prev);
                                    }}
                                    className="p-1 rounded-md hover:bg-surface-hover text-text-muted hover:text-text transition-colors cursor-pointer shrink-0 ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                    title={isGamesExpanded ? t("common.collapseFavoriteGames") : t("common.expandFavoriteGames")}
                                >
                                    <ChevronDown weight="bold"
                                        className={cn(
                                            "size-3.5 transition-transform duration-200",
                                            isGamesExpanded ? "rotate-0" : "-rotate-90"
                                        )}
                                    />
                                </button>
                            </div>

                            {/* Collapsible Favorite Games List (Clean, NO stars, NO rating numbers, NO hover scale) */}
                            <div
                                className={cn(
                                    "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                                    isGamesExpanded
                                        ? "grid-rows-[1fr] opacity-100"
                                        : "grid-rows-[0fr] opacity-0 pointer-events-none"
                                )}
                                aria-hidden={!isGamesExpanded}
                            >
                                <div className="overflow-hidden min-h-0">
                                    <div className="flex flex-col gap-0.5 pl-6 pr-1 pt-1 pb-1">
                                        {displayedGames.map((game) => {
                                            const isThisGameActive = pathname.startsWith(`/game/${game.slug}`);
                                            return (
                                                <button
                                                    key={game.slug}
                                                    type="button"
                                                    aria-current={isThisGameActive ? "page" : undefined}
                                                    onClick={() => navigate({ to: "/game/$gameSlug", params: { gameSlug: game.slug } })}
                                                    className={cn(
                                                        "w-full flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                                        isThisGameActive
                                                            ? "bg-surface dark:bg-surface-active text-primary dark:text-text font-semibold shadow-xs"
                                                            : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                                                    )}
                                                >
                                                    <img
                                                        src={game.iconUrl || game.logoUrl || game.bannerUrl}
                                                        alt={game.name}
                                                        width={16}
                                                        height={16}
                                                        className="w-4 h-4 rounded-[4px] object-cover bg-surface-hover shrink-0 border border-border/50"
                                                        onError={(e) => {
                                                            (e.currentTarget as HTMLImageElement).style.display = "none";
                                                        }}
                                                    />
                                                    <span className="truncate flex-1 text-left text-[12px]">
                                                        {game.name}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <button
                            type="button"
                            aria-current={isGameActive ? "page" : undefined}
                            onClick={() => navigate({ to: "/game" })}
                            className={cn(
                                "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                isGameActive
                                    ? "bg-surface dark:bg-surface-active text-primary dark:text-text font-semibold shadow-xs"
                                    : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                            )}
                        >
                            <Gamepad2 className={cn("w-4 h-4 shrink-0", isGameActive ? "text-primary dark:text-text" : "text-text-muted")} />
                            <span className="flex-1 text-left">{t("common.game", { defaultValue: "Trò chơi" })}</span>
                        </button>
                    )}

                    {/* COMMUNITY TAB */}
                    <button
                        type="button"
                        aria-current={isCommunityActive ? "page" : undefined}
                        onClick={() => navigate({ to: "/community" })}
                        className={cn(
                            "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                            isCommunityActive
                                ? "bg-surface dark:bg-surface-active text-primary dark:text-text font-semibold shadow-xs"
                                : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                        )}
                    >
                        <Users className={cn("w-4 h-4 shrink-0", isCommunityActive ? "text-primary dark:text-text" : "text-text-muted")} />
                        <span className="flex-1 text-left">{t("common.community", { defaultValue: "Cộng đồng" })}</span>
                    </button>

                    {/* SQUAD / LFG TAB */}
                    <button
                        type="button"
                        aria-current={isSquadActive ? "page" : undefined}
                        onClick={() => navigate({ to: "/squad" })}
                        className={cn(
                            "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                            isSquadActive
                                ? "bg-surface dark:bg-surface-active text-primary dark:text-text font-semibold shadow-xs"
                                : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                        )}
                    >
                        <UsersThree className={cn("w-4 h-4 shrink-0", isSquadActive ? "text-primary dark:text-text" : "text-text-muted")} />
                        <span className="flex-1 text-left">{t("common.squad", { defaultValue: "Tìm đội (LFG)" })}</span>
                    </button>
                </div>

                {/* 2. YOUR SHORTCUTS */}
                <div className="border-t border-border/80 pt-3 mt-1">
                    <div className="px-4 pb-2">
                        <p className="text-xs font-semibold text-text-muted">
                            {t("common.yourShortcuts", { defaultValue: "Your Shortcuts" })}
                        </p>
                    </div>

                    <div className="flex flex-col gap-0.5 px-1 pb-1">
                        {joinedCommunities.length > 0 ? (
                            <>
                                {joinedCommunities.slice(0, 5).map((c, idx) => {
                                    const isThisCommActive = pathname.startsWith(`/community/${c.id}`);
                                    return (
                                        <button
                                            key={`${c.id}-${idx}`}
                                            type="button"
                                            aria-current={isThisCommActive ? "page" : undefined}
                                            onClick={() => navigate({ to: "/community/$communityId", params: { communityId: String(c.id) } })}
                                            className={cn(
                                                "w-full flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                                isThisCommActive
                                                    ? "bg-surface dark:bg-surface-active text-primary dark:text-text font-semibold shadow-xs"
                                                    : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                                            )}
                                        >
                                            {c.logo ? (
                                                <img
                                                    src={c.logo}
                                                    alt={c.name}
                                                    width={20}
                                                    height={20}
                                                    className="w-5 h-5 rounded-[5px] object-cover bg-surface-hover shrink-0 border border-border/50"
                                                />
                                            ) : (
                                                <span className="w-5 h-5 rounded-[5px] bg-primary/15 text-primary flex items-center justify-center font-bold text-[10px] shrink-0">
                                                    {c.name.charAt(0).toUpperCase()}
                                                </span>
                                            )}
                                            <span className="truncate flex-1 text-left text-[12px] sm:text-[13px]">{c.name}</span>
                                        </button>
                                    );
                                })}

                                {joinedCommunities.length > 5 && (
                                    <button
                                        type="button"
                                        onClick={() => navigate({ to: "/community" })}
                                        className="w-full text-left px-3 py-1.5 text-[11px] font-bold text-primary hover:underline cursor-pointer transition-colors flex items-center gap-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                    >
                                        <span>{t("common.seeAllCommunities", { defaultValue: "Xem tất cả" })} ({joinedCommunities.length})</span>
                                        <ChevronRight weight="bold" className="w-3 h-3" />
                                    </button>
                                )}
                            </>
                        ) : isLoggedIn ? (
                            <div className="px-4 py-2 text-xs text-text-faint">
                                {t("common.noCommunitiesJoined", { defaultValue: "No communities joined yet" })}
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => navigate({ to: "/community" })}
                                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-primary hover:bg-surface-hover/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <span>{t("common.exploreCommunities", { defaultValue: "Explore communities" })}</span>
                                <ChevronRight weight="bold" className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                        )}
                    </div>
                </div>

                {/* 3. ADMIN / MODERATION (Chỉ hiển thị với Admin & Moderator) */}
                {canAccessStaffModeration && (
                    <div className="border-t border-border/80 pt-3 mt-2 px-1 flex flex-col gap-0.5">
                        <div className="px-3 pb-1.5">
                            <p className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>{t("common.adminSection", { defaultValue: "Quản trị hệ thống" })}</span>
                            </p>
                        </div>

                        {isAdmin && (
                            <button
                                type="button"
                                aria-current={isAdminReportsActive ? "page" : undefined}
                                onClick={() => {
                                    if (isMainProductionHost()) {
                                        window.location.assign(getAdminAppUrl("reports"));
                                        return;
                                    }
                                    navigate({ to: "/admin", search: { tab: "reports" } as Record<string, unknown> });
                                }}
                                className={cn(
                                    "w-full flex items-center justify-between py-2 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                    isAdminReportsActive
                                        ? "bg-rose-500/15 text-rose-400 shadow-xs"
                                        : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                                )}
                                title={t("common.manageReports", { defaultValue: "Xem các báo cáo vi phạm cần xử lý" })}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Flag className="w-4 h-4 shrink-0 text-rose-400" />
                                    <span className="truncate">{t("common.reports", { defaultValue: "Báo cáo vi phạm" })}</span>
                                </div>
                                {pendingReportsCount > 0 && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-mono font-bold">
                                        {pendingReportsCount}
                                    </span>
                                )}
                            </button>
                        )}

                        <button
                            type="button"
                            aria-current={isAdminDashboardActive ? "page" : undefined}
                            onClick={() => {
                                if (isMainProductionHost()) {
                                    window.location.assign(
                                        getAdminAppUrl(isAdmin ? undefined : "credibility")
                                    );
                                    return;
                                }
                                navigate(
                                    isAdmin
                                        ? { to: "/admin" }
                                        : { to: "/admin", search: { tab: "credibility" } as Record<string, unknown> }
                                );
                            }}
                            className={cn(
                                "w-full flex items-center gap-2.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                isAdminDashboardActive
                                    ? "bg-surface-active text-text shadow-xs"
                                    : "text-text-muted hover:text-text hover:bg-surface-hover/70"
                            )}
                            title={t("common.adminDashboard", { defaultValue: "Bảng điều khiển quản trị" })}
                        >
                            <ShieldCheck className="w-4 h-4 shrink-0 text-primary" />
                            <span className="truncate">{t("common.adminDashboard", { defaultValue: "Bảng điều khiển Admin" })}</span>
                        </button>
                    </div>
                )}
            </div>

            {/* 4. FOOTER: LEGAL & POLICY LINKS */}
            <div className="shrink-0 px-3 pt-2 pb-2 text-[11px] text-text-muted/70 leading-tight select-none border-t border-border/40">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0 leading-tight">
                    <button
                        type="button"
                        onClick={() => {
                            setActiveLegalDoc("privacy");
                            setLegalModalOpen(true);
                        }}
                        className="hover:underline text-text-muted hover:text-text cursor-pointer transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        {t("common.privacyPolicy", { defaultValue: "Privacy Policy" })}
                    </button>
                    <span className="text-text-faint/60">·</span>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveLegalDoc("terms");
                            setLegalModalOpen(true);
                        }}
                        className="hover:underline text-text-muted hover:text-text cursor-pointer transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        {t("common.termsOfService", { defaultValue: "Terms of Service" })}
                    </button>
                    <span className="text-text-faint/60">·</span>
                    <button
                        type="button"
                        onClick={() => {
                            setActiveLegalDoc("cookies");
                            setLegalModalOpen(true);
                        }}
                        className="hover:underline text-text-muted hover:text-text cursor-pointer transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        {t("common.cookiePolicy", { defaultValue: "Cookie Policy" })}
                    </button>
                    <span className="text-text-faint/60">·</span>
                    <button
                        type="button"
                        onClick={() => useShortcutsStore.getState().openCheatsheet()}
                        className="hover:underline text-text-muted hover:text-text cursor-pointer transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        {t("common.shortcuts", { defaultValue: "Shortcuts" })} (?)
                    </button>
                </div>
                <div className="text-[11px] text-text-faint mt-1 font-sans leading-tight">
                    © {new Date().getFullYear()} Ludon, Inc.
                </div>
            </div>

            {/* Legal Terms & Privacy Modal (lazy-loaded on click) */}
            {legalModalOpen && (
                <Suspense fallback={null}>
                    <LazyLegalModal
                        isOpen={legalModalOpen}
                        onClose={() => setLegalModalOpen(false)}
                        docType={activeLegalDoc}
                    />
                </Suspense>
            )}
        </div>
    );
};
