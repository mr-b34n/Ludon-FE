import React, { useEffect, useState } from "react";
import {
    ArrowLeft,
    IconContext,
    List,
    Moon,
    Sun,
    Translate,
    X,
} from "@phosphor-icons/react";
import { LudonLogoIcon } from "@/shared/components/logo/LudonLogo";
import { useThemeStore } from "@/shared/store/useThemeStore";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

const ADMIN_ICON_CONTEXT = { weight: "regular" as const };

export interface AdminNavItem<T extends string = string> {
    id: T;
    label: string;
    icon: React.ComponentType<{
        className?: string;
        weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
    }>;
    badgeCount?: number;
}

export interface AdminNavGroup<T extends string = string> {
    id: string;
    label: string;
    items: AdminNavItem<T>[];
}

export interface AdminShellProps<T extends string = string> {
    navGroups: AdminNavGroup<T>[];
    activeTab: T;
    onSelectTab: (id: T) => void;
    roleLabel: string;
    userEmail?: string;
    pageTitle: string;
    pageSubtitle?: string;
    headerActions?: React.ReactNode;
    /** Opt-out for narrow form views; defaults to wide dashboard container. */
    wide?: boolean;
    onBackToApp: () => void;
    children: React.ReactNode;
}

export function AdminShell<T extends string>({
    navGroups,
    activeTab,
    onSelectTab,
    roleLabel,
    userEmail,
    pageTitle,
    pageSubtitle,
    headerActions,
    wide = true,
    onBackToApp,
    children,
}: AdminShellProps<T>) {
    const { t } = useTranslation();
    const theme = useThemeStore((s) => s.theme);
    const toggleTheme = useThemeStore((s) => s.toggleTheme);
    const language = useThemeStore((s) => s.language);
    const toggleLanguage = useThemeStore((s) => s.toggleLanguage);

    const [drawerOpen, setDrawerOpen] = useState(false);

    useEffect(() => {
        if (!drawerOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setDrawerOpen(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [drawerOpen]);

    const handleSelect = (id: T) => {
        onSelectTab(id);
        setDrawerOpen(false);
    };

    const renderSidebarContent = (showCloseButton: boolean) => (
        <div
            className={cn(
                "flex flex-col h-full text-text",
                showCloseButton ? "bg-surface" : "admin-sidebar"
            )}
        >
            {/* Brand / Console Identity */}
            <div className="px-3 pt-4 pb-2 shrink-0">
                <div className="px-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="size-7 rounded-lg bg-primary/[0.11] dark:bg-primary/[0.14] ring-1 ring-inset ring-primary/20 grid place-items-center shrink-0">
                            <LudonLogoIcon className="size-3.5 text-primary" />
                        </div>
                        <div className="min-w-0">
                            <div className="text-[13.5px] font-semibold tracking-[-0.015em] text-text leading-tight truncate">
                                {t("admin.shell.workspaceTitle", { defaultValue: "Ludon Console" })}
                            </div>
                            <div className="text-[11px] text-text-faint leading-tight truncate mt-0.5">
                                {t("admin.shell.workspaceSubtitle", { defaultValue: "Staff operations" })}
                            </div>
                        </div>
                    </div>
                    {showCloseButton && (
                        <button
                            type="button"
                            onClick={() => setDrawerOpen(false)}
                            aria-label={t("admin.shell.closeMenu", { defaultValue: "Close admin navigation" })}
                            className="size-8 rounded-md grid place-items-center text-text-muted hover:text-text hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.95] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 shrink-0"
                        >
                            <X weight="bold" className="size-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Navigation Groups */}
            <nav
                aria-label={t("admin.shell.workspaceTitle", { defaultValue: "Ludon Console" })}
                className="flex-1 overflow-y-auto px-3 py-3 space-y-5"
            >
                {navGroups.map((group) => {
                    if (group.items.length === 0) return null;
                    return (
                        <div key={group.id} className="space-y-0.5">
                            <p className="px-2.5 pb-1 text-[11px] font-medium text-text-faint/80 select-none">
                                {group.label}
                            </p>
                            <ul className="space-y-0.5">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = item.id === activeTab;
                                    return (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                aria-current={isActive ? "page" : undefined}
                                                onClick={() => handleSelect(item.id)}
                                                className={cn(
                                                    "group w-full h-10 lg:h-[34px] flex items-center justify-between gap-2 px-2.5 rounded-lg text-[13px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                                    isActive
                                                        ? "bg-surface text-text ring-1 ring-inset ring-border/80 dark:bg-white/[0.065] dark:text-text dark:ring-white/[0.075]"
                                                        : "text-text-muted hover:text-text hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                                                )}
                                            >
                                                <span className="flex items-center gap-2.5 min-w-0">
                                                    <Icon
                                                        weight={isActive ? "fill" : "regular"}
                                                        className={cn(
                                                            "size-4 shrink-0 transition-colors duration-150",
                                                            isActive
                                                                ? "text-primary"
                                                                : "text-text-faint group-hover:text-text-muted"
                                                        )}
                                                    />
                                                    <span className="truncate">{item.label}</span>
                                                </span>
                                                {typeof item.badgeCount === "number" && item.badgeCount > 0 && (
                                                    <span
                                                        className={cn(
                                                            "min-w-[22px] h-[19px] px-1.5 rounded-md inline-flex items-center justify-center text-[11px] font-medium tabular-nums leading-none shrink-0 transition-colors duration-150",
                                                            isActive
                                                                ? "bg-primary/14 text-primary dark:bg-primary/20 dark:text-brand-300"
                                                                : "bg-black/[0.055] dark:bg-white/[0.065] text-text-muted group-hover:text-text"
                                                        )}
                                                    >
                                                        {item.badgeCount > 99 ? "99+" : item.badgeCount}
                                                    </span>
                                                )}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    );
                })}
            </nav>

            {/* Footer Controls & Return Link */}
            <div className="shrink-0 px-3 pb-3 pt-2 space-y-1.5">
                <div className="rounded-xl bg-black/[0.025] dark:bg-white/[0.028] ring-1 ring-inset ring-black/[0.05] dark:ring-white/[0.05] px-2.5 py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        {userEmail ? (
                            <>
                                <p
                                    className="text-[12.5px] font-medium text-text truncate"
                                    title={userEmail}
                                >
                                    {userEmail}
                                </p>
                                <p className="text-[11px] text-text-faint truncate">
                                    {roleLabel}
                                </p>
                            </>
                        ) : (
                            <p className="text-[12.5px] font-medium text-text truncate">
                                {roleLabel}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={t("admin.shell.themeToggle", { defaultValue: "Toggle theme" })}
                            title={t("admin.shell.themeToggle", { defaultValue: "Toggle theme" })}
                            className="size-7 rounded-md text-text-muted hover:text-text hover:bg-black/[0.05] dark:hover:bg-white/[0.06] grid place-items-center transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.95] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                        </button>
                        <button
                            type="button"
                            onClick={toggleLanguage}
                            aria-label={t("admin.shell.languageToggle", { defaultValue: "Switch language" })}
                            title={t("admin.shell.languageToggle", { defaultValue: "Switch language" })}
                            className="h-7 px-1.5 rounded-md text-text-muted hover:text-text hover:bg-black/[0.05] dark:hover:bg-white/[0.06] text-[11px] font-medium flex items-center gap-1 transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.95] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <Translate className="size-3.5" />
                            <span className="uppercase">{language}</span>
                        </button>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onBackToApp}
                    className="w-full h-8 px-2.5 rounded-lg text-text-muted hover:text-text hover:bg-black/[0.04] dark:hover:bg-white/[0.04] text-[12.5px] font-medium flex items-center gap-2 transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    <ArrowLeft weight="bold" className="size-3.5 shrink-0" />
                    <span className="truncate">
                        {t("admin.shell.backToApp", { defaultValue: "Back to Ludon" })}
                    </span>
                </button>
            </div>
        </div>
    );

    return (
        <IconContext.Provider value={ADMIN_ICON_CONTEXT}>
            <div className="admin-console min-h-screen w-full bg-bg text-text flex flex-col lg:flex-row">
                {/* Desktop Sticky Sidebar */}
                <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0 border-r border-border-subtle/75">
                    {renderSidebarContent(false)}
                </aside>

                {/* Mobile Topbar */}
                <header className="lg:hidden h-13 sticky top-0 z-30 bg-bg/95 backdrop-blur border-b border-border-subtle/80 px-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <button
                            type="button"
                            onClick={() => setDrawerOpen(true)}
                            aria-label={t("admin.shell.openMenu", { defaultValue: "Open admin navigation" })}
                            className="size-9 rounded-md grid place-items-center text-text-muted hover:text-text hover:bg-surface-hover shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <List weight="bold" className="size-5" />
                        </button>
                        <span className="text-sm font-semibold text-text truncate">{pageTitle}</span>
                    </div>
                    <button
                        type="button"
                        onClick={onBackToApp}
                        className="h-8 px-2.5 rounded-md border border-border/70 text-text-muted hover:text-text hover:bg-surface-hover text-xs font-medium flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        <ArrowLeft weight="bold" className="size-3.5" />
                        <span>Ludon</span>
                    </button>
                </header>

                {/* Mobile Slide-Over Drawer */}
                {drawerOpen && (
                    <div className="lg:hidden fixed inset-0 z-50 flex">
                        <div
                            className="fixed inset-0 bg-black/50 backdrop-blur-[1px] animate-fade-in"
                            onClick={() => setDrawerOpen(false)}
                            aria-hidden="true"
                        />
                        <aside className="relative w-[268px] max-w-[85vw] h-full border-r border-border-subtle/80 z-10 animate-admin-drawer">
                            {renderSidebarContent(true)}
                        </aside>
                    </div>
                )}

                {/* Main Workspace */}
                <main className="flex-1 min-w-0">
                    <div
                        className={cn(
                            "w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4",
                            wide
                                ? "max-w-[1320px]"
                                : "max-w-5xl"
                        )}
                    >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h1 className="text-lg sm:text-[19px] font-semibold tracking-[-0.02em] text-text truncate">
                                    {pageTitle}
                                </h1>
                                {pageSubtitle && pageSubtitle.trim().length > 0 && (
                                    <p className="text-[13px] text-text-muted mt-0.5 max-w-2xl">
                                        {pageSubtitle}
                                    </p>
                                )}
                            </div>
                            {headerActions && (
                                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                    {headerActions}
                                </div>
                            )}
                        </div>

                        {children}
                    </div>
                </main>
            </div>
        </IconContext.Provider>
    );
}
