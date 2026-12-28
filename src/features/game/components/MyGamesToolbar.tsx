import React from "react";
import { Books, BookmarkSimple, Compass } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { TabBar } from "@/shared/components/ui/TabBar";
import type { MyGamesTabType } from "../utils/gameHubHelpers";

export interface MyGamesToolbarProps {
    activeTab?: MyGamesTabType;
    onTabChange?: (tab: MyGamesTabType) => void;
}

export const MyGamesToolbar: React.FC<MyGamesToolbarProps> = ({
    activeTab,
    onTabChange,
}) => {
    const { t } = useTranslation();

    const showTabs = Boolean(activeTab && onTabChange);
    if (!showTabs || !activeTab || !onTabChange) return null;

    const tabs: { id: MyGamesTabType; label: string; icon: React.ReactNode }[] = [
        {
            id: "discover",
            label: t("game.myGames.tabDiscover"),
            icon: <Compass className="w-3.5 h-3.5" />,
        },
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
    ];

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 select-none">
            <TabBar
                items={tabs}
                value={activeTab}
                onChange={onTabChange}
                ariaLabel={t("game.myGames.tabsAria", { defaultValue: "Game library sections" })}
                variant="segmented"
                layout="scroll"
                className="self-start"
            />
        </div>
    );
};
