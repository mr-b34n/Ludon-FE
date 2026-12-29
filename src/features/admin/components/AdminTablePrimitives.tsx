import React from "react";
import { Spinner } from "@/shared/components/ui";
import { cn } from "@/shared/utils/cn";

export const ADMIN_TABLE_CLASS =
    "table-fixed w-full text-left text-[13px] border-separate border-spacing-0";

export const ADMIN_THEAD_CLASS =
    "sticky top-0 z-10 bg-surface text-[11px] font-medium text-text-faint";

export const ADMIN_TH_CLASS =
    "py-2.5 pr-3 font-medium border-b border-border-subtle/80 whitespace-nowrap first:pl-3 last:pr-3";

export const ADMIN_TR_CLASS = "group";

export const ADMIN_TD_CLASS =
    "py-3 pr-3 align-middle border-b border-border-subtle/55 group-last:border-b-0 group-hover:bg-surface-hover/45 transition-colors first:rounded-l-lg last:rounded-r-lg first:pl-3 last:pr-3";

export interface AdminTableFrameProps {
    loading?: boolean;
    hasRows: boolean;
    loadingText?: string;
    error?: React.ReactNode;
    empty?: React.ReactNode;
    className?: string;
    children: React.ReactNode;
}

export function AdminTableFrame({
    loading = false,
    hasRows,
    loadingText,
    error,
    empty,
    className,
    children,
}: AdminTableFrameProps) {
    const showCenteredState = (loading && !hasRows) || (Boolean(error) && !hasRows) || (!loading && !hasRows);

    return (
        <div
            className={cn(
                "relative w-full h-[380px] md:h-[clamp(440px,calc(100vh-250px),650px)] overflow-auto [scrollbar-gutter:stable]",
                className
            )}
        >
            {showCenteredState ? (
                <div className="h-full flex flex-col items-center justify-center p-6">
                    {loading && !hasRows ? (
                        <div className="flex flex-col items-center gap-2 text-xs text-text-muted">
                            <Spinner size="md" className="text-primary" />
                            {loadingText && <span>{loadingText}</span>}
                        </div>
                    ) : error && !hasRows ? (
                        error
                    ) : (
                        empty
                    )}
                </div>
            ) : (
                <div
                    className={cn(
                        "transition-opacity duration-150",
                        loading && "opacity-55 pointer-events-none"
                    )}
                >
                    {children}
                </div>
            )}
        </div>
    );
}

export type AdminStatusTone = "emerald" | "amber" | "rose" | "sky" | "neutral";

const DOT_TONE_CLASSES: Record<AdminStatusTone, string> = {
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    sky: "bg-sky-500",
    neutral: "bg-text-faint/65",
};

const TEXT_TONE_CLASSES: Record<AdminStatusTone, string> = {
    emerald: "text-emerald-700 dark:text-emerald-400",
    amber: "text-amber-700 dark:text-amber-400",
    rose: "text-rose-600 dark:text-rose-400",
    sky: "text-sky-700 dark:text-sky-400",
    neutral: "text-text-muted",
};

export interface AdminStatusDotProps {
    tone: AdminStatusTone;
    label: string;
    muted?: boolean;
    className?: string;
}

export function AdminStatusDot({
    tone,
    label,
    muted = false,
    className,
}: AdminStatusDotProps) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium min-w-0",
                muted ? "text-text-muted" : TEXT_TONE_CLASSES[tone],
                className
            )}
        >
            <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full shrink-0", DOT_TONE_CLASSES[tone])}
            />
            <span className="truncate">{label}</span>
        </span>
    );
}
