import * as React from "react";
import { cn } from "@/shared/utils/cn";

export interface SectionHeaderProps {
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    icon?: React.ReactNode;
    action?: React.ReactNode;
    tone?: "default" | "danger";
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
    className,
}: SectionHeaderProps) {
    return (
        <div className={cn("flex items-center justify-between gap-3", className)}>
            <div className="min-w-0">
                <h3
                    className={cn(
                        "flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider",
                        tone === "danger" ? "text-rose-500" : "text-text-muted"
                    )}
                >
                    {icon && <span className="shrink-0 flex items-center">{icon}</span>}
                    <span className="truncate">{title}</span>
                </h3>
                {subtitle && (
                    <p className="text-xs text-text-muted mt-0.5 leading-relaxed">{subtitle}</p>
                )}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
}
