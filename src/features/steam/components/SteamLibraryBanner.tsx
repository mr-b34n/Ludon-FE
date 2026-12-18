import { X } from "@phosphor-icons/react";
import { Button, Spinner } from "@/shared/components/ui";
import { SteamBrandIcon } from "@/shared/components/ui/BrandIcons";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";

export interface SteamLibraryBannerProps {
    isLinking?: boolean;
    onLinkSteam: () => void;
    onDismiss: () => void;
    t?: TranslateFn;
}

/**
 * Dismissible reminder banner prompting profile owners to link Steam for library sync.
 */
export function SteamLibraryBanner({
    isLinking = false,
    onLinkSteam,
    onDismiss,
    t: propT,
}: SteamLibraryBannerProps) {
    const { t: hookT } = useTranslation();
    const t = propT || hookT;

    return (
        <div className="rounded-2xl bg-surface-inner p-4 sm:p-5 border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                    <SteamBrandIcon className="size-5" />
                </div>

                <div className="min-w-0 space-y-0.5">
                    <h4 className="text-sm font-bold text-text leading-snug">
                        {t("profile.steam.bannerTitle", {
                            defaultValue: "Liên kết Steam để hiển thị thư viện game",
                        })}
                    </h4>
                    <p className="text-xs text-text-muted leading-relaxed">
                        {t("profile.steam.bannerDesc", {
                            defaultValue:
                                "Tải trực tiếp danh sách game sở hữu và giờ chơi từ tài khoản Steam lên hồ sơ Ludon (liên kết cố định một lần).",
                        })}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <Button
                    type="button"
                    size="sm"
                    onClick={onLinkSteam}
                    disabled={isLinking}
                    className="font-bold shadow-xs"
                >
                    {isLinking ? <Spinner size={14} /> : <SteamBrandIcon className="size-4" />}
                    <span>
                        {t("profile.steam.bannerLinkBtn", {
                            defaultValue: "Liên kết Steam",
                        })}
                    </span>
                </Button>

                <button
                    type="button"
                    onClick={onDismiss}
                    aria-label={t("profile.steam.bannerDismissAria", {
                        defaultValue: "Để sau, ẩn thông báo liên kết Steam",
                    })}
                    className="w-8 h-8 rounded-lg bg-surface text-text-muted hover:text-text hover:bg-surface-hover flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                    <X weight="bold" className="size-4" />
                </button>
            </div>
        </div>
    );
}
