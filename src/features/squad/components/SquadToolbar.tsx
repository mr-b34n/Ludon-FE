import React, { useCallback, useMemo, useRef, useState } from "react";
import { MagnifyingGlass, Plus } from "@phosphor-icons/react";
import type { SquadStatus } from "@/shared/api/types";
import { ActiveFilterPills, SearchInput, type RemovableFilterPill } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import {
    countActiveSecondaryFilters,
    type GameCatalogEntry,
    type GameRailItem,
    type SquadVoiceOption,
} from "../utils/squadHelpers";
import { SquadGameDropdown } from "./SquadGameDropdown";
import { SquadFilterPopover } from "./SquadFilterPopover";

export interface SquadToolbarProps {
    viewMode: "browse" | "mine";
    isLoggedIn: boolean;
    gameRailItems: GameRailItem[];
    catalogGames: readonly GameCatalogEntry[];
    selectedGame: string | null;
    onSelectBrowse: () => void;
    onSelectAll: () => void;
    onSelectMine: () => void;
    onSelectGame: (gameQuery: string) => void;
    statusFilter: "" | SquadStatus;
    onStatusFilterChange: (status: "" | SquadStatus) => void;
    regionFilter: string;
    onRegionFilterChange: (region: string) => void;
    voiceFilter: "" | SquadVoiceOption;
    onVoiceFilterChange: (voice: "" | SquadVoiceOption) => void;
    searchQuery: string;
    onSearchQueryChange: (q: string) => void;
    isSearchOpen: boolean;
    onSearchOpenChange: (open: boolean) => void;
    onCreateClick: () => void;
}

