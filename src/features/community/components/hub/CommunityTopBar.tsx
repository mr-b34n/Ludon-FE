import React, { useRef, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { SearchInput } from "@/shared/components/ui";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    CaretRight as faChevronRight,
    CaretDown as faChevronDown,
    GameController as faGamepad,
} from "@phosphor-icons/react";
import type { CommunityData } from "@/features/community/types";

function SwitcherLogo({ src, alt }: { src?: string; alt: string }) {
    const [failed, setFailed] = useState(false);
    if (!src || failed) {
        return (
            <span className="w-4 h-4 rounded-[2px] bg-surface-inner flex items-center justify-center shrink-0">
                <FontAwesomeIcon icon={faGamepad} className="text-[9px] text-text-faint" />
            </span>
        );
    }
    return (
        <img
            src={src}
            alt={alt}
            onError={() => setFailed(true)}
            className="w-4 h-4 rounded-[2px] object-cover shrink-0"
        />
    );
}

interface CommunityTopBarProps {
    community: CommunityData;
    communities: CommunityData[];
    isManageView: boolean;
    manageBreadcrumbTitle: string;
    showCommunitySwitcher: boolean;
    communitySwitcherRef: React.RefObject<HTMLDivElement | null>;
    resolvedGameSlug?: string;
    gameName?: string;
    searchQuery: string;
    onGoCommunities: () => void;
    onSelectCommunity: (communityId: string) => void;
    onToggleSwitcher: () => void;
    onCloseSwitcher: () => void;
    onNavigateNav: (navId: string) => void;
    onGoGame: (slug: string) => void;
    onSearchChange: (q: string) => void;
}

export function CommunityTopBar({
    community,
    communities,
    isManageView,
    manageBreadcrumbTitle,
    showCommunitySwitcher,
    communitySwitcherRef,
    resolvedGameSlug,
    gameName,
    searchQuery,
    onGoCommunities,
    onSelectCommunity,
    onToggleSwitcher,
    onCloseSwitcher,
    onNavigateNav,
    onGoGame,
    onSearchChange,
}: CommunityTopBarProps) {
    const { t } = useTranslation();
    const gameLabel = gameName || community.gameName || resolvedGameSlug || "";
    const switcherContainerRef = useRef<HTMLDivElement>(null);

    useClickOutside(switcherContainerRef, onCloseSwitcher, showCommunitySwitcher);

    return (
        <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-divider-primary/40 pb-2.5 select-none">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-wider flex-wrap">
                <button
                    type="button"
                    onClick={onGoCommunities}
                    className="text-text-muted hover:text-text cursor-pointer transition-colors"
                >
                    {t("community.headerTitle")}
                </button>
                <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-[8px] text-text-faint" />
                <div ref={switcherContainerRef} className="relative">
                    <button
                        type="button"
                        onClick={() => {
                            if (isManageView) {
                                onNavigateNav("home");
                            } else {
                                onToggleSwitcher();
                            }
                        }}
                        className="text-primary hover:underline cursor-pointer flex items-center gap-1.5 uppercase font-bold"
                    >
                        <span>{community.name}</span>
                        {!isManageView && <FontAwesomeIcon weight="bold" icon={faChevronDown} className="text-[8px]" />}
                    </button>

                    {showCommunitySwitcher && (
                        <div
                            ref={communitySwitcherRef}
                            className="absolute left-0 top-full mt-1.5 w-52 bg-surface border border-divider-primary rounded-[6px] shadow-2xl z-50 p-1 flex flex-col gap-0.5 max-h-60 overflow-y-auto overscroll-contain"
                        >
                            {communities.length === 0 ? (
                                <div className="px-2.5 py-2 text-[11px] text-text-muted text-center">
                                    {community.name}
                                </div>
                            ) : (
                                communities.map((c, idx) => (
                                    <button
                                        key={`${String(c.id)}-${idx}`}
                                        type="button"
                                        onClick={() => {
                                            onSelectCommunity(String(c.id));
                                            onCloseSwitcher();
                                        }}
                                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-[4px] text-xs font-semibold text-left transition-colors cursor-pointer ${
                                            String(c.id) === String(community.id)
                                                ? "bg-primary/10 text-primary font-bold"
                                                : "text-text-muted hover:text-text hover:bg-surface-hover/60"
                                        }`}
                                    >
                                        <SwitcherLogo src={c.logo} alt={c.name} />
                                        <span className="truncate">{c.name}</span>
                                    </button>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {isManageView && (
                    <>
                        <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-[8px] text-text-faint" />
                        <button
                            type="button"
                            onClick={() => onNavigateNav("manage-overview")}
                            className="text-text-muted hover:text-text cursor-pointer transition-colors"
                        >
                            {t("hub.sidebarManage")}
                        </button>
                        <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-[8px] text-text-faint" />
                        <span className="text-primary uppercase font-bold">{manageBreadcrumbTitle}</span>
                    </>
                )}

                {resolvedGameSlug && (
                    <div className="flex items-center gap-2">
                        <span className="text-text-faint">•</span>
                        <button
                            type="button"
                            onClick={() => onGoGame(resolvedGameSlug)}
                            className="flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 hover:border-primary text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                            title={t("hub.goToGamePage", { game: gameLabel })}
                        >
                            <FontAwesomeIcon icon={faGamepad} className="text-[10px]" />
                            <span className="uppercase">{t("hub.gamePrefix", { game: gameLabel })}</span>
                        </button>
                    </div>
                )}
            </div>

            <div className="flex items-center gap-2.5 self-end sm:self-auto">
                <SearchInput
                    value={searchQuery}
                    onChange={onSearchChange}
                    placeholder={t("hub.searchInCommunity", { name: community.name })}
                    ariaLabel={t("hub.searchInCommunity", { name: community.name })}
                    className="w-36 sm:w-56"
                    inputClassName="py-1 text-xs"
                />
            </div>
        </div>
    );
}
