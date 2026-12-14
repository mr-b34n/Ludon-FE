import React, { useCallback, useRef, useState } from "react";
import { DotsThree, DotsThreeVertical } from "@phosphor-icons/react";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { cn } from "@/shared/utils/cn";

export interface DropdownMenuItem {
    id: string;
    label: React.ReactNode;
    icon?: React.ReactNode;
    onClick: () => void;
    tone?: "default" | "danger" | "primary";
    disabled?: boolean;
    active?: boolean;
    dividerBefore?: boolean;
    trailing?: React.ReactNode;
}

export interface DropdownMenuProps {
    items: readonly DropdownMenuItem[];
    /** Custom trigger button; defaults to a 3-dot overflow button if omitted */
    trigger?: React.ReactNode;
    triggerVariant?: "horizontal" | "vertical";
    triggerAriaLabel?: string;
    triggerClassName?: string;
    align?: "left" | "right";
    side?: "bottom" | "top";
    menuClassName?: string;
    className?: string;
    /** Optional controlled open state */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    stopPropagation?: boolean;
}

/**
 * Shared click-outside + Escape dropdown / overflow action menu.
 */
export const DropdownMenu: React.FC<DropdownMenuProps> = ({
    items,
    trigger,
    triggerVariant = "horizontal",
    triggerAriaLabel = "More options",
    triggerClassName,
    align = "right",
    side = "bottom",
    menuClassName,
    className,
    open: controlledOpen,
    onOpenChange,
    stopPropagation = false,
}) => {
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
    const isControlled = controlledOpen !== undefined;
    const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
    const containerRef = useRef<HTMLDivElement>(null);

    const setOpen = useCallback(
        (next: boolean) => {
            if (!isControlled) setUncontrolledOpen(next);
            onOpenChange?.(next);
        },
        [isControlled, onOpenChange]
    );

    const handleClose = useCallback(() => setOpen(false), [setOpen]);
    useClickOutside(containerRef, handleClose, isOpen);

    const visibleItems = items.filter(Boolean);
    if (visibleItems.length === 0) return null;

    return (
        <div
            ref={containerRef}
            className={cn("relative inline-flex", className)}
            onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
        >
            {trigger ? (
                <div
                    onClick={(e) => {
                        if (stopPropagation) e.stopPropagation();
                        setOpen(!isOpen);
                    }}
                >
                    {trigger}
                </div>
            ) : (
                <button
                    type="button"
                    aria-label={triggerAriaLabel}
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    onClick={(e) => {
                        if (stopPropagation) e.stopPropagation();
                        setOpen(!isOpen);
                    }}
                    className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer",
                        triggerClassName
                    )}
                >
                    {triggerVariant === "vertical" ? (
                        <DotsThreeVertical size={18} weight="bold" />
                    ) : (
                        <DotsThree size={18} weight="bold" />
                    )}
                </button>
            )}

            {isOpen && (
                <div
                    role="menu"
                    className={cn(
                        "absolute z-50 min-w-[176px] rounded-xl bg-surface border border-border/60 shadow-2xl py-1.5 animate-fade-in",
                        align === "right" ? "right-0" : "left-0",
                        side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
                        menuClassName
                    )}
                >
                    {visibleItems.map((item) => (
                        <React.Fragment key={item.id}>
                            {item.dividerBefore && (
                                <div className="my-1 border-t border-border/50" role="separator" />
                            )}
                            <button
                                type="button"
                                role="menuitem"
                                disabled={item.disabled}
                                onClick={(e) => {
                                    if (stopPropagation) e.stopPropagation();
                                    if (item.disabled) return;
                                    setOpen(false);
                                    item.onClick();
                                }}
                                className={cn(
                                    "w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                                    item.tone === "danger"
                                        ? "text-rose-500 hover:bg-rose-500/10"
                                        : item.tone === "primary"
                                          ? "text-primary hover:bg-primary/10"
                                          : item.active
                                            ? "bg-surface-hover text-text"
                                            : "text-text-muted hover:text-text hover:bg-surface-hover"
                                )}
                            >
                                <span className="flex items-center gap-2.5 min-w-0 truncate">
                                    {item.icon && <span className="shrink-0 flex items-center">{item.icon}</span>}
                                    <span className="truncate">{item.label}</span>
                                </span>
                                {item.trailing && <span className="shrink-0">{item.trailing}</span>}
                            </button>
                        </React.Fragment>
                    ))}
                </div>
            )}
        </div>
    );
};
