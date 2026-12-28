import React, { useState } from "react";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { cn } from "@/shared/utils/cn";

export interface PasswordInputProps
    extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
    containerClassName?: string;
    toggleAriaLabel?: string;
    leftIcon?: React.ReactNode;
}

/**
 * Shared password input with accessible show/hide visibility toggle.
 */
export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
    (
        {
            className,
            containerClassName,
            toggleAriaLabel,
            leftIcon,
            disabled,
            ...props
        },
        ref
    ) => {
        const [visible, setVisible] = useState(false);

        return (
            <div className={cn("relative flex items-center w-full", containerClassName)}>
                {leftIcon && (
                    <span className="absolute left-3.5 text-text-muted pointer-events-none flex items-center">
                        {leftIcon}
                    </span>
                )}
                <input
                    ref={ref}
                    type={visible ? "text" : "password"}
                    disabled={disabled}
                    className={cn(
                        "w-full rounded-xl bg-surface-inner border border-border/60 py-2.5 text-sm text-text placeholder:text-text-faint outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:border-primary transition-colors disabled:opacity-50",
                        leftIcon ? "pl-10 pr-10" : "pl-3.5 pr-10",
                        className
                    )}
                    {...props}
                />
                <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setVisible((prev) => !prev)}
                    aria-label={toggleAriaLabel ?? (visible ? "Hide password" : "Show password")}
                    className="absolute right-2.5 p-1 rounded-lg text-text-muted hover:text-text transition-colors cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    {visible ? <EyeSlash size={16} weight="bold" /> : <Eye size={16} weight="bold" />}
                </button>
            </div>
        );
    }
);

PasswordInput.displayName = "PasswordInput";
