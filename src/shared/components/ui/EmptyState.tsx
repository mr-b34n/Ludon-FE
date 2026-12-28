import * as React from "react";
import { cn } from "@/shared/utils/cn";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  variant?: "default" | "inner" | "dashed" | "plain";
  headingAs?: "h2" | "h3" | "h4";
  className?: string;
  iconClassName?: string;
}

const variantClasses: Record<NonNullable<EmptyStateProps["variant"]>, string> = {
  default:
    "w-full bg-surface rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3 animate-fade-in",
  inner:
    "w-full bg-surface-inner/60 border border-border/50 rounded-2xl py-16 px-4 text-center flex flex-col items-center justify-center gap-2.5 animate-fade-in",
  dashed:
    "w-full py-16 p-6 text-center flex flex-col items-center justify-center gap-3 border border-dashed border-border/30 rounded-2xl bg-surface/10 animate-fade-in",
  plain:
    "w-full py-24 px-4 text-center flex flex-col items-center justify-center gap-2 animate-fade-in",
};

/**
 * Shared empty state component for lists, tabs, and search results.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  variant = "default",
  headingAs = "h2",
  className,
  iconClassName,
}: EmptyStateProps) {
  const HeadingTag = headingAs;
  return (
    <div className={cn(variantClasses[variant], className)}>
      {icon && (
        <div
          className={cn(
            "flex items-center justify-center text-text-muted text-[32px] [&>svg]:size-8 shrink-0",
            iconClassName
          )}
        >
          {icon}
        </div>
      )}
      <HeadingTag className="text-base font-bold text-text">{title}</HeadingTag>
      {description && (
        <p className="text-xs text-text-muted max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
