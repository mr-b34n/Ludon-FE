import {
    ArrowClockwise,
    LockSimple,
    WarningCircle as AlertCircle,
} from "@phosphor-icons/react";
import type { SteamStatusResponseDto } from "@/shared/api/types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { Badge, Button, SectionHeader, Spinner } from "@/shared/components/ui";
import { SteamBrandIcon } from "@/shared/components/ui/BrandIcons";

export interface SteamConnectionCardProps {
    status?: SteamStatusResponseDto;
    isLoading: boolean;
    isError?: boolean;
    isLinking: boolean;
    isRetrying?: boolean;
    onLink: () => void;
    onRetry?: () => void;
}

function isSafeHttpUrl(url?: string | null): url is string {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
}

/**
 * Displays external gaming account connections (starting with Steam) as a list in Account Settings.
 */
export function SteamConnectionCard({
    status,
    isLoading,
    isError = false,
    isLinking,
    isRetrying = false,
    onLink,
    onRetry,
}: SteamConnectionCardProps) {
    const { t } = useTranslation();
    const isLinked = status?.linked === true;

    const renderSteamRow = () => {
        if (isLoading && !status) {
            return (
                <div className="p-3.5 rounded-xl bg-surface flex items-center gap-3 text-xs text-text-muted shadow-xs">
                    <div className="size-10 rounded-xl bg-surface-inner text-text flex items-center justify-center shrink-0">
                        <SteamBrandIcon className="size-5" />
                    </div>
                    <Spinner size={14} />
                    <span>{t("common.loading", { defaultValue: "Đang tải..." })}</span>
                </div>
            );
        }

        if (isError && !status) {
            return (
                <div className="p-3.5 rounded-xl bg-rose-500/10 text-rose-400 text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <AlertCircle className="size-4 shrink-0" />
                        <span>
                            {t("settings.account.steam.statusLoadError", {
                                defaultValue: "Không thể kiểm tra trạng thái liên kết Steam. Vui lòng thử lại.",
                            })}
                        </span>
                    </div>
                    {onRetry && (
                        <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            onClick={onRetry}
                            disabled={isRetrying}
                            className="shrink-0"
                        >
                            {isRetrying ? (
                                <Spinner size={12} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3" />
                            )}
                            <span>{t("settings.account.steam.retryBtn", { defaultValue: "Thử lại" })}</span>
                        </Button>
                    )}
                </div>
            );
        }

        if (!isLinked || !status || !status.linked) {
            return (
                <div className="p-3.5 rounded-xl bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-xs">
                    <div className="flex items-start gap-3 min-w-0">
                        <div className="size-10 rounded-xl bg-surface-inner text-text flex items-center justify-center shrink-0">
                            <SteamBrandIcon className="size-5" />
                        </div>
                        <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-text">Steam</span>
                                <Badge variant="neutral" size="xs">
                                    {t("settings.account.steam.badgeUnlinked", { defaultValue: "Chưa liên kết" })}
                                </Badge>
                            </div>
                            <p className="text-xs text-text-muted leading-relaxed">
                                {t("settings.account.steam.unlinkedDesc", {
                                    defaultValue:
                                        "Kết nối tài khoản Steam qua OpenID 2.0 an toàn (chỉ đọc thư viện công khai, không lưu mật khẩu Steam).",
                                })}
                            </p>
                            <p className="text-[11px] text-amber-300/90 font-medium flex items-center gap-1.5">
                                <LockSimple className="size-3.5 shrink-0" />
                                <span>
                                    {t("settings.account.steam.oneTimeWarning", {
                                        defaultValue:
                                            "Lưu ý: Tài khoản Steam chỉ liên kết 1 lần và không thể tự hủy liên kết sau khi kết nối.",
                                    })}
                                </span>
                            </p>
                        </div>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        onClick={onLink}
                        disabled={isLinking}
                        className="shrink-0 font-bold shadow-xs"
                    >
                        {isLinking ? <Spinner size={14} /> : <SteamBrandIcon className="size-4" />}
                        <span>
                            {isLinking
                                ? t("settings.account.steam.linkingBtn", { defaultValue: "Đang chuyển hướng..." })
                                : t("settings.account.steam.linkBtn", { defaultValue: "Liên kết tài khoản Steam" })}
                        </span>
                    </Button>
                </div>
            );
        }

        const { account } = status;
        const displayName = account.displayName?.trim() || account.steamId;
        const safeProfileUrl = isSafeHttpUrl(account.profileUrl) ? account.profileUrl : null;
        const safeAvatarUrl = isSafeHttpUrl(account.avatarUrl) ? account.avatarUrl : null;

        return (
            <div className="p-3.5 rounded-xl bg-surface flex items-center justify-between gap-3 shadow-xs min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                    {safeAvatarUrl ? (
                        <img
                            src={safeAvatarUrl}
                            alt={displayName}
                            className="size-10 rounded-xl object-cover shrink-0 bg-surface-inner"
                        />
                    ) : (
                        <div className="size-10 rounded-xl bg-surface-inner text-text flex items-center justify-center shrink-0">
                            <SteamBrandIcon className="size-5" />
                        </div>
                    )}

                    <div className="min-w-0">
                        <div className="text-[11px] font-medium text-text-muted">Steam</div>
                        {safeProfileUrl ? (
                            <a
                                href={safeProfileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-bold text-text hover:text-primary transition-colors truncate block"
                            >
                                {displayName}
                            </a>
                        ) : (
                            <span className="text-sm font-bold text-text truncate block">{displayName}</span>
                        )}
                    </div>
                </div>

                <SteamBrandIcon className="size-4 text-text-faint shrink-0" />
            </div>
        );
    };

    return (
        <div className="p-5 sm:p-6 rounded-2xl bg-surface-inner space-y-4 shadow-sm">
            <SectionHeader
                title={t("settings.account.linkedAccounts.title", { defaultValue: "Tài khoản liên kết" })}
                subtitle={t("settings.account.linkedAccounts.subtitle", {
                    defaultValue:
                        "Kết nối các tài khoản nền tảng game bên ngoài để đồng bộ thư viện và hồ sơ Ludon.",
                })}
            />

            <div role="list" className="space-y-2.5">
                <div role="listitem">{renderSteamRow()}</div>
            </div>
        </div>
    );
}
