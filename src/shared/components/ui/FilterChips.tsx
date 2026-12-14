import * as React from "react";
import { X } from "@phosphor-icons/react";
import { cn } from "@/shared/utils/cn";

export interface FilterChipItem<T extends string = string> {
    id: T;
    label: React.ReactNode;
    icon?: React.ReactNode;
    activeClassName?: string;
    disabled?: boolean;
}

export interface FilterChipsProps<T extends string = string> {
    items: readonly FilterChipItem<T>[];
    value: T | readonly T[];
    onChange: (id: T) => void;
    layout?: "wrap" | "scroll" | "grid";
    columns?: 2 | 3 | 4;
    size?: "xs" | "sm";
    ariaLabel?: string;
    className?: string;
    chipClassName?: string;
}

const GRID_COL_CLASSES: Record<2 | 3 | 4, string> = {
    2: "grid grid-cols-2 gap-1.5",
    3: "grid grid-cols-3 gap-1.5",
    4: "grid grid-cols-4 gap-1.5",
};

/**
 * Shared selectable chip group for filter popovers, create modals, and non-tablist option sets.
 */
export function FilterChips<T extends string>({
    items,
    value,
    onChange,
    layout = "wrap",
    columns = 3,
    size = "xs",
    ariaLabel,
    className,
    chipClassName,
}: FilterChipsProps<T>) {
    const isSelected = (id: T) =>
        Array.isArray(value) ? (value as readonly T[]).includes(id) : value === id;

    const layoutClass =
        layout === "grid"
            ? GRID_COL_CLASSES[columns]
            : layout === "scroll"
              ? "flex items-center gap-1.5 overflow-x-auto scrollbar-none"
              : "flex flex-wrap items-center gap-1.5";

    return (
        <div role="group" aria-label={ariaLabel} className={cn(layoutClass, className)}>
            {items.map((item) => {
                const active = isSelected(item.id);
                return (
                    <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        disabled={item.disabled}
                        onClick={() => onChange(item.id)}
                        className={cn(
                            "inline-flex items-center justify-center gap-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-45 disabled:pointer-events-none",
                            size === "xs" ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs",
                            active
                                ? item.activeClassName ??
                                      "bg-primary/15 text-primary border border-primary/30"
                                : "bg-surface-inner text-text-muted hover:text-text hover:bg-surface-hover border border-transparent",
                            chipClassName
                        )}
                    >
                        {item.icon}
                        <span>{item.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

export interface RemovableFilterPill {
    id: string;
    label: React.ReactNode;
    onRemove: () => void;
    removeAriaLabel?: string;
    className?: string;
}

export interface ActiveFilterPillsProps {
    pills: readonly RemovableFilterPill[];
    clearAllLabel?: string;
    onClearAll?: () => void;
    className?: string;
}

/**
 * Shared strip of removable active filter chips with an optional Clear All action.
 */
export function ActiveFilterPills({
    pills,
    clearAllLabel,
    onClearAll,
    className,
}: ActiveFilterPillsProps) {
    if (pills.length === 0) return null;

    return (
        <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
            {pills.map((pill) => (
                <span
                    key={pill.id}
                    className={cn(
                        "inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-semibold bg-surface-inner text-text border border-border/50",
                        pill.className
                    )}
                >
                    <span>{pill.label}</span>
                    <button
                        type="button"
                        onClick={pill.onRemove}
                        aria-label={pill.removeAriaLabel ?? "Remove filter"}
                        className="p-0.5 rounded-full text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                    >
                        <X size={11} weight="bold" />
                    </button>
                </span>
            ))}
            {onClearAll && clearAllLabel && pills.length > 1 && (
                <button
                    type="button"
                    onClick={onClearAll}
                    className="text-xs font-semibold text-text-muted hover:text-primary px-2 py-1 transition-colors cursor-pointer"
                >
                    {clearAllLabel}
                </button>
            )}
        </div>
    );
}
