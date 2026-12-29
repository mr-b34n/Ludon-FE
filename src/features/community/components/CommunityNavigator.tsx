import { useState, useRef, useCallback } from "react";
import {
    CaretDown as ChevronDown,
    Check,
    Plus,
    Funnel,
    SquaresFour as LayoutGrid,
    ListBullets as List,
} from "@phosphor-icons/react";
import type { CommunityTabKey } from "../types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { TabBar, SearchInput } from "@/shared/components/ui";

interface CommunityNavigatorProps {
    activeTab: CommunityTabKey;
    onTabChange: (tab: CommunityTabKey) => void;
    categories: string[];
    activeCategory: string | null;
    onCategoryChange: (cat: string | null) => void;
    searchQuery?: string;
    onSearchChange?: (query: string) => void;
    viewMode: "grid" | "list";
    onViewModeChange: (mode: "grid" | "list") => void;
    onCreateClick?: () => void;
}

export const CommunityNavigator = ({
    activeTab,
    onTabChange,
    categories,
    activeCategory,
    onCategoryChange,
    searchQuery = "",
    onSearchChange,
    viewMode,
    onViewModeChange,
    onCreateClick,
}: CommunityNavigatorProps) => {
    const { t } = useTranslation();
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const filterDropdownRef = useRef<HTMLDivElement>(null);

    const closeFilterDropdown = useCallback(() => setIsFilterOpen(false), []);
    useClickOutside(filterDropdownRef, closeFilterDropdown, isFilterOpen);

    const getFilterLabel = () => {
        if (activeCategory) {
            return activeCategory;
        }
        return t("community.categoriesLabel");
    };

    return (
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-1 pb-2 select-none">
            {/* Left: 2 Tabs (All / Joined) */}
            <TabBar<CommunityTabKey>
                items={[
                    { id: "discover", label: t("community.filterAll") },
                    { id: "joined", label: t("community.tabJoined") },
                ]}
                value={activeTab}
                onChange={(nextTab) => {
                    onCategoryChange(null);
                    onTabChange(nextTab);
                }}
                ariaLabel={t("community.headerTitle")}
                variant="segmented"
            />

            {/* Right: Search + Create Button + Category Filter Chip + View Mode Switcher */}
            <div className="flex items-center flex-wrap sm:flex-nowrap gap-2 flex-1 sm:flex-initial justify-end min-w-0">
                {onSearchChange && (
                    <SearchInput
                        value={searchQuery}
                        onChange={onSearchChange}
                        placeholder={t("community.searchDrawerPlaceholder", { defaultValue: "Tìm kiếm cộng đồng..." })}
                        ariaLabel={t("community.searchDrawerPlaceholder", { defaultValue: "Tìm kiếm cộng đồng..." })}
                        className="flex-1 min-w-[140px] sm:flex-none sm:w-52"
                        inputClassName="py-1.5 text-xs"
                    />
                )}

                {onCreateClick && (
                    <button
                        type="button"
                        onClick={onCreateClick}
                        title={t("community.createCommunity", { defaultValue: "Create Community" })}
                        aria-label={t("community.createCommunity", { defaultValue: "Create Community" })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer transition-colors shadow-xs"
                    >
                        <Plus className="w-3.5 h-3.5" weight="bold" />
                        <span>
                            {t("community.createCommunity", { defaultValue: "Create Community" })}
                        </span>
                    </button>
                )}

                {/* Category Filter Dropdown */}
                {categories.length > 0 && (
                    <div ref={filterDropdownRef} className="relative">
                        <button
                            type="button"
                            onClick={() => setIsFilterOpen((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-hover/80 hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text cursor-pointer transition-colors"
                        >
                            <Funnel weight="fill" className="w-3.5 h-3.5 text-primary" />
                            <span className="truncate max-w-[110px]">{getFilterLabel()}</span>
                            <ChevronDown weight="bold" className="w-3 h-3 text-text-muted" />
                        </button>

                        {/* Dropdown Menu (Elevated surface) */}
                        {isFilterOpen && (
                            <div className="absolute right-0 top-full mt-2 w-52 bg-surface border border-border shadow-2xl rounded-xl z-50 p-1.5 flex flex-col gap-0.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => {
                                        onCategoryChange(null);
                                        setIsFilterOpen(false);
                                    }}
                                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-left cursor-pointer transition-colors ${
                                        activeCategory === null
                                            ? "bg-surface-active text-text font-semibold"
                                            : "text-text-muted hover:text-text hover:bg-surface-hover"
                                    }`}
                                >
                                    <span>{t("community.allCategories")}</span>
                                    {activeCategory === null && <Check weight="bold" className="w-3.5 h-3.5 text-primary" />}
                                </button>

                                <div className="max-h-52 overflow-y-auto scrollbar-none flex flex-col gap-0.5 pt-1 mt-1 border-t border-border">
                                    {categories.map((cat, idx) => {
                                        const isSelected = activeCategory?.toLowerCase() === cat.toLowerCase();
                                        return (
                                            <button
                                                key={`${cat}-${idx}`}
                                                type="button"
                                                onClick={() => {
                                                    onCategoryChange(isSelected ? null : cat);
                                                    setIsFilterOpen(false);
                                                }}
                                                className={`flex items-center justify-between px-3 py-2 rounded-lg text-left cursor-pointer transition-colors ${
                                                    isSelected
                                                        ? "bg-surface-active text-text font-semibold"
                                                        : "text-text-muted hover:text-text hover:bg-surface-hover"
                                                }`}
                                            >
                                                <span>{cat}</span>
                                                {isSelected && <Check weight="bold" className="w-3.5 h-3.5 text-primary" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* View Mode Switcher: Segmented container */}
                <TabBar<"grid" | "list">
                    items={[
                        {
                            id: "grid",
                            label: t("community.viewGrid"),
                            icon: <LayoutGrid className="w-3.5 h-3.5" />,
                            hideLabel: true,
                        },
                        {
                            id: "list",
                            label: t("community.viewList"),
                            icon: <List weight="bold" className="w-3.5 h-3.5" />,
                            hideLabel: true,
                        },
                    ]}
                    value={viewMode}
                    onChange={onViewModeChange}
                    variant="segmented"
                    size="sm"
                />
            </div>
        </div>
    );
};
