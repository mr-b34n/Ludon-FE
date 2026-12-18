import React from "react";
import type { SteamStatusResponseDto, UserSessionDto, UserSessionsResponseDto } from "@/shared/api/types";
import { SteamConnectionCard } from "@/features/steam/components/SteamConnectionCard";
import { EmailManagementCard } from "./account/EmailManagementCard";
import { PasswordManagementCard } from "./account/PasswordManagementCard";
import { ActiveSessionsSection } from "./account/ActiveSessionsSection";
import { DangerZoneSection, type DangerModalState } from "./account/DangerZoneSection";

interface AccountSettingsTabProps {
    isEmailVerified: boolean;
    emailPendingVerify: boolean;
    verifyCooldownSeconds: number;
    isSendingVerifyEmail: boolean;
    isCheckingVerify: boolean;
    displayEmail: string;
    authLoading: boolean;
    authUserId?: string;
    emailSuccessMsg: string | null;
    emailErrorMsg: string | null;
    pendingNewEmail?: string | null;
    isChangingEmail?: boolean;
    isCancellingEmailChange?: boolean;
    newEmail: string;
    emailPasswordConfirm: string;
    onNewEmailChange: (val: string) => void;
    onEmailPasswordConfirmChange: (val: string) => void;
    onConfirmVerification: () => void;
    onSendVerificationEmail: () => void;
    onChangeEmailSubmit: (e: React.FormEvent) => void;
    onCancelEmailChange?: () => void;
    changePwdState: { currentPassword: string; newPassword: string; confirmPassword: string };
    changePwdLoading: boolean;
    changePwdError: string | null;
    changePwdSuccess: string | null;
    onChangePwdStateChange: (state: { currentPassword: string; newPassword: string; confirmPassword: string }) => void;
    onChangePasswordSubmit: (e: React.FormEvent) => void;
    remoteSessions: UserSessionDto[] | UserSessionsResponseDto | { data?: UserSessionDto[] } | undefined;
    sessionsLoading: boolean;
    sessionsError?: boolean;
    revokingSessionId: string | null;
    isRevokingAll: boolean;
    onRevokeSession: (sessionId: string) => void;
    onRevokeAllOtherSessions: () => void;
    dangerModal: DangerModalState;
    dangerAlertMsg: string | null;
    dangerLoading: boolean;
    onOpenDangerModal: (type: "deactivate" | "delete") => void;
    onCloseDangerModal: () => void;
    onConfirmTextChange: (text: string) => void;
    onConfirmDangerAction: () => void;
    steamStatus?: SteamStatusResponseDto;
    steamLoading?: boolean;
    steamError?: boolean;
    isLinkingSteam?: boolean;
    isRetryingSteam?: boolean;
    onLinkSteam?: () => void;
    onRetrySteam?: () => void;
}

export function AccountSettingsTab({
    isEmailVerified,
    emailPendingVerify,
    verifyCooldownSeconds,
    isSendingVerifyEmail,
    isCheckingVerify,
    displayEmail,
    authLoading,
    authUserId,
    emailSuccessMsg,
    emailErrorMsg,
    pendingNewEmail,
    isChangingEmail = false,
    isCancellingEmailChange = false,
    newEmail,
    emailPasswordConfirm,
    onNewEmailChange,
    onEmailPasswordConfirmChange,
    onConfirmVerification,
    onSendVerificationEmail,
    onChangeEmailSubmit,
    onCancelEmailChange,
    changePwdState,
    changePwdLoading,
    changePwdError,
    changePwdSuccess,
    onChangePwdStateChange,
    onChangePasswordSubmit,
    remoteSessions,
    sessionsLoading,
    sessionsError = false,
    revokingSessionId,
    isRevokingAll,
    onRevokeSession,
    onRevokeAllOtherSessions,
    dangerModal,
    dangerAlertMsg,
    dangerLoading,
    onOpenDangerModal,
    onCloseDangerModal,
    onConfirmTextChange,
    onConfirmDangerAction,
    steamStatus,
    steamLoading = false,
    steamError = false,
    isLinkingSteam = false,
    isRetryingSteam = false,
    onLinkSteam = () => {},
    onRetrySteam,
}: AccountSettingsTabProps) {
    return (
        <div className="space-y-8 animate-tab-enter">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <EmailManagementCard
                    isEmailVerified={isEmailVerified}
                    emailPendingVerify={emailPendingVerify}
                    verifyCooldownSeconds={verifyCooldownSeconds}
                    isSendingVerifyEmail={isSendingVerifyEmail}
                    isCheckingVerify={isCheckingVerify}
                    displayEmail={displayEmail}
                    authLoading={authLoading}
                    emailSuccessMsg={emailSuccessMsg}
                    emailErrorMsg={emailErrorMsg}
                    pendingNewEmail={pendingNewEmail}
                    isChangingEmail={isChangingEmail}
                    isCancellingEmailChange={isCancellingEmailChange}
                    newEmail={newEmail}
                    emailPasswordConfirm={emailPasswordConfirm}
                    onNewEmailChange={onNewEmailChange}
                    onEmailPasswordConfirmChange={onEmailPasswordConfirmChange}
                    onConfirmVerification={onConfirmVerification}
                    onSendVerificationEmail={onSendVerificationEmail}
                    onChangeEmailSubmit={onChangeEmailSubmit}
                    onCancelEmailChange={onCancelEmailChange}
                />

                <PasswordManagementCard
                    isEmailVerified={isEmailVerified}
                    changePwdState={changePwdState}
                    changePwdLoading={changePwdLoading}
                    changePwdError={changePwdError}
                    changePwdSuccess={changePwdSuccess}
                    onChangePwdStateChange={onChangePwdStateChange}
                    onChangePasswordSubmit={onChangePasswordSubmit}
                />
            </div>

            <SteamConnectionCard
                status={steamStatus}
                isLoading={steamLoading}
                isError={steamError}
                isLinking={isLinkingSteam}
                isRetrying={isRetryingSteam}
                onLink={onLinkSteam}
                onRetry={onRetrySteam}
            />

            <ActiveSessionsSection
                authUserId={authUserId}
                remoteSessions={remoteSessions}
                sessionsLoading={sessionsLoading}
                sessionsError={sessionsError}
                revokingSessionId={revokingSessionId}
                isRevokingAll={isRevokingAll}
                onRevokeSession={onRevokeSession}
                onRevokeAllOtherSessions={onRevokeAllOtherSessions}
            />

            <DangerZoneSection
                dangerModal={dangerModal}
                dangerAlertMsg={dangerAlertMsg}
                dangerLoading={dangerLoading}
                onOpenDangerModal={onOpenDangerModal}
                onCloseDangerModal={onCloseDangerModal}
                onConfirmTextChange={onConfirmTextChange}
                onConfirmDangerAction={onConfirmDangerAction}
            />
        </div>
    );
}
