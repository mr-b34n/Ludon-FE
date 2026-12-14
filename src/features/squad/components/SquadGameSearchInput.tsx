import React, { useCallback, useMemo, useRef, useState } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import { resolveSquadGameVisual, type GameCatalogEntry } from "../utils/squadHelpers";

export interface SquadGameSearchInputProps {
    catalogGames: readonly GameCatalogEntry[];
    gameSearchQuery: string;
    selectedSlug: string | null;
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    onQueryChange: (val: string) => void;
    onSelectGame: (game: GameCatalogEntry) => void;
    onClearGame: () => void;
}

export const SquadGameSearchInput: React.FC<SquadGameSearchInputProps> = ({
    catalogGames,
    gameSearchQuery,
    selectedSlug,
    isOpen,
    onOpenChange,
    onQueryChange,
    onSelectGame,
    onClearGame,
}) => {
    const { t } = useTranslation();
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const wrapRef = useRef<HTMLDivElement>(null);
    const activeHighlightIndex = isOpen ? highlightedIndex : -1;

    const searchMatches = useMemo(() => {
        const q = gameSearchQuery.trim().toLowerCase();
        if (!q) return catalogGames.slice(0, 6);
        return catalogGames
            .filter((g) => g.name.toLowerCase().includes(q) || g.slug.toLowerCase().includes(q))
            .slice(0, 6);
    }, [catalogGames, gameSearchQuery]);

    const handleOutside = useCallback(() => {
        setHighlightedIndex(-1);
        onOpenChange(false);
    }, [onOpenChange]);

    useClickOutside(wrapRef, handleOutside, isOpen);

    return (
        <div ref={wrapRef} className="relative">
            <MagnifyingGlass weight="bold" className="size-4 text-text-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
                id="squad-game-search"
                type="text"
                required
                autoComplete="off"
                role="combobox"
                aria-expanded={isOpen && searchMatches.length > 0}
                aria-controls="squad-game-listbox"
                value={gameSearchQuery}
                onFocus={() => onOpenChange(true)}
                onChange={(e) => {
                    onQueryChange(e.target.value);
                    onOpenChange(true);
                    setHighlightedIndex(-1);
                }}
                onKeyDown={(e) => {
                    if (e.key === "Escape" && isOpen) {
                        e.preventDefault();
                        setHighlightedIndex(-1);
                        onOpenChange(false);
                        return;
                    }
                    if (!isOpen || searchMatches.length === 0) return;
                    if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setHighlightedIndex((prev) =>
                            prev < searchMatches.length - 1 ? prev + 1 : 0
                        );
                    } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setHighlightedIndex((prev) =>
                            prev > 0 ? prev - 1 : searchMatches.length - 1
                        );
                    } else if (e.key === "Enter") {
                        e.preventDefault();
                        const exact = searchMatches.find((g) => {
                            const needle = gameSearchQuery.trim().toLowerCase();
                            return (
                                needle.length > 0 &&
                                (g.name.toLowerCase() === needle || g.slug.toLowerCase() === needle)
                            );
                        });
                        const picked =
                            activeHighlightIndex >= 0 ? searchMatches[activeHighlightIndex] : exact;
                        setHighlightedIndex(-1);
                        if (picked) {
                            onSelectGame(picked);
                        } else {
                            onOpenChange(false);
                        }
                    }
                }}
                placeholder={t("squad.createModal.gameSearchPlaceholder")}
                aria-label={t("squad.createModal.gameSearchAria")}
                className="w-full h-10 bg-surface-inner rounded-2xl pl-10 pr-9 text-xs font-semibold text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            {gameSearchQuery && (
                <button
                    type="button"
                    onClick={onClearGame}
                    aria-label={t("squad.createModal.clearGameAria")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 size-6 rounded-full hover:bg-surface-hover text-text-faint hover:text-text flex items-center justify-center cursor-pointer"
                >
                    <X weight="bold" className="size-3.5" />
                </button>
            )}

            {isOpen && searchMatches.length > 0 && (
                <div
                    id="squad-game-listbox"
                    role="listbox"
                    className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-surface dark:bg-[#161922] ring-1 ring-border/70 dark:ring-white/10 shadow-2xl shadow-black/25 dark:shadow-black/50 p-1.5 max-h-52 overflow-y-auto space-y-0.5 animate-fade-in"
                >
                    {searchMatches.map((game, idx) => {
                        const visual = resolveSquadGameVisual(game.name, game.slug);
                        const isSelected = selectedSlug === game.slug;
                        const isHighlighted = activeHighlightIndex === idx;
                        return (
                            <button
                                key={game.slug}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onMouseEnter={() => setHighlightedIndex(idx)}
                                onClick={() => onSelectGame(game)}
                                className={cn(
                                    "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer",
                                    isSelected
                                        ? "bg-primary/15 text-primary"
                                        : isHighlighted
                                          ? "bg-surface-hover text-text"
                                          : "text-text hover:bg-surface-hover"
                                )}
                            >
                                <span
                                    className={cn(
                                        "size-2 rounded-full shrink-0",
                                        visual.accentClass
                                    )}
                                />
                                <span className="truncate flex-1">{game.name}</span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
