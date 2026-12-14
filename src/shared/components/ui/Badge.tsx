import * as React from "react";
import { cn } from "@/shared/utils/cn";

export type BadgeVariant =
    | "neutral"
    | "primary"
    | "success"
    | "warning"
    | "danger"
    | "info"
    | "gold";

export type BadgeSize = "xs" | "sm";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: BadgeVariant;
    size?: BadgeSize;
    icon?: React.ReactNode;
    dot?: boolean;
    uppercase?: boolean;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
    neutral: "bg-surface-hover text-text-muted border-border/50",
    primary: "bg-primary/15 text-primary border-primary/25",
    success: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
    warning: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25",
    danger: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25",
    info: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25",
    gold: "bg-amber-500/20 text-amber-500 dark:text-amber-300 border-amber-500/30",
};

const DOT_CLASSES: Record<BadgeVariant, string> = {
    neutral: "bg-text-muted",
    primary: "bg-primary",
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-rose-500",
    info: "bg-sky-500",
    gold: "bg-amber-400",
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
    xs: "px-1.5 py-0.5 text-[10px] gap-1",
    sm: "px-2.5 py-0.5 text-[11px] gap-1.5",
};

/**
 * Shared semantic pill badge for roles, statuses, modifiers, and counts.
 */
export function Badge({
    variant = "neutral",
    size = "sm",
    icon,
    dot = false,
    uppercase = false,
    className,
    children,
    ...props
}: BadgeProps) {
    return (
        <span
            className={cn(
                "inline-flex items-center justify-center rounded-full border font-bold leading-none whitespace-nowrap shrink-0",
                VARIANT_CLASSES[variant],
                SIZE_CLASSES[size],
                uppercase && "uppercase tracking-wider",
                className
            )}
            {...props}
        >
            {dot && (
                <span
                    aria-hidden="true"
                    className={cn("w-1.5 h-1.5 rounded-full shrink-0", DOT_CLASSES[variant])}
                />
            )}
            {icon}
            {children}
        </span>
    );
}
