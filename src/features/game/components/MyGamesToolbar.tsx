import React from "react";
import { Books, BookmarkSimple, Compass, Plus } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { TabBar } from "@/shared/components/ui/TabBar";
import type { MyGamesTabType } from "../utils/gameHubHelpers";

export interface MyGamesToolbarProps {
    activeTab?: MyGamesTabType;
    onTabChange?: (tab: MyGamesTabType) => void;
    isLoggedIn: boolean;
    onOpenAddModal: () => void;
}

export const MyGamesToolbar: React.FC<MyGamesToolbarProps> = ({
    activeTab,
    onTabChange,
    isLoggedIn,
    onOpenAddModal,
}) => {
    const { t } = useTranslation();

    const showTabs = Boolean(activeTab && onTabChange);
    if (!isLoggedIn && !showTabs) return null;

    const tabs: { id: MyGamesTabType; label: string; icon: React.ReactNode }[] = [
        {
            id: "library",
            label: t("game.myGames.tabLibrary"),
            icon: <Books className="w-3.5 h-3.5" />,
        },
        {
            id: "following",
            label: t("game.myGames.tabFollowing"),
            icon: <BookmarkSimple className="w-3.5 h-3.5" />,
        },
        {
            id: "discover",
            label: t("game.myGames.tabDiscover"),
            icon: <Compass className="w-3.5 h-3.5" />,
        },
    ];

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 select-none">
            {showTabs && activeTab && onTabChange ? (
                <TabBar
                    items={tabs}
                    value={activeTab}
                    onChange={onTabChange}
                    ariaLabel={t("game.myGames.tabsAria", { defaultValue: "Game library sections" })}
                    variant="segmented"
                    layout="scroll"
                    className="self-start"
                />
            ) : (
                <div />
            )}

            {isLoggedIn && (
                <button
                    type="button"
                    onClick={onOpenAddModal}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                >
                    <Plus className="w-3.5 h-3.5" weight="bold" />
                    <span>{t("game.myGames.addGame")}</span>
                </button>
            )}
        </div>
    );
};
