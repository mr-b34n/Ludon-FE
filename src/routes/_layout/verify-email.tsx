import { useState, useEffect, useRef } from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Spinner } from "@/shared/components/ui";
import { Shield as faShieldHalved, CheckCircle as faCheckCircle, XCircle as faCircleXmark, ArrowRight as faArrowRight } from "@phosphor-icons/react";
import { useAuthStore } from "@/features/auth";
import { authApi, performTokenRefresh } from "@/shared/api";
import { queryClient } from "@/shared/lib/queryClient";
import { QUERY_KEYS } from "@/shared/api/useQueries";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";

export const Route = createFileRoute("/_layout/verify-email")({
    component: VerifyEmailRoutePage,
});

function VerifyEmailRoutePage() {
    const navigate = useNavigate();
    const searchParams = useSearch({ from: "/_layout/verify-email" }) as { token?: string; mode?: string };
    const verifyEmail = useAuthStore((state) => state.verifyEmail);
    const updateUser = useAuthStore((state) => state.updateUser);
    const userEmail = useAuthStore((state) => state.user?.email);
    const isUserVerified = useAuthStore((state) => state.user?.isVerified);
    const { t } = useTranslation();
    const isEmailChangeMode = searchParams.mode === "email-change";
    useDocumentTitle(
        isEmailChangeMode
            ? t("auth.verifyEmailChangeTitle")
            : t("auth.verifyEmailTitle")
    );

    const [status, setStatus] = useState<"verifying" | "success" | "error">("verifying");
    const [errorMsg, setErrorMsg] = useState("");
    const [updatedEmail, setUpdatedEmail] = useState<string | null>(null);

    const token = searchParams.token?.trim();
    const effectiveStatus: "verifying" | "success" | "error" = !token
        ? "error"
        : !isEmailChangeMode && isUserVerified
          ? "success"
          : status;
    const effectiveErrorMsg = !token
        ? t("auth.verifyEmailTokenNotFound", { defaultValue: "Không tìm thấy token xác thực trong liên kết." })
        : errorMsg;
    const isMountedRef = useRef(true);
    const requestedTokenRef = useRef<string | null>(null);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        if (!token) {
            return;
        }

        // If verifying registration email and current logged-in user is already verified
        if (!isEmailChangeMode && isUserVerified) {
            return;
        }

        // Prevent duplicate verification calls for the same token (e.g. React 18 StrictMode in dev)
        const requestKey = `${isEmailChangeMode ? "change" : "verify"}:${token}`;
        if (requestedTokenRef.current === requestKey) {
            return;
        }
        requestedTokenRef.current = requestKey;

        const doVerify = async () => {
            if (isEmailChangeMode) {
                try {
                    const res = await authApi.verifyEmailChange(token);
                    if (!isMountedRef.current) return;
                    if (res?.email) {
                        setUpdatedEmail(res.email);
                        if (useAuthStore.getState().user) {
                            updateUser({ email: res.email, isVerified: true });
                            await performTokenRefresh().catch(() => null);
                        }
                    }
                    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.myProfile });
                    setStatus("success");
                } catch (err: unknown) {
                    if (!isMountedRef.current) return;
                    const message =
                        err instanceof Error
                            ? err.message
                            : t("auth.verifyEmailInvalidToken", { defaultValue: "Token xác thực không hợp lệ hoặc đã hết hạn." });
                    setStatus("error");
                    setErrorMsg(message);
                }
                return;
            }

            const res = await verifyEmail(token);
            if (!isMountedRef.current) return;

            if (res.success) {
                if (useAuthStore.getState().user) {
                    await performTokenRefresh().catch(() => null);
                }
                setStatus("success");
            } else {
                // If user in store is already marked as verified, treat as success
                const currentUser = useAuthStore.getState().user;
                if (currentUser?.isVerified) {
                    setStatus("success");
                } else {
                    setStatus("error");
                    setErrorMsg(res.error || t("auth.verifyEmailInvalidToken", { defaultValue: "Token xác thực không hợp lệ hoặc đã hết hạn." }));
                }
            }
        };

        void doVerify();
    }, [token, isEmailChangeMode, verifyEmail, updateUser, isUserVerified, t]);

    return (
        <div className="min-h-[70vh] flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-surface border border-border rounded-2xl p-8 shadow-2xl text-center space-y-6">
                <div className="w-16 h-16 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center text-3xl shadow-lg shadow-amber-500/10">
                    <FontAwesomeIcon icon={faShieldHalved} />
                </div>

                {effectiveStatus === "verifying" && (
                    <div className="space-y-2">
                        <h2 className="text-xl font-black text-text uppercase tracking-tight">
                            {t("auth.verifyEmailPageTitle", { defaultValue: "Đang xác minh email..." })}
                        </h2>
                        <p className="text-xs text-text-muted">
                            {t("auth.verifyEmailPageSubtitle", { defaultValue: "Vui lòng chờ trong giây lát trong khi hệ thống kiểm tra token xác thực." })}
                        </p>
                        <div className="flex justify-center pt-2">
                            <Spinner size="lg" className="text-amber-400" />
                        </div>
                    </div>
                )}

                {effectiveStatus === "success" && (
                    <div className="space-y-4 animate-fade-in">
                        <div className="text-emerald-400 text-4xl">
                            <FontAwesomeIcon icon={faCheckCircle} />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-text uppercase tracking-tight">
                                {isEmailChangeMode
                                    ? t("auth.verifyEmailChangeSuccessTitle", { defaultValue: "Đổi email thành công!" })
                                    : t("auth.verifyEmailSuccessTitle", { defaultValue: "Xác minh email thành công!" })}
                            </h2>
                            <p className="text-xs text-text-muted mt-1">
                                {isEmailChangeMode ? (
                                    <>
                                        {t("auth.verifyEmailChangeDescPrefix")}{" "}
                                        <strong className="text-amber-400">
                                            {updatedEmail || userEmail || t("auth.yourAccountFallback")}
                                        </strong>{" "}
                                        {t("auth.verifyEmailChangeDescSuffix")}
                                    </>
                                ) : (
                                    <>
                                        {t("auth.verifyEmailSuccessDescPrefix")}{" "}
                                        <strong className="text-amber-400">
                                            {userEmail || t("auth.yourAccountFallback")}
                                        </strong>{" "}
                                        {t("auth.verifyEmailSuccessDescSuffix")}
                                    </>
                                )}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/" })}
                            className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-500 text-black font-extrabold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-amber-500/20"
                        >
                            <span>{t("auth.verifyEmailBackHome", { defaultValue: "Về Trang Chủ" })}</span>
                            <FontAwesomeIcon icon={faArrowRight} />
                        </button>
                    </div>
                )}

                {effectiveStatus === "error" && (
                    <div className="space-y-4 animate-fade-in">
                        <div className="text-rose-400 text-4xl">
                            <FontAwesomeIcon icon={faCircleXmark} />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-text uppercase tracking-tight">
                                {t("auth.verifyEmailFailedTitle", { defaultValue: "Xác minh không thành công" })}
                            </h2>
                            <p className="text-xs text-rose-300 mt-1">{effectiveErrorMsg}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/" })}
                            className="w-full py-3 px-4 rounded-xl bg-surface-inner hover:bg-surface-hover text-text font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer border border-border"
                        >
                            {t("common.home", { defaultValue: "Trang chủ" })}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
