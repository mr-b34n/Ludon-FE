import * as React from "react";
import { cn } from "@/shared/utils/cn";

export interface SectionHeaderProps {
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    icon?: React.ReactNode;
    action?: React.ReactNode;
    tone?: "default" | "danger";
    headingAs?: "h2" | "h3" | "h4";
    className?: string;
}

/**
 * Shared uppercase section heading with optional leading icon, subtitle, and right action.
 */
export function SectionHeader({
    title,
    subtitle,
    icon,
    action,
    tone = "default",
    headingAs = "h3",
    className,
}: SectionHeaderProps) {
    const HeadingTag = headingAs;
    return (
        <div className={cn("flex items-center justify-between gap-3", className)}>
            <div className="min-w-0">
                <HeadingTag
                    className={cn(
                        "flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider",
                        tone === "danger" ? "text-rose-500" : "text-text-muted"
                    )}
                >
                    {icon && <span className="shrink-0 flex items-center">{icon}</span>}
                    <span className="truncate">{title}</span>
                </HeadingTag>
                {subtitle && (
                    <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{subtitle}</p>
                )}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}
