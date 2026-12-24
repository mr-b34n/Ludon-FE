import React, { useState, useRef, useMemo, useCallback } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { CaretDown as faChevronDown, Check as faCheck } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { type CommunityData } from "@/features/community/types";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { SearchInput } from "@/shared/components/ui";

export interface CommunitySelectorProps {
    value: number | string | null;
    onChange: (id: number | string | null) => void;
    communities: CommunityData[];
    hasError?: boolean;
}

export const CommunitySelector: React.FC<CommunitySelectorProps> = ({
    value,
    onChange,
    communities,
    hasError = false,
}) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const [filterQuery, setFilterQuery] = useState("");
    const dropdownRef = useRef<HTMLDivElement>(null);

    const selectedCommunity = useMemo(
        () => communities.find((c) => String(c.id) === String(value)) || null,
        [communities, value]
    );

    const filteredCommunities = useMemo(() => {
        if (!filterQuery.trim()) return communities;
        const q = filterQuery.toLowerCase();
        return communities.filter(
            (c) => c.name.toLowerCase().includes(q) || (c.tag && c.tag.toLowerCase().includes(q))
        );
    }, [communities, filterQuery]);

    const handleClose = useCallback(() => setIsOpen(false), []);

    useRegisterOverlay({
        id: "create-post-community-selector",
        isOpen,
        onClose: handleClose,
        priority: 120,
    });

    useClickOutside(dropdownRef, handleClose, isOpen, { listenEscape: false });

    return (
        <div className="relative inline-block" ref={dropdownRef}>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="listbox"
                    onClick={() => {
                        setIsOpen((prev) => !prev);
                        setFilterQuery("");
                    }}
                    className={`h-8 px-2.5 rounded-lg border transition-colors inline-flex items-center gap-2 max-w-[260px] text-xs select-none group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                        isOpen
                            ? "border-primary/50 bg-surface-hover text-text"
                            : hasError && !selectedCommunity
                              ? "border-rose-500/60 bg-rose-500/5 text-rose-600 dark:text-rose-400"
                              : selectedCommunity
                                ? "bg-surface-hover/60 hover:bg-surface-hover border-border-strong/80 text-text"
                                : "bg-surface-hover/70 hover:bg-surface-hover border-border/70 hover:border-border-strong text-text-muted hover:text-text"
                    }`}
                >
                    {selectedCommunity ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-text min-w-0">
                            {selectedCommunity.logo ? (
                                <img
                                    src={selectedCommunity.logo}
                                    alt=""
                                    className="w-4 h-4 rounded-sm object-cover ring-1 ring-border/60 shrink-0"
                                />
                            ) : (
                                <span className="w-4 h-4 rounded-sm bg-primary/20 text-primary flex items-center justify-center font-bold text-[10px] shrink-0">
                                    {selectedCommunity.name.charAt(0)}
                                </span>
                            )}
                            <span className="truncate">{selectedCommunity.name}</span>
                        </span>
                    ) : (
                        <span className={`font-medium truncate ${hasError ? "text-rose-600 dark:text-rose-400" : "text-text-muted group-hover:text-text"}`}>
                            {t('feed.selectCommunityPlaceholder')}
                        </span>
                    )}
                    <FontAwesomeIcon
                        weight="bold"
                        icon={faChevronDown}
                        className={`text-[10px] shrink-0 transition-transform ${
                            isOpen
                                ? "rotate-180 text-primary"
                                : hasError && !selectedCommunity
                                  ? "text-rose-500 dark:text-rose-400"
                                  : "text-text-faint group-hover:text-text-muted"
                        }`}
                    />
                </button>

                {hasError && !selectedCommunity && (
                    <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium animate-fade-in">
                        {t('feed.selectCommunityRequired')}
                    </span>
                )}
            </div>

            {/* Dropdown Menu (Clean, border-only elevation) */}
            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-64 sm:w-72 bg-surface border border-border/90 rounded-xl shadow-lg z-50 overflow-hidden animate-fade-in p-1.5 flex flex-col gap-1 max-h-72">
                    {communities.length > 5 && (
                        <div className="p-1">
                            <SearchInput
                                value={filterQuery}
                                onChange={setFilterQuery}
                                placeholder={t('feed.searchCommunitiesPlaceholder')}
                                autoFocus
                                className="rounded-lg"
                                inputClassName="py-1.5 text-xs"
                            />
                        </div>
                    )}

                    <div role="listbox" aria-label={t('feed.selectCommunityPlaceholder')} className="overflow-y-auto max-h-56 flex flex-col gap-0.5">
                        {filteredCommunities.length === 0 ? (
                            <div className="px-3 py-3 text-xs text-text-faint text-center">
                                {communities.length === 0
                                    ? t('feed.noCommunitiesJoined')
                                    : t('search.noResults')}
                            </div>
                        ) : (
                            filteredCommunities.map((c) => {
                                const isSelected = String(c.id) === String(value);
                                return (
                                    <button
                                        key={c.id}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => {
                                            onChange(c.id);
                                            setIsOpen(false);
                                        }}
                                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                                            isSelected
                                                ? "bg-primary/15 text-primary font-semibold"
                                                : "hover:bg-surface-hover text-text-muted hover:text-text"
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 min-w-0 truncate">
                                            {c.logo ? (
                                                <img
                                                    src={c.logo}
                                                    alt=""
                                                    className="w-4 h-4 rounded object-cover"
                                                />
                                            ) : (
                                                <span className="w-4 h-4 rounded bg-primary/20 text-primary flex items-center justify-center font-bold text-[10px] shrink-0">
                                                    {c.name.charAt(0)}
                                                </span>
                                            )}
                                            <span className="truncate">{c.name}</span>
                                            {c.tag && (
                                                <span className="px-1 py-0.2 rounded text-[9px] font-bold uppercase bg-surface-hover text-text-faint shrink-0">
                                                    {c.tag}
                                                </span>
                                            )}
                                        </div>
                                        {isSelected && (
                                            <FontAwesomeIcon icon={faCheck} className="text-primary text-xs shrink-0 ml-1.5" />
                                        )}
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
