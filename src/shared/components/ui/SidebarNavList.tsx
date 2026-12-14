import * as React from "react";
import { CaretRight } from "@phosphor-icons/react";
import { cn } from "@/shared/utils/cn";

export interface SidebarNavItem<T extends string = string> {
    id: T;
    label: string;
    description?: string;
    icon?: React.ReactNode;
    badge?: number | string;
    badgeTone?: "primary" | "danger" | "neutral";
    disabled?: boolean;
}

export interface SidebarNavSection<T extends string = string> {
    id: string;
    title?: string;
    items: readonly SidebarNavItem<T>[];
}

export interface SidebarNavListProps<T extends string = string> {
    sections: readonly SidebarNavSection<T>[];
    value: T;
    onChange: (id: T) => void;
    collapsed?: boolean;
    showChevron?: boolean;
    ariaLabel?: string;
    className?: string;
}

const BADGE_TONE_CLASSES = {
    primary: "bg-primary/15 text-primary",
    danger: "bg-rose-500 text-white",
    neutral: "bg-surface-hover text-text-muted",
};

/**
 * Shared vertical sectioned navigation list for feature sidebars (CommunityHub, Settings, etc.).
 */
export function SidebarNavList<T extends string>({
    sections,
    value,
    onChange,
    collapsed = false,
    showChevron = false,
    ariaLabel,
    className,
}: SidebarNavListProps<T>) {
    return (
        <nav aria-label={ariaLabel} className={cn("flex flex-col gap-3", className)}>
            {sections.map((section, sectionIdx) => {
                if (section.items.length === 0) return null;

                return (
                    <div key={section.id} className="space-y-1">
                        {sectionIdx > 0 && collapsed && (
                            <div className="mx-auto my-2 h-px w-6 bg-border/50" />
                        )}
                        {section.title && !collapsed && (
                            <div className="px-3 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-text-faint">
                                {section.title}
                            </div>
                        )}
                        {section.items.map((item) => {
                            const isActive = value === item.id;
                            const hasBadge =
                                item.badge !== undefined && item.badge !== "" && item.badge !== 0;

                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    disabled={item.disabled}
                                    aria-current={isActive ? "page" : undefined}
                                    title={collapsed ? item.label : undefined}
                                    onClick={() => onChange(item.id)}
                                    className={cn(
                                        "group relative w-full flex items-center rounded-xl transition-colors cursor-pointer text-left disabled:opacity-45 disabled:pointer-events-none",
                                        collapsed
                                            ? "justify-center p-2.5"
                                            : item.description
                                              ? "gap-3 px-3 py-2.5"
                                              : "gap-2.5 px-3 py-2",
                                        isActive
                                            ? "bg-surface-hover text-text font-bold"
                                            : "text-text-muted hover:text-text hover:bg-surface-hover/60 font-medium"
                                    )}
                                >
                                    {item.icon && (
                                        <span
                                            className={cn(
                                                "shrink-0 flex items-center justify-center transition-colors",
                                                item.description && !collapsed
                                                    ? cn(
                                                          "w-9 h-9 rounded-xl",
                                                          isActive
                                                              ? "bg-primary text-white"
                                                              : "bg-surface-inner text-text-muted group-hover:text-text"
                                                      )
                                                    : isActive
                                                      ? "text-primary"
                                                      : "text-text-muted group-hover:text-text"
                                            )}
                                        >
                                            {item.icon}
                                        </span>
                                    )}

                                    {!collapsed && (
                                        <div className="min-w-0 flex-1">
                                            <div className="text-sm leading-tight truncate">
                                                {item.label}
                                            </div>
                                            {item.description && (
                                                <div className="text-[11px] text-text-muted font-normal truncate mt-0.5">
                                                    {item.description}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {hasBadge && !collapsed && (
                                        <span
                                            className={cn(
                                                "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold tabular-nums shrink-0",
                                                BADGE_TONE_CLASSES[item.badgeTone ?? "danger"]
                                            )}
                                        >
                                            {item.badge}
                                        </span>
                                    )}

                                    {hasBadge && collapsed && (
                                        <span
                                            aria-hidden="true"
                                            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500"
                                        />
                                    )}

                                    {showChevron && !collapsed && (
                                        <CaretRight
                                            size={14}
                                            weight="bold"
                                            className={cn(
                                                "shrink-0 transition-transform",
                                                isActive
                                                    ? "text-primary translate-x-0.5"
                                                    : "text-text-faint group-hover:text-text-muted"
                                            )}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                );
            })}
        </nav>
    );
}