const SquadToolbarComponent: React.FC<SquadToolbarProps> = ({
    viewMode,
    isLoggedIn,
    gameRailItems,
    catalogGames,
    selectedGame,
    onSelectBrowse,
    onSelectAll,
    onSelectMine,
    onSelectGame,
    statusFilter,
    onStatusFilterChange,
    regionFilter,
    onRegionFilterChange,
    voiceFilter,
    onVoiceFilterChange,
    searchQuery,
    onSearchQueryChange,
    isSearchOpen,
    onSearchOpenChange,
    onCreateClick,
}) => {
    const { t } = useTranslation();
    const [openMenu, setOpenMenu] = useState<"game" | "filter" | null>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const activeFilterCount = countActiveSecondaryFilters({
        status: statusFilter,
        region: regionFilter,
        voiceChannel: voiceFilter,
    });

    const handleOpenSearch = () => {
        setOpenMenu(null);
        onSearchOpenChange(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
    };

    const handleClearSearch = useCallback(() => {
        onSearchQueryChange("");
        onSearchOpenChange(false);
    }, [onSearchQueryChange, onSearchOpenChange]);

    const activePills = useMemo<RemovableFilterPill[]>(() => {
        const pills: RemovableFilterPill[] = [];
        if (statusFilter) {
            pills.push({
                id: "status",
                label:
                    statusFilter === "open"
                        ? t("squad.toolbar.statusOpen")
                        : statusFilter === "full"
                          ? t("squad.toolbar.statusFull")
                          : t("squad.toolbar.statusClosed"),
                onRemove: () => onStatusFilterChange(""),
                className: "bg-primary/12 text-primary border-transparent py-0.5 text-[11px]",
            });
        }
        if (regionFilter !== "ALL") {
            pills.push({
                id: "region",
                label: t("squad.toolbar.regionPill", { region: regionFilter }),
                onRemove: () => onRegionFilterChange("ALL"),
                className: "bg-primary/12 text-primary border-transparent py-0.5 text-[11px]",
            });
        }
        if (voiceFilter) {
            pills.push({
                id: "voice",
                label: t("squad.toolbar.voicePill", {
                    voice:
                        voiceFilter === "discord"
                            ? t("squad.voice.discord")
                            : voiceFilter === "game"
                              ? t("squad.voice.inGame")
                              : t("squad.voice.none"),
                }),
                onRemove: () => onVoiceFilterChange(""),
                className: "bg-primary/12 text-primary border-transparent py-0.5 text-[11px]",
            });
        }
        if (searchQuery.trim() && !isSearchOpen) {
            pills.push({
                id: "search",
                label: `"${searchQuery.trim()}"`,
                onRemove: handleClearSearch,
                className: "bg-surface-inner text-text-muted border-transparent py-0.5 text-[11px]",
            });
        }
        return pills;
    }, [
        statusFilter,
        regionFilter,
        voiceFilter,
        searchQuery,
        isSearchOpen,
        t,
        onStatusFilterChange,
        onRegionFilterChange,
        onVoiceFilterChange,
        handleClearSearch,
    ]);

    const handleGameMenuOpenChange = useCallback((open: boolean) => {
        setOpenMenu(open ? "game" : null);
    }, []);

    const handleFilterMenuOpenChange = useCallback((open: boolean) => {
        setOpenMenu(open ? "filter" : null);
    }, []);

    const isGameTabActive = viewMode === "browse";
    const isMineActive = viewMode === "mine";

    return (
        <div className="flex flex-col gap-2 select-none">
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center p-1 rounded-xl bg-surface-hover gap-1">
                    <SquadGameDropdown
                        isActiveTab={isGameTabActive}
                        isOpen={openMenu === "game"}
                        onOpenChange={handleGameMenuOpenChange}
                        gameRailItems={gameRailItems}
                        catalogGames={catalogGames}
                        selectedGame={selectedGame}
                        onSelectBrowse={onSelectBrowse}
                        onSelectAll={onSelectAll}
                        onSelectGame={onSelectGame}
                    />

                    {isLoggedIn && (
                        <button
                            type="button"
                            onClick={() => {
                                setOpenMenu(null);
                                onSelectMine();
                            }}
                            className={cn(
                                "shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer",
                                isMineActive
                                    ? "bg-border-strong/75 dark:bg-border-strong text-text shadow-xs"
                                    : "text-text-muted hover:text-text hover:bg-surface/60"
                            )}
                        >
                            <span>{t("squad.toolbar.mySquadsTab")}</span>
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1.5 ml-auto shrink-0">
                    {isSearchOpen ? (
                        <SearchInput
                            inputRef={searchInputRef}
                            value={searchQuery}
                            onChange={onSearchQueryChange}
                            onClear={handleClearSearch}
                            onBlur={() => {
                                if (!searchQuery.trim()) {
                                    if (searchQuery) onSearchQueryChange("");
                                    onSearchOpenChange(false);
                                }
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Escape") handleClearSearch();
                            }}
                            placeholder={t("squad.toolbar.searchPlaceholder")}
                            ariaLabel={t("squad.toolbar.searchAria")}
                            autoFocus
                            className="w-40 sm:w-52 h-8 rounded-full border-0 focus-within:ring-2 focus-within:ring-primary/50"
                            inputClassName="py-1 text-xs pl-8 pr-7"
                        />
                    ) : (
                        <button
                            type="button"
                            onClick={handleOpenSearch}
                            title={t("squad.toolbar.searchTitle")}
                            aria-label={t("squad.toolbar.openSearchAria")}
                            className="size-8 rounded-full bg-surface-inner hover:bg-surface-hover text-text-muted hover:text-text flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <MagnifyingGlass weight="bold" className="size-3.5" />
                        </button>
                    )}

                    <SquadFilterPopover
                        isOpen={openMenu === "filter"}
                        onOpenChange={handleFilterMenuOpenChange}
                        activeFilterCount={activeFilterCount}
                        statusFilter={statusFilter}
                        onStatusFilterChange={onStatusFilterChange}
                        regionFilter={regionFilter}
                        onRegionFilterChange={onRegionFilterChange}
                        voiceFilter={voiceFilter}
                        onVoiceFilterChange={onVoiceFilterChange}
                    />

                    <button
                        type="button"
                        onClick={() => {
                            setOpenMenu(null);
                            onCreateClick();
                        }}
                        className="h-8 px-3.5 rounded-full bg-primary hover:bg-primary-hover text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                        <Plus className="size-3.5" weight="bold" />
                        <span>{t("squad.toolbar.createButton")}</span>
                    </button>
                </div>
            </div>

            <ActiveFilterPills pills={activePills} />
        </div>
    );
};

export const SquadToolbar = React.memo(SquadToolbarComponent);
