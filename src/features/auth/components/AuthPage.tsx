import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { UsersThree, GameController, ChatsCircle } from "@phosphor-icons/react";

import { useThemeStore } from "@/shared/store/useThemeStore";
import { useAuthStore, type AuthMode, type AuthUser, checkPasswordRequirements } from "@/features/auth";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { authApi, profilesApi } from "@/shared/api";
import { LegalModal } from "@/shared/components/legal/LegalModal";
import { type LegalDocType } from "@/shared/constants/legal";
import { usePageTransitionStore } from "@/shared/store/usePageTransitionStore";
import { AuthHeader } from "./auth/AuthHeader";
import { AuthSuccessStage, AuthLoadingStage } from "./auth/AuthStageViews";
import { AuthFormCard, type AuthFormData } from "./auth/AuthFormCard";
import {
    extractAuthPayload,
    persistAuthTokens,
    buildAuthUserFromProfile,
    extractAuthErrorMessage,
} from "./auth/authSessionHelper";

// Feature toggle: set to true once Google/third-party OAuth credentials are ready
const ENABLE_OAUTH = false;

const EMPTY_FORM: AuthFormData = {
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    otpCode: "",
};

export const AuthPage = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const language = useThemeStore((state) => state.language);
    const toggleLanguage = useThemeStore((state) => state.toggleLanguage);
    const themeMode = useThemeStore((state) => state.mode);
    const setThemeMode = useThemeStore((state) => state.setThemeMode);
    const loginStoreAction = useAuthStore((state) => state.login);
    const startPageTransition = usePageTransitionStore((state) => state.startTransition);

    const [isExiting, setIsExiting] = useState(false);
    const [mode, setMode] = useState<AuthMode>("login");

    const authTitle =
        mode === "register"
            ? t("authenticate.register", { defaultValue: "Đăng ký" })
            : mode === "forgot-password"
              ? t("auth.forgotPasswordTitle", { defaultValue: "Khôi phục mật khẩu" })
              : mode === "verify-email"
                ? t("auth.verifyEmailTitle", { defaultValue: "Xác thực email" })
                : mode === "reset-password"
                  ? t("auth.resetPasswordTitle", { defaultValue: "Đặt mật khẩu mới" })
                  : t("authenticate.login", { defaultValue: "Đăng nhập" });
    useDocumentTitle(authTitle);

    const [isLoading, setIsLoading] = useState(false);
    const [loadingPhase, setLoadingPhase] = useState(0);
    const [spawnedUser, setSpawnedUser] = useState<AuthUser | null>(null);

    const startLoadingWithTransition = () => {
        setIsLoading(true);
        setLoadingPhase(0);
        setSpawnedUser(null);
    };

    const [isPasswordMatched, setIsPasswordMatched] = useState(true);
    const [agreeTerms, setAgreeTerms] = useState(false);
    const [legalModalOpen, setLegalModalOpen] = useState(false);
    const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType>("terms");

    useEffect(() => {
        if (!isLoading) return;
        const t0 = setTimeout(() => setLoadingPhase(0), 0);
        const t1 = setTimeout(() => setLoadingPhase(1), 1000);
        const t2 = setTimeout(() => setLoadingPhase(2), 2000);
        return () => {
            clearTimeout(t0);
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [isLoading]);

    useEffect(() => {
        if (!spawnedUser) return;
        const rawRedirect =
            typeof window !== "undefined"
                ? new URLSearchParams(window.location.search).get("redirect")
                : null;
        const safeRedirect =
            rawRedirect && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") && !rawRedirect.startsWith("/auth")
                ? rawRedirect
                : "/";
        const timer = setTimeout(() => {
            setIsExiting(true);
            startPageTransition(() => {
                navigate({ to: safeRedirect as "/" });
            });
        }, 300);
        return () => clearTimeout(timer);
    }, [spawnedUser, navigate, startPageTransition]);

    const loadingStatusText =
        loadingPhase === 0
            ? t("auth.loadingSpace")
            : loadingPhase === 1
              ? t("auth.loadingProfile")
              : t("auth.loadingLibrary");

    const handleOpenLegal = (doc: LegalDocType) => {
        setActiveLegalDoc(doc);
        setLegalModalOpen(true);
    };

    const [serverError, setServerError] = useState<string | null>(null);
    const [sessionExpired] = useState<boolean>(() => {
        if (typeof window === "undefined") return false;
        const hasExpiredFlag =
            sessionStorage.getItem("ludon_session_expired") === "1" ||
            sessionStorage.getItem("indieg_session_expired") === "1" ||
            new URLSearchParams(window.location.search).get("expired") === "1";
        if (hasExpiredFlag) {
            sessionStorage.removeItem("ludon_session_expired");
            sessionStorage.removeItem("indieg_session_expired");
            return true;
        }
        return false;
    });
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [formData, setFormData] = useState<AuthFormData>(EMPTY_FORM);

    const switchMode = (newMode: AuthMode) => {
        setMode(newMode);
        setServerError(null);
        setSuccessMessage(null);
        setSpawnedUser(null);
        setAgreeTerms(false);
        setFormData(EMPTY_FORM);
        setIsPasswordMatched(true);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { id, value } = e.target;
        setFormData((prev) => ({ ...prev, [id]: value }));
        setServerError(null);

        if (id === "confirmPassword" || (id === "password" && formData.confirmPassword)) {
            const otherVal = id === "confirmPassword" ? formData.password : formData.confirmPassword;
            setIsPasswordMatched(value === otherVal);
        }
    };

    const handleCycleTheme = () => {
        if (themeMode === "auto") setThemeMode("dark");
        else if (themeMode === "dark") setThemeMode("light");
        else setThemeMode("auto");
    };

    const handleGoogleLogin = async () => {
        setServerError(null);
        setIsLoading(true);
        try {
            const res = await authApi.googleLogin({ credential: "demo_google_credential" });
            const { accessToken, refreshToken, userProfile } = extractAuthPayload(res);
            persistAuthTokens(accessToken, refreshToken);

            if (!accessToken || !userProfile) {
                throw new Error(t("auth.errGoogleLoginFail"));
            }

            const userObj = buildAuthUserFromProfile(userProfile, {
                id: String(userProfile.id),
                email: String(userProfile.email || ""),
                username: "Gamer",
                name: "Gamer",
                role: "user",
                isVerified: true,
            });
            userObj.isVerified = true;

            loginStoreAction(userObj, accessToken, refreshToken);
            setSpawnedUser(userObj);
            setSuccessMessage(t("auth.msgLoginSuccess", { defaultValue: "Đăng nhập thành công! Đang chuyển hướng..." }));
        } catch (err: unknown) {
            setServerError(
                extractAuthErrorMessage(
                    err,
                    t("auth.errSystemConnection", { defaultValue: "Đã xảy ra lỗi kết nối. Vui lòng thử lại." })
                )
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleLogin = async () => {
        if (!formData.email.trim()) {
            setServerError(t("auth.errRequireEmailUsername", { defaultValue: "Vui lòng nhập email hoặc tên đăng nhập." }));
            return;
        }
        if (!formData.password) {
            setServerError(t("auth.errRequirePassword", { defaultValue: "Vui lòng nhập mật khẩu." }));
            return;
        }

        startLoadingWithTransition();
        const emailName = formData.email.split("@")[0] || "LudonPlayer";
        let userObj: AuthUser = {
            id: "usr_" + Math.random().toString(36).substring(2, 9),
            email: formData.email,
            username: emailName,
            name: emailName,
            role: "user",
            isVerified: true,
        };

        try {
            const res = await authApi.login({
                email: formData.email.trim(),
                password: formData.password,
            });
            const extracted = extractAuthPayload(res);
            let userProfile = extracted.userProfile;

            if (extracted.accessToken) {
                persistAuthTokens(extracted.accessToken, extracted.refreshToken);
                try {
                    const resUserWithProfile = res.user as
                        | (typeof res.user & { profile?: Record<string, unknown> })
                        | undefined;
                    if (resUserWithProfile?.username || resUserWithProfile?.profile?.username) {
                        userProfile = resUserWithProfile as unknown as Record<string, unknown>;
                    } else {
                        const me = await profilesApi.getMyProfile();
                        if (me && (me.id || me.username)) {
                            userProfile = {
                                ...(extracted.userProfile ?? {}),
                                ...(me as unknown as Record<string, unknown>),
                            };
                        }
                    }
                } catch {
                    // continue with existing response
                }
            }

            if (userProfile) {
                userObj = buildAuthUserFromProfile(userProfile, userObj);
                loginStoreAction(userObj, extracted.accessToken, extracted.refreshToken);
            } else if (extracted.accessToken) {
                loginStoreAction(userObj, extracted.accessToken, extracted.refreshToken);
            }

            setIsLoading(false);
            setSpawnedUser(userObj);
        } catch (err: unknown) {
            setServerError(
                extractAuthErrorMessage(
                    err,
                    t("auth.errSystemConnection", { defaultValue: "Đã xảy ra lỗi kết nối hệ thống. Vui lòng thử lại." })
                )
            );
            setIsLoading(false);
        }
    };

    const handleRegister = async () => {
        if (!agreeTerms) {
            setServerError(t("auth.errMustAgreeTerms", { defaultValue: "Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách bảo mật để tạo tài khoản." }));
            return;
        }
        if (!formData.email.includes("@")) {
            setServerError(t("auth.errInvalidEmail", { defaultValue: "Địa chỉ email không hợp lệ." }));
            return;
        }

        const pwdCheck = checkPasswordRequirements(formData.password);
        if (pwdCheck.isOverMax) {
            setServerError(t("auth.errPasswordMaxExceeded", { defaultValue: "Mật khẩu không được vượt quá 72 ký tự." }));
            return;
        }
        if (!pwdCheck.isValid) {
            setServerError(t("auth.errPasswordRequirements", { defaultValue: "Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, chữ thường và ký tự đặc biệt." }));
            return;
        }
        if (formData.password !== formData.confirmPassword) {
            setIsPasswordMatched(false);
            setServerError(t("auth.errPasswordMatch", { defaultValue: "Mật khẩu xác nhận không trùng khớp." }));
            return;
        }

        startLoadingWithTransition();
        const emailName = formData.email.split("@")[0] || "NewPlayer";
        let userObj: AuthUser = {
            id: "usr_" + Math.random().toString(36).substring(2, 9),
            email: formData.email,
            username: emailName,
            name: emailName,
            role: "user",
            isVerified: true,
        };

        try {
            const registerRes = await authApi.register({
                email: formData.email.trim(),
                password: formData.password,
            });

            try {
                localStorage.setItem("ludon_needs_onboarding", "1");
            } catch {
                // Ignore storage errors
            }

            const extracted = extractAuthPayload(registerRes);
            let accessToken = extracted.accessToken;
            let refreshToken = extracted.refreshToken;
            let userProfile = extracted.userProfile;

            if (!accessToken) {
                try {
                    const loginRes = await authApi.login({
                        email: formData.email.trim(),
                        password: formData.password,
                    });
                    const loginExtracted = extractAuthPayload(loginRes);
                    accessToken = loginExtracted.accessToken;
                    refreshToken = loginExtracted.refreshToken;
                    userProfile = loginExtracted.userProfile;
                } catch {
                    // Fallback to login redirect
                }
            }

            if (accessToken) {
                persistAuthTokens(accessToken, refreshToken);
                try {
                    const me = await profilesApi.getMyProfile();
                    if (me && me.id) {
                        userProfile = me as unknown as Record<string, unknown>;
                    }
                } catch {
                    // continue with existing response
                }
            }

            if (userProfile) {
                userObj = buildAuthUserFromProfile(userProfile, userObj);
            }

            if (accessToken) {
                loginStoreAction(userObj, accessToken, refreshToken);
                setIsLoading(false);
                setSpawnedUser(userObj);
            } else {
                setIsLoading(false);
                setSuccessMessage(t("auth.msgRegisterSuccess", { defaultValue: "Đăng ký thành công! Vui lòng đăng nhập." }));
                setTimeout(() => switchMode("login"), 1200);
            }
        } catch (err: unknown) {
            setServerError(
                extractAuthErrorMessage(
                    err,
                    t("auth.errRegisterFail")
                )
            );
            setIsLoading(false);
        }
    };

    const handleForgotPassword = async () => {
        if (!formData.email.includes("@")) {
            setServerError(t("auth.errInvalidEmail", { defaultValue: "Vui lòng nhập địa chỉ email hợp lệ." }));
            return;
        }
        startLoadingWithTransition();
        try {
            await authApi.forgotPassword({ email: formData.email.trim() });
            setSuccessMessage(
                t("auth.msgForgotLinkSent", {
                    email: formData.email.trim(),
                    defaultValue: `Password reset link sent to ${formData.email.trim()}. Please check your inbox and click the link to set a new password.`,
                })
            );
        } catch (err: unknown) {
            setServerError(
                extractAuthErrorMessage(
                    err,
                    t("auth.errSendResetFail", { defaultValue: "Không thể gửi email khôi phục. Vui lòng thử lại." })
                )
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyEmail = async () => {
        const otp = formData.otpCode.trim();
        if (!otp) {
            setServerError(t("auth.errOtpLength", { defaultValue: "Vui lòng nhập mã xác thực OTP." }));
            return;
        }
        startLoadingWithTransition();
        try {
            await authApi.verifyEmail(otp);
            const { user: existingUser, accessToken: existingToken, updateUser } = useAuthStore.getState();

            if (existingUser && existingToken) {
                let refreshedUser: AuthUser = { ...existingUser, isVerified: true };
                try {
                    const me = await profilesApi.getMyProfile();
                    if (me && me.id) {
                        refreshedUser = buildAuthUserFromProfile(
                            me as unknown as Record<string, unknown>,
                            refreshedUser
                        );
                        refreshedUser.isVerified = true;
                    }
                } catch {
                    // Fall back to updating verified flag on existing authenticated user
                }
                updateUser(refreshedUser);
                setSuccessMessage(t("auth.msgVerifySuccess", { defaultValue: "Xác thực email thành công! Tài khoản của bạn đã sẵn sàng." }));
                setIsLoading(false);
                setSpawnedUser(refreshedUser);
                return;
            }

            // User is not signed in with a real session: switch cleanly to login
            setIsLoading(false);
            setMode("login");
            setFormData((prev) => ({ ...EMPTY_FORM, email: prev.email }));
            setServerError(null);
            setSuccessMessage(
                t("auth.msgVerifySuccessLogin", {
                    defaultValue: "Xác thực email thành công! Vui lòng đăng nhập để tiếp tục.",
                })
            );
        } catch (err: unknown) {
            setServerError(
                extractAuthErrorMessage(
                    err,
                    t("auth.errVerifyFail", { defaultValue: "Xác thực thất bại. Vui lòng kiểm tra lại mã." })
                )
            );
            setIsLoading(false);
        }
    };

    const handleResetPassword = async () => {
        const recoveryCode = formData.otpCode.trim();
        if (!recoveryCode) {
            setServerError(
                t("auth.errResetTokenRequired", {
                    defaultValue: "Vui lòng nhập mã khôi phục đã được gửi tới email của bạn.",
                })
            );
            return;
        }
        const pwdCheck = checkPasswordRequirements(formData.password);
        if (pwdCheck.isOverMax) {
            setServerError(t("auth.errPasswordMaxExceeded", { defaultValue: "Mật khẩu không được vượt quá 72 ký tự." }));
            return;
        }
        if (!pwdCheck.isValid) {
            setServerError(t("auth.errPasswordRequirements", { defaultValue: "Mật khẩu mới chưa đủ các yêu cầu bảo mật." }));
            return;
        }
        if (formData.password !== formData.confirmPassword) {
            setIsPasswordMatched(false);
            setServerError(t("auth.errPasswordMatch", { defaultValue: "Mật khẩu xác nhận không trùng khớp." }));
            return;
        }
        startLoadingWithTransition();
        try {
            await authApi.resetPassword({
                token: recoveryCode,
                newPassword: formData.password,
            });
            setSuccessMessage(
                t("auth.msgResetSuccess", { defaultValue: "Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới." })
            );
            setTimeout(() => switchMode("login"), 1200);
        } catch (err: unknown) {
            setServerError(
                extractAuthErrorMessage(
                    err,
                    t("auth.errResetFail", { defaultValue: "Không thể đặt lại mật khẩu. Vui lòng thử lại." })
                )
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setServerError(null);
        setSuccessMessage(null);

        if (mode === "login") return handleLogin();
        if (mode === "register") return handleRegister();
        if (mode === "forgot-password") return handleForgotPassword();
        if (mode === "verify-email") return handleVerifyEmail();
        if (mode === "reset-password") return handleResetPassword();
    };

    return (
        <div className="relative min-h-screen w-full bg-bg text-text flex flex-col justify-between selection:bg-primary/20 selection:text-primary overflow-x-hidden">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_18%_28%,rgba(22,136,232,0.09),transparent_70%)]"
            />

            <AuthHeader
                isExiting={isExiting}
                language={language}
                themeMode={themeMode}
                onGoHome={() => navigate({ to: "/" })}
                onToggleLanguage={toggleLanguage}
                onCycleTheme={handleCycleTheme}
                t={t}
            />

            <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center justify-center">
                {spawnedUser ? (
                    <AuthSuccessStage user={spawnedUser} mode={mode} isExiting={isExiting} t={t} />
                ) : isLoading ? (
                    <AuthLoadingStage statusText={loadingStatusText} t={t} />
                ) : (
                    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                        <section aria-label="Ludon overview" className="hidden lg:flex lg:col-span-6 flex-col gap-6 pr-4">
                            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary">
                                <span>Ludon</span>
                                <span aria-hidden="true" className="text-primary/50">·</span>
                                <span>{t("auth.showcaseBadge", { defaultValue: "Gaming Social Network" })}</span>
                            </div>

                            <div className="flex flex-col gap-3">
                                <h2 className="text-3xl xl:text-[36px] font-extrabold tracking-tight text-text leading-[1.15] text-balance">
                                    {t("auth.showcaseHeadline", {
                                        defaultValue: "Your gaming feed, communities, and squad finder in one place.",
                                    })}
                                </h2>
                                <p className="text-sm text-text-muted leading-relaxed max-w-md">
                                    {t("auth.showcaseSubhead", {
                                        defaultValue: "Follow the games you play, discuss builds and patch notes, and team up with players who match your pace.",
                                    })}
                                </p>
                            </div>

                            <ul className="flex flex-col gap-4 pt-1">
                                <li className="flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-surface border border-border/80 dark:border-border/70 shadow-xs dark:shadow-none text-primary flex items-center justify-center shrink-0 mt-0.5">
                                        <ChatsCircle className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-text leading-snug">
                                            {t("auth.showcaseItem1Title", { defaultValue: "Game-first communities" })}
                                        </p>
                                        <p className="text-xs text-text-muted leading-relaxed mt-0.5">
                                            {t("auth.showcaseItem1Desc", { defaultValue: "Dedicated hubs for patch notes, guides, clips, and ranked discussions." })}
                                        </p>
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-surface border border-border/80 dark:border-border/70 shadow-xs dark:shadow-none text-primary flex items-center justify-center shrink-0 mt-0.5">
                                        <UsersThree className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-text leading-snug">
                                            {t("auth.showcaseItem2Title", { defaultValue: "Instant LFG squads" })}
                                        </p>
                                        <p className="text-xs text-text-muted leading-relaxed mt-0.5">
                                            {t("auth.showcaseItem2Desc", { defaultValue: "Find teammates by game, server region, rank, and voice preference." })}
                                        </p>
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-surface border border-border/80 dark:border-border/70 shadow-xs dark:shadow-none text-primary flex items-center justify-center shrink-0 mt-0.5">
                                        <GameController className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-text leading-snug">
                                            {t("auth.showcaseItem3Title", { defaultValue: "Live gaming hub" })}
                                        </p>
                                        <p className="text-xs text-text-muted leading-relaxed mt-0.5">
                                            {t("auth.showcaseItem3Desc", { defaultValue: "Track Steam activity, build your library, and message friends directly." })}
                                        </p>
                                    </div>
                                </li>
                            </ul>
                        </section>

                        <div className="lg:col-span-6 flex justify-center lg:justify-end">
                            <AuthFormCard
                                mode={mode}
                                enableOAuth={ENABLE_OAUTH}
                                isLoading={isLoading}
                                isPasswordMatched={isPasswordMatched}
                                agreeTerms={agreeTerms}
                                sessionExpired={sessionExpired}
                                serverError={serverError}
                                successMessage={successMessage}
                                formData={formData}
                                onSwitchMode={switchMode}
                                onInputChange={handleInputChange}
                                onToggleAgreeTerms={(checked) => {
                                    setAgreeTerms(checked);
                                    if (checked) setServerError(null);
                                }}
                                onOpenLegal={handleOpenLegal}
                                onGoogleLogin={handleGoogleLogin}
                                onSubmit={handleSubmit}
                                t={t}
                            />
                        </div>
                    </div>
                )}
            </main>

            <footer
                className={`relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-center text-xs text-text-faint border-t border-border/40 transition-opacity duration-300 ${
                    isExiting ? "opacity-0" : "opacity-100"
                }`}
            >
                <p>{t("auth.footerRights", { defaultValue: "© 2026 Ludon Gaming Community. All rights reserved." })}</p>
            </footer>

            <LegalModal isOpen={legalModalOpen} onClose={() => setLegalModalOpen(false)} docType={activeLegalDoc} />
        </div>
    );
};
