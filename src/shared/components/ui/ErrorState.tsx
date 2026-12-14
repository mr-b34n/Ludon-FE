import * as React from "react";
import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { cn } from "@/shared/utils/cn";

export interface ErrorStateProps {
  title?: React.ReactNode;
  message: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  icon?: React.ReactNode;
  variant?: "default" | "rose" | "dashed" | "plain" | "compact";
  className?: string;
}

const variantClasses: Record<NonNullable<ErrorStateProps["variant"]>, string> = {
  default:
    "w-full rounded-2xl bg-surface-inner/70 p-10 text-center flex flex-col items-center justify-center gap-3 animate-fade-in",
  rose:
    "w-full flex flex-col items-center justify-center gap-3 p-8 bg-surface/90 border border-rose-500/30 rounded-2xl text-center animate-fade-in",
  dashed:
    "w-full py-12 px-4 text-center flex flex-col items-center justify-center gap-3 border border-dashed border-border/30 rounded-2xl bg-surface/10 animate-fade-in",
  plain:
    "w-full flex flex-col items-center justify-center py-24 px-4 text-center gap-3 animate-fade-in",
  compact:
    "w-full rounded-xl bg-rose-500/5 border border-rose-500/20 px-3.5 py-3 text-center flex flex-col items-center justify-center gap-2 animate-fade-in",
};

/**
 * Shared error state component with optional retry action.
 */
export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Retry",
  icon,
  variant = "rose",
  className,
}: ErrorStateProps) {
  return (
    <div className={cn(variantClasses[variant], className)} role="alert">
      <div
        className={cn(
          "bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0",
          variant === "compact" ? "w-8 h-8 rounded-xl text-base" : "w-12 h-12 rounded-2xl text-2xl"
        )}
      >
        {icon ?? <WarningCircle weight="fill" />}
      </div>
      {title && <h4 className="text-base font-bold text-text">{title}</h4>}
      <p className="text-xs text-text-muted max-w-sm leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 transition-colors cursor-pointer"
        >
          <ArrowClockwise size={14} weight="bold" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
}
