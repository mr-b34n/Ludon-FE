import { useState, useId } from "react";
import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import {
    Key as KeyRound,
    Lock,
    CheckCircle as CheckCircle2,
    XCircle,
    ArrowRight,
    ShieldCheck,
    Warning as AlertTriangle,
} from "@phosphor-icons/react";
import { authApi } from "@/shared/api";
import { PasswordInput, Spinner } from "@/shared/components/ui";
import { checkPasswordRequirements } from "@/features/auth";
import { PasswordRequirements } from "@/features/auth/components/PasswordRequirements";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";

export interface ResetPasswordSearch {
    token?: string;
}

export const Route = createFileRoute("/reset-password")({
    validateSearch: (search: Record<string, unknown>): ResetPasswordSearch => ({
        token: typeof search.token === "string" ? search.token.trim() : undefined,
    }),
    component: ResetPasswordRoutePage,
});

function ResetPasswordRoutePage() {
    const navigate = useNavigate();
    const search = useSearch({ from: "/reset-password" }) as ResetPasswordSearch;
    const token = search.token;

    const { t } = useTranslation();
    useDocumentTitle(t("auth.resetPasswordPageTitle"));

    const newPasswordId = useId();
    const confirmPasswordId = useId();

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isSuccess, setIsSuccess] = useState(false);

    // Password validation rules aligned with passwordValidator.ts (min 8, max 72, upper/lower, special char)
    const pwdCheck = checkPasswordRequirements(password);
    const isPasswordValid = pwdCheck.isValid;
    const isMatch = password.length > 0 && password === confirmPassword;
    const canSubmit = Boolean(token) && isPasswordValid && isMatch && !isLoading;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!token) {
            setErrorMessage(t("auth.resetTokenMissing"));
            return;
        }

        if (pwdCheck.isOverMax) {
            setErrorMessage(t("auth.errPasswordMaxExceeded", { defaultValue: "Mật khẩu không được vượt quá 72 ký tự." }));
            return;
        }

        if (!isPasswordValid) {
            setErrorMessage(t("auth.resetPasswordRequirementsError"));
            return;
        }

        if (password !== confirmPassword) {
            setErrorMessage(t("auth.errPasswordMatch"));
            return;
        }

        setIsLoading(true);
        setErrorMessage(null);

        try {
            await authApi.resetPassword({
                token,
                newPassword: password,
            });

            setIsSuccess(true);
            setTimeout(() => {
                navigate({ to: "/auth" });
            }, 2500);
        } catch (err: unknown) {
            const serverMsg =
                err && typeof err === "object" && "message" in err
                    ? String((err as { message: unknown }).message)
                    : t("auth.resetPasswordFailedLink");
            setErrorMessage(serverMsg);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="relative min-h-screen w-full bg-bg text-text flex flex-col justify-center items-center px-4 py-12 selection:bg-primary/20 selection:text-primary">
            {/* Background Texture */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.035] bg-[radial-gradient(var(--app-border-strong)_1px,transparent_1px)] [background-size:24px_24px]"
            />

            <div className="relative w-full max-w-md mx-auto">
                {/* Header Brand */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 text-primary mb-4 shadow-lg shadow-primary/5">
                        <KeyRound className="w-7 h-7" aria-hidden="true" />
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text">
                        {t("auth.resetPasswordHeading")}
                    </h1>
                    <p className="mt-2 text-sm text-text-muted">
                        {t("auth.resetPasswordDesc")}
                    </p>
                </div>

                {/* Card Container */}
                <div className="w-full bg-surface border border-border rounded-2xl p-6 sm:p-8 shadow-xl backdrop-blur-sm">
                    {/* Missing Token Banner */}
                    {!token && (
                        <div
                            role="alert"
                            className="flex flex-col items-center text-center p-4 rounded-xl bg-accent-500/10 border border-accent-500/20 text-accent-500 gap-3 mb-6"
                        >
                            <AlertTriangle className="w-8 h-8 text-accent-500" aria-hidden="true" />
                            <div>
                                <p className="font-semibold text-sm">
                                    {t("auth.invalidResetLinkTitle")}
                                </p>
                                <p className="text-xs text-text-muted mt-1">
                                    {t("auth.invalidResetLinkDesc")}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => navigate({ to: "/auth" })}
                                className="mt-2 inline-flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg bg-surface hover:bg-surface-hover border border-border text-text transition-colors cursor-pointer"
                            >
                                <span>{t("auth.returnToLogin")}</span>
                                <ArrowRight weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        </div>
                    )}

                    {/* Success State */}
                    {isSuccess ? (
                        <div
                            role="status"
                            aria-live="polite"
                            className="flex flex-col items-center text-center py-6 gap-3 animate-fade-in"
                        >
                            <div className="w-16 h-16 rounded-full bg-success-500/10 border border-success-500/20 text-success-500 flex items-center justify-center">
                                <CheckCircle2 className="w-10 h-10" aria-hidden="true" />
                            </div>
                            <h2 className="text-lg font-bold text-text">
                                {t("auth.resetPasswordSuccessTitle")}
                            </h2>
                            <p className="text-xs text-text-muted max-w-xs">
                                {t("auth.resetPasswordSuccessDesc")}
                            </p>
                            <button
                                type="button"
                                onClick={() => navigate({ to: "/auth" })}
                                className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-primary hover:underline cursor-pointer"
                            >
                                <span>{t("auth.logInRightNow")}</span>
                                <ArrowRight weight="bold" className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        </div>
                    ) : (
                        /* Reset Form */
                        token && (
                            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                                {errorMessage && (
                                    <div
                                        role="alert"
                                        className="p-3 text-xs rounded-xl bg-accent-500/10 border border-accent-500/20 text-accent-500 flex items-center gap-2.5"
                                    >
                                        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        <span>{errorMessage}</span>
                                    </div>
                                )}

                                {/* New Password Field */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor={newPasswordId}
                                        className="text-xs font-medium text-text-muted"
                                    >
                                        {t("auth.newPasswordLabel")}
                                    </label>
                                    <PasswordInput
                                        id={newPasswordId}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder={t("auth.newPasswordPlaceholder")}
                                        autoComplete="new-password"
                                        required
                                        leftIcon={<Lock className="w-4 h-4 text-text-faint" aria-hidden="true" />}
                                        className="border-border focus:border-primary focus:ring-1 focus:ring-primary"
                                    />
                                </div>

                                {/* Password Criteria Indicator */}
                                <div
                                    aria-label={t("auth.passwordRequirementsAria")}
                                    className="p-3 rounded-xl bg-surface-inner/60 border border-border/60 text-xs flex flex-col gap-1"
                                >
                                    <div className="flex items-center gap-2">
                                        <ShieldCheck className="w-3.5 h-3.5 text-text-faint" aria-hidden="true" />
                                        <span className="font-medium text-text-muted">
                                            {t("auth.passwordRequirementsLabel")}
                                        </span>
                                    </div>
                                    <PasswordRequirements password={password} checkResult={pwdCheck} />
                                </div>

                                {/* Confirm Password Field */}
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor={confirmPasswordId}
                                        className="text-xs font-medium text-text-muted"
                                    >
                                        {t("auth.confirmNewPasswordLabel")}
                                    </label>
                                    <PasswordInput
                                        id={confirmPasswordId}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder={t("auth.confirmNewPasswordPlaceholder")}
                                        autoComplete="new-password"
                                        required
                                        leftIcon={<Lock className="w-4 h-4 text-text-faint" aria-hidden="true" />}
                                        className={
                                            confirmPassword && !isMatch
                                                ? "border-accent-500 focus:border-accent-500 focus:ring-1 focus:ring-accent-500"
                                                : "border-border focus:border-primary focus:ring-1 focus:ring-primary"
                                        }
                                    />
                                    {confirmPassword && !isMatch && (
                                        <span className="text-[11px] text-accent-500 mt-0.5">
                                            {t("auth.errPasswordMatch")}
                                        </span>
                                    )}
                                </div>

                                {/* Submit Button */}
                                <button
                                    type="submit"
                                    disabled={!canSubmit}
                                    className="mt-2 w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold shadow-lg shadow-primary/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    {isLoading ? (
                                        <>
                                            <Spinner size="sm" />
                                            <span>{t("auth.updatingPassword")}</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>{t("auth.updatePasswordBtn")}</span>
                                            <ArrowRight weight="bold" className="w-4 h-4" aria-hidden="true" />
                                        </>
                                    )}
                                </button>
                            </form>
                        )
                    )}
                </div>

                {/* Footer Nav */}
                <div className="mt-6 text-center">
                    <button
                        type="button"
                        onClick={() => navigate({ to: "/auth" })}
                        className="text-xs text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        {t("auth.backToLogin")}
                    </button>
                </div>
            </div>
        </div>
    );
}
