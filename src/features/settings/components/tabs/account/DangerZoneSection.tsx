import { Warning as AlertTriangle, UserMinus, Trash as Trash2, ShieldWarning as ShieldAlert } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { Button, ConfirmDialog, SectionHeader } from "@/shared/components/ui";
import { isDangerConfirmationValid, getExpectedConfirmationPhrase } from "../../../utils/danger-modal-utils";

export interface DangerModalState {
    open: boolean;
    type: "deactivate" | "delete" | null;
    confirmText: string;
}

interface DangerZoneSectionProps {
    dangerModal: DangerModalState;
    dangerAlertMsg: string | null;
    dangerLoading?: boolean;
    onOpenDangerModal: (type: "deactivate" | "delete") => void;
    onCloseDangerModal: () => void;
    onConfirmTextChange: (text: string) => void;
    onConfirmDangerAction: () => void;
}

export function DangerZoneSection({
    dangerModal,
    dangerAlertMsg,
    dangerLoading = false,
    onOpenDangerModal,
    onCloseDangerModal,
    onConfirmTextChange,
    onConfirmDangerAction,
}: DangerZoneSectionProps) {
    const { t, language } = useTranslation();
    const isDeactivate = dangerModal.type === "deactivate";
    const requiredPhrase = getExpectedConfirmationPhrase(dangerModal.type, language);
    const isPhraseValid = isDangerConfirmationValid(dangerModal.type, dangerModal.confirmText);

    return (
        <>
            <div className="p-5 sm:p-6 rounded-2xl bg-surface-inner space-y-4 shadow-sm">
                <SectionHeader
                    tone="danger"
                    icon={<AlertTriangle className="size-4 text-rose-500" />}
                    title={t("settings.danger.title", { defaultValue: "Vùng nguy hiểm" })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-surface flex flex-col justify-between space-y-3 shadow-xs">
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                                <UserMinus className="size-4" />
                                <span>{t("settings.danger.deactivateTitle", { defaultValue: "Tạm ngưng tài khoản" })}</span>
                            </div>
                            <p className="text-[11px] text-text-muted leading-relaxed">
                                {t("settings.danger.deactivateDesc", {
                                    defaultValue: "Ẩn toàn bộ hồ sơ và hoạt động của bạn. Kích hoạt lại bất kỳ lúc nào bằng cách đăng nhập lại.",
                                })}
                            </p>
                        </div>

                        <Button
                            size="sm"
                            onClick={() => onOpenDangerModal("deactivate")}
                            className="w-full bg-amber-500/15 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-bold transition-colors"
                        >
                            {t("settings.danger.deactivateBtn", { defaultValue: "Tạm ngưng tài khoản" })}
                        </Button>
                    </div>

                    <div className="p-4 rounded-xl bg-surface flex flex-col justify-between space-y-3 shadow-xs">
                        <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                                <Trash2 className="size-4" />
                                <span>{t("settings.danger.deleteTitle", { defaultValue: "Xóa tài khoản vĩnh viễn" })}</span>
                            </div>
                            <p className="text-[11px] text-text-muted leading-relaxed">
                                {t("settings.danger.deleteDesc", {
                                    defaultValue: "Xóa toàn bộ hồ sơ, dữ liệu cá nhân vĩnh viễn. Hành động này không thể hoàn tác.",
                                })}
                            </p>
                        </div>

                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => onOpenDangerModal("delete")}
                            className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-md shadow-rose-600/30"
                        >
                            {t("settings.danger.deleteBtn", { defaultValue: "Xóa vĩnh viễn tài khoản" })}
                        </Button>
                    </div>
                </div>
            </div>

            <ConfirmDialog
                isOpen={dangerModal.open}
                onClose={onCloseDangerModal}
                onConfirm={onConfirmDangerAction}
                variant="danger"
                title={
                    isDeactivate
                        ? t("settings.danger.deactivateModalTitle", { defaultValue: "Xác nhận Tạm ngưng tài khoản" })
                        : t("settings.danger.deleteModalTitle", { defaultValue: "Xác nhận Xóa tài khoản vĩnh viễn" })
                }
                subtitle={
                    isDeactivate
                        ? t("settings.account.dangerDeactivateSub", { defaultValue: "Hành động tạm ngưng hoạt động của tài khoản" })
                        : t("settings.account.dangerDeleteSub", { defaultValue: "CẢNH BÁO: Hành động này KHÔNG THỂ KHÔI PHỤC" })
                }
                warning={
                    <div className="flex items-start gap-2.5">
                        <ShieldAlert className="size-4 text-rose-400 shrink-0 mt-0.5" />
                        <span>
                            {isDeactivate
                                ? t("settings.account.dangerDeactivateWarning", {
                                      defaultValue:
                                          "Sau khi tạm ngưng, tài khoản của bạn sẽ bị ẩn khỏi mọi tìm kiếm và trang công khai cho tới khi bạn đăng nhập lại.",
                                  })
                                : t("settings.account.dangerDeleteWarning", {
                                      defaultValue:
                                          "Toàn bộ dữ liệu của bạn sẽ bị xóa vĩnh viễn khỏi máy chủ. Bạn sẽ mất toàn bộ tiến trình game, bạn bè và bài viết.",
                                  })}
                        </span>
                    </div>
                }
                cancelLabel={t("common.cancel", { defaultValue: "Hủy bỏ" })}
                confirmLabel={
                    isDeactivate
                        ? t("settings.danger.deactivateBtn", { defaultValue: "Tạm ngưng tài khoản" })
                        : t("settings.danger.deleteBtn", { defaultValue: "Xóa vĩnh viễn" })
                }
                isLoading={dangerLoading}
                confirmDisabled={!isPhraseValid}
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (isPhraseValid && !dangerLoading) {
                            onConfirmDangerAction();
                        }
                    }}
                    className="space-y-3"
                >
                    {dangerAlertMsg && (
                        <div className="p-3 rounded-lg bg-rose-500/15 text-rose-400 text-xs font-bold">
                            {dangerAlertMsg}
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-xs font-bold text-text block">
                            {isDeactivate
                                ? t("settings.danger.deactivatePrompt", {
                                      defaultValue: 'Vui lòng gõ "TAM NGUNG" vào ô bên dưới để xác nhận:',
                                  })
                                : t("settings.danger.deletePrompt", {
                                      defaultValue: 'Vui lòng gõ "XOA TAI KHOAN" vào ô bên dưới để xác nhận:',
                                  })}
                        </label>
                        <input
                            type="text"
                            disabled={dangerLoading}
                            value={dangerModal.confirmText}
                            onChange={(e) => onConfirmTextChange(e.target.value)}
                            placeholder={requiredPhrase}
                            className="w-full bg-surface-inner rounded-xl p-3 text-xs font-mono font-bold tracking-widest text-center text-text uppercase focus:outline-none focus:ring-1 focus:ring-rose-500 shadow-xs disabled:opacity-50"
                        />
                        {dangerModal.confirmText.trim().length > 0 && !isPhraseValid && (
                            <p className="text-[11px] text-rose-400 text-center">
                                {isDeactivate
                                    ? t("settings.danger.deactivateMatchError", {
                                          defaultValue: 'Vui lòng gõ chính xác cụm từ "TAM NGUNG" hoặc "DEACTIVATE"!',
                                      })
                                    : t("settings.danger.deleteMatchError", {
                                          defaultValue: 'Vui lòng gõ chính xác cụm từ "XOA TAI KHOAN" hoặc "DELETE ACCOUNT"!',
                                      })}
                            </p>
                        )}
                    </div>
                </form>
            </ConfirmDialog>
        </>
    );
}
