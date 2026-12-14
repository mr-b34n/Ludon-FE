import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CaretDown, Shuffle } from "@phosphor-icons/react";
import { SearchInput } from "@/shared/components/ui";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import type { GameCatalogEntry, GameRailItem } from "../utils/squadHelpers";

export interface SquadGameDropdownProps {
    isActiveTab: boolean;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    gameRailItems: GameRailItem[];
    catalogGames: readonly GameCatalogEntry[];
    selectedGame: string | null;
    onSelectBrowse: () => void;
    onSelectAll: () => void;
    onSelectGame: (gameQuery: string) => void;
}

export const SquadGameDropdown: React.FC<SquadGameDropdownProps> = ({
    isActiveTab,
    isOpen,
    onOpenChange,
    gameRailItems,
    catalogGames,
    selectedGame,
    onSelectBrowse,
    onSelectAll,
    onSelectGame,
}) => {
    const { t } = useTranslation();
    const [gameSearch, setGameSearch] = useState("");
    const menuRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const menuVisible = isActiveTab && isOpen;

    const handleCloseMenu = useCallback(() => onOpenChange(false), [onOpenChange]);
    useClickOutside(menuRef, handleCloseMenu, menuVisible);

    useEffect(() => {
        if (!menuVisible) return;
        const shouldAutoFocus =
            typeof window !== "undefined" &&
            (typeof window.matchMedia !== "function" ||
                !window.matchMedia("(pointer: coarse)").matches);
        const focusTimer = shouldAutoFocus
            ? window.setTimeout(() => {
                  searchInputRef.current?.focus();
              }, 20)
            : null;
        return () => {
            if (focusTimer !== null) window.clearTimeout(focusTimer);
        };
    }, [menuVisible]);

    const dropdownGames = useMemo(() => {
        const merged = new Map<
            string,
            { key: string; label: string; gameQuery: string; count: number; accentClass?: string }
        >();

        for (const item of gameRailItems) {
            merged.set(item.key, {
                key: item.key,
                label: item.label,
                gameQuery: item.gameQuery,
                count: item.count,
                accentClass: item.accentClass,
            });
        }

        for (const g of catalogGames) {
            const key = (g.slug || g.name).trim().toLowerCase();
            const nameKey = g.name.trim().toLowerCase();
            if (!key || merged.has(key) || merged.has(nameKey)) continue;
            merged.set(key, {
                key,
                label: g.name,
                gameQuery: g.slug || g.name,
                count: 0,
            });
        }

        const list = Array.from(merged.values());
        const q = gameSearch.trim().toLowerCase();
        if (!q) return list;
        return list.filter(
            (g) => g.label.toLowerCase().includes(q) || g.gameQuery.toLowerCase().includes(q)
        );
    }, [gameRailItems, catalogGames, gameSearch]);

    const selectedGameLabel = useMemo(() => {
        if (!selectedGame) return null;
        const needle = selectedGame.trim().toLowerCase();
        const fromRail = gameRailItems.find(
            (item) =>
                item.gameQuery.trim().toLowerCase() === needle ||
                item.label.trim().toLowerCase() === needle
        );
        if (fromRail) return fromRail.label;
        const fromCatalog = catalogGames.find(
            (g) => g.slug.trim().toLowerCase() === needle || g.name.trim().toLowerCase() === needle
        );
        return fromCatalog?.name || selectedGame;
    }, [selectedGame, gameRailItems, catalogGames]);

    return (
        <div ref={menuRef} className="relative">
            <button
                type="button"
                onClick={() => {
                    if (!isActiveTab) {
                        onSelectBrowse();
                        onOpenChange(selectedGame === null);
                        setGameSearch("");
                        return;
                    }
                    onOpenChange(!menuVisible);
                    setGameSearch("");
                }}
                aria-haspopup="listbox"
                aria-expanded={menuVisible}
                className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer",
                    isActiveTab
                        ? "bg-border-strong/75 dark:bg-border-strong text-text shadow-xs"
                        : "text-text-muted hover:text-text hover:bg-surface/60"
                )}
            >
                <span className="max-w-[140px] truncate">
                    {selectedGameLabel ?? t("squad.toolbar.selectGame")}
                </span>
                <CaretDown weight="bold"
                    className={cn(
                        "size-3 text-text-faint transition-transform duration-150",
                        menuVisible && "rotate-180"
                    )}
                />
            </button>

            {menuVisible && (
                <div className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-surface dark:bg-[#161922] text-text dark:text-white ring-1 ring-border/70 dark:ring-white/10 p-2 z-50 space-y-1.5">
                    <SearchInput
                        inputRef={searchInputRef}
                        value={gameSearch}
                        onChange={setGameSearch}
                        placeholder={t("squad.toolbar.gameSearchPlaceholder")}
                        ariaLabel={t("squad.toolbar.gameSearchPlaceholder")}
                        className="h-8 rounded-xl bg-surface-inner dark:bg-white/8 border-0 focus-within:ring-2 focus-within:ring-primary/50"
                        inputClassName="py-1 text-xs pl-8 pr-7 dark:text-white dark:placeholder:text-white/40"
                    />

                    <div role="listbox" className="max-h-60 overflow-y-auto space-y-0.5">
                        <button
                            type="button"
                            role="option"
                            aria-selected={selectedGame === null}
                            onClick={() => {
                                onSelectAll();
                                onOpenChange(false);
                                setGameSearch("");
                            }}
                            className={cn(
                                "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-left",
                                selectedGame === null
                                    ? "bg-primary/15 text-primary dark:bg-primary/20 dark:text-sky-300"
                                    : "text-text-muted hover:bg-surface-hover hover:text-text dark:text-white/80 dark:hover:bg-white/8 dark:hover:text-white"
                            )}
                        >
                            <span className="inline-flex items-center gap-2 min-w-0">
                                <Shuffle weight="bold" className="size-3.5 shrink-0" />
                                <span>{t("squad.toolbar.randomGame")}</span>
                            </span>
                            {selectedGame === null && (
                                <Check weight="bold" className="size-3.5 shrink-0 text-primary dark:text-sky-400" />
                            )}
                        </button>

                        {dropdownGames.length === 0 ? (
                            <p className="px-2.5 py-3 text-center text-[11px] text-text-faint dark:text-white/45">
                                {t("squad.toolbar.noGameMatch")}
                            </p>
                        ) : (
                            dropdownGames.map((item) => {
                                const active =
                                    selectedGame !== null &&
                                    (selectedGame.trim().toLowerCase() ===
                                        item.gameQuery.trim().toLowerCase() ||
                                        selectedGame.trim().toLowerCase() ===
                                            item.label.trim().toLowerCase());
                                return (
                                    <button
                                        key={item.key}
                                        type="button"
                                        role="option"
                                        aria-selected={active}
                                        onClick={() => {
                                            onSelectGame(item.gameQuery);
                                            onOpenChange(false);
                                            setGameSearch("");
                                        }}
                                        className={cn(
                                            "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left",
                                            active
                                                ? "bg-primary/15 text-primary dark:bg-primary/20 dark:text-sky-300 font-semibold"
                                                : "text-text-muted hover:bg-surface-hover hover:text-text dark:text-white/85 dark:hover:bg-white/8 dark:hover:text-white"
                                        )}
                                    >
                                        <span className="inline-flex items-center gap-2 min-w-0">
                                            {item.accentClass && (
                                                <span
                                                    className={cn(
                                                        "size-1.5 rounded-full shrink-0",
                                                        item.accentClass
                                                    )}
                                                />
                                            )}
                                            <span className="truncate">{item.label}</span>
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 shrink-0">
                                            {item.count > 0 && (
                                                <span className="text-[10px] font-bold tabular-nums text-text-faint dark:text-white/45">
                                                    {item.count}
                                                </span>
                                            )}
                                            {active && (
                                                <Check weight="bold" className="size-3.5 text-primary dark:text-sky-400" />
                                            )}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
