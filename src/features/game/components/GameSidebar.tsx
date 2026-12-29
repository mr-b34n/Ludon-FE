import React, { Suspense } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { SectionHeader } from "@/shared/components/ui";
import { ArrowSquareOut as faExternalLinkAlt, Calendar as faCalendarAlt, Code as faCode, GameController as faGamepad, Monitor as faDesktop, Tag as faTag } from "@phosphor-icons/react";
import { SteamBrandIcon as faSteam, WindowsBrandIcon as faWindows, AppleBrandIcon as faApple, LinuxBrandIcon as faLinux, PlaystationBrandIcon as faPlaystation, XboxBrandIcon as faXbox } from "@/shared/components/ui/BrandIcons";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { type GameData } from "../types";
import {
    ExtensionSlot,
    ExtensionSlotErrorBoundary,
    type GameExtensionThemeMode,
    type GamePageExtension,
} from "../extensions";

interface GameSidebarProps {
    game: GameData;
    extension?: GamePageExtension | null;
    theme?: GameExtensionThemeMode;
}

const getPlatformIcon = (platform: string) => {
    const p = platform.toLowerCase();
    const colorClass = "text-text-muted/85 hover:text-text transition-colors";
    if (p.includes("win") || p.includes("pc")) {
        return { icon: faWindows, title: "Windows", colorClass };
    }
    if (p.includes("mac") || p.includes("apple") || p.includes("osx")) {
        return { icon: faApple, title: "macOS", colorClass };
    }
    if (p.includes("linux")) {
        return { icon: faLinux, title: "Linux", colorClass };
    }
    if (p.includes("ps") || p.includes("playstation")) {
        return { icon: faPlaystation, title: "PlayStation", colorClass };
    }
    if (p.includes("xbox")) {
        return { icon: faXbox, title: "Xbox", colorClass };
    }
    return null;
};

