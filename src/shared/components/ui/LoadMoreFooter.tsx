import React from "react";
import { Spinner } from "./Spinner";
import { cn } from "@/shared/utils/cn";

export interface LoadMoreFooterProps {
    hasMore: boolean;
    isLoading: boolean;
    onLoadMore: () => void;
    loadMoreLabel: string;
    loadingLabel?: string;
    endLabel?: string;
    sentinelRef?: React.Ref<HTMLDivElement>;
    className?: string;
}

/**
 * Shared infinite-scroll / load-more footer with optional intersection sentinel and end-of-list state.
 */
export const LoadMoreFooter: React.FC<LoadMoreFooterProps> = ({
    hasMore,
    isLoading,
    onLoadMore,
    loadMoreLabel,
    loadingLabel,
    endLabel,
    sentinelRef,
    className,
}) => {
    return (
        <div
            ref={sentinelRef}
            className={cn("py-6 flex flex-col items-center justify-center gap-2", className)}
        >
            {isLoading ? (
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-text-muted">
                    <Spinner size="sm" className="text-primary" />
                    {loadingLabel && <span>{loadingLabel}</span>}
                </div>
            ) : hasMore ? (
                <button
                    type="button"
                    onClick={onLoadMore}
                    className="px-4 py-2 rounded-full bg-surface-inner hover:bg-surface-hover text-xs font-bold text-text-muted hover:text-text transition-colors cursor-pointer"
                >
                    {loadMoreLabel}
                </button>
            ) : endLabel ? (
                <p className="text-xs text-text-faint font-medium">{endLabel}</p>
            ) : null}
        </div>
    );
};
