import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AppIcon as FontAwesomeIcon, type AppIconComponent as IconDefinition } from "@/shared/components/ui/Icon";
import { X } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { overlayManager, useRegisterOverlay } from "@/shared/utils/overlayManager";
import { cn } from "@/shared/utils/cn";

export type ModalVariant = "default" | "security" | "admin" | "danger";

export interface AppModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string | React.ReactNode;
    icon?: IconDefinition | React.ReactNode;
    variant?: ModalVariant;
    maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";
    children: React.ReactNode;
    footer?: React.ReactNode;
    overlayId?: string;
    overlayPriority?: number;
    closeOnBackdrop?: boolean;
    showCloseButton?: boolean;
    bodyClassName?: string;
    footerClassName?: string;
    panelClassName?: string;
}

const maxWidthClasses = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    "3xl": "max-w-3xl",
};

function isIconComponent(icon: AppModalProps["icon"]): icon is IconDefinition {
    return (
        !React.isValidElement(icon) &&
        (typeof icon === "function" ||
            (typeof icon === "object" && icon !== null && "$$typeof" in icon && "render" in icon))
    );
}

export const AppModal: React.FC<AppModalProps> = ({
    isOpen,
    onClose,
    title,
    subtitle,
    icon,
    variant = "default",
    maxWidth = "md",
    children,
    footer,
    overlayId,
    overlayPriority = 95,
    closeOnBackdrop = true,
    showCloseButton = true,
    bodyClassName,
    footerClassName,
    panelClassName,
}) => {
    const { t } = useTranslation();
    const autoId = useId();
    const resolvedOverlayId = overlayId ?? `app-modal-${autoId}`;
    const titleId = `app-modal-title-${autoId}`;
    const modalRef = useRef<HTMLDivElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);

    // Register with global LIFO overlay stack so Escape & shortcuts coordinate properly
    useRegisterOverlay({
        id: resolvedOverlayId,
        isOpen,
        onClose,
        priority: overlayPriority,
    });

    // Save previous focus on open and restore on close
    useEffect(() => {
        if (isOpen) {
            previousFocusRef.current = document.activeElement as HTMLElement | null;

            const timer = setTimeout(() => {
                if (modalRef.current) {
                    const focusable = modalRef.current.querySelectorAll<HTMLElement>(
                        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
                    );
                    if (focusable.length > 0) {
                        focusable[0].focus();
                    } else {
                        modalRef.current.focus();
                    }
                }
            }, 50);

            return () => {
                clearTimeout(timer);
                if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
                    previousFocusRef.current.focus();
                }
            };
        }
    }, [isOpen]);

    // Handle focus trap + fallback Escape when global shortcuts aren't mounted (e.g. /auth)
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                if (!e.defaultPrevented && overlayManager.getTopOverlay()?.id === resolvedOverlayId) {
                    e.preventDefault();
                    overlayManager.handleEscape();
                }
                return;
            }

            if (e.key === "Tab" && modalRef.current) {
                const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
                    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
                );
                if (focusableElements.length === 0) return;

                const firstElement = focusableElements[0];
                const lastElement = focusableElements[focusableElements.length - 1];

                if (e.shiftKey) {
                    if (document.activeElement === firstElement) {
                        e.preventDefault();
                        lastElement.focus();
                    }
                } else {
                    if (document.activeElement === lastElement) {
                        e.preventDefault();
                        firstElement.focus();
                    }
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, resolvedOverlayId]);

    if (!isOpen) return null;

    let iconBg: string;

    switch (variant) {
        case "security":
            iconBg = "bg-[rgba(255,165,0,0.10)] text-[#FFB020]";
            break;
        case "admin":
            iconBg = "bg-[rgba(255,45,99,0.10)] text-[#FF2D63]";
            break;
        case "danger":
            iconBg = "bg-[rgba(239,68,68,0.10)] text-[#EF4444]";
            break;
        default:
            iconBg = "bg-surface-inner text-text";
            break;
    }

    const modalContent = (
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md animate-fade-in font-sans overscroll-contain"
            onClick={closeOnBackdrop ? onClose : undefined}
            aria-hidden={!isOpen}
        >
            <div
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className={cn(
                    "relative w-full bg-surface rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-text animate-zoom-in outline-none",
                    maxWidthClasses[maxWidth],
                    panelClassName
                )}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-6 pt-5 pb-3 bg-surface shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        {icon && (
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-lg ${iconBg}`}>
                                {isIconComponent(icon) ? (
                                    <FontAwesomeIcon icon={icon} />
                                ) : (
                                    icon
                                )}
                            </div>
                        )}
                        <div className="min-w-0">
                            <h3 id={titleId} className="text-base font-black text-text tracking-tight truncate leading-tight">
                                {title}
                            </h3>
                            {subtitle && (
                                <p className="text-xs text-text-muted truncate font-medium mt-0.5">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </div>

                    {showCloseButton && (
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t("common.closeDialog")}
                            className="w-8 h-8 rounded-full bg-surface-inner text-text-muted hover:text-text hover:bg-surface-hover flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-3"
                        >
                            <X weight="bold" className="w-4 h-4" />
                        </button>
                    )}
                </div>

                <div className={cn("px-6 pb-6 pt-2 overflow-y-auto overscroll-contain space-y-4", bodyClassName)}>
                    {children}
                </div>

                {footer && (
                    <div className={cn("px-6 py-4 bg-surface-inner shrink-0 flex items-center justify-end gap-3", footerClassName)}>
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );

    return typeof document !== "undefined" ? createPortal(modalContent, document.body) : modalContent;
};
