import React, { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuthStore, checkPasswordRequirements } from "@/features/auth";
import { authApi, profilesApi, usersApi } from "@/shared/api";
import { performTokenRefresh } from "@/shared/api/client";
import { queryClient } from "@/shared/lib/queryClient";
import {
    QUERY_KEYS,
    useUserSessionsQuery,
    useRevokeSessionMutation,
    useRevokeAllSessionsMutation,
} from "@/shared/api/useQueries";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { isDangerConfirmationValid } from "../utils/danger-modal-utils";
import type { DangerModalState } from "../components/tabs/account/DangerZoneSection";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFY_COOLDOWN_SECONDS = 60;
const VERIFY_STORAGE_PREFIX = "ludon_email_verify_sent_at_";

export function useAccountSecurity(isAccountTabActive: boolean, t: TranslateFn) {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const updateUser = useAuthStore((state) => state.updateUser);
    const isLoggedIn = !!user;

    // Sessions
    const { data: remoteSessions, isLoading: sessionsLoading, isError: sessionsError } = useUserSessionsQuery(undefined, {
        enabled: isAccountTabActive,
    });
    const revokeSessionMutation = useRevokeSessionMutation();
    const revokeAllSessionsMutation = useRevokeAllSessionsMutation();
    const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
    const [isRevokingAll, setIsRevokingAll] = useState(false);

    const handleRevokeSession = async (sessionId: string) => {
        if (revokingSessionId || isRevokingAll) return;
        try {
            setRevokingSessionId(sessionId);
            await revokeSessionMutation.mutateAsync(sessionId);
            toast.success(t("settings.account.revokeSuccess", { defaultValue: "Đã thu hồi phiên đăng nhập." }));
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : t("settings.account.revokeError", { defaultValue: "Không thể thu hồi phiên đăng nhập. Vui lòng thử lại." });
            toast.error(msg);
        } finally {
            setRevokingSessionId(null);
        }
    };

    const handleRevokeAllOtherSessions = async () => {
        if (revokingSessionId || isRevokingAll) return;
        try {
            setIsRevokingAll(true);
            await revokeAllSessionsMutation.mutateAsync();
            toast.success(t("settings.account.revokeAllSuccess", { defaultValue: "Đã thu hồi tất cả các phiên đăng nhập khác." }));
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : t("settings.account.revokeAllError", { defaultValue: "Không thể thu hồi các phiên khác. Vui lòng thử lại." });
            toast.error(msg);
        } finally {
            setIsRevokingAll(false);
        }
    };

    // Email verification & change
    const isEmailVerified = user?.isVerified || false;
    const displayEmail = user?.email || "";
    const verifyStorageKey = user?.id ? `${VERIFY_STORAGE_PREFIX}${user.id}` : null;

    const [emailPendingVerify, setEmailPendingVerify] = useState<boolean>(() => {
        if (typeof window === "undefined" || !verifyStorageKey) return false;
        const raw = sessionStorage.getItem(verifyStorageKey);
        return Boolean(raw);
    });
    const [verifyCooldownSeconds, setVerifyCooldownSeconds] = useState<number>(() => {
        if (typeof window === "undefined" || !verifyStorageKey) return 0;
        const raw = sessionStorage.getItem(verifyStorageKey);
        if (!raw) return 0;
        const elapsed = Math.floor((Date.now() - Number(raw)) / 1000);
        return elapsed >= 0 && elapsed < VERIFY_COOLDOWN_SECONDS ? VERIFY_COOLDOWN_SECONDS - elapsed : 0;
    });

    useEffect(() => {
        if (verifyCooldownSeconds <= 0) return;
        const timer = setInterval(() => {
            setVerifyCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [verifyCooldownSeconds]);

    const [isSendingVerifyEmail, setIsSendingVerifyEmail] = useState(false);
    const [isCheckingVerify, setIsCheckingVerify] = useState(false);
    const [pendingNewEmail, setPendingNewEmail] = useState<string | null>(null);
    const [isChangingEmail, setIsChangingEmail] = useState(false);
    const [isCancellingEmailChange, setIsCancellingEmailChange] = useState(false);
    const [newEmail, setNewEmailState] = useState("");
    const [emailPasswordConfirm, setEmailPasswordConfirmState] = useState("");
    const [emailSuccessMsg, setEmailSuccessMsg] = useState<string | null>(null);
    const [emailErrorMsg, setEmailErrorMsg] = useState<string | null>(null);

    const setNewEmail = (val: string) => {
        setNewEmailState(val);
        if (emailErrorMsg) setEmailErrorMsg(null);
        if (emailSuccessMsg) setEmailSuccessMsg(null);
    };

    const setEmailPasswordConfirm = (val: string) => {
        setEmailPasswordConfirmState(val);
        if (emailErrorMsg) setEmailErrorMsg(null);
    };

    useEffect(() => {
        if (!isLoggedIn || !isAccountTabActive) return;
        let cancelled = false;
        authApi
            .me()
            .then((me) => {
                if (cancelled) return;
                const pending = (me as unknown as { pendingEmail?: string | null })?.pendingEmail;
                setPendingNewEmail(pending || null);
            })
            .catch(() => {
                // Non-critical
            });
        return () => {
            cancelled = true;
        };
    }, [isLoggedIn, isAccountTabActive]);

    // Password change
    const [changePwdState, setChangePwdStateRaw] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
    });
    const [changePwdLoading, setChangePwdLoading] = useState(false);
    const [changePwdError, setChangePwdError] = useState<string | null>(null);
    const [changePwdSuccess, setChangePwdSuccess] = useState<string | null>(null);

    const setChangePwdState = (next: { currentPassword: string; newPassword: string; confirmPassword: string }) => {
        setChangePwdStateRaw(next);
        if (changePwdError) setChangePwdError(null);
        if (changePwdSuccess) setChangePwdSuccess(null);
    };

    const handleChangePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (changePwdLoading) return;
        setChangePwdError(null);
        setChangePwdSuccess(null);

        if (!isEmailVerified) {
            setChangePwdError(
                t("settings.account.verifyRequiredForPwd", {
                    defaultValue: "Vui lòng xác minh địa chỉ email trước khi đổi mật khẩu!",
                })
            );
            return;
        }
        if (!changePwdState.currentPassword.trim()) {
            setChangePwdError(t("settings.account.pwdRequireCurrent", { defaultValue: "Vui lòng nhập mật khẩu hiện tại!" }));
            return;
        }
        const pwdCheck = checkPasswordRequirements(changePwdState.newPassword);
        if (pwdCheck.isOverMax) {
            setChangePwdError(t("auth.errPasswordMaxExceeded", { defaultValue: "Mật khẩu mới không được vượt quá 72 ký tự!" }));
            return;
        }
        if (!pwdCheck.isValid) {
            setChangePwdError(
                t("auth.errPasswordRequirements", {
                    defaultValue: "Mật khẩu mới phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường và ký tự đặc biệt!",
                })
            );
            return;
        }
        if (changePwdState.newPassword === changePwdState.currentPassword) {
            setChangePwdError(
                t("settings.account.pwdSameAsOldError", {
                    defaultValue: "Mật khẩu mới không được trùng với mật khẩu hiện tại!",
                })
            );
            return;
        }
        if (changePwdState.newPassword !== changePwdState.confirmPassword) {
            setChangePwdError(t("settings.account.pwdMatchError", { defaultValue: "Mật khẩu xác nhận không trùng khớp!" }));
            return;
        }

        setChangePwdLoading(true);
        try {
            await usersApi.changePassword({
                oldPassword: changePwdState.currentPassword,
                newPassword: changePwdState.newPassword,
            });
            setChangePwdSuccess(t("settings.account.pwdSuccess", { defaultValue: "Đổi mật khẩu thành công!" }));
            setChangePwdStateRaw({ currentPassword: "", newPassword: "", confirmPassword: "" });
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : t("settings.account.pwdError", { defaultValue: "Không thể cập nhật mật khẩu. Vui lòng thử lại." });
            setChangePwdError(message);
        } finally {
            setChangePwdLoading(false);
        }
    };

    const handleChangeEmailSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isChangingEmail || isCancellingEmailChange) return;
        setEmailErrorMsg(null);
        setEmailSuccessMsg(null);

        const trimmedEmail = newEmail.trim().toLowerCase();
        if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
            setEmailErrorMsg(t("settings.account.invalidEmailMsg", { defaultValue: "Vui lòng nhập địa chỉ email hợp lệ!" }));
            return;
        }
        if (displayEmail && trimmedEmail === displayEmail.trim().toLowerCase()) {
            setEmailErrorMsg(
                t("settings.account.sameEmailError", {
                    defaultValue: "Email mới phải khác địa chỉ email hiện tại!",
                })
            );
            return;
        }
        if (!emailPasswordConfirm.trim()) {
            setEmailErrorMsg(
                t("settings.account.requireCurrentPasswordMsg", {
                    defaultValue: "Vui lòng nhập mật khẩu hiện tại để xác nhận đổi email!",
                })
            );
            return;
        }

        setIsChangingEmail(true);
        try {
            const res = await authApi.requestEmailChange({
                newEmail: trimmedEmail,
                currentPassword: emailPasswordConfirm,
            });
            setPendingNewEmail(res?.pendingEmail || trimmedEmail);
            setNewEmailState("");
            setEmailPasswordConfirmState("");
            setEmailSuccessMsg(
                t("settings.account.updateEmailSuccessMsg", {
                    defaultValue: "Đã gửi liên kết xác nhận đến email mới! Vui lòng kiểm tra hộp thư để hoàn tất thay đổi.",
                })
            );
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : t("settings.account.updateEmailErrorMsg", {
                          defaultValue: "Không thể yêu cầu đổi email. Vui lòng kiểm tra lại mật khẩu hoặc địa chỉ email.",
                      });
            setEmailErrorMsg(message);
        } finally {
            setIsChangingEmail(false);
        }
    };

    const handleCancelEmailChange = async () => {
        if (isCancellingEmailChange || isChangingEmail) return;
        setIsCancellingEmailChange(true);
        setEmailErrorMsg(null);
        setEmailSuccessMsg(null);
        try {
            await authApi.cancelEmailChange();
            setPendingNewEmail(null);
            setEmailSuccessMsg(t("settings.account.cancelEmailChangeSuccess", { defaultValue: "Đã hủy yêu cầu đổi địa chỉ email." }));
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : t("settings.account.cancelEmailChangeError", { defaultValue: "Không thể hủy yêu cầu đổi email." });
            setEmailErrorMsg(message);
        } finally {
            setIsCancellingEmailChange(false);
        }
    };

    const handleSendVerificationEmail = async () => {
        if (isSendingVerifyEmail || verifyCooldownSeconds > 0) return;
        const emailToSend = (displayEmail || user?.email || "").trim();
        if (!emailToSend) {
            setEmailErrorMsg(t("settings.account.emailNotFound", { defaultValue: "Không tìm thấy địa chỉ email." }));
            return;
        }

        setIsSendingVerifyEmail(true);
        setEmailErrorMsg(null);
        setEmailSuccessMsg(null);
        try {
            const res = await authApi.resendVerification({ email: emailToSend });
            setEmailPendingVerify(true);
            setVerifyCooldownSeconds(VERIFY_COOLDOWN_SECONDS);
            if (typeof window !== "undefined" && verifyStorageKey) {
                sessionStorage.setItem(verifyStorageKey, String(Date.now()));
            }
            setEmailSuccessMsg(
                res?.message ||
                    t("settings.account.verifyEmailSentMsg", {
                        defaultValue: "Đã gửi email xác thực! Vui lòng kiểm tra hộp thư của bạn.",
                    })
            );
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : t("settings.account.sendVerificationFailed", {
                          defaultValue: "Không thể gửi email xác thực. Vui lòng thử lại sau.",
                      });
            setEmailErrorMsg(message);
        } finally {
            setIsSendingVerifyEmail(false);
        }
    };

    const handleConfirmVerification = async () => {
        if (isCheckingVerify) return;
        setIsCheckingVerify(true);
        setEmailErrorMsg(null);
        try {
            await performTokenRefresh().catch(() => null);
            const profile = await profilesApi.getMyProfile();
            if (profile) {
                queryClient.setQueryData(QUERY_KEYS.myProfile, profile);
            }
            const verified = Boolean(profile?.isVerified || (profile as { isEmailVerified?: boolean })?.isEmailVerified);
            if (verified) {
                if (user) updateUser({ isVerified: true });
                setEmailPendingVerify(false);
                setVerifyCooldownSeconds(0);
                if (typeof window !== "undefined" && verifyStorageKey) {
                    sessionStorage.removeItem(verifyStorageKey);
                }
                setEmailSuccessMsg(t("settings.account.verifySuccessMsg", { defaultValue: "Email của bạn đã được xác minh thành công!" }));
            } else {
                setEmailErrorMsg(
                    t("settings.account.verifyNotConfirmedYet", {
                        defaultValue: "Tài khoản chưa được xác minh trên hệ thống. Vui lòng nhấp vào liên kết trong email trước.",
                    })
                );
            }
        } catch (err: unknown) {
            const message =
                err instanceof Error
                    ? err.message
                    : t("settings.account.verifyCheckFailed", { defaultValue: "Không thể kiểm tra trạng thái xác minh." });
            setEmailErrorMsg(message);
        } finally {
            setIsCheckingVerify(false);
        }
    };

    // Danger zone
    const [dangerModal, setDangerModal] = useState<DangerModalState>({
        open: false,
        type: null,
        confirmText: "",
    });
    const [dangerAlertMsg, setDangerAlertMsg] = useState<string | null>(null);
    const [dangerLoading, setDangerLoading] = useState(false);

    const handleConfirmDangerAction = async () => {
        if (dangerLoading) return;
        if (dangerModal.type === "deactivate") {
            if (!isDangerConfirmationValid("deactivate", dangerModal.confirmText)) {
                setDangerAlertMsg(
                    t("settings.danger.deactivateMatchError", {
                        defaultValue: 'Vui lòng gõ chính xác cụm từ "TAM NGUNG" hoặc "DEACTIVATE"!',
                    })
                );
                return;
            }
            try {
                setDangerLoading(true);
                setDangerAlertMsg(null);
                await profilesApi.toggleArchived(true);
                setDangerModal({ open: false, type: null, confirmText: "" });
                await logout();
                navigate({ to: "/auth" });
            } catch (err: unknown) {
                setDangerAlertMsg((err as { message?: string })?.message || t("settings.danger.deactivateError"));
            } finally {
                setDangerLoading(false);
            }
        } else if (dangerModal.type === "delete") {
            if (!isDangerConfirmationValid("delete", dangerModal.confirmText)) {
                setDangerAlertMsg(
                    t("settings.danger.deleteMatchError")
                );
                return;
            }
            try {
                setDangerLoading(true);
                setDangerAlertMsg(null);
                await profilesApi.deleteMe();
                setDangerModal({ open: false, type: null, confirmText: "" });
                await logout();
                navigate({ to: "/auth" });
            } catch (err: unknown) {
                setDangerAlertMsg((err as { message?: string })?.message || t("settings.danger.deleteError"));
            } finally {
                setDangerLoading(false);
            }
        }
    };

    return {
        remoteSessions,
        sessionsLoading,
        sessionsError,
        revokingSessionId,
        isRevokingAll,
        handleRevokeSession,
        handleRevokeAllOtherSessions,
        isEmailVerified,
        displayEmail,
        emailPendingVerify,
        verifyCooldownSeconds,
        isSendingVerifyEmail,
        isCheckingVerify,
        pendingNewEmail,
        isChangingEmail,
        isCancellingEmailChange,
        newEmail,
        setNewEmail,
        emailPasswordConfirm,
        setEmailPasswordConfirm,
        emailSuccessMsg,
        emailErrorMsg,
        handleChangeEmailSubmit,
        handleCancelEmailChange,
        handleSendVerificationEmail,
        handleConfirmVerification,
        changePwdState,
        setChangePwdState,
        changePwdLoading,
        changePwdError,
        changePwdSuccess,
        handleChangePasswordSubmit,
        dangerModal,
        setDangerModal,
        dangerAlertMsg,
        setDangerAlertMsg,
        dangerLoading,
        handleConfirmDangerAction,
    };
}
