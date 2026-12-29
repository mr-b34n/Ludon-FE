import { useMemo, useState } from "react";
import { SignOut as LogOut } from "@phosphor-icons/react";
import type { UserSessionDto, UserSessionsResponseDto } from "@/shared/api/types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import {
    Button,
    SectionHeader,
    Spinner,
    ErrorState,
} from "@/shared/components/ui";
import {
    parseSessionDeviceInfo,
    formatSessionDateTime,
    formatSessionDateOnly,
    getCurrentSessionTokenId,
} from "../../../utils/session-utils";
import { SessionDeviceIcon } from "./SessionDeviceIcon";

export interface ActiveSessionsSectionProps {
    authUserId?: string;
    remoteSessions: UserSessionDto[] | UserSessionsResponseDto | { data?: UserSessionDto[] } | undefined;
    sessionsLoading: boolean;
    sessionsError?: boolean;
    revokingSessionId: string | null;
    isRevokingAll: boolean;
    onRevokeSession: (sessionId: string) => void;
    onRevokeAllOtherSessions: () => void;
}

function formatSessionIp(ip?: string | null): string | null {
    if (!ip) return null;
    return ip.replace(/^::ffff:/i, "");
}

export function ActiveSessionsSection({
    authUserId,
    remoteSessions,
    sessionsLoading,
    sessionsError = false,
    revokingSessionId,
    isRevokingAll,
    onRevokeSession,
    onRevokeAllOtherSessions,
}: ActiveSessionsSectionProps) {
    const { t } = useTranslation();
    const [mountTime] = useState(() => Date.now());
    const [confirmingRevokeAll, setConfirmingRevokeAll] = useState(false);
    const [confirmingSessionId, setConfirmingSessionId] = useState<string | null>(null);

    const { currentSession, currentInfo, activeOtherSessions } = useMemo(() => {
        const currentTokenId = getCurrentSessionTokenId();
        const rawSessions: UserSessionDto[] = Array.isArray(remoteSessions)
            ? remoteSessions
            : remoteSessions && typeof remoteSessions === "object"
              ? [
                    ...(Array.isArray((remoteSessions as UserSessionsResponseDto).active)
                        ? (remoteSessions as UserSessionsResponseDto).active!
                        : []),
                    ...(Array.isArray((remoteSessions as UserSessionsResponseDto).history)
                        ? (remoteSessions as UserSessionsResponseDto).history!
                        : []),
                    ...(Array.isArray((remoteSessions as { data?: UserSessionDto[] }).data)
                        ? (remoteSessions as { data?: UserSessionDto[] }).data!
                        : []),
                ]
              : [];

        const currentSessionIdx = rawSessions.findIndex(
            (s) => s.isCurrent || (currentTokenId && s.id === currentTokenId)
        );

        const localCurrentSession: UserSessionDto = {
            id: currentTokenId || "session-current",
            user_id: authUserId || "me",
            userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "Current Browser",
            created_at: new Date().toISOString(),
            isCurrent: true,
        };

        let currSession: UserSessionDto;
        let othSessions: UserSessionDto[];

        if (currentSessionIdx !== -1) {
            currSession = { ...rawSessions[currentSessionIdx], isCurrent: true };
            othSessions = rawSessions.filter((_, idx) => idx !== currentSessionIdx);
        } else {
            currSession = localCurrentSession;
            othSessions = rawSessions;
        }

        const currInfo = parseSessionDeviceInfo(currSession);

        const activeSessions = othSessions.filter((s) => {
            const isRevoked = Boolean(s.revoked_at || s.isRevoked);
            const isExpired = s.expires_at ? new Date(s.expires_at).getTime() <= mountTime : false;
            return !isRevoked && !isExpired;
        });

        return {
            currentSession: currSession,
            currentInfo: currInfo,
            activeOtherSessions: activeSessions,
        };
    }, [remoteSessions, authUserId, mountTime]);

    const hasActiveOtherSessions = activeOtherSessions.length > 0;
    const currentIp = formatSessionIp(currentSession.ip_address || currentSession.ip);
    const currentSignedIn = formatSessionDateTime(currentSession.created_at || currentSession.lastActive);

    return (
        <div className="p-5 sm:p-6 rounded-2xl bg-surface-inner space-y-4 shadow-sm">
            <SectionHeader
                headingAs="h2"
                title={t("settings.account.activeSessions", { defaultValue: "Thiết bị & Phiên làm việc" })}
                className="flex-wrap"
                action={
                    hasActiveOtherSessions ? (
                        confirmingRevokeAll ? (
                            <div className="flex items-center gap-1.5">
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="xs"
                                    disabled={isRevokingAll}
                                    onClick={() => setConfirmingRevokeAll(false)}
                                    className="font-semibold"
                                >
                                    {t("common.cancel", { defaultValue: "Hủy" })}
                                </Button>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="xs"
                                    disabled={isRevokingAll || Boolean(revokingSessionId)}
                                    onClick={() => {
                                        setConfirmingRevokeAll(false);
                                        onRevokeAllOtherSessions();
                                    }}
                                    className="gap-1.5 font-bold"
                                >
                                    {isRevokingAll ? <Spinner size="xs" /> : <LogOut weight="bold" className="size-3" />}
                                    <span>{t("settings.account.confirmLogoutAll", { defaultValue: "Xác nhận đăng xuất tất cả" })}</span>
                                </Button>
                            </div>
                        ) : (
                            <Button
                                type="button"
                                variant="destructive"
                                size="xs"
                                disabled={isRevokingAll || Boolean(revokingSessionId)}
                                onClick={() => setConfirmingRevokeAll(true)}
                                className="gap-1.5 font-bold"
                            >
                                {isRevokingAll ? <Spinner size="xs" /> : <LogOut weight="bold" className="size-3" />}
                                <span>{t("settings.account.logoutOtherDevices", { defaultValue: "Đăng xuất tất cả thiết bị khác" })}</span>
                            </Button>
                        )
                    ) : undefined
                }
            />

            {sessionsLoading ? (
                <div className="p-8 text-center text-xs text-text-muted space-y-2">
                    <Spinner size="md" className="text-primary mx-auto" />
                    <p>{t("common.loading", { defaultValue: "Đang tải thông tin phiên..." })}</p>
                </div>
            ) : sessionsError ? (
                <ErrorState
                    variant="compact"
                    message={t("settings.account.sessionsLoadError", {
                        defaultValue: "Không thể tải danh sách phiên đăng nhập. Vui lòng thử lại sau.",
                    })}
                />
            ) : (
                <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-surface border border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="size-10 rounded-xl bg-surface-inner text-text flex items-center justify-center shrink-0">
                                <SessionDeviceIcon
                                    os={currentInfo.os}
                                    device={currentInfo.device}
                                    deviceType={currentInfo.deviceType}
                                    isMobile={currentInfo.isMobile}
                                    className="size-5"
                                />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-sm font-bold text-text truncate">{currentInfo.name}</span>
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface-inner text-[11px] font-semibold text-text-muted">
                                        {t("settings.account.currentBadge", { defaultValue: "Thiết bị này" })}
                                    </span>
                                </div>
                                {(currentIp || currentSignedIn) && (
                                    <div className="text-xs text-text-muted flex items-center gap-x-2 gap-y-0.5 flex-wrap tabular-nums">
                                        {currentIp && (
                                            <span>
                                                {t("settings.account.ipLabel")} {currentIp}
                                            </span>
                                        )}
                                        {currentIp && currentSignedIn && <span aria-hidden="true">·</span>}
                                        {currentSignedIn && (
                                            <span>
                                                {t("settings.account.signedInAt", { defaultValue: "Đăng nhập lúc" })} {currentSignedIn}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 shrink-0 self-end sm:self-center">
                            <span className="size-1.5 rounded-full bg-emerald-400" />
                            <span>{t("settings.account.runningSession", { defaultValue: "Đang hoạt động" })}</span>
                        </div>
                    </div>

                    {hasActiveOtherSessions && (
                        <div className="space-y-2 pt-1">
                            <SectionHeader
                                title={`${t("settings.account.otherSessionsTitle", { defaultValue: "Các phiên đăng nhập khác" })} (${activeOtherSessions.length})`}
                            />

                            <div className="space-y-2">
                                {activeOtherSessions.map((session) => {
                                    const info = parseSessionDeviceInfo(session);
                                    const isRevoking = revokingSessionId === session.id;
                                    const ip = formatSessionIp(session.ip_address || session.ip);
                                    const lastActiveDate = session.lastActive
                                        ? formatSessionDateOnly(session.lastActive)
                                        : session.created_at
                                          ? formatSessionDateOnly(session.created_at)
                                          : null;

                                    return (
                                        <div
                                            key={session.id}
                                            className="p-3.5 rounded-xl bg-surface hover:bg-surface-hover flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors shadow-xs"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="size-8 rounded-lg bg-surface-inner text-text-muted flex items-center justify-center shrink-0">
                                                    <SessionDeviceIcon
                                                        os={info.os}
                                                        device={info.device}
                                                        deviceType={info.deviceType}
                                                        isMobile={info.isMobile}
                                                        className="size-4"
                                                    />
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-bold text-text truncate">{info.name}</div>
                                                    <div className="text-[11px] text-text-muted flex items-center gap-1.5 flex-wrap">
                                                        {ip && <span>{t("settings.account.ipLabel")}: {ip}</span>}
                                                        {ip && lastActiveDate && <span>·</span>}
                                                        {lastActiveDate && (
                                                            <span>
                                                                {session.lastActive
                                                                    ? `${t("settings.account.lastActiveAt", { defaultValue: "Hoạt động gần nhất" })} ${lastActiveDate}`
                                                                    : `${t("settings.account.signedInAt", { defaultValue: "Đăng nhập lúc" })} ${lastActiveDate}`}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 self-end sm:self-center">
                                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                                                    <span className="size-1.5 rounded-full bg-emerald-400" />
                                                    <span>{t("settings.account.active", { defaultValue: "Hoạt động" })}</span>
                                                </span>

                                                {confirmingSessionId === session.id ? (
                                                    <div className="flex items-center gap-1.5">
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="xs"
                                                            disabled={isRevoking}
                                                            onClick={() => setConfirmingSessionId(null)}
                                                            className="font-semibold"
                                                        >
                                                            {t("common.cancel", { defaultValue: "Hủy" })}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            size="xs"
                                                            disabled={isRevoking || Boolean(revokingSessionId) || isRevokingAll}
                                                            onClick={() => {
                                                                setConfirmingSessionId(null);
                                                                onRevokeSession(session.id);
                                                            }}
                                                            className="font-bold"
                                                        >
                                                            {isRevoking && <Spinner size="xs" />}
                                                            <span>{t("common.confirm", { defaultValue: "Xác nhận" })}</span>
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        variant="destructive"
                                                        size="xs"
                                                        disabled={isRevoking || Boolean(revokingSessionId) || isRevokingAll}
                                                        onClick={() => setConfirmingSessionId(session.id)}
                                                        className="font-bold"
                                                    >
                                                        {isRevoking && <Spinner size="xs" />}
                                                        <span>{t("settings.account.logoutThisDevice", { defaultValue: "Đăng xuất thiết bị này" })}</span>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
