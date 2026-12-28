import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
    Palette,
    GameController as Gamepad2,
    Bell,
    Shield,
    ShieldCheck,
    ChatCircleDots,
} from "@phosphor-icons/react";
import { ENABLE_LANGUAGE_SWITCH, useThemeStore } from "@/shared/store/useThemeStore";
import { useGameStore } from "@/features/game";
import { useAuthStore } from "@/features/auth";
import {
    useUserSettingsQuery,
    useUpdateUserSettingsMutation,
    useBlockedUsersQuery,
    useUnblockTargetUserMutation,
    useMySteamStatusQuery,
} from "@/shared/api/useQueries";
import { useSteamCallbackFeedback } from "@/features/steam/hooks/useSteamCallbackFeedback";
import { useSteamLinkAction } from "@/features/steam/hooks/useSteamLinkAction";
import { buildSteamInitRedirectPath } from "@/features/steam/utils/steamLinkHelpers";
import type { UserSettingsTheme } from "@/shared/api/types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { toast } from "@/shared/store/useToastStore";
import type { SettingsTab, BlockedUser, NavTabItem } from "../types";
import { VALID_SETTINGS_TABS } from "../types";
import { useAccountSecurity } from "../hooks/useAccountSecurity";
import { useFeedbackSettings } from "../hooks/useFeedbackSettings";
import { SettingsSidebar } from "./SettingsSidebar";
import { GeneralSettingsTab } from "./tabs/GeneralSettingsTab";
import { QuickAccessSettingsTab } from "./tabs/QuickAccessSettingsTab";
import { PrivacySettingsTab } from "./tabs/PrivacySettingsTab";
import { NotificationsSettingsTab } from "./tabs/NotificationsSettingsTab";
import { AccountSettingsTab } from "./tabs/AccountSettingsTab";
import { FeedbackSettingsTab } from "./tabs/FeedbackSettingsTab";

