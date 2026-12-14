import React from "react";
import {
    CheckCircle as CheckCircle2,
    WarningCircle as AlertCircle,
    Key as KeyRound,
} from "@phosphor-icons/react";
import { PasswordRequirements } from "@/features/auth";
import { useTranslation } from "@/shared/hooks/useTranslate";
import {
    Button,
    PasswordInput,
    SectionHeader,
    Spinner,
} from "@/shared/components/ui";

export interface PasswordManagementCardProps {
    isEmailVerified: boolean;
    changePwdState: { currentPassword: string; newPassword: string; confirmPassword: string };
    changePwdLoading: boolean;
    changePwdError: string | null;
    changePwdSuccess: string | null;
    onChangePwdStateChange: (state: { currentPassword: string; newPassword: string; confirmPassword: string }) => void;
    onChangePasswordSubmit: (e: React.FormEvent) => void;
}

export function PasswordManagementCard({
    isEmailVerified,
    changePwdState,
    changePwdLoading,
    changePwdError,
    changePwdSuccess,
    onChangePwdStateChange,
    onChangePasswordSubmit,
}: PasswordManagementCardProps) {
    const { t } = useTranslation();

    const canSubmit =
        isEmailVerified &&
        !changePwdLoading &&
        Boolean(changePwdState.currentPassword.trim()) &&
        Boolean(changePwdState.newPassword) &&
        Boolean(changePwdState.confirmPassword);

    const resetKey = changePwdSuccess ? "reset" : "active";

    return (
        <div className="p-5 sm:p-6 rounded-2xl bg-surface-inner flex flex-col justify-between space-y-4 shadow-sm">
            <form onSubmit={onChangePasswordSubmit} autoComplete="off" className="space-y-3.5 flex flex-col h-full justify-between">
                <div className="space-y-3">
                    <SectionHeader
                        icon={<KeyRound className="size-4 text-primary" />}
                        title={t("settings.account.changePasswordTitle", { defaultValue: "Đổi mật khẩu" })}
                    />

                    {!isEmailVerified && (
                        <div className="p-3 rounded-xl bg-amber-500/[0.08] text-amber-300 text-[11px] font-medium flex items-center gap-2">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>
                                {t("settings.account.verifyRequiredForPwd", {
                                    defaultValue: "Vui lòng xác minh địa chỉ email trước khi đổi mật khẩu!",
                                })}
                            </span>
                        </div>
                    )}

                    {changePwdError && (
                        <div className="p-3 rounded-xl bg-rose-500/10 text-rose-400 text-xs font-bold flex items-center gap-2">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{changePwdError}</span>
                        </div>
                    )}

                    {changePwdSuccess && (
                        <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 text-xs font-bold flex items-center gap-2">
                            <CheckCircle2 className="size-4 shrink-0" />
                            <span>{changePwdSuccess}</span>
                        </div>
                    )}

                    <div className="space-y-2.5">
                        <div>
                            <label className="text-[11px] font-semibold text-text-muted block mb-1">
                                {t("settings.account.currentPasswordLabel", { defaultValue: "Mật khẩu hiện tại" })}
                            </label>
                            <PasswordInput
                                key={`current-${resetKey}`}
                                name="current-password-verify"
                                required
                                disabled={!isEmailVerified || changePwdLoading}
                                autoComplete="new-password"
                                value={changePwdState.currentPassword}
                                onChange={(e) =>
                                    onChangePwdStateChange({ ...changePwdState, currentPassword: e.target.value })
                                }
                                placeholder={t("settings.account.currentPasswordPlaceholder", { defaultValue: "Nhập mật khẩu hiện tại..." })}
                                className="bg-surface border-0 py-2 text-xs shadow-xs focus:ring-1 focus:ring-primary"
                            />
                        </div>

                        <div>
                            <label className="text-[11px] font-semibold text-text-muted block mb-1">
                                {t("settings.account.newPasswordLabel", { defaultValue: "Mật khẩu mới" })}
                            </label>
                            <PasswordInput
                                key={`new-${resetKey}`}
                                name="new-password"
                                required
                                disabled={!isEmailVerified || changePwdLoading}
                                autoComplete="new-password"
                                value={changePwdState.newPassword}
                                onChange={(e) =>
                                    onChangePwdStateChange({ ...changePwdState, newPassword: e.target.value })
                                }
                                placeholder={t("settings.account.newPasswordPlaceholder", { defaultValue: "Mật khẩu mới..." })}
                                className="bg-surface border-0 py-2 text-xs shadow-xs focus:ring-1 focus:ring-primary"
                            />
                            <PasswordRequirements password={changePwdState.newPassword} className="mt-2" />
                        </div>

                        <div>
                            <label className="text-[11px] font-semibold text-text-muted block mb-1">
                                {t("settings.account.confirmNewPasswordLabel", { defaultValue: "Xác nhận mật khẩu mới" })}
                            </label>
                            <PasswordInput
                                key={`confirm-${resetKey}`}
                                name="confirm-new-password"
                                required
                                disabled={!isEmailVerified || changePwdLoading}
                                autoComplete="new-password"
                                value={changePwdState.confirmPassword}
                                onChange={(e) =>
                                    onChangePwdStateChange({ ...changePwdState, confirmPassword: e.target.value })
                                }
                                placeholder={t("settings.account.confirmPasswordPlaceholder", { defaultValue: "Xác nhận lại mật khẩu mới..." })}
                                className="bg-surface border-0 py-2 text-xs shadow-xs focus:ring-1 focus:ring-primary"
                            />
                        </div>
                    </div>
                </div>

                <Button
                    type="submit"
                    size="sm"
                    disabled={!canSubmit}
                    className="w-full mt-3 bg-primary hover:bg-primary-hover text-white font-bold shadow-md shadow-primary/20"
                >
                    {changePwdLoading ? (
                        <>
                            <Spinner size={14} />
                            <span>{t("settings.account.pwdProcessing", { defaultValue: "Đang xử lý..." })}</span>
                        </>
                    ) : (
                        <span>{t("settings.account.updatePasswordBtn", { defaultValue: "Cập nhật Mật khẩu" })}</span>
                    )}
                </Button>
            </form>
        </div>
    );
}
