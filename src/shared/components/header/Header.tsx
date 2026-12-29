import { useState, useRef, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSidebarStore } from "../../store/useSidebarStore";
import {
    useNotificationStore,
    NotificationDropdown,
    useNotificationSocket,
} from '@/features/notification';
import { useTranslation } from '@/shared/hooks/useTranslate';
import { useClickOutside } from '@/shared/hooks/useClickOutside';
import { useRegisterOverlay } from "@/shared/utils/overlayManager";
import { Search } from '../search/Search';
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Bell as faBell, ChatCircleDots, List as faBars, Fire as faFire, User as faUser, Gear as faGear, SignOut as faRightFromBracket, CaretDown as faChevronDown, Shield as faShieldHalved, MagnifyingGlass as faMagnifyingGlass, X as faXmark } from "@phosphor-icons/react";
import { Sun, Moon, Monitor, Palette, ShieldWarning } from "@phosphor-icons/react";
import { useAuthStore } from '@/features/auth';
import { useMessagesStore } from '@/features/messages/store/useMessagesStore';
import { ENABLE_LANGUAGE_SWITCH, useThemeStore, type ThemeMode } from '@/shared/store/useThemeStore';
import { getCurrentAuthor, useFeedNavigationStore } from "@/features/post";
import { useReportsQuery, useUpdateUserSettingsMutation } from "@/shared/api/useQueries";
import { extractReportList } from "@/shared/api";
import { LudonLogo } from "@/shared/components/logo/LudonLogo";
import { TabBar, UserAvatar } from "@/shared/components/ui";
import { getAdminAppUrl, isMainProductionHost } from "@/shared/config/adminHost";