export const GameSidebar: React.FC<GameSidebarProps> = ({
    game,
    extension = null,
    theme = "dark",
}) => {
    const { t } = useTranslation();

    const isFree = game.isFree;
    const categoriesList = game.categories || [];

    const defaultSidebar = (
        <aside className="w-full lg:w-80 shrink-0 lg:sticky lg:top-20 lg:self-start flex flex-col gap-6 text-sm">
            <ExtensionSlot
                slot={extension?.slots?.SidebarWidget}
                slotName="SidebarWidget"
                extensionId={extension?.id}
                game={game}
                theme={theme}
            />

            {/* 2. GAME DETAILS CARD (Simplified title, borderless tonal card) */}
            <div data-game-sidebar-card="details" className="p-4 rounded-lg bg-surface/40 flex flex-col gap-3">
                <SectionHeader title={t("game.gameDetailsTitle")} />

                <div className="flex flex-col gap-2.5 text-xs">
                    {/* Developer */}
                    {game.developer && (
                        <div data-game-detail-row="true" className="flex justify-between items-baseline gap-3">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <span className="w-3.5 inline-flex justify-center shrink-0">
                                    <FontAwesomeIcon icon={faCode} className="text-[11px] text-text-muted/60" />
                                </span>
                                <span>{t("game.developer")}</span>
                            </span>
                            <span className="text-text font-medium text-right break-words">{game.developer}</span>
                        </div>
                    )}

                    {/* Publisher */}
                    {game.publisher && (
                        <div data-game-detail-row="true" className="flex justify-between items-baseline gap-3">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <span className="w-3.5 inline-flex justify-center shrink-0">
                                    <FontAwesomeIcon icon={faGamepad} className="text-[11px] text-text-muted/60" />
                                </span>
                                <span>{t("game.publisher")}</span>
                            </span>
                            <span className="text-text font-medium text-right break-words">{game.publisher}</span>
                        </div>
                    )}

                    {/* Release Date */}
                    {game.releaseDate && (
                        <div data-game-detail-row="true" className="flex justify-between items-baseline gap-3">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <span className="w-3.5 inline-flex justify-center shrink-0">
                                    <FontAwesomeIcon icon={faCalendarAlt} className="text-[11px] text-text-muted/60" />
                                </span>
                                <span>{t("game.releaseDate")}</span>
                            </span>
                            <div className="flex items-center gap-1.5 text-right">
                                <span className="text-text font-medium">{game.releaseDate}</span>
                                {game.releaseDateComingSoon && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-500/15 text-blue-400">
                                        {t("game.soonBadge")}
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Price (only show when confirmed free; omit meaningless "Paid" label) */}
                    {isFree === true && (
                        <div data-game-detail-row="true" className="flex justify-between items-baseline gap-3">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <span className="w-3.5 inline-flex justify-center shrink-0">
                                    <FontAwesomeIcon icon={faTag} className="text-[11px] text-text-muted/60" />
                                </span>
                                <span>{t("game.price")}</span>
                            </span>
                            <span className="text-text font-medium text-right">
                                {t("game.freeToPlay")}
                            </span>
                        </div>
                    )}

                    {/* Supported Platforms */}
                    {game.platforms && game.platforms.length > 0 && (
                        <div data-game-detail-row="true" className="flex justify-between items-center gap-3">
                            <span className="text-text-muted flex items-center gap-2 shrink-0">
                                <span className="w-3.5 inline-flex justify-center shrink-0">
                                    <FontAwesomeIcon icon={faDesktop} className="text-[11px] text-text-muted/60" />
                                </span>
                                <span>{t("game.platforms")}</span>
                            </span>
                            <div className="flex items-center gap-2.5">
                                {game.platforms.map((platform, idx) => {
                                    const info = getPlatformIcon(platform);
                                    return info ? (
                                        <span
                                            key={`${platform}-${idx}`}
                                            title={info.title}
                                            className={`text-sm cursor-default ${info.colorClass}`}
                                        >
                                            <FontAwesomeIcon icon={info.icon} />
                                        </span>
                                    ) : (
                                        <span
                                            key={`${platform}-${idx}`}
                                            className="text-xs text-text font-medium"
                                        >
                                            {platform}
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                {game.steamAvailable === true && game.steamUrl && (
                    <a
                        data-game-steam-link="true"
                        href={game.steamUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 w-full py-2 px-3 rounded-md text-xs font-medium text-text-muted hover:text-text bg-surface-hover/65 hover:bg-surface-hover transition-colors inline-flex items-center justify-between gap-2 group"
                    >
                        <span className="inline-flex items-center gap-2 min-w-0">
                            <FontAwesomeIcon icon={faSteam} className="text-sm group-hover:text-primary transition-colors" />
                            <span className="truncate">{t("game.steamStore")}</span>
                        </span>
                        <FontAwesomeIcon icon={faExternalLinkAlt} className="text-[11px] text-text-muted/70 group-hover:text-text transition-colors shrink-0" />
                    </a>
                )}
            </div>

            {/* 3. FEATURES CARD (Simplified title, borderless tonal card) */}
            {categoriesList.length > 0 && (
                <div data-game-sidebar-card="features" className="p-4 rounded-lg bg-surface/40 flex flex-col gap-3">
                    <SectionHeader title={t("game.featuresShort")} />

                    <div className="flex flex-wrap gap-1.5">
                        {categoriesList.map((cat, idx) => (
                            <span
                                key={`${cat.id}-${idx}`}
                                data-game-feature-badge="true"
                                className="px-2.5 py-1 rounded text-xs font-medium bg-surface/70 text-text-muted cursor-default"
                            >
                                {cat.description}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </aside>
    );

    const SidebarLayoutOverride = extension?.slots?.SidebarLayout;
    if (SidebarLayoutOverride && extension) {
        return (
            <ExtensionSlotErrorBoundary
                resetKey={extension.id}
                slotName="SidebarLayout"
                fallback={defaultSidebar}
            >
                <Suspense fallback={defaultSidebar}>
                    <SidebarLayoutOverride game={game} theme={theme} />
                </Suspense>
            </ExtensionSlotErrorBoundary>
        );
    }

    return defaultSidebar;
};
