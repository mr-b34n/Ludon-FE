import React from "react";
import {
    Envelope as Mail,
    Lock,
    ArrowLeft,
    CheckCircle as CheckCircle2,
    WarningCircle as AlertCircle,
    Warning as AlertTriangle,
    GameController as Gamepad2,
    Key as KeyRound,
    PaperPlaneRight as Send,
    SignIn as LogIn,
    UserPlus,
    ShieldCheck,
    Check,
} from "@phosphor-icons/react";
import { PasswordRequirements } from "../PasswordRequirements";
import { PasswordInput, TabBar } from "@/shared/components/ui";
import type { AuthMode } from "../../types";
import type { LegalDocType } from "@/shared/constants/legal";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

export interface AuthFormData {
    email: string;
    username: string;
    password: string;
    confirmPassword: string;
    otpCode: string;
}

interface AuthFormCardProps {
    mode: AuthMode;
    enableOAuth: boolean;
    isLoading: boolean;
    isGoogleLoading?: boolean;
    isPasswordMatched: boolean;
    agreeTerms: boolean;
    sessionExpired: boolean;
    serverError: string | null;
    successMessage: string | null;
    formData: AuthFormData;
    onSwitchMode: (mode: AuthMode) => void;
    onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onToggleAgreeTerms: (checked: boolean) => void;
    onOpenLegal: (doc: LegalDocType) => void;
    onGoogleLogin: () => void;
    onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
    t: TranslateFn;
}

