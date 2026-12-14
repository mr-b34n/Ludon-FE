import React, { useState } from "react";
import { Warning } from "@phosphor-icons/react";
import { AppModal, type ModalVariant } from "./AppModal";
import { Spinner } from "./Spinner";
import { cn } from "@/shared/utils/cn";

export interface ConfirmDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void | Promise<void>;
    title: string;
    subtitle?: string;
    description?: React.ReactNode;
    warning?: React.ReactNode;
    confirmLabel: string;
    cancelLabel: string;
    variant?: ModalVariant;
    icon?: React.ReactNode;
    isLoading?: boolean;
    confirmDisabled?: boolean;
    /**
     * When set, the user must type this exact phrase before the confirm button enables.
     */
    confirmPhrase?: string;
    confirmPhraseLabel?: React.ReactNode;
    confirmPhrasePlaceholder?: string;
    confirmPhraseCaseInsensitive?: boolean;
    overlayId?: string;
    children?: React.ReactNode;
}

/**
 * Shared confirmation modal supporting both simple confirmations and type-to-confirm danger flows.
 * Built on AppModal so Escape/overlay stack and focus trapping work consistently.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
    isOpen,
    onClose,
    onConfirm,
    title,
    subtitle,
    description,
    warning,
    confirmLabel,
    cancelLabel,
    variant = "danger",
    icon,
    isLoading = false,
    confirmDisabled = false,
    confirmPhrase,
    confirmPhraseLabel,
    confirmPhrasePlaceholder,
    confirmPhraseCaseInsensitive = false,
    overlayId,
    children,
}) => {
    const [typedValue, setTypedValue] = useState("");

    const phraseMatched = !confirmPhrase
        ? true
        : confirmPhraseCaseInsensitive
          ? typedValue.trim().toLowerCase() === confirmPhrase.trim().toLowerCase()
          : typedValue.trim() === confirmPhrase.trim();

    const isConfirmDisabled = isLoading || confirmDisabled || !phraseMatched;

    const handleClose = () => {
        if (isLoading) return;
        setTypedValue("");
        onClose();
    };

    const handleConfirm = async () => {
        if (isConfirmDisabled) return;
        await onConfirm();
        setTypedValue("");
    };

    const confirmBtnClass =
        variant === "danger" || variant === "admin"
            ? "bg-rose-600 hover:bg-rose-500 text-white"
            : variant === "security"
              ? "bg-amber-500 hover:bg-amber-400 text-slate-950"
              : "bg-primary hover:bg-primary-hover text-white";

    return (
        <AppModal
            isOpen={isOpen}
            onClose={handleClose}
            title={title}
            subtitle={subtitle}
            icon={icon ?? (variant === "danger" ? <Warning weight="fill" className="w-5 h-5" /> : undefined)}
            variant={variant}
            maxWidth="md"
            overlayId={overlayId}
            footer={
                <>
                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={isLoading}
                        className="px-4 py-2 rounded-xl bg-surface hover:bg-surface-hover text-text-muted hover:text-text font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={isConfirmDisabled}
                        className={cn(
                            "px-4 py-2 rounded-xl font-bold text-xs transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed",
                            confirmBtnClass
                        )}
                    >
                        {isLoading && <Spinner size="xs" />}
                        <span>{confirmLabel}</span>
                    </button>
                </>
            }
        >
            {description && (
                <div className="text-sm text-text-muted leading-relaxed">{description}</div>
            )}

            {warning && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-3 text-xs text-rose-600 dark:text-rose-300 leading-relaxed">
                    {warning}
                </div>
            )}

            {children}

            {confirmPhrase && (
                <div className="space-y-1.5">
                    {confirmPhraseLabel && (
                        <label className="block text-xs font-semibold text-text-muted">
                            {confirmPhraseLabel}
                        </label>
                    )}
                    <input
                        type="text"
                        value={typedValue}
                        onChange={(e) => setTypedValue(e.target.value)}
                        placeholder={confirmPhrasePlaceholder ?? confirmPhrase}
                        disabled={isLoading}
                        autoComplete="off"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-surface-inner border border-border/60 text-sm text-text placeholder:text-text-faint focus:outline-none focus:border-rose-500/60 transition-colors"
                    />
                </div>
            )}
        </AppModal>
    );
};
