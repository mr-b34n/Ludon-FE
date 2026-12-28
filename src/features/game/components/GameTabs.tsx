import React from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { TabBar, type TabBarItem } from "@/shared/components/ui";
import { type GameTabType } from "../types";

interface GameTabsProps {
    activeTab: GameTabType;
    onTabChange: (tab: GameTabType) => void;
}

export const GameTabs: React.FC<GameTabsProps> = ({
    activeTab,
    onTabChange,
}) => {
    const { t } = useTranslation();

    const tabs: TabBarItem<GameTabType>[] = [
        {
            id: "overview",
            label: t("game.overview"),
            tabId: "game-tab-overview",
            ariaControls: "game-panel-overview",
        },
        {
            id: "updates",
            label: t("game.updatesTab"),
            tabId: "game-tab-updates",
            ariaControls: "game-panel-updates",
        },
        {
            id: "discussions",
            label: t("game.discussions"),
            tabId: "game-tab-discussions",
            ariaControls: "game-panel-discussions",
        },
    ];

    return (
        <nav aria-label={t("game.navigationAria")} className="sticky top-0 z-20 w-full border-b border-border/25 mb-8 bg-background/85 backdrop-blur-md">
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
                <TabBar
                    items={tabs}
                    value={activeTab}
                    onChange={onTabChange}
                    ariaLabel={t("game.sectionsAria")}
                    variant="underline"
                    layout="scroll"
                    size="md"
                    className="border-b-0 gap-6 sm:gap-8"
                    tabClassName="py-3.5 text-xs sm:text-sm"
                />
            </div>
        </nav>
    );
};