export function AuthFormCard({
    mode,
    enableOAuth,
    isLoading,
    isGoogleLoading = false,
    isPasswordMatched,
    agreeTerms,
    sessionExpired,
    serverError,
    successMessage,
    formData,
    onSwitchMode,
    onInputChange,
    onToggleAgreeTerms,
    onOpenLegal,
    onGoogleLogin,
    onSubmit,
    t,
}: AuthFormCardProps) {
    return (
        <div className="w-full max-w-[420px] sm:max-w-[440px] bg-surface border border-border/80 dark:border-border/70 rounded-2xl p-5 sm:p-6 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.08),0_2px_6px_rgba(15,23,42,0.04)] dark:shadow-xl dark:shadow-black/20 flex flex-col gap-4 animate-fade-in relative overflow-hidden">
            {mode === "login" || mode === "register" ? (
                <div className="flex flex-col gap-3.5">
                    <div className="text-center">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-text">
                            {mode === "login"
                                ? t("auth.loginTitle", { defaultValue: "Chào mừng trở lại" })
                                : t("auth.registerTitle", { defaultValue: "Tạo tài khoản Ludon" })}
                        </h1>
                        <p className="text-xs text-text-muted mt-1 leading-relaxed">
                            {mode === "login"
                                ? t("auth.loginSubtitle", { defaultValue: "Đăng nhập để kết nối cộng đồng & chiến game cùng squad." })
                                : t("auth.registerSubtitle", { defaultValue: "Gia nhập nền tảng gaming hub thế hệ mới." })}
                        </p>
                    </div>

                    {enableOAuth && (
                        <>
                            <button
                                type="button"
                                onClick={onGoogleLogin}
                                disabled={isLoading || isGoogleLoading}
                                className="w-full h-10 px-4 rounded-xl bg-surface-inner hover:bg-surface-hover border border-border/60 text-text transition-colors flex items-center justify-center gap-2.5 text-xs font-semibold cursor-pointer shadow-xs active:scale-[0.99] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" />
                                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                                    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.97 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                                </svg>
                                <span>
                                    {isGoogleLoading
                                        ? t("auth.btnProcessing", { defaultValue: "Đang xử lý..." })
                                        : t("auth.continueWithGoogle", { defaultValue: "Tiếp tục với Google" })}
                                </span>
                            </button>

                            {mode === "register" && (
                                <p className="text-[11px] leading-relaxed text-text-muted text-center px-1">
                                    {t("auth.termsNotice", { defaultValue: "Bằng việc tiếp tục, bạn đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của Ludon." })}
                                </p>
                            )}

                            <div className="relative flex items-center justify-center my-0.5">
                                <div className="w-full border-t border-border/60" />
                                <span className="absolute bg-surface px-2 text-[10px] uppercase font-bold text-text-faint tracking-wider">
                                    {t("common.or", { defaultValue: "hoặc" })}
                                </span>
                            </div>
                        </>
                    )}

                    <TabBar<"login" | "register">
                        items={[
                            { id: "login", label: t("auth.tabLogin", { defaultValue: "Đăng nhập" }) },
                            { id: "register", label: t("auth.tabRegister", { defaultValue: "Tạo tài khoản" }) },
                        ]}
                        value={mode}
                        onChange={onSwitchMode}
                        ariaLabel={t("auth.modeTabsAria", { defaultValue: "Authentication mode" })}
                        variant="segmented"
                        layout="equal"
                        size="md"
                    />
                </div>
            ) : (
                <div className="flex flex-col gap-2">
                    <button
                        type="button"
                        onClick={() => onSwitchMode("login")}
                        className="self-start inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text transition-colors cursor-pointer mb-1"
                    >
                        <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
                        <span>{t("auth.backToLogin", { defaultValue: "Quay lại đăng nhập" })}</span>
                    </button>

                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                            {mode === "forgot-password" && <KeyRound className="w-4 h-4" />}
                            {mode === "verify-email" && <ShieldCheck className="w-4 h-4" />}
                            {mode === "reset-password" && <Lock className="w-4 h-4" />}
                        </div>
                        <div>
                            <h1 className="text-lg font-bold text-text">
                                {mode === "forgot-password" && t("auth.forgotPasswordTitle", { defaultValue: "Khôi phục mật khẩu" })}
                                {mode === "verify-email" && t("auth.verifyEmailTitle", { defaultValue: "Xác thực email" })}
                                {mode === "reset-password" && t("auth.resetPasswordTitle", { defaultValue: "Đặt mật khẩu mới" })}
                            </h1>
                            <p className="text-xs text-text-muted">
                                {mode === "forgot-password" && t("auth.forgotPasswordSubtitle", { defaultValue: "Nhập email để nhận mã khôi phục." })}
                                {mode === "verify-email" && t("auth.verifyEmailSubtitle", { defaultValue: "Nhập mã OTP 6 chữ số đã gửi tới email." })}
                                {mode === "reset-password" && t("auth.resetPasswordSubtitle", { defaultValue: "Tạo mật khẩu mới bảo mật." })}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {sessionExpired && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs flex items-start gap-2.5 animate-fade-in">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{t("auth.sessionExpiredDesc", { defaultValue: "Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại." })}</span>
                </div>
            )}

            {serverError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-start gap-2.5 animate-fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{serverError}</span>
                </div>
            )}

            {successMessage && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs flex items-start gap-2.5 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{successMessage}</span>
                </div>
            )}

            <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
                {(mode === "login" || mode === "register" || mode === "forgot-password") && (
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="email" className="text-xs font-semibold text-text-muted">
                            {t("auth.emailLabel", { defaultValue: "Địa chỉ Email" })}
                        </label>
                        <div className="relative flex items-center">
                            <Mail className="w-4 h-4 text-text-faint absolute left-3 pointer-events-none" />
                            <input
                                id="email"
                                type="email"
                                value={formData.email}
                                onChange={onInputChange}
                                placeholder={t("auth.emailPlaceholder", { defaultValue: "gamer@ludon.com" })}
                                disabled={isLoading}
                                autoComplete="email"
                                spellCheck={false}
                                required
                                className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-inner border border-border/60 focus-visible:border-primary outline-none focus-visible:ring-2 focus-visible:ring-primary/60 text-sm text-text placeholder:text-text-faint transition-colors"
                            />
                        </div>
                    </div>
                )}

                {(mode === "verify-email" || mode === "reset-password") && (
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="otpCode" className="text-xs font-semibold text-text-muted">
                            {mode === "verify-email"
                                ? t("auth.otpCodeLabel", { defaultValue: "Mã xác thực OTP (6 chữ số)" })
                                : t("auth.resetTokenLabel", { defaultValue: "Mã khôi phục mật khẩu" })}
                        </label>
                        {mode === "verify-email" ? (
                            <input
                                id="otpCode"
                                type="text"
                                maxLength={6}
                                value={formData.otpCode}
                                onChange={onInputChange}
                                placeholder="123456"
                                disabled={isLoading}
                                autoComplete="one-time-code"
                                required
                                className="w-full h-12 rounded-xl bg-surface-inner border border-border/60 focus-visible:border-primary outline-none focus-visible:ring-2 focus-visible:ring-primary/60 text-center font-mono tracking-[0.4em] text-lg font-bold text-text transition-colors"
                            />
                        ) : (
                            <div className="relative flex items-center">
                                <KeyRound className="w-4 h-4 text-text-faint absolute left-3 pointer-events-none" />
                                <input
                                    id="otpCode"
                                    type="text"
                                    value={formData.otpCode}
                                    onChange={onInputChange}
                                    placeholder={t("auth.resetTokenPlaceholder", { defaultValue: "Nhập mã / token từ email khôi phục" })}
                                    disabled={isLoading}
                                    autoComplete="one-time-code"
                                    required
                                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface-inner border border-border/60 focus-visible:border-primary outline-none focus-visible:ring-2 focus-visible:ring-primary/60 text-sm font-mono text-text placeholder:text-text-faint transition-colors"
                                />
                            </div>
                        )}
                    </div>
                )}

                {(mode === "login" || mode === "register" || mode === "reset-password") && (
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                            <label htmlFor="password" className="text-xs font-semibold text-text-muted">
                                {mode === "reset-password"
                                    ? t("auth.newPasswordLabel", { defaultValue: "Mật khẩu mới" })
                                    : t("auth.passwordLabel", { defaultValue: "Mật khẩu" })}
                            </label>
                            {mode === "login" && (
                                <button
                                    type="button"
                                    onClick={() => onSwitchMode("forgot-password")}
                                    className="min-h-[28px] px-1.5 py-1 -mr-1.5 inline-flex items-center text-xs text-text-muted hover:text-primary transition-colors cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                >
                                    {t("auth.forgotPasswordLink", { defaultValue: "Quên mật khẩu?" })}
                                </button>
                            )}
                        </div>

                        <PasswordInput
                            key={`${mode}-password`}
                            id="password"
                            value={formData.password}
                            onChange={onInputChange}
                            placeholder="••••••••"
                            disabled={isLoading}
                            autoComplete={mode === "login" ? "current-password" : "new-password"}
                            required
                            leftIcon={<Lock className="w-4 h-4 text-text-faint" />}
                            className="h-10 py-0 focus:border-primary"
                        />

                        {(mode === "register" || mode === "reset-password") && (
                            <PasswordRequirements password={formData.password} />
                        )}
                    </div>
                )}

                {(mode === "register" || mode === "reset-password") && (
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                            <label htmlFor="confirmPassword" className="text-xs font-semibold text-text-muted">
                                {t("auth.confirmPasswordLabel", { defaultValue: "Xác nhận mật khẩu" })}
                            </label>
                            {formData.confirmPassword && (
                                <span
                                    className={`text-[11px] font-medium flex items-center gap-1 ${
                                        isPasswordMatched ? "text-emerald-500" : "text-rose-500"
                                    }`}
                                >
                                    {isPasswordMatched ? (
                                        <>
                                            <Check weight="bold" className="w-3 h-3" />
                                            <span>{t("auth.passwordMatch", { defaultValue: "Khớp" })}</span>
                                        </>
                                    ) : (
                                        <span>{t("auth.passwordMismatch", { defaultValue: "Chưa khớp" })}</span>
                                    )}
                                </span>
                            )}
                        </div>
                        <PasswordInput
                            key={`${mode}-confirmPassword`}
                            id="confirmPassword"
                            value={formData.confirmPassword}
                            onChange={onInputChange}
                            placeholder="••••••••"
                            disabled={isLoading}
                            autoComplete="new-password"
                            required
                            leftIcon={<Lock className="w-4 h-4 text-text-faint" />}
                            className={
                                isPasswordMatched || !formData.confirmPassword
                                    ? "h-10 py-0 focus:border-primary"
                                    : "h-10 py-0 border-rose-500/80 bg-rose-500/5 focus:border-rose-500"
                            }
                        />
                    </div>
                )}

                {mode === "register" && (
                    <div className="flex items-start gap-2 pt-0.5">
                        <input
                            id="agreeTerms"
                            type="checkbox"
                            checked={agreeTerms}
                            onChange={(e) => onToggleAgreeTerms(e.target.checked)}
                            disabled={isLoading}
                            className="w-4 h-4 mt-0.5 rounded border-border/80 bg-surface-inner accent-primary focus:ring-1 focus:ring-primary cursor-pointer shrink-0"
                            required
                        />
                        <label htmlFor="agreeTerms" className="text-xs text-text-muted cursor-pointer leading-relaxed select-none">
                            <span>{t("auth.agreeTermsPrefix", { defaultValue: "Tôi đồng ý với" })}{" "}</span>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onOpenLegal("terms");
                                }}
                                className="text-primary hover:underline font-semibold cursor-pointer"
                            >
                                {t("auth.termsOfService", { defaultValue: "Điều khoản dịch vụ" })}
                            </button>
                            <span>{" "}{t("common.andWord", { defaultValue: "và" })}{" "}</span>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onOpenLegal("privacy");
                                }}
                                className="text-primary hover:underline font-semibold cursor-pointer"
                            >
                                {t("auth.privacyPolicy", { defaultValue: "Chính sách bảo mật" })}
                            </button>
                            <span>{" "}{t("auth.ofLudon", { defaultValue: "của Ludon." })}</span>
                        </label>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={isLoading || (mode === "register" && !agreeTerms)}
                    className="relative overflow-hidden w-full h-11 rounded-xl active:scale-[0.99] text-white text-sm font-bold transition-[background-color,transform] cursor-pointer flex items-center justify-center gap-2 mt-2 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface bg-primary hover:bg-primary-hover"
                >
                    {isLoading ? (
                        <div className="relative w-full h-full flex items-center justify-center gap-2 overflow-hidden px-3">
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-button-shimmer" />
                            <Gamepad2 className="w-4 h-4 animate-bounce text-white shrink-0" />
                            <span className="text-xs font-semibold tracking-wide animate-fade-in truncate">
                                {t("auth.btnProcessing")}
                            </span>
                        </div>
                    ) : mode === "login" ? (
                        <>
                            <LogIn weight="bold" className="w-4 h-4" />
                            <span>{t("auth.btnLoginNow", { defaultValue: "Đăng nhập ngay" })}</span>
                        </>
                    ) : mode === "register" ? (
                        <>
                            <UserPlus className="w-4 h-4" />
                            <span>{t("auth.btnRegisterNow", { defaultValue: "Tạo tài khoản" })}</span>
                        </>
                    ) : mode === "forgot-password" ? (
                        <>
                            <Send className="w-4 h-4" />
                            <span>{t("auth.btnSendRecovery", { defaultValue: "Gửi mã khôi phục" })}</span>
                        </>
                    ) : mode === "verify-email" ? (
                        <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{t("auth.btnVerifyEmail", { defaultValue: "Xác thực ngay" })}</span>
                        </>
                    ) : (
                        <>
                            <KeyRound className="w-4 h-4" />
                            <span>{t("auth.btnSaveNewPassword", { defaultValue: "Lưu mật khẩu mới" })}</span>
                        </>
                    )}
                </button>
            </form>

            <div className="text-center pt-1 text-xs text-text-muted">
                {mode === "login" ? (
                    <span>
                        {t("auth.noAccountPrompt", { defaultValue: "Chưa có tài khoản?" })}{" "}
                        <button
                            type="button"
                            onClick={() => onSwitchMode("register")}
                            className="text-primary hover:underline font-semibold cursor-pointer"
                        >
                            {t("auth.tabRegister", { defaultValue: "Tạo tài khoản" })}
                        </button>
                    </span>
                ) : mode === "register" ? (
                    <span>
                        {t("auth.hasAccountPrompt", { defaultValue: "Đã có tài khoản?" })}{" "}
                        <button
                            type="button"
                            onClick={() => onSwitchMode("login")}
                            className="text-primary hover:underline font-semibold cursor-pointer"
                        >
                            {t("auth.tabLogin", { defaultValue: "Đăng nhập" })}
                        </button>
                    </span>
                ) : (
                    <button
                        type="button"
                        onClick={() => onSwitchMode("login")}
                        className="text-primary hover:underline font-semibold cursor-pointer"
                    >
                        {t("auth.backToLogin", { defaultValue: "Quay lại đăng nhập" })}
                    </button>
                )}
            </div>
        </div>
    );
}