export const Header = () => {
    const { t } = useTranslation();
    const user = useAuthStore((state) => state.user);
    const customAvatar = useAuthStore((state) => state.customAvatar);
    const logout = useAuthStore((state) => state.logout);
    const isLoggedIn = !!user;
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const theme = useThemeStore((state) => state.theme);
    const themeMode = useThemeStore((state) => state.mode);
    const setThemeMode = useThemeStore((state) => state.setThemeMode);
    const language = useThemeStore((state) => state.language);
    const toggleLanguage = useThemeStore((state) => state.toggleLanguage);
    const updateUserSettingsMutation = useUpdateUserSettingsMutation();
    const isUnverified = Boolean(user && !user.isVerified);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const toggleLeft = useSidebarStore((state) => state.toggleLeft);
    const toggleRight = useSidebarStore((state) => state.toggleRight);
    const { pathname } = useLocation();
    const hideSidebars = 
        pathname.startsWith('/settings') || 
        pathname.startsWith('/messages') ||
        pathname.startsWith('/profile') || 
        (pathname.startsWith('/game') && pathname !== '/game') ||
        (pathname.startsWith('/community') && pathname !== '/community');

    const isNotificationOpen = useNotificationStore((state) => state.isOpen ?? false);
    const setNotificationOpen = useNotificationStore((state) => state.setIsOpen);
    const toggleNotificationOpen = useNotificationStore((state) => state.toggleOpen);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
    const [prevPathname, setPrevPathname] = useState(pathname);
    if (prevPathname !== pathname) {
        setPrevPathname(pathname);
        if (isMobileSearchOpen) {
            setIsMobileSearchOpen(false);
        }
    }
    const userMenuRef = useRef<HTMLDivElement>(null);
    const notificationRef = useRef<HTMLDivElement>(null);
    const unreadCount = useNotificationStore((state) =>
        state.notifications.reduce((acc, n) => (!n.isRead ? acc + 1 : acc), 0)
    );
    const unreadDmCount = useMessagesStore((state) => state.unreadCount);

    useRegisterOverlay({
        id: "header-notifications",
        isOpen: isNotificationOpen,
        onClose: () => setNotificationOpen?.(false),
        priority: 60,
    });

    useRegisterOverlay({
        id: "header-user-menu",
        isOpen: showUserMenu,
        onClose: () => setShowUserMenu(false),
        priority: 50,
    });

    useNotificationSocket(user?.id);

    const displayName = user?.name || user?.username || getCurrentAuthor();
    const avatarUrl =
        user?.avatarUrl ||
        user?.avatar_url ||
        customAvatar ||
        (user?.user_metadata?.avatar_url as string | undefined) ||
        "";

    const normalizedRole = user?.role?.toLowerCase();
    const isAdmin = normalizedRole === "admin";
    const canAccessStaffModeration = isAdmin || normalizedRole === "moderator";

    const { data: reportsData } = useReportsQuery({ status: "pending", limit: 50 }, { enabled: isAdmin });
    const pendingReportsCount = useMemo(() => {
        if (!isAdmin) return 0;
        return extractReportList(reportsData).filter((r) => r.status === "pending").length;
    }, [isAdmin, reportsData]);

    const closeUserMenu = useCallback(() => setShowUserMenu(false), []);
    const closeNotifications = useCallback(() => setNotificationOpen?.(false), [setNotificationOpen]);
    useClickOutside(userMenuRef, closeUserMenu, showUserMenu, { listenEscape: false });
    useClickOutside(notificationRef, closeNotifications, isNotificationOpen, { listenEscape: false });

    const applyThemeMode = (nextMode: ThemeMode) => {
        setThemeMode(nextMode);
        if (isLoggedIn) {
            updateUserSettingsMutation.mutate({
                theme: nextMode === 'auto' ? 'system' : nextMode,
            });
        }
    };

    const handleCycleThemeMode = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (themeMode === 'auto') {
            applyThemeMode('dark');
        } else if (themeMode === 'dark') {
            applyThemeMode('light');
        } else {
            applyThemeMode('auto');
        }
    };

    const handleLogout = async () => {
        setShowUserMenu(false);
        logout();
        try {
            await navigate({ to: "/auth" });
        } catch {
            window.location.href = "/auth";
        }
    };

    const handleLogoClick = () => {
        useFeedNavigationStore.getState().triggerFeedShuffle();
        void queryClient.resetQueries({ queryKey: ["posts", "infinite"] });

        if (pathname === '/') {
            const container = document.querySelector('[data-scroll-container]') as HTMLElement | null;
            if (container) {
                container.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            return;
        }
        void navigate({ to: '/' });
    };

    return (
        <header className="w-full h-16 sticky top-0 z-[60] flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 bg-surface/95 backdrop-blur-md select-none transition-colors border-b border-border shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">

            {/* MOBILE SEARCH OVERLAY MODE */}
            {isMobileSearchOpen ? (
                <div className="w-full flex items-center gap-2 animate-fade-in py-1 h-full">
                    <button
                        type="button"
                        onClick={() => setIsMobileSearchOpen(false)}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        title={t('common.close', { defaultValue: 'Đóng' })}
                        aria-label={t('common.close', { defaultValue: 'Đóng' })}
                    >
                        <FontAwesomeIcon icon={faXmark} className="text-base" />
                    </button>
                    <div className="flex-1 min-w-0 h-full flex items-center">
                        <Search autoFocus onCloseMobile={() => setIsMobileSearchOpen(false)} />
                    </div>
                </div>
            ) : (
                <>
                    {/* LEFT: Logo & Drawer Toggle */}
                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <button
                            type="button"
                            onClick={toggleLeft}
                            title={t('common.menu')}
                            aria-label={t('common.menu')}
                            className={`${hideSidebars ? "" : "lg:hidden "}w-9 h-9 rounded-lg flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70`}
                        >
                            <FontAwesomeIcon icon={faBars} className="text-base" />
                        </button>

                        {/* Flat Borderless Logo */}
                        <button
                            type="button"
                            className="flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 py-1 border-none bg-transparent select-none text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            onClick={handleLogoClick}
                            title={t('common.home', { defaultValue: 'Trang chủ' })}
                            aria-label={t('common.home', { defaultValue: 'Trang chủ' })}
                        >
                            <LudonLogo size="md" />
                        </button>
                    </div>

                    {/* CENTER: Compact Flat Search Bar (Tablet & Desktop) */}
                    {!isMobileSearchOpen && (
                        <div className="flex-1 max-w-[460px] mx-auto hidden sm:flex items-center justify-center px-2 h-full">
                            <Search />
                        </div>
                    )}

                    {/* RIGHT: Actions */}
                    <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                        {/* Search icon button on mobile screens */}
                        <button
                            id="mobile-search-trigger"
                            type="button"
                            onClick={() => setIsMobileSearchOpen(true)}
                            title={t('search.placeholder', { defaultValue: 'Tìm kiếm...' })}
                            aria-label={t('common.search', { defaultValue: 'Tìm kiếm' })}
                            className="sm:hidden w-9 h-9 flex items-center justify-center rounded-full bg-transparent text-text-muted hover:text-text hover:bg-surface-hover transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <FontAwesomeIcon icon={faMagnifyingGlass} className="text-sm" />
                        </button>



                        {!hideSidebars && (
                            <button
                                type="button"
                                onClick={toggleRight}
                                title={t('common.openExplore')}
                                aria-label={t('common.openExplore')}
                                className="xl:hidden w-9 h-9 flex items-center justify-center rounded-full bg-transparent
                                    text-text-muted hover:text-text hover:bg-surface-hover
                                    transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <FontAwesomeIcon icon={faFire} className="text-sm" />
                            </button>
                        )}



                {isLoggedIn ? (
                    <>
                        {/* Unverified Email Warning Icon -> opens shared VerifyNoticeModal */}
                        {isUnverified && (
                            <button
                                type="button"
                                onClick={() => requireVerifiedEmail()}
                                className="w-9 h-9 rounded-full flex items-center justify-center bg-transparent hover:bg-surface-hover transition-colors cursor-pointer relative shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/80"
                                title={t("auth.emailNotVerifiedShort")}
                                aria-label={t("auth.emailVerificationWarningAria")}
                            >
                                <span className="relative inline-flex items-center justify-center">
                                    <span className="w-2 h-3 bg-white rounded-full absolute" aria-hidden="true" />
                                    <ShieldWarning weight="fill" className="w-5 h-5 text-red-400 relative" />
                                </span>
                            </button>
                        )}

                        {/* Direct Messages shortcut + unread badge (visible on mobile & hideSidebars routes) */}
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/messages" })}
                            title={t("nav.messages", { defaultValue: "Messages" })}
                            aria-label={t("nav.messages", { defaultValue: "Messages" })}
                            className="relative w-9 h-9 flex items-center justify-center rounded-full bg-transparent text-text-muted hover:text-text hover:bg-surface-hover transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <FontAwesomeIcon icon={ChatCircleDots} className="w-5 h-5 text-lg" />
                            {unreadDmCount > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                                    {unreadDmCount > 99 ? "99+" : unreadDmCount}
                                </span>
                            )}
                        </button>

                        <div className="relative shrink-0" ref={notificationRef}>
                            <button
                                type="button"
                                onClick={() => {
                                    toggleNotificationOpen?.();
                                    setShowUserMenu(false);
                                }}
                                title={t('notification.title')}
                                aria-label={t('notification.title')}
                                aria-expanded={isNotificationOpen}
                                className="relative w-9 h-9 flex items-center justify-center rounded-full bg-transparent
                                    text-text-muted hover:text-text hover:bg-surface-hover
                                    transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <FontAwesomeIcon icon={faBell} className="w-5 h-5 text-lg" />
                                {unreadCount > 0 && (
                                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#ef4444]" />
                                )}
                            </button>
                            {isNotificationOpen && (
                                <NotificationDropdown onClose={() => setNotificationOpen?.(false)} />
                            )}
                        </div>

                        {/* User Avatar Menu - Always present in top right */}
                        <div className="relative shrink-0" ref={userMenuRef}>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowUserMenu(!showUserMenu);
                                    setNotificationOpen?.(false);
                                }}
                                aria-label={displayName}
                                aria-expanded={showUserMenu}
                                aria-haspopup="menu"
                                className="flex items-center gap-1.5 p-1 pr-2 rounded-full bg-transparent hover:bg-surface-hover transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <UserAvatar
                                    src={avatarUrl}
                                    name={displayName}
                                    alt={displayName}
                                    className="w-8 h-8"
                                    textClassName="text-xs"
                                />
                                <FontAwesomeIcon weight="bold"
                                    icon={faChevronDown}
                                    className={`text-[10px] text-text-muted group-hover:text-text transition-transform duration-200 ${
                                        showUserMenu ? "rotate-180" : ""
                                    }`}
                                />
                            </button>

                            {/* User Dropdown */}
                            {showUserMenu && (
                                <div
                                    role="menu"
                                    className="absolute right-0 mt-2 w-56 rounded-xl bg-surface border border-border/80 shadow-2xl py-2 z-[70] animate-dropdown"
                                >
                                    <div className="px-4 py-2.5 border-b border-border/40">
                                        <p className="font-bold text-xs text-text truncate">{displayName}</p>
                                        <p className="text-[11px] text-text-muted truncate">{user?.email || ""}</p>
                                    </div>

                                    <div className="py-1">
                                        {canAccessStaffModeration && (
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setShowUserMenu(false);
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
                                                className="w-full px-4 py-2 text-xs font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:bg-rose-500/10 flex items-center justify-between transition-colors cursor-pointer"
                                            >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                    <FontAwesomeIcon icon={faShieldHalved} className="w-3.5 text-rose-400 shrink-0" />
                                                    <span className="truncate">{t('common.adminDashboard', { defaultValue: 'Quản trị hệ thống' })}</span>
                                                </div>
                                                {isAdmin && pendingReportsCount > 0 && (
                                                    <span className="px-1.5 py-0.2 rounded-full bg-rose-500/20 text-rose-400 text-[10px] font-mono font-bold">
                                                        {pendingReportsCount}
                                                    </span>
                                                )}
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                                setShowUserMenu(false);
                                                navigate({ to: "/profile/$userId", params: { userId: "me" } });
                                            }}
                                            className="w-full px-4 py-2 text-xs font-medium text-text-muted hover:text-text hover:bg-surface-hover focus-visible:outline-none focus-visible:bg-surface-hover flex items-center gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faUser} className="w-3.5 text-text-muted" />
                                            <span>{t('common.viewProfile', { defaultValue: 'Trang cá nhân' })}</span>
                                        </button>

                                        <button
                                            type="button"
                                            role="menuitem"
                                            onClick={() => {
                                                setShowUserMenu(false);
                                                navigate({ to: "/settings" });
                                            }}
                                            className="w-full px-4 py-2 text-xs font-medium text-text-muted hover:text-text hover:bg-surface-hover focus-visible:outline-none focus-visible:bg-surface-hover flex items-center gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faGear} className="w-3.5 text-text-muted" />
                                            <span>{t('common.settings', { defaultValue: 'Cài đặt' })}</span>
                                        </button>

                                        {/* Appearance / Theme Switcher matching Auth Page design */}
                                        <div className="w-full px-4 py-2 text-xs font-medium text-text-muted flex items-center justify-between select-none">
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={handleCycleThemeMode}
                                                className="flex items-center gap-2.5 min-w-0 cursor-pointer hover:text-text focus-visible:outline-none focus-visible:text-text rounded transition-colors text-left"
                                                title={t("common.cycleThemeTooltip")}
                                            >
                                                <Palette className="w-3.5 h-3.5 text-text-muted shrink-0" />
                                                <span className="truncate">{t("settings.general.appearance")}</span>
                                            </button>

                                            {/* Segmented Pill Switcher (Auto / Dark / Light) matching Auth Page */}
                                            <TabBar<ThemeMode>
                                                variant="pill"
                                                size="sm"
                                                value={themeMode}
                                                onChange={applyThemeMode}
                                                ariaLabel={t("settings.general.appearance")}
                                                className="p-0.5 bg-surface-inner border border-border/60 shrink-0"
                                                tabClassName="w-6 h-6 p-0"
                                                items={[
                                                    {
                                                        id: "auto",
                                                        label: t("common.themeAuto"),
                                                        icon: <Monitor className="w-3.5 h-3.5" />,
                                                        hideLabel: true,
                                                    },
                                                    {
                                                        id: "dark",
                                                        label: t("common.themeDark"),
                                                        icon: <Moon className="w-3.5 h-3.5" />,
                                                        hideLabel: true,
                                                    },
                                                    {
                                                        id: "light",
                                                        label: t("common.themeLight"),
                                                        icon: <Sun className="w-3.5 h-3.5" />,
                                                        hideLabel: true,
                                                    },
                                                ]}
                                            />
                                        </div>
                                    </div>

                                    <div className="border-t border-border/40 pt-1 mt-1">
                                        <button
                                            type="button"
                                            role="menuitem"
                                            onClick={handleLogout}
                                            className="w-full px-4 py-2 text-xs font-bold text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 focus-visible:outline-none focus-visible:bg-rose-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faRightFromBracket} className="w-3.5" />
                                            <span>{t('common.logout', { defaultValue: 'Đăng xuất' })}</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                        {ENABLE_LANGUAGE_SWITCH && (
                            <button
                                type="button"
                                onClick={toggleLanguage}
                                title={language === 'en' ? 'Switch to Vietnamese (Alt+L)' : 'Switch to English (Alt+L)'}
                                aria-label={language === 'en' ? 'Switch language to Vietnamese' : 'Switch language to English'}
                                className="h-9 min-w-[36px] px-2 rounded-full flex items-center justify-center text-xs font-bold text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                {language.toUpperCase()}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => applyThemeMode(theme === 'dark' ? 'light' : 'dark')}
                            title={theme === 'dark' ? t("common.themeLight") : t("common.themeDark")}
                            aria-label={theme === 'dark' ? t("common.themeLight") : t("common.themeDark")}
                            className="w-9 h-9 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/auth" })}
                            className="px-4 py-1.5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer shadow-sm shadow-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                        >
                            {t('authenticate.login', { defaultValue: 'Log in' })}
                        </button>
                    </div>
                )}
            </div>
                </>
            )}
        </header>
    );
};
