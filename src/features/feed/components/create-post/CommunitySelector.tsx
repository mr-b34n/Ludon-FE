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
                    onClick={() => {
                        setIsOpen((prev) => !prev);
                        setFilterQuery("");
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text transition-colors select-none group cursor-pointer py-0.5"
                >
                    <span className="text-text-faint font-normal">{t("feed.postingIn")}</span>
                    {selectedCommunity ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-text">
                            {selectedCommunity.logo ? (
                                <img
                                    src={selectedCommunity.logo}
                                    alt=""
                                    className="w-3.5 h-3.5 rounded object-cover ring-1 ring-border/60"
                                />
                            ) : (
                                <span className="w-3.5 h-3.5 rounded bg-primary/20 text-primary flex items-center justify-center font-bold text-[9px]">
                                    {selectedCommunity.name.charAt(0)}
                                </span>
                            )}
                            <span className="underline decoration-border-strong underline-offset-4 group-hover:decoration-primary/60 transition-colors">
                                {selectedCommunity.name}
                            </span>
                        </span>
                    ) : (
                        <span className={`font-medium ${hasError ? "text-rose-400" : "text-text-faint group-hover:text-text-muted"} underline decoration-dotted underline-offset-4`}>
                            {t('feed.selectCommunityPlaceholder')}
                        </span>
                    )}
                    <FontAwesomeIcon weight="bold"
                        icon={faChevronDown}
                        className={`text-[9px] text-text-faint group-hover:text-text-muted transition-transform ml-0.5 ${
                            isOpen ? "rotate-180 text-primary" : ""
                        }`}
                    />
                </button>

                {hasError && !selectedCommunity && (
                    <span className="text-[11px] text-rose-400 font-medium animate-fade-in">
                        {t('feed.selectCommunityRequired')}
                    </span>
                )}
            </div>

            {/* Dropdown Menu (Clean, border-only elevation) */}
            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-64 sm:w-72 bg-surface border border-border rounded-xl shadow-2xl z-50 overflow-hidden animate-fade-in p-1.5 flex flex-col gap-1 max-h-72">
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

                    <div className="overflow-y-auto max-h-56 flex flex-col gap-0.5">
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
                                        onClick={() => {
                                            onChange(c.id);
                                            setIsOpen(false);
                                        }}
                                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                                            isSelected
                                                ? "bg-primary/10 text-primary font-semibold"
                                                : "hover:bg-surface-hover text-text-muted hover:text-text"
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 min-w-0 truncate">
                                            {c.logo ? (
                                                <img
                                                    src={c.logo}
                                                    alt={c.name}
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
