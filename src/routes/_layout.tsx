// src/routes/_layout.tsx
import { createFileRoute, Outlet, redirect, useLocation } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { Header } from '@/shared/components/header/Header'
import { LeftBar } from '@/shared/components/sidebars/LeftBar'
import { MobileBottomNav } from '@/shared/components/sidebars/MobileBottomNav'
import { RightBar } from '@/shared/components/sidebars/RightBar'
import { useSidebarStore } from '@/shared/store/useSidebarStore'
import { useThemeStore } from '@/shared/store/useThemeStore'
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { X as faXmark } from "@phosphor-icons/react";
import { useTranslation } from '@/shared/hooks/useTranslate'
import { useGlobalShortcuts } from '@/shared/hooks/useGlobalShortcuts';
import { GoToIndicator } from '@/shared/components/shortcuts/GoToIndicator';
import { useRegisterOverlay } from '@/shared/utils/overlayManager';
import { useAuthStore } from '@/features/auth';
import { useCommunitiesStore } from '@/features/community';
import { useGameStore } from '@/features/game';
import { useCommunitiesQuery, useUserSettingsQuery } from '@/shared/api/useQueries';
import { useCreatePostModalStore } from '@/features/feed/store/useCreatePostModalStore';
import { useShortcutsStore } from '@/shared/store/useShortcutsStore';
import { BackendWakeBanner } from '@/shared/components/ui/BackendWakeBanner';
import { Spinner } from '@/shared/components/ui';
import { FEATURE_FLAGS } from '@/shared/config/featureFlags';
import { isAdminSubdomain } from '@/shared/config/adminHost';