export function SettingsPage() {
    const navigate = useNavigate();
    const searchParams = useSearch({ strict: false }) as { tab?: string };
    const { t } = useTranslation();
    useDocumentTitle(t("common.settings", { defaultValue: "Cài đặt" }));

    const user = useAuthStore((state) => state.user);
    const authLoading = useAuthStore((state) => state.loading);
    const isLoggedIn = !!user;

    const rawTab = searchParams?.tab as string | undefined;
    let resolvedTab: SettingsTab = "general";
    if (rawTab === "danger") {
        resolvedTab = "account";
    } else if (rawTab === "blocked") {
        resolvedTab = "privacy";
    } else if (rawTab && (VALID_SETTINGS_TABS as readonly string[]).includes(rawTab)) {
        resolvedTab = rawTab as SettingsTab;
    }

    const activeTab: SettingsTab =
        !authLoading && !isLoggedIn && resolvedTab !== "general" && resolvedTab !== "feedback"
            ? "general"
            : resolvedTab;

    useEffect(() => {
        if (!authLoading && !isLoggedIn && rawTab && activeTab !== rawTab) {
            navigate({
                to: "/settings",
                search: { tab: activeTab } as Record<string, unknown>,
                replace: true,
            });
        }
    }, [authLoading, isLoggedIn, rawTab, activeTab, navigate]);

    const handleTabChange = (tab: SettingsTab) => {
        navigate({
            to: "/settings",
            search: { tab } as Record<string, unknown>,
            replace: true,
        });
    };

    const accountSecurity = useAccountSecurity(isLoggedIn && activeTab === "account", t);
    const feedbackSettings = useFeedbackSettings(isLoggedIn, activeTab === "feedback", t);

    useSteamCallbackFeedback({ enabled: isLoggedIn && !authLoading });
    const {
        data: steamStatus,
        isLoading: steamLoading,
        isError: steamError,
        isFetching: steamFetching,
        refetch: refetchSteamStatus,
    } = useMySteamStatusQuery({
        enabled: isLoggedIn && activeTab === "account",
        includeGames: false,
    });
    const { isLinking: isLinkingSteam, startSteamLink } = useSteamLinkAction();

    const handleLinkSteam = () => {
        void startSteamLink(buildSteamInitRedirectPath("/settings", "account"));
    };

    const handleRetrySteam = () => {
        void refetchSteamStatus();
    };

    const theme = useThemeStore((state) => state.theme);
    const themeMode = useThemeStore((state) => state.mode);
    const setThemeMode = useThemeStore((state) => state.setThemeMode);
    const language = useThemeStore((state) => state.language);
    const toggleLanguage = useThemeStore((state) => state.toggleLanguage);

    const { data: userSettings } = useUserSettingsQuery({ enabled: isLoggedIn });
    const updateSettingsMutation = useUpdateUserSettingsMutation();

    const pendingSettingsCountRef = useRef(0);
    const themeReqIdRef = useRef(0);
    const privacyReqIdRef = useRef(0);
    const notifReqIdRef = useRef(0);
    const quickAccessSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const normalizeSlug = (slug: string) => slug.trim().toLowerCase();

    const quickAccessSlugs = useGameStore((state) => state.quickAccessSlugs);
    const setQuickAccessSlugs = useGameStore((state) => state.setQuickAccessSlugs);
    const [tempSelectedSlugs, setTempSelectedSlugs] = useState<string[]>(() =>
        quickAccessSlugs.map(normalizeSlug).filter(Boolean)
    );
    const [saveQuickAccessSuccess, setSaveQuickAccessSuccess] = useState(false);

    const [localPrivacyOverrides, setLocalPrivacyOverrides] = useState<
        Partial<{
            profileVisibility: "public" | "friends" | "private";
            onlineStatus: boolean;
            allowMessages: boolean;
            allowMentions: boolean;
            showSteamProfileLink: boolean;
        }>
    >({});

    const privacy = {
        profileVisibility: (localPrivacyOverrides.profileVisibility ??
            (userSettings?.privacy?.profileVisibility === "community"
                ? "friends"
                : userSettings?.privacy?.profileVisibility || "public")) as "public" | "friends" | "private",
        onlineStatus: localPrivacyOverrides.onlineStatus ?? (userSettings?.privacy?.onlineStatus ?? true),
        allowMessages: localPrivacyOverrides.allowMessages ?? (userSettings?.privacy?.allowMessages ?? true),
        allowMentions: localPrivacyOverrides.allowMentions ?? (userSettings?.privacy?.allowMentions ?? true),
        showSteamProfileLink:
            localPrivacyOverrides.showSteamProfileLink ?? (userSettings?.privacy?.showSteamProfileLink ?? false),
    };

    const [localNotificationOverrides, setLocalNotificationOverrides] = useState<
        Partial<{
            comments: boolean;
            replies: boolean;
            likes: boolean;
            mentions: boolean;
            communityActivity: boolean;
            email: boolean;
            push: boolean;
        }>
    >({});

    const notifications = {
        comments: localNotificationOverrides.comments ?? (userSettings?.notifications?.comment ?? true),
        replies: localNotificationOverrides.replies ?? (userSettings?.notifications?.reply ?? true),
        likes: localNotificationOverrides.likes ?? (userSettings?.notifications?.like ?? true),
        mentions: localNotificationOverrides.mentions ?? (userSettings?.notifications?.mention ?? true),
        communityActivity: localNotificationOverrides.communityActivity ?? (userSettings?.notifications?.community ?? false),
        email: localNotificationOverrides.email ?? (userSettings?.notifications?.email ?? true),
        push: localNotificationOverrides.push ?? (userSettings?.notifications?.push ?? true),
    };

    const normalizedRemoteQuickAccess = React.useMemo(
        () =>
            Array.isArray(userSettings?.quickAccessSlugs)
                ? userSettings.quickAccessSlugs.map(normalizeSlug).filter(Boolean)
                : null,
        [userSettings?.quickAccessSlugs]
    );

    const remoteQuickAccessKey = normalizedRemoteQuickAccess
        ? JSON.stringify(normalizedRemoteQuickAccess)
        : "";
    const [prevRemoteQuickAccessKey, setPrevRemoteQuickAccessKey] = useState("");
    if (remoteQuickAccessKey && remoteQuickAccessKey !== prevRemoteQuickAccessKey) {
        setPrevRemoteQuickAccessKey(remoteQuickAccessKey);
        if (normalizedRemoteQuickAccess) {
            setTempSelectedSlugs(normalizedRemoteQuickAccess);
        }
    }

    const savedQuickAccessSlugs = normalizedRemoteQuickAccess ?? quickAccessSlugs.map(normalizeSlug).filter(Boolean);
    const hasUnsavedQuickAccess = JSON.stringify(tempSelectedSlugs) !== JSON.stringify(savedQuickAccessSlugs);

    useEffect(() => {
        return () => {
            if (quickAccessSuccessTimerRef.current) {
                clearTimeout(quickAccessSuccessTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!userSettings || pendingSettingsCountRef.current > 0) return;
        if (userSettings.theme) {
            useThemeStore.getState().setThemeMode(userSettings.theme === "system" ? "auto" : userSettings.theme);
        }
        if (ENABLE_LANGUAGE_SWITCH && userSettings.language) {
            const currentLang = useThemeStore.getState().language;
            if (currentLang !== userSettings.language) {
                useThemeStore.getState().setLanguage(userSettings.language);
            }
        }
        if (userSettings.quickAccessSlugs && Array.isArray(userSettings.quickAccessSlugs)) {
            const normalized = userSettings.quickAccessSlugs.map(normalizeSlug).filter(Boolean);
            const currentSlugs = useGameStore.getState().quickAccessSlugs;
            if (JSON.stringify(currentSlugs) !== JSON.stringify(normalized)) {
                setQuickAccessSlugs(normalized);
            }
        }
    }, [userSettings, setQuickAccessSlugs]);

    const handleUpdateTheme = (mode: "auto" | "dark" | "light") => {
        if (themeMode === mode) return;
        const prevMode = themeMode;
        setThemeMode(mode);
        if (!isLoggedIn) return;

        pendingSettingsCountRef.current += 1;
        const reqId = ++themeReqIdRef.current;
        updateSettingsMutation.mutate(
            { theme: (mode === "auto" ? "system" : mode) as UserSettingsTheme },
            {
                onError: () => {
                    if (themeReqIdRef.current === reqId) {
                        setThemeMode(prevMode);
                        toast.error(t("settings.saveError", { defaultValue: "Không thể lưu cài đặt. Vui lòng thử lại." }));
                    }
                },
                onSettled: () => {
                    pendingSettingsCountRef.current = Math.max(0, pendingSettingsCountRef.current - 1);
                },
            }
        );
    };

    const handleToggleLanguage = () => {
        if (!ENABLE_LANGUAGE_SWITCH) return;
        const nextLang = language === "vi" ? "en" : "vi";
        toggleLanguage();
        if (!isLoggedIn) return;
        updateSettingsMutation.mutate({ language: nextLang });
    };

    const handleUpdatePrivacy = (newPrivacy: {
        profileVisibility: "public" | "friends" | "private";
        onlineStatus: boolean;
        allowMessages?: boolean;
        allowMentions?: boolean;
        showSteamProfileLink?: boolean;
    }) => {
        if (!isLoggedIn) return;
        const merged = {
            profileVisibility: newPrivacy.profileVisibility,
            onlineStatus: newPrivacy.onlineStatus,
            allowMessages: newPrivacy.allowMessages ?? privacy.allowMessages,
            allowMentions: newPrivacy.allowMentions ?? privacy.allowMentions,
            showSteamProfileLink: newPrivacy.showSteamProfileLink ?? privacy.showSteamProfileLink,
        };
        if (
            merged.profileVisibility === privacy.profileVisibility &&
            merged.onlineStatus === privacy.onlineStatus &&
            merged.allowMessages === privacy.allowMessages &&
            merged.allowMentions === privacy.allowMentions &&
            merged.showSteamProfileLink === privacy.showSteamProfileLink
        ) {
            return;
        }

        const prevOverrides = localPrivacyOverrides;
        setLocalPrivacyOverrides(merged);
        pendingSettingsCountRef.current += 1;
        const reqId = ++privacyReqIdRef.current;

        updateSettingsMutation.mutate(
            {
                privacy: {
                    profileVisibility: merged.profileVisibility === "friends" ? "community" : merged.profileVisibility,
                    onlineStatus: merged.onlineStatus,
                    allowMessages: merged.allowMessages,
                    allowMentions: merged.allowMentions,
                    showSteamProfileLink: merged.showSteamProfileLink,
                },
            },
            {
                onSuccess: () => {
                    if (privacyReqIdRef.current === reqId) {
                        setLocalPrivacyOverrides({});
                    }
                },
                onError: () => {
                    if (privacyReqIdRef.current === reqId) {
                        setLocalPrivacyOverrides(prevOverrides);
                        toast.error(t("settings.saveError", { defaultValue: "Không thể lưu cài đặt. Vui lòng thử lại." }));
                    }
                },
                onSettled: () => {
                    pendingSettingsCountRef.current = Math.max(0, pendingSettingsCountRef.current - 1);
                },
            }
        );
    };

    const handleUpdateNotifications = (newNotifications: {
        comments: boolean;
        replies: boolean;
        likes: boolean;
        mentions: boolean;
        communityActivity: boolean;
        email?: boolean;
        push?: boolean;
    }) => {
        if (!isLoggedIn) return;
        const merged = {
            comments: newNotifications.comments,
            replies: newNotifications.replies,
            likes: newNotifications.likes,
            mentions: newNotifications.mentions,
            communityActivity: newNotifications.communityActivity,
            email: newNotifications.email ?? notifications.email,
            push: newNotifications.push ?? notifications.push,
        };
        if (
            merged.comments === notifications.comments &&
            merged.replies === notifications.replies &&
            merged.likes === notifications.likes &&
            merged.mentions === notifications.mentions &&
            merged.communityActivity === notifications.communityActivity &&
            merged.email === notifications.email &&
            merged.push === notifications.push
        ) {
            return;
        }

        const prevOverrides = localNotificationOverrides;
        setLocalNotificationOverrides(merged);
        pendingSettingsCountRef.current += 1;
        const reqId = ++notifReqIdRef.current;

        updateSettingsMutation.mutate(
            {
                notifications: {
                    comment: merged.comments,
                    reply: merged.replies,
                    like: merged.likes,
                    mention: merged.mentions,
                    community: merged.communityActivity,
                    email: merged.email,
                    push: merged.push,
                },
            },
            {
                onSuccess: () => {
                    if (notifReqIdRef.current === reqId) {
                        setLocalNotificationOverrides({});
                    }
                },
                onError: () => {
                    if (notifReqIdRef.current === reqId) {
                        setLocalNotificationOverrides(prevOverrides);
                        toast.error(t("settings.saveError", { defaultValue: "Không thể lưu cài đặt. Vui lòng thử lại." }));
                    }
                },
                onSettled: () => {
                    pendingSettingsCountRef.current = Math.max(0, pendingSettingsCountRef.current - 1);
                },
            }
        );
    };

    const { data: rawBlockedData } = useBlockedUsersQuery(isLoggedIn);
    const unblockMutation = useUnblockTargetUserMutation();
    const [unblockingUserId, setUnblockingUserId] = useState<string | null>(null);

    const blockedUsers: BlockedUser[] = React.useMemo(() => {
        if (!rawBlockedData || !Array.isArray(rawBlockedData)) return [];
        return rawBlockedData.map((item) => {
            const target = item.blockedUser || item.user;
            return {
                id: target?.id || item.addresseeId || item.id,
                name: target?.displayName || target?.name || target?.username || t("settings.blocked.defaultUserName"),
                username: target?.username || "unknown",
                avatar: target?.avatarUrl || target?.avatar || "",
                blockedAt: item.createdAt || new Date().toISOString(),
                reason: "",
            };
        });
    }, [rawBlockedData, t]);

    const handleUnblockUser = async (userId: string) => {
        if (unblockingUserId) return;
        setUnblockingUserId(userId);
        try {
            await unblockMutation.mutateAsync(userId);
            toast.success(t("settings.blocked.unblockSuccess", { defaultValue: "Đã bỏ chặn người dùng." }));
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : t("settings.blocked.unblockError", { defaultValue: "Không thể bỏ chặn người dùng. Vui lòng thử lại." });
            toast.error(msg);
        } finally {
            setUnblockingUserId(null);
        }
    };

    const handleSaveQuickAccess = () => {
        if (!isLoggedIn || updateSettingsMutation.isPending || !hasUnsavedQuickAccess) return;
        const normalized = Array.from(new Set(tempSelectedSlugs.map(normalizeSlug).filter(Boolean))).slice(0, 4);
        setTempSelectedSlugs(normalized);
        setSaveQuickAccessSuccess(false);
        pendingSettingsCountRef.current += 1;

        updateSettingsMutation.mutate(
            { quickAccessSlugs: normalized },
            {
                onSuccess: () => {
                    setQuickAccessSlugs(normalized);
                    setSaveQuickAccessSuccess(true);
                    if (quickAccessSuccessTimerRef.current) {
                        clearTimeout(quickAccessSuccessTimerRef.current);
                    }
                    quickAccessSuccessTimerRef.current = setTimeout(() => setSaveQuickAccessSuccess(false), 2500);
                },
                onError: () => {
                    toast.error(t("settings.quickAccess.saveError", { defaultValue: "Không thể lưu lối tắt. Vui lòng thử lại." }));
                },
                onSettled: () => {
                    pendingSettingsCountRef.current = Math.max(0, pendingSettingsCountRef.current - 1);
                },
            }
        );
    };

    const moveQuickAccessGame = (slug: string, direction: "up" | "down") => {
        const index = tempSelectedSlugs.indexOf(slug);
        if (index === -1) return;
        if (direction === "up" && index === 0) return;
        if (direction === "down" && index === tempSelectedSlugs.length - 1) return;
        const targetIndex = direction === "up" ? index - 1 : index + 1;
        const newArr = [...tempSelectedSlugs];
        [newArr[index], newArr[targetIndex]] = [newArr[targetIndex], newArr[index]];
        setTempSelectedSlugs(newArr);
    };

    const allNavTabs: NavTabItem[] = [
        {
            id: "general",
            label: ENABLE_LANGUAGE_SWITCH
                ? t("settings.tabs.general", { defaultValue: "Appearance & Language" })
                : t("settings.general.appearance", { defaultValue: "Appearance" }),
            icon: Palette,
            desc: ENABLE_LANGUAGE_SWITCH
                ? t("settings.tabs.generalDesc", { defaultValue: "Theme & Language" })
                : t("settings.general.appearanceShortDesc", { defaultValue: "Theme preferences" }),
        },
        {
            id: "quickAccess",
            label: t("settings.tabs.quickAccess", { defaultValue: "Game yêu thích" }),
            icon: Gamepad2,
            desc: t("settings.tabs.quickAccessDesc", { defaultValue: "Lối tắt menu chính" }),
        },
        {
            id: "account",
            label: t("settings.tabs.account", { defaultValue: "Tài khoản & Bảo mật" }),
            icon: ShieldCheck,
            desc: t("settings.tabs.accountDesc", { defaultValue: "Mật khẩu, Email, Phiên làm việc" }),
        },
        {
            id: "privacy",
            label: t("settings.tabs.privacy", { defaultValue: "Quyền riêng tư" }),
            icon: Shield,
            desc: t("settings.tabs.privacyDesc", { defaultValue: "Hồ sơ, Trạng thái & Danh sách chặn" }),
        },
        {
            id: "notifications",
            label: t("settings.tabs.notifications", { defaultValue: "Thông báo" }),
            icon: Bell,
            desc: t("settings.tabs.notificationsDesc", { defaultValue: "Tương tác & Cộng đồng" }),
        },
        {
            id: "feedback",
            label: t("settings.tabs.feedback", { defaultValue: "Báo lỗi & Đóng góp" }),
            icon: ChatCircleDots,
            desc: t("settings.tabs.feedbackDesc", { defaultValue: "Gửi lỗi hoặc ý tưởng cải tiến" }),
        },
    ];

    const navTabs = isLoggedIn
        ? allNavTabs
        : allNavTabs.filter((tab) => tab.id === "general" || tab.id === "feedback");

    return (
        <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 text-text select-none animate-fade-in">
            <div className="sticky top-0 z-20 bg-bg/95 backdrop-blur-sm -mt-4 sm:-mt-6 pt-4 sm:pt-6 pb-3">
                <h1 className="text-xl sm:text-2xl font-black text-text tracking-tight">
                    {t("settings.headerTitle", { defaultValue: "Cài đặt hệ thống" })}
                </h1>
            </div>

            <div className="flex flex-col lg:flex-row gap-6 items-start w-full min-w-0">
                <SettingsSidebar tabs={navTabs} activeTab={activeTab} onTabChange={handleTabChange} />

                <section className="flex-1 w-full min-w-0 bg-surface rounded-2xl p-5 sm:p-7 shadow-xl min-h-[520px]">
                    {activeTab === "general" && (
                        <GeneralSettingsTab
                            theme={theme}
                            themeMode={themeMode}
                            language={language}
                            onUpdateTheme={handleUpdateTheme}
                            onToggleLanguage={handleToggleLanguage}
                        />
                    )}

                    {activeTab === "quickAccess" && (
                        <QuickAccessSettingsTab
                            tempSelectedSlugs={tempSelectedSlugs}
                            saveQuickAccessSuccess={saveQuickAccessSuccess}
                            isSavingQuickAccess={updateSettingsMutation.isPending}
                            hasUnsavedQuickAccess={hasUnsavedQuickAccess}
                            onSaveQuickAccess={handleSaveQuickAccess}
                            onResetQuickAccess={() => {
                                setTempSelectedSlugs(savedQuickAccessSlugs);
                                setSaveQuickAccessSuccess(false);
                            }}
                            onMoveGame={moveQuickAccessGame}
                            onToggleSelectSlug={(slug) => {
                                const clean = normalizeSlug(slug);
                                if (!clean) return;
                                setSaveQuickAccessSuccess(false);
                                if (tempSelectedSlugs.includes(clean)) {
                                    setTempSelectedSlugs(tempSelectedSlugs.filter((s) => s !== clean));
                                } else if (tempSelectedSlugs.length < 4) {
                                    setTempSelectedSlugs([...tempSelectedSlugs, clean]);
                                }
                            }}
                        />
                    )}

                    {activeTab === "account" && (
                        <AccountSettingsTab
                            isEmailVerified={accountSecurity.isEmailVerified}
                            emailPendingVerify={accountSecurity.emailPendingVerify}
                            verifyCooldownSeconds={accountSecurity.verifyCooldownSeconds}
                            isSendingVerifyEmail={accountSecurity.isSendingVerifyEmail}
                            isCheckingVerify={accountSecurity.isCheckingVerify}
                            displayEmail={accountSecurity.displayEmail}
                            authLoading={authLoading}
                            authUserId={user?.id}
                            emailSuccessMsg={accountSecurity.emailSuccessMsg}
                            emailErrorMsg={accountSecurity.emailErrorMsg}
                            pendingNewEmail={accountSecurity.pendingNewEmail}
                            isChangingEmail={accountSecurity.isChangingEmail}
                            isCancellingEmailChange={accountSecurity.isCancellingEmailChange}
                            newEmail={accountSecurity.newEmail}
                            emailPasswordConfirm={accountSecurity.emailPasswordConfirm}
                            onNewEmailChange={accountSecurity.setNewEmail}
                            onEmailPasswordConfirmChange={accountSecurity.setEmailPasswordConfirm}
                            onConfirmVerification={accountSecurity.handleConfirmVerification}
                            onSendVerificationEmail={accountSecurity.handleSendVerificationEmail}
                            onChangeEmailSubmit={accountSecurity.handleChangeEmailSubmit}
                            onCancelEmailChange={accountSecurity.handleCancelEmailChange}
                            changePwdState={accountSecurity.changePwdState}
                            changePwdLoading={accountSecurity.changePwdLoading}
                            changePwdError={accountSecurity.changePwdError}
                            changePwdSuccess={accountSecurity.changePwdSuccess}
                            onChangePwdStateChange={accountSecurity.setChangePwdState}
                            onChangePasswordSubmit={accountSecurity.handleChangePasswordSubmit}
                            remoteSessions={accountSecurity.remoteSessions}
                            sessionsLoading={accountSecurity.sessionsLoading}
                            sessionsError={accountSecurity.sessionsError}
                            revokingSessionId={accountSecurity.revokingSessionId}
                            isRevokingAll={accountSecurity.isRevokingAll}
                            onRevokeSession={accountSecurity.handleRevokeSession}
                            onRevokeAllOtherSessions={accountSecurity.handleRevokeAllOtherSessions}
                            dangerModal={accountSecurity.dangerModal}
                            dangerAlertMsg={accountSecurity.dangerAlertMsg}
                            dangerLoading={accountSecurity.dangerLoading}
                            onOpenDangerModal={(type) =>
                                accountSecurity.setDangerModal({ open: true, type, confirmText: "" })
                            }
                            onCloseDangerModal={() => {
                                if (accountSecurity.dangerLoading) return;
                                accountSecurity.setDangerModal({ open: false, type: null, confirmText: "" });
                                accountSecurity.setDangerAlertMsg(null);
                            }}
                            onConfirmTextChange={(confirmText) =>
                                accountSecurity.setDangerModal({ ...accountSecurity.dangerModal, confirmText })
                            }
                            onConfirmDangerAction={accountSecurity.handleConfirmDangerAction}
                            steamStatus={steamStatus}
                            steamLoading={steamLoading}
                            steamError={steamError}
                            isLinkingSteam={isLinkingSteam}
                            isRetryingSteam={steamFetching}
                            onLinkSteam={handleLinkSteam}
                            onRetrySteam={handleRetrySteam}
                        />
                    )}

                    {activeTab === "privacy" && (
                        <PrivacySettingsTab
                            privacy={privacy}
                            onUpdatePrivacy={handleUpdatePrivacy}
                            blockedUsers={blockedUsers}
                            unblockingUserId={unblockingUserId}
                            onUnblockUser={handleUnblockUser}
                        />
                    )}

                    {activeTab === "notifications" && (
                        <NotificationsSettingsTab
                            notifications={notifications}
                            isSaving={updateSettingsMutation.isPending}
                            onUpdateNotifications={handleUpdateNotifications}
                        />
                    )}

                    {activeTab === "feedback" && (
                        <FeedbackSettingsTab
                            feedbackType={feedbackSettings.feedbackType}
                            feedbackTitle={feedbackSettings.feedbackTitle}
                            feedbackDescription={feedbackSettings.feedbackDescription}
                            isSubmittingFeedback={feedbackSettings.isSubmittingFeedback}
                            isFeedbackSuccess={feedbackSettings.isFeedbackSuccess}
                            feedbackError={feedbackSettings.feedbackError}
                            myFeedbacks={feedbackSettings.myFeedbacks}
                            isLoadingMyFeedbacks={feedbackSettings.isLoadingMyFeedbacks}
                            onFeedbackTypeChange={feedbackSettings.handleFeedbackTypeChange}
                            onFeedbackTitleChange={feedbackSettings.handleFeedbackTitleChange}
                            onFeedbackDescriptionChange={feedbackSettings.handleFeedbackDescriptionChange}
                            onSubmitFeedback={feedbackSettings.handleSubmitFeedback}
                            onLoadMoreFeedbacks={feedbackSettings.handleLoadMoreFeedbacks}
                            hasMoreFeedbacks={feedbackSettings.hasMoreFeedbacks}
                            feedbackHistoryError={feedbackSettings.feedbackHistoryError}
                        />
                    )}
                </section>
            </div>
        </div>
    );
}
