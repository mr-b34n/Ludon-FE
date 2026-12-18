import React, { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { EnvelopeOpen as faEnvelopeCircleCheck, SignIn as faRightToBracket } from "@phosphor-icons/react";
import { useAuthStore } from "../store/useAuthStore";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { AppModal } from "@/shared/components/ui/AppModal";
import { toast } from "@/shared/store/useToastStore";

export const VerifyNoticeModal: React.FC = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const isVerifyModalOpen = useAuthStore((state) => state.isVerifyModalOpen);
    const verifyModalMessage = useAuthStore((state) => state.verifyModalMessage);
    const closeVerifyModal = useAuthStore((state) => state.closeVerifyModal);
    const resendVerification = useAuthStore((state) => state.resendVerification);
    const user = useAuthStore((state) => state.user);
    const [isResending, setIsResending] = useState(false);

    if (!isVerifyModalOpen) return null;

    const isLoginPrompt = !user;

    const handlePrimaryAction = () => {
        closeVerifyModal();
        if (isLoginPrompt) {
            navigate({ to: "/auth" });
        } else {
            navigate({ to: "/settings", search: { tab: "account" } as Record<string, unknown> });
        }
    };

    const handleResend = async () => {
        if (isResending || isLoginPrompt) return;
        setIsResending(true);
        try {
            const res = await resendVerification();
            if (res.success) {
                toast.success(
                    res.message ||
                        t("settings.account.verifyEmailSentMsg", {
                            defaultValue: "Verification email sent! Please check your inbox.",
                        })
                );
            } else {
                toast.error(res.error || t("auth.errResendVerificationFailed"));
            }
        } finally {
            setIsResending(false);
        }
    };

    return (
        <AppModal
            isOpen={isVerifyModalOpen}
            onClose={closeVerifyModal}
            title={
                isLoginPrompt
                    ? t("auth.loginRequiredTitle")
                    : t("auth.emailVerificationTitle")
            }
            icon={isLoginPrompt ? faRightToBracket : faEnvelopeCircleCheck}
            variant="security"
            maxWidth="md"
            footer={
                <div className="flex items-center justify-end gap-2.5 w-full">
                    <button
                        type="button"
                        onClick={closeVerifyModal}
                        className="px-3.5 py-1.5 rounded-[4px] text-xs font-semibold text-text-muted hover:text-text hover:bg-surface-hover/60 border border-divider-primary/50 transition-colors cursor-pointer"
                    >
                        {t("common.close")}
                    </button>
                    {!isLoginPrompt && (
                        <button
                            type="button"
                            disabled={isResending}
                            onClick={() => void handleResend()}
                            className="px-3.5 py-1.5 rounded-[4px] text-xs font-semibold text-text hover:bg-surface-hover border border-border transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {isResending
                                ? t("common.loading")
                                : t("settings.account.resendVerificationEmail", { defaultValue: "Resend email" })}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handlePrimaryAction}
                        className="px-4 py-1.5 rounded-[4px] text-xs font-bold text-white bg-primary hover:bg-primary/90 transition-colors cursor-pointer shadow-xs"
                    >
                        {isLoginPrompt
                            ? t("authenticate.loginNow")
                            : t("auth.verifyNow")}
                    </button>
                </div>
            }
        >
            <div className="text-xs text-text-muted leading-relaxed py-1">
                <p>
                    {verifyModalMessage ||
                        (isLoginPrompt
                            ? t("auth.loginRequiredDesc")
                            : t("auth.emailNotVerifiedDesc"))}
                </p>
            </div>
        </AppModal>
    );
};
