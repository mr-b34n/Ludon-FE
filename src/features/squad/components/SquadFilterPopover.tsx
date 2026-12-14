import React, { useCallback, useMemo, useRef } from "react";
import { SlidersHorizontal, Check } from "@phosphor-icons/react";
import type { SquadStatus } from "@/shared/api/types";
import { FilterChips, type FilterChipItem } from "@/shared/components/ui";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import { SQUAD_REGIONS, type SquadVoiceOption } from "../utils/squadHelpers";

const STATUS_OPTIONS: readonly { value: "" | SquadStatus; labelKey: string }[] = [
    { value: "", labelKey: "squad.toolbar.statusAll" },
    { value: "open", labelKey: "squad.toolbar.statusOpen" },
    { value: "full", labelKey: "squad.toolbar.statusFull" },
    { value: "closed", labelKey: "squad.toolbar.statusClosed" },
];

const VOICE_FILTER_OPTIONS: readonly { value: "" | SquadVoiceOption; labelKey: string }[] = [
    { value: "", labelKey: "squad.toolbar.allVoices" },
    { value: "none", labelKey: "squad.voice.none" },
    { value: "game", labelKey: "squad.voice.inGame" },
    { value: "discord", labelKey: "squad.voice.discord" },
];

export interface SquadFilterPopoverProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    activeFilterCount: number;
    statusFilter: "" | SquadStatus;
    onStatusFilterChange: (status: "" | SquadStatus) => void;
    regionFilter: string;
    onRegionFilterChange: (region: string) => void;
    voiceFilter: "" | SquadVoiceOption;
    onVoiceFilterChange: (voice: "" | SquadVoiceOption) => void;
}

export const SquadFilterPopover: React.FC<SquadFilterPopoverProps> = ({
    isOpen,
    onOpenChange,
    activeFilterCount,
    statusFilter,
    onStatusFilterChange,
    regionFilter,
    onRegionFilterChange,
    voiceFilter,
    onVoiceFilterChange,
}) => {
    const { t } = useTranslation();
    const popoverRef = useRef<HTMLDivElement>(null);

    const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);
    useClickOutside(popoverRef, handleClose, isOpen);

    const regionItems = useMemo<FilterChipItem<string>[]>(
        () =>
            SQUAD_REGIONS.map((region) => ({
                id: region,
                label: region === "ALL" ? t("squad.toolbar.allRegions") : region,
                activeClassName: "bg-primary text-white border-transparent",
            })),
        [t]
    );

    const voiceItems = useMemo<FilterChipItem<"" | SquadVoiceOption>[]>(
        () =>
            VOICE_FILTER_OPTIONS.map((opt) => ({
                id: opt.value,
                label: t(opt.labelKey),
                activeClassName:
                    opt.value === "discord"
                        ? "bg-indigo-500 text-white border-transparent"
                        : opt.value === "game"
                          ? "bg-emerald-500 text-white border-transparent"
                          : "bg-primary text-white border-transparent",
            })),
        [t]
    );

    const resetSecondaryFilters = () => {
        onStatusFilterChange("");
        onRegionFilterChange("ALL");
        onVoiceFilterChange("");
    };

    return (
        <div ref={popoverRef} className="relative">
            <button
                type="button"
                onClick={() => onOpenChange(!isOpen)}
                title={t("squad.toolbar.filterTitle")}
                aria-label={t("squad.toolbar.filterAria")}
                aria-expanded={isOpen}
                className={cn(
                    "relative h-8 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    activeFilterCount > 0 || isOpen
                        ? "bg-primary/15 text-primary"
                        : "bg-surface-inner hover:bg-surface-hover text-text-muted hover:text-text"
                )}
            >
                <SlidersHorizontal weight="bold" className="size-3.5" />
                {activeFilterCount > 0 && (
                    <span className="text-[11px] font-bold tabular-nums">{activeFilterCount}</span>
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-surface dark:bg-[#161922] text-text dark:text-white ring-1 ring-border/70 dark:ring-white/10 p-3.5 z-50 space-y-3.5">
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-text-muted dark:text-white/60">
                                {t("squad.toolbar.statusHeading")}
                            </span>
                            {activeFilterCount > 0 && (
                                <button
                                    type="button"
                                    onClick={resetSecondaryFilters}
                                    className="text-[11px] font-semibold text-primary hover:text-primary-hover dark:text-sky-400 dark:hover:text-sky-300 cursor-pointer"
                                >
                                    {t("squad.toolbar.reset")}
                                </button>
                            )}
                        </div>
                        <div className="flex flex-col gap-1">
                            {STATUS_OPTIONS.map((opt) => {
                                const active = statusFilter === opt.value;
                                return (
                                    <button
                                        key={opt.value || "all"}
                                        type="button"
                                        onClick={() => onStatusFilterChange(opt.value)}
                                        className={cn(
                                            "flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-left",
                                            active
                                                ? "bg-primary/15 text-primary dark:bg-primary/20 dark:text-sky-300 font-semibold"
                                                : "text-text-muted hover:bg-surface-hover hover:text-text dark:text-white/80 dark:hover:bg-white/8 dark:hover:text-white"
                                        )}
                                    >
                                        <span>{t(opt.labelKey)}</span>
                                        {active && (
                                            <Check weight="bold" className="size-3.5 text-primary dark:text-sky-400" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-text-muted dark:text-white/60 block">
                            {t("squad.toolbar.regionHeading")}
                        </span>
                        <FilterChips
                            items={regionItems}
                            value={regionFilter}
                            onChange={onRegionFilterChange}
                            ariaLabel={t("squad.toolbar.regionHeading")}
                            chipClassName="py-1 text-[11px]"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-text-muted dark:text-white/60 block">
                            {t("squad.toolbar.voiceHeading")}
                        </span>
                        <FilterChips
                            items={voiceItems}
                            value={voiceFilter}
                            onChange={onVoiceFilterChange}
                            ariaLabel={t("squad.toolbar.voiceHeading")}
                            chipClassName="py-1 text-[11px]"
                        />
                    </div>
                </div>
            )}
        </div>
    );
};