const LazyAdminDashboardPage = lazy(() =>
    import('@/features/admin/components/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);

const LazyCreatePostModal = lazy(() =>
    import('@/features/feed/components/create-post/CreatePostModal').then((m) => ({ default: m.CreatePostModal }))
);
const LazyShortcutsCheatsheetModal = lazy(() =>
    import('@/shared/components/shortcuts/ShortcutsCheatsheetModal').then((m) => ({ default: m.ShortcutsCheatsheetModal }))
);
const LazyVerifyNoticeModal = lazy(() =>
    import('@/features/auth/components/VerifyNoticeModal').then((m) => ({ default: m.VerifyNoticeModal }))
);

const MAX_SCROLL_HISTORY = 30
const scrollPositions = new Map<string, number>()

function saveScrollPosition(key: string, top: number) {
    if (scrollPositions.has(key)) {
        scrollPositions.delete(key)
    }
    scrollPositions.set(key, top)
    if (scrollPositions.size > MAX_SCROLL_HISTORY) {
        const oldestKey = scrollPositions.keys().next().value
        if (oldestKey !== undefined) {
            scrollPositions.delete(oldestKey)
        }
    }
}

export const Route = createFileRoute('/_layout')({
    beforeLoad: ({ location }) => {
        if (isAdminSubdomain() && location.pathname !== '/') {
            throw redirect({ to: '/', replace: true })
        }
    },
    component: LayoutRouteComponent,
})

function LayoutRouteComponent() {
    if (isAdminSubdomain()) {
        return (
            <Suspense
                fallback={
                    <div className="min-h-screen bg-bg flex items-center justify-center p-8">
                        <Spinner size="md" className="text-primary" />
                    </div>
                }
            >
                <LazyAdminDashboardPage />
            </Suspense>
        )
    }
    return <MainLayout />
}

function MainLayout() {
    const { t } = useTranslation()
    // 1. Lấy thông tin route hiện tại
    const { pathname } = useLocation()
    
    // 2. Ref trỏ đến container chứa thanh cuộn
    const scrollContainerRef = useRef<HTMLDivElement>(null)

    const isLoggedIn = useAuthStore((state) => Boolean(state.user))
    const syncJoinedCommunities = useCommunitiesStore((state) => state.syncJoinedCommunities)
    const setFollowedSlugs = useGameStore((state) => state.setFollowedSlugs)
    const setQuickAccessSlugs = useGameStore((state) => state.setQuickAccessSlugs)

    // Synchronize joined communities globally whenever user is logged in
    const { data: rawJoinedData } = useCommunitiesQuery(
        { type: "joined", limit: 50 },
        { enabled: isLoggedIn }
    )

    // Synchronize followed & quick-access games from backend user settings
    const { data: mySettings } = useUserSettingsQuery({ enabled: isLoggedIn })

    useEffect(() => {
        if (rawJoinedData) {
            syncJoinedCommunities(rawJoinedData)
        }
    }, [rawJoinedData, syncJoinedCommunities])

    useEffect(() => {
        if (!mySettings) return
        if (Array.isArray(mySettings.followedGameSlugs)) {
            setFollowedSlugs(mySettings.followedGameSlugs)
        }
        if (Array.isArray(mySettings.quickAccessSlugs)) {
            setQuickAccessSlugs(mySettings.quickAccessSlugs)
        }
        const themeStore = useThemeStore.getState()
        if (mySettings.theme) {
            const mappedTheme = mySettings.theme === 'system' ? 'auto' : mySettings.theme
            if (mappedTheme !== themeStore.mode) {
                themeStore.setThemeMode(mappedTheme)
            }
        }
        if (mySettings.language && (mySettings.language === 'en' || mySettings.language === 'vi')) {
            if (mySettings.language !== themeStore.language) {
                themeStore.setLanguage(mySettings.language)
            }
        }
    }, [mySettings, setFollowedSlugs, setQuickAccessSlugs])

    const isLeftOpen = useSidebarStore((state) => state.isLeftOpen)
    const isRightOpen = useSidebarStore((state) => state.isRightOpen)
    const closeLeft = useSidebarStore((state) => state.closeLeft)
    const closeRight = useSidebarStore((state) => state.closeRight)

    const isFullBleed = pathname.startsWith('/messages');
    const isGameDetail = pathname.startsWith('/game/') && pathname !== '/game';

    const hideSidebars = 
        pathname.startsWith('/settings') || 
        isFullBleed ||
        isGameDetail ||
        pathname.startsWith('/profile') || 
        (pathname.startsWith('/community') && pathname !== '/community')

    const pathnameRef = useRef(pathname)
    const prevPathnameRef = useRef(pathname)
    const isTransitioningRef = useRef(false)
    const isPopStateRef = useRef(false)

    // Detect popstate (browser back/forward button or history.back)
    useEffect(() => {
        const handlePopState = () => {
            isPopStateRef.current = true;
        };
        window.addEventListener('popstate', handlePopState);
        return () => {
            window.removeEventListener('popstate', handlePopState);
        };
    }, []);

    // Track active scrolling on the container
    useEffect(() => {
        pathnameRef.current = pathname;
        const container = scrollContainerRef.current;
        if (!container) return;

        const handleScroll = () => {
            if (!isTransitioningRef.current && pathnameRef.current === pathname) {
                saveScrollPosition(pathname, container.scrollTop);
            }
        };

        container.addEventListener('scroll', handleScroll, { passive: true });
        return () => {
            container.removeEventListener('scroll', handleScroll);
        };
    }, [pathname, hideSidebars]);

    // Handle route transitions
    useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) {
            closeLeft();
            closeRight();
            return;
        }

        // Save scroll of previous route before handling new route
        if (prevPathnameRef.current && prevPathnameRef.current !== pathname) {
            if (container.scrollTop > 0) {
                scrollPositions.set(prevPathnameRef.current, container.scrollTop);
                sessionStorage.setItem('scroll_pos_' + prevPathnameRef.current, String(container.scrollTop));
            }
        }
        prevPathnameRef.current = pathname;

        isTransitioningRef.current = true;

        const isPop = isPopStateRef.current;
        isPopStateRef.current = false; // Reset pop state flag

        // If navigated via PUSH (normal click) or to a post detail page, ALWAYS scroll to top!
        const isPostDetail = pathname.startsWith('/post/');
        const memorySavedScroll = scrollPositions.get(pathname);
        const sessionSavedScroll = Number(sessionStorage.getItem('scroll_pos_' + pathname) || 0);
        const savedScroll = memorySavedScroll && memorySavedScroll > 0 ? memorySavedScroll : sessionSavedScroll;
        const returningPostId = sessionStorage.getItem('returning_from_post_id');

        if (isPop && !isPostDetail && (savedScroll > 0 || returningPostId)) {
            let attempts = 0;
            const tryRestore = () => {
                const c = scrollContainerRef.current;
                if (!c) return;

                if (savedScroll > 0) {
                    c.scrollTop = savedScroll;
                }

                if (returningPostId && c.scrollTop < savedScroll) {
                    const postEl = document.getElementById(`post-article-${returningPostId}`);
                    if (postEl) {
                        postEl.scrollIntoView({ block: 'center' });
                    }
                }

                const reached = savedScroll > 0 ? c.scrollTop >= savedScroll - 2 : true;
                if (!reached && attempts < 35) {
                    attempts++;
                    requestAnimationFrame(tryRestore);
                } else {
                    isTransitioningRef.current = false;
                    if (returningPostId) {
                        sessionStorage.removeItem('returning_from_post_id');
                    }
                }
            };
            requestAnimationFrame(tryRestore);
        } else {
            // New navigation or post detail: reset to top immediately
            container.scrollTop = 0;
            window.scrollTo(0, 0);
            requestAnimationFrame(() => {
                if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollTop = 0;
                }
                setTimeout(() => {
                    isTransitioningRef.current = false;
                }, 50);
            });
        }

        closeLeft();
        closeRight();
    }, [pathname, hideSidebars, closeLeft, closeRight]);

    useGlobalShortcuts();

    useRegisterOverlay({
        id: "mobile-left-sidebar",
        isOpen: isLeftOpen,
        onClose: closeLeft,
        priority: 80,
    });

    useRegisterOverlay({
        id: "mobile-right-sidebar",
        isOpen: !hideSidebars && isRightOpen,
        onClose: closeRight,
        priority: 80,
    });

    const isCreatePostOpen = useCreatePostModalStore((s) => s.isOpen);
    const isCheatsheetOpen = useShortcutsStore((s) => s.isCheatsheetOpen);
    const isVerifyModalOpen = useAuthStore((s) => s.isVerifyModalOpen);

    return (
        <div className="flex flex-col relative w-full h-screen overflow-hidden bg-bg text-text">
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
            >
                {t("common.skipToContent", { defaultValue: "Skip to main content" })}
            </a>
            <Header />
            {isCreatePostOpen && (
                <Suspense fallback={null}>
                    <LazyCreatePostModal />
                </Suspense>
            )}
            {isCheatsheetOpen && (
                <Suspense fallback={null}>
                    <LazyShortcutsCheatsheetModal />
                </Suspense>
            )}
            <GoToIndicator />
            {FEATURE_FLAGS.backendWakeBanner && <BackendWakeBanner />}
            {isVerifyModalOpen && (
                <Suspense fallback={null}>
                    <LazyVerifyNoticeModal />
                </Suspense>
            )}

            {/* Left Sidebar Drawer (mobile on standard routes, all viewports on full-width detail routes) */}
            {isLeftOpen && (
                <div className={hideSidebars ? "fixed inset-0 z-[150] flex" : "fixed inset-0 z-[150] lg:hidden flex"}>
                    <div 
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" 
                        onClick={closeLeft}
                    />
                    <aside
                        role="dialog"
                        aria-modal="true"
                        aria-label={t('common.navigation', { defaultValue: 'Navigation' })}
                        className="relative w-72 max-w-[85vw] h-full bg-surface border-r border-border p-4 flex flex-col z-10 shadow-2xl animate-slide-right overscroll-contain"
                    >
                        <div className="shrink-0 flex items-center justify-between pb-3 mb-3 border-b border-border">
                            <p className="font-extrabold text-primary text-lg">{t('common.navigation', { defaultValue: 'Navigation' })}</p>
                            <button
                                type="button"
                                onClick={closeLeft}
                                aria-label={t('common.close', { defaultValue: 'Close' })}
                                className="w-8 h-8 rounded-full bg-surface-hover flex items-center justify-center text-text-muted hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <FontAwesomeIcon icon={faXmark} />
                            </button>
                        </div>
                        <div className="flex-1 min-h-0 flex flex-col">
                            <LeftBar />
                        </div>
                    </aside>
                </div>
            )}

            {/* Mobile Right Sidebar */}
            {!hideSidebars && isRightOpen && (
                <div className="fixed inset-0 z-[150] xl:hidden flex justify-end">
                    <div 
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" 
                        onClick={closeRight}
                    />
                    <aside
                        role="dialog"
                        aria-modal="true"
                        aria-label={t('common.trending', { defaultValue: 'Xu hướng' })}
                        className="relative w-72 max-w-[85vw] h-full bg-surface border-l border-border p-4 overflow-y-auto overscroll-contain z-10 shadow-2xl animate-slide-left"
                    >
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-border">
                            <p className="font-extrabold text-primary text-lg">{t('common.trending', { defaultValue: 'Xu hướng' })}</p>
                            <button
                                type="button"
                                onClick={closeRight}
                                aria-label={t('common.close', { defaultValue: 'Close' })}
                                className="w-8 h-8 rounded-full bg-surface-hover flex items-center justify-center text-text-muted hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <FontAwesomeIcon icon={faXmark} />
                            </button>
                        </div>
                        <RightBar />
                    </aside>
                </div>
            )}

            
            {isFullBleed ? (
                /* Full-bleed edge-to-edge workspace (no outer padding, no max-width gutter) */
                <div
                    ref={scrollContainerRef}
                    data-scroll-container
                    className="flex-1 min-h-0 w-full h-full overflow-hidden"
                >
                    <main id="main-content" tabIndex={-1} key={pathname} className="w-full h-full focus:outline-none">
                        <Outlet />
                    </main>
                </div>
            ) : isGameDetail ? (
                /* Full-bleed scrollable game extension page under Header (inner max-w handled by GameDetail) */
                <div
                    ref={scrollContainerRef}
                    data-scroll-container
                    className="flex-1 min-h-0 w-full h-full overflow-y-auto overflow-x-hidden pb-16 md:pb-0"
                >
                    <main id="main-content" tabIndex={-1} key={pathname} className="w-full animate-fade-in focus:outline-none">
                        <Outlet />
                    </main>
                </div>
            ) : hideSidebars ? (
                /* Full-width scroll container when sidebars are hidden */
                <div 
                    ref={scrollContainerRef} 
                    data-scroll-container
                    className="flex-1 min-h-0 w-full h-full overflow-y-auto overflow-x-hidden"
                >
                    <div className="w-full max-w-[1280px] mx-auto px-3 sm:px-4 md:px-6 py-3 pb-20 md:pb-12">
                        <main id="main-content" tabIndex={-1} key={pathname} className="w-full animate-fade-in focus:outline-none">
                            <Outlet />
                        </main>
                    </div>
                </div>
            ) : (
                /* Multi-column layout with fixed sidebars & independent middle scroll area */
                <div className="flex-1 min-h-0 w-full overflow-hidden flex flex-row justify-center">
                    <div className="w-full max-w-[1536px] h-full flex flex-row items-start gap-4 xl:gap-6 px-3 sm:px-4 md:px-6">
                        
                        {/* Left Sidebar - Docked on Pad landscape (lg) & Desktop (xl) */}
                        <aside className="hidden lg:flex shrink-0 w-[220px] xl:w-[240px] h-full py-3 flex-col overflow-y-auto scrollbar-none">
                            <LeftBar />
                        </aside>

                        {/* Main Content - Independent Scroll Area with horizontal padding from sidebars */}
                        <div 
                            ref={scrollContainerRef} 
                            data-scroll-container
                            className="flex-1 min-w-0 h-full overflow-y-auto overflow-x-hidden py-3 pb-20 md:pb-12 lg:px-4 xl:px-6"
                        >
                            <main id="main-content" tabIndex={-1} key={pathname} className="w-full animate-fade-in focus:outline-none">
                                <Outlet />
                            </main>
                        </div>

                        {/* Right Sidebar - Docked only on Desktop (xl) */}
                        <aside className="hidden xl:block shrink-0 xl:w-[240px] h-full py-3 overflow-y-auto scrollbar-none">
                            <RightBar />
                        </aside>

                    </div>
                </div>
            )}
            {!isFullBleed && <MobileBottomNav />}
        </div>
    )
}