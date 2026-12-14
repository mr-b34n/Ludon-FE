import * as React from "react";
import { cn } from "@/shared/utils/cn";

export interface SettingRowProps {
    title: React.ReactNode;
    description?: React.ReactNode;
    icon?: React.ReactNode;
    iconClassName?: string;
    control: React.ReactNode;
    variant?: "card" | "compact" | "plain";
    className?: string;
    onClick?: () => void;
}

const VARIANT_CLASSES: Record<NonNullable<SettingRowProps["variant"]>, string> = {
    card: "p-3.5 sm:p-4 rounded-2xl bg-surface-inner/80 flex items-center justify-between gap-4",
    compact: "py-2 flex items-center justify-between gap-3",
    plain: "flex items-center justify-between gap-4",
};

/**
 * Shared settings / preference row: [optional icon tile + title + description] ... [right control].
 */
export function SettingRow({
    title,
    description,
    icon,
    iconClassName,
    control,
    variant = "card",
    className,
    onClick,
}: SettingRowProps) {
    return (
        <div
            onClick={onClick}
            className={cn(
                VARIANT_CLASSES[variant],
                onClick && "cursor-pointer",
                className
            )}
        >
            <div className="flex items-center gap-3 min-w-0">
                {icon && (
                    <div
                        className={cn(
                            "w-9 h-9 rounded-xl bg-surface flex items-center justify-center shrink-0 text-text-muted",
                            iconClassName
                        )}
                    >
                        {icon}
                    </div>
                )}
                <div className="min-w-0">
                    <div className="text-sm font-bold text-text leading-snug">{title}</div>
                    {description && (
                        <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                            {description}
                        </p>
                    )}
                </div>
            </div>
            <div className="shrink-0">{control}</div>
        </div>
    );
}
