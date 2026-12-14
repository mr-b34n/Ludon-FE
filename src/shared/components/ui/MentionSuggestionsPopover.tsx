import React from "react";
import { At } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { Spinner } from "./Spinner";
import { UserAvatar } from "./UserAvatar";
import type { MentionCandidate } from "./useMentionCandidates";

export type { MentionCandidate };

interface MentionSuggestionsPopoverProps {
    query: string | null;
    candidates: MentionCandidate[];
    loading: boolean;
    activeIndex: number;
    onSelect: (candidate: MentionCandidate) => void;
    onHoverIndex?: (index: number) => void;
    position?: "above" | "below";
    className?: string;
}

export const MentionSuggestionsPopover: React.FC<MentionSuggestionsPopoverProps> = ({
    query,
    candidates,
    loading,
    activeIndex,
    onSelect,
    onHoverIndex,
    position = "above",
    className = "",
}) => {
    const { t } = useTranslation();

    if (query === null) return null;
    if (!loading && candidates.length === 0) return null;

    const posClass =
        position === "above"
            ? "bottom-full mb-1.5 left-0"
            : "top-full mt-1.5 left-0";

    return (
        <div
            className={`absolute ${posClass} z-[120] w-64 sm:w-72 bg-surface border border-border rounded-xl shadow-2xl overflow-hidden animate-fade-in ${className}`}
            role="listbox"
            aria-label={t("common.mentionSuggestionsAria")}
        >
            <div className="px-3 py-1.5 border-b border-border/60 bg-surface-hover/50 flex items-center justify-between text-[11px] font-bold text-text-muted">
                <span className="flex items-center gap-1.5">
                    <At weight="bold" className="size-3.5 text-primary" />
                    <span>{t("common.mentionMembers")}</span>
                </span>
                {loading && <Spinner size="xs" className="text-primary" />}
            </div>

            <div className="max-h-56 overflow-y-auto py-1">
                {candidates.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseDown={(e) => {
                                e.preventDefault();
                                onSelect(item);
                            }}
                            onMouseEnter={() => onHoverIndex?.(idx)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors cursor-pointer ${
                                isActive
                                    ? "bg-primary/15 text-text"
                                    : "hover:bg-surface-hover text-text"
                            }`}
                        >
                            <UserAvatar
                                src={item.avatarUrl}
                                name={item.name}
                                className="w-7 h-7 shrink-0"
                                textClassName="text-[11px]"
                            />
                            <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-text truncate">
                                    {item.name}
                                </div>
                                <div className="text-[11px] text-primary font-semibold truncate">
                                    @{item.username}
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
