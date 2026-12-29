import { useTranslation } from "@/shared/hooks/useTranslate";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { SidebarNavList, type SidebarNavSection } from "@/shared/components/ui";
import { House as faHouse, Images as faImages, CaretLeft as faChevronLeft, CaretRight as faChevronRight, Users as faUsers, Link as faLink, Flag as faFlag, Gear as faGear, SquaresFour as faSquaresFour, Gavel as faGavel, GameController as faGamepad, PushPin as faThumbtack } from "@phosphor-icons/react";
import { DiscordBrandIcon as faDiscord, SteamBrandIcon as faSteam, FacebookBrandIcon as faFacebook } from "@/shared/components/ui/BrandIcons";
import { FEATURE_FLAGS } from "@/shared/config/featureFlags";
import { useNavigate } from "@tanstack/react-router";

interface CommunityHubSidebarProps {
    activeNav: string;
    onNavChange: (navId: string) => void;
    isCollapsed: boolean;
    onToggleCollapse: () => void;
    userRole?: "owner" | "admin" | "moderator" | "member";
    pendingCount?: number;
    reportsCount?: number;
    gameSlug?: string;
    gameName?: string;
}

export const CommunityHubSidebar = ({
    activeNav,
    onNavChange,
    isCollapsed,
    onToggleCollapse,
    userRole = "owner",
    pendingCount,
    reportsCount,
    gameSlug,
    gameName,
}: CommunityHubSidebarProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const hasManagePermission = userRole === "owner" || userRole === "admin" || userRole === "moderator";

    // 1. Primary community feed & content navigation
    const primaryNavItems = [
        { id: "home", label: t("hub.navHome"), icon: <FontAwesomeIcon icon={faHouse} className="text-xs" /> },
        { id: "pinned", label: t("hub.navPinned"), icon: <FontAwesomeIcon icon={faThumbtack} className="text-xs" /> },
        { id: "media", label: t("hub.navMedia"), icon: <FontAwesomeIcon icon={faImages} className="text-xs" /> },
    ];

    // 2. Direct visible info & resources navigation (no generic more dropdown)
    const resourceNavItems = [
        { id: "members", label: t("hub.navMembers"), icon: <FontAwesomeIcon icon={faUsers} className="text-xs" /> },
        { id: "links", label: t("hub.navLinks"), icon: <FontAwesomeIcon icon={faLink} className="text-xs" /> },
    ];

    // 3. Operational Management navigation items
    const manageNavItems = [
        { id: "manage-overview", label: t("hub.communitymanageoverview_131"), icon: <FontAwesomeIcon icon={faSquaresFour} weight="fill" className="text-xs" /> },
        {
            id: "manage-moderation",
            label: t("hub.communitymanageoverview_132"),
            icon: <FontAwesomeIcon icon={faGavel} className="text-xs" />,
            badge: pendingCount && pendingCount > 0 ? pendingCount : undefined,
            badgeTone: "danger" as const,
        },
        {
            id: "manage-members",
            label: t("hub.communitymanageoverview_133"),
            icon: <FontAwesomeIcon icon={faUsers} className="text-xs" />,
        },
        {
            id: "manage-reports",
            label: t("hub.communitymanageoverview_134"),
            icon: <FontAwesomeIcon icon={faFlag} className="text-xs" />,
            badge: reportsCount && reportsCount > 0 ? reportsCount : undefined,
            badgeTone: "danger" as const,
        },
        ...(userRole === "owner" || userRole === "admin"
            ? [{ id: "manage-settings", label: t("hub.communitymanageoverview_135"), icon: <FontAwesomeIcon icon={faGear} className="text-xs" /> }]
            : []),
    ];

    const navSections: SidebarNavSection<string>[] = [
        {
            id: "primary",
            items: primaryNavItems,
        },
        {
            id: "resources",
            title: t("hub.sidebarResources"),
            items: resourceNavItems,
        },
        ...(hasManagePermission
            ? [
                  {
                      id: "manage",
                      title: t("hub.sidebarManage"),
                      items: manageNavItems,
                  },
              ]
            : []),
    ];

    return (
        <aside
            className={`flex flex-col justify-between select-none ${
                isCollapsed ? "w-12 items-start" : "w-full"
            }`}
        >
            <div className="w-full flex flex-col gap-3">
                {/* Collapse Toggle & Primary Header */}
                {!isCollapsed ? (
                    <div className="flex items-center justify-between px-3 pt-1 h-7">
                        <span className="text-[10px] font-extrabold tracking-wider text-text-faint uppercase">
                            {t("hub.sidebarCommunity")}
                        </span>
                        <button
                            type="button"
                            onClick={onToggleCollapse}
                            title={t('hub.communityhubsidebar_41')}
                            className="w-6 h-6 flex items-center justify-center text-text-faint hover:text-text rounded hover:bg-surface-hover/60 transition-colors cursor-pointer text-xs"
                        >
                            <FontAwesomeIcon weight="bold" icon={faChevronLeft} />
                        </button>
                    </div>
                ) : (
                    <div className="w-full flex items-center justify-center pt-1 h-7">
                        <button
                            type="button"
                            onClick={onToggleCollapse}
                            title={t('hub.communityhubsidebar_42')}
                            className="w-7 h-7 flex items-center justify-center text-text-faint hover:text-text rounded hover:bg-surface-hover/60 transition-colors cursor-pointer text-xs"
                        >
                            <FontAwesomeIcon weight="bold" icon={faChevronRight} />
                        </button>
                    </div>
                )}

                <SidebarNavList
                    sections={navSections}
                    value={activeNav}
                    onChange={onNavChange}
                    collapsed={isCollapsed}
                    ariaLabel={t("hub.sidebarCommunity")}
                />


                {/* 4. SECTION: COMMUNITY LINKS (Moved from Right Rail) */}
                {(Boolean(gameSlug) || FEATURE_FLAGS.communityMockLinks) && (
                    <div className="w-full flex flex-col gap-1.5 pt-2 border-t border-border/40">
                        {!isCollapsed ? (
                            <>
                                <div className="px-2 py-0.5 text-text-faint">
                                    <span className="text-[10px] font-mono font-bold tracking-widest text-text-faint uppercase">
                                        {t("hub.sidebarCommunityLinks")}
                                    </span>
                                </div>
                                {FEATURE_FLAGS.communityMockLinks ? (
                                    <div className="grid grid-cols-4 gap-1.5 px-1 pt-0.5">
                                        {gameSlug ? (
                                            <button
                                                type="button"
                                                onClick={() => navigate({ to: `/game/${gameSlug}` as string })}
                                                title={t("hub.ludonGamePageWithName", { name: gameName || gameSlug })}
                                                className="h-8 rounded-[6px] bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer group"
                                            >
                                                <FontAwesomeIcon icon={faGamepad} className="text-xs group-hover:scale-110 transition-transform" />
                                            </button>
                                        ) : (
                                            <div
                                                title={t("hub.noGamePageLinked")}
                                                className="h-8 rounded-[6px] bg-surface-inner/40 text-text-faint flex items-center justify-center opacity-40 cursor-not-allowed"
                                            >
                                                <FontAwesomeIcon icon={faGamepad} className="text-xs" />
                                            </div>
                                        )}

                                        <a
                                            href="https://discord.gg/ludon"
                                            target="_blank"
                                            rel="noreferrer"
                                            title={t("hub.discordServer")}
                                            className="h-8 rounded-[6px] bg-[#5865F2]/10 hover:bg-[#5865F2]/20 text-[#5865F2] flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer group"
                                        >
                                            <FontAwesomeIcon icon={faDiscord} className="text-xs group-hover:scale-110 transition-transform" />
                                        </a>

                                        <a
                                            href="https://steamcommunity.com"
                                            target="_blank"
                                            rel="noreferrer"
                                            title={t("hub.steamCommunity")}
                                            className="h-8 rounded-[6px] bg-surface-inner/60 hover:bg-surface-hover text-text flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer group"
                                        >
                                            <FontAwesomeIcon icon={faSteam} className="text-xs group-hover:scale-110 transition-transform" />
                                        </a>

                                        <a
                                            href="https://facebook.com"
                                            target="_blank"
                                            rel="noreferrer"
                                            title={t("hub.facebookGroup")}
                                            className="h-8 rounded-[6px] bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer group"
                                        >
                                            <FontAwesomeIcon icon={faFacebook} className="text-xs group-hover:scale-110 transition-transform" />
                                        </a>
                                    </div>
                                ) : gameSlug ? (
                                    <div className="px-1 pt-0.5">
                                        <button
                                            type="button"
                                            onClick={() => navigate({ to: `/game/${gameSlug}` as string })}
                                            title={t("hub.ludonGamePageWithName", { name: gameName || gameSlug })}
                                            className="w-full h-8.5 px-2.5 rounded-[6px] bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 flex items-center gap-2 text-xs font-semibold transition-[background-color,color,border-color,transform] cursor-pointer group"
                                        >
                                            <FontAwesomeIcon icon={faGamepad} className="text-xs shrink-0 group-hover:scale-110 transition-transform" />
                                            <span className="truncate">{gameName || t("hub.ludonGamePage")}</span>
                                        </button>
                                    </div>
                                ) : null}
                            </>
                        ) : (
                            <div className="flex flex-col items-center gap-1.5 pt-1">
                                {gameSlug && (
                                    <button
                                        type="button"
                                        onClick={() => navigate({ to: `/game/${gameSlug}` as string })}
                                        title={t("hub.ludonGamePage")}
                                        className="w-8 h-8 rounded-[6px] bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer"
                                    >
                                        <FontAwesomeIcon icon={faGamepad} className="text-xs" />
                                    </button>
                                )}
                                {FEATURE_FLAGS.communityMockLinks && (
                                    <>
                                        <a
                                            href="https://discord.gg/ludon"
                                            target="_blank"
                                            rel="noreferrer"
                                            title={t("hub.discordServer")}
                                            className="w-8 h-8 rounded-[6px] bg-[#5865F2]/10 hover:bg-[#5865F2]/20 text-[#5865F2] flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faDiscord} className="text-xs" />
                                        </a>
                                        <a
                                            href="https://steamcommunity.com"
                                            target="_blank"
                                            rel="noreferrer"
                                            title={t("hub.steamCommunity")}
                                            className="w-8 h-8 rounded-[6px] bg-surface-inner/60 hover:bg-surface-hover text-text flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faSteam} className="text-xs" />
                                        </a>
                                        <a
                                            href="https://facebook.com"
                                            target="_blank"
                                            rel="noreferrer"
                                            title={t("hub.facebookGroup")}
                                            className="w-8 h-8 rounded-[6px] bg-[#1877F2]/10 hover:bg-[#1877F2]/20 text-[#1877F2] flex items-center justify-center transition-[background-color,color,border-color,transform] cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faFacebook} className="text-xs" />
                                        </a>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </aside>
    );
};
