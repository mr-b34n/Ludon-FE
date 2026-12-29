import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/utils/cn";
import { getNextTabIndex, type TabBarItem } from "./tabBarUtils";

export type { TabBarItem };
export type TabBarVariant = "segmented" | "pill" | "underline";
export type TabBarLayout = "fit" | "scroll" | "wrap" | "equal";
export type TabBarSize = "sm" | "md";

export interface TabBarProps<T extends string = string> {
    items: readonly TabBarItem<T>[];
    value: T;
    onChange: (value: T) => void;
    ariaLabel?: string;
    variant?: TabBarVariant;
    layout?: TabBarLayout;
    size?: TabBarSize;
    elevated?: boolean;
    className?: string;
    tabClassName?: string;
}

const CONTAINER_VARIANT_CLASSES: Record<TabBarVariant, string> = {
    segmented: "rounded-xl p-1 gap-1",
    pill: "rounded-full p-1 gap-0.5",
    underline: "gap-6 border-b border-border/50",
};

const ITEM_VARIANT_CLASSES: Record<TabBarVariant, string> = {
    segmented: "rounded-lg",
    pill: "rounded-full",
    underline: "border-b-2 -mb-px rounded-none",
};

const LAYOUT_CLASSES: Record<TabBarLayout, string> = {
    fit: "inline-flex items-center w-fit max-w-full",
    scroll: "inline-flex items-center w-fit max-w-full min-w-0 overflow-x-auto scrollbar-none",
    wrap: "inline-flex flex-wrap items-center w-fit max-w-full",
    equal: "grid grid-flow-col auto-cols-fr w-full",
};

const SIZE_CLASSES: Record<TabBarSize, string> = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-3.5 py-2 text-xs",
};

const UNDERLINE_SIZE_CLASSES: Record<TabBarSize, string> = {
    sm: "pb-2.5 pt-1 px-0.5 text-xs",
    md: "pb-3 pt-1 px-0.5 text-sm",
};

const ICON_ONLY_SIZE_CLASSES: Record<TabBarSize, string> = {
    sm: "p-1.5",
    md: "p-2",
};

/**
 * Shared accessible segmented / pill / underline tab bar using unified Ludon semantic color tokens.
 */
export function TabBar<T extends string>({
    items,
    value,
    onChange,
    ariaLabel,
    variant = "segmented",
    layout = "fit",
    size = "sm",
    elevated = false,
    className,
    tabClassName,
}: TabBarProps<T>) {
    const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const listRef = useRef<HTMLDivElement | null>(null);
    const [canScrollRight, setCanScrollRight] = useState(false);

    useEffect(() => {
        if (layout !== "scroll") {
            return;
        }
        const el = listRef.current;
        if (!el) return;

        const updateOverflow = () => {
            setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
        };

        const rafId = requestAnimationFrame(updateOverflow);
        el.addEventListener("scroll", updateOverflow, { passive: true });
        window.addEventListener("resize", updateOverflow, { passive: true });
        const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateOverflow) : null;
        ro?.observe(el);

        return () => {
            cancelAnimationFrame(rafId);
            el.removeEventListener("scroll", updateOverflow);
            window.removeEventListener("resize", updateOverflow);
            ro?.disconnect();
        };
    }, [layout, items.length]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
        const nextIndex = getNextTabIndex(e.key, index, items);
        if (nextIndex === null) return;
        e.preventDefault();
        const nextItem = items[nextIndex];
        onChange(nextItem.id);
        tabRefs.current[nextItem.id]?.focus();
    };

    const isUnderline = variant === "underline";

    return (
        <div
            ref={listRef}
            role="tablist"
            aria-orientation="horizontal"
            aria-label={ariaLabel}
            className={cn(
                "select-none",
                !isUnderline &&
                    (elevated ? "bg-surface-hover/95 backdrop-blur-md shadow-md" : "bg-surface-hover"),
                CONTAINER_VARIANT_CLASSES[variant],
                LAYOUT_CLASSES[layout],
                layout === "scroll" && canScrollRight && "scroll-fade-mask",
                className
            )}
        >
            {items.map((item, idx) => {
                const isActive = value === item.id;
                const hasBadge = item.badge !== undefined && item.badge !== "";
                const sizeClass = item.hideLabel
                    ? ICON_ONLY_SIZE_CLASSES[size]
                    : isUnderline
                      ? UNDERLINE_SIZE_CLASSES[size]
                      : SIZE_CLASSES[size];

                const stateClass = isUnderline
                    ? isActive
                        ? "border-primary text-text"
                        : "border-transparent text-text-muted hover:text-text"
                    : isActive
                      ? "bg-surface dark:bg-border-strong text-text shadow-xs"
                      : "text-text-muted hover:text-text hover:bg-surface/60";

                return (
                    <button
                        key={item.id}
                        ref={(el) => {
                            tabRefs.current[item.id] = el;
                        }}
                        id={item.tabId}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-controls={item.ariaControls}
                        aria-label={item.hideLabel ? item.label : undefined}
                        title={item.title ?? (item.hideLabel ? item.label : undefined)}
                        tabIndex={isActive ? 0 : -1}
                        disabled={item.disabled}
                        onKeyDown={(e) => handleKeyDown(e, idx)}
                        onClick={() => {
                            if (!item.disabled) onChange(item.id);
                        }}
                        className={cn(
                            "inline-flex items-center justify-center gap-1.5 font-bold whitespace-nowrap transition-colors duration-150 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-50 disabled:pointer-events-none",
                            ITEM_VARIANT_CLASSES[variant],
                            sizeClass,
                            stateClass,
                            tabClassName
                        )}
                    >
                        {item.icon}
                        {item.hideLabel ? (
                            <span className="sr-only">{item.label}</span>
                        ) : (
                            <span>{item.label}</span>
                        )}
                        {hasBadge && (
                            <span
                                className={cn(
                                    "inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums leading-none",
                                    isActive
                                        ? "bg-primary/15 text-primary"
                                        : "bg-surface/80 text-text-muted"
                                )}
                            >
                                {item.badge}
                            </span>
                        )}
                        {item.badgeDot && (
                            <span
                                aria-hidden="true"
                                className="w-1.5 h-1.5 rounded-full shrink-0 bg-primary"
                            />
                        )}
                    </button>
                );
            })}
        </div>
    );
}
