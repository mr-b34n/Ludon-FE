import React, { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
    Flag,
    Bug,
    Users,
    Buildings,
    Megaphone,
    ClipboardText,
    CheckCircle,
    WarningCircle,
    PauseCircle,
    PlayCircle,
    Archive,
    PaperPlaneRight,
    Medal,
    Pulse,
    CaretLeft,
    CaretRight,
} from "@phosphor-icons/react";
import { AdminShell, type AdminNavGroup } from "./AdminShell";
import { AdminOverviewPanel } from "./AdminOverviewPanel";
import { AdminCredibilityPanel } from "./AdminCredibilityPanel";
import { AdminAuditLogPanel } from "./AdminAuditLogPanel";
import {
    ADMIN_TABLE_CLASS,
    ADMIN_TD_CLASS,
    ADMIN_TH_CLASS,
    ADMIN_THEAD_CLASS,
    ADMIN_TR_CLASS,
    AdminStatusDot,
    AdminTableFrame,
} from "./AdminTablePrimitives";
import {
    extractReportTotal,
    type AdminQueueCounts,
} from "../api/adminMetrics.api";
import {
    formatViolationSeverityOptionLabel,
    getAllowedViolationSeverityOptions,
    resolveViolationSeverityPayload,
} from "./adminModerationConstants";
import {
    reportsApi,
    feedbackApi,
    usersApi,
    communitiesApi,
    notificationsApi,
    credibilityApi,
    extractReportList,
    extractCommunityList,
} from "@/shared/api";
import type {
    ReportDto,
    FeedbackDto,
    FeedbackStatus,
    CommunityDto,
    ViolationSeverity,
} from "@/shared/api/types";
import { useAuthStore } from "@/features/auth";
import { LudonLogoIcon } from "@/shared/components/logo/LudonLogo";
import {
    getAdminTabRoutePath,
    getMainAppUrl,
    isAdminSubdomain,
} from "@/shared/config/adminHost";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import {
    TabBar,
    Spinner,
    EmptyState,
    ErrorState,
    SearchInput,
    Badge,
} from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import { cn } from "@/shared/utils/cn";

type AdminTab =
    | "overview"
    | "audit"
    | "reports"
    | "credibility"
    | "feedback"
    | "users"
    | "communities"
    | "announcements";

interface AdminUserRow {
    id: string;
    email: string;
    role: string;
    emailVerifiedAt?: string | null;
    createdAt?: string;
}

interface AdminUsersPaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

const USERS_PAGE_SIZE = 25;

export function AdminDashboardPage() {
    const { t, language } = useTranslation();
    useDocumentTitle(t("admin.pageTitle"));
    const navigate = useNavigate();
    const searchParams = useSearch({ strict: false }) as { tab?: string };
    const user = useAuthStore((s) => s.user);
    const authLoading = useAuthStore((s) => s.loading);

    const normalizedRole = user?.role?.toLowerCase();
    const isAdmin = normalizedRole === "admin";
    const isModerator = normalizedRole === "moderator";
    const canAccessStaffModeration = isAdmin || isModerator;
    const allowedSeverityOptions = getAllowedViolationSeverityOptions(user?.role);

    const requestedTab: AdminTab =
        searchParams?.tab === "audit" ||
        searchParams?.tab === "reports" ||
        searchParams?.tab === "credibility" ||
        searchParams?.tab === "feedback" ||
        searchParams?.tab === "users" ||
        searchParams?.tab === "communities" ||
        searchParams?.tab === "announcements" ||
        searchParams?.tab === "overview"
            ? searchParams.tab
            : "overview";
    const initialTab: AdminTab = isAdmin ? requestedTab : "credibility";

    const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
    const [prevInitialTab, setPrevInitialTab] = useState<AdminTab>(initialTab);
    if (initialTab !== prevInitialTab) {
        setPrevInitialTab(initialTab);
        setActiveTab(initialTab);
    }
    const effectiveTab: AdminTab = isAdmin ? activeTab : "credibility";
    const [globalMsg, setGlobalMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

    // 1. Reports
    const [reports, setReports] = useState<ReportDto[]>([]);
    const [loadingReports, setLoadingReports] = useState(false);
    const [reportFilter, setReportFilter] = useState<string>("pending");
    const [resolvingId, setResolvingId] = useState<string | null>(null);
    const [reviewingReport, setReviewingReport] = useState<ReportDto | null>(null);
    const [reportActionChoice, setReportActionChoice] = useState<"warning" | "content_removed">("warning");
    const [reportSeverityChoice, setReportSeverityChoice] = useState<ViolationSeverity | "">("");

    // 2. Feedback
    const [feedbacks, setFeedbacks] = useState<FeedbackDto[]>([]);
    const [loadingFeedback, setLoadingFeedback] = useState(false);
    const [feedbackStatusFilter, setFeedbackStatusFilter] = useState<"" | FeedbackStatus>("");
    const [updatingFbId, setUpdatingFbId] = useState<string | null>(null);
    const [reviewingFeedback, setReviewingFeedback] = useState<FeedbackDto | null>(null);
    const [feedbackStatusChoice, setFeedbackStatusChoice] = useState<FeedbackStatus>("open");
    const [feedbackNoteDraft, setFeedbackNoteDraft] = useState("");

    // 3. Users
    const [users, setUsers] = useState<AdminUserRow[]>([]);
    const [userMeta, setUserMeta] = useState<AdminUsersPaginationMeta | null>(null);
    const [userPage, setUserPage] = useState(1);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [userSearch, setUserSearch] = useState("");
    const debouncedUserSearch = useDebounce(userSearch, 250);
    const [userRoleFilter, setUserRoleFilter] = useState<"all" | "admin" | "moderator" | "user">("all");

    // 4. Communities
    const [communities, setCommunities] = useState<CommunityDto[]>([]);
    const [loadingComms, setLoadingComms] = useState(false);
    const [commSearch, setCommSearch] = useState("");
    const [commStatusFilter, setCommStatusFilter] = useState<"all" | "active" | "suspended" | "archived">("all");
    const [commActionId, setCommActionId] = useState<string | null>(null);
    const [pendingCommConfirm, setPendingCommConfirm] = useState<{
        id: string;
        name: string;
        action: "suspend" | "archive";
    } | null>(null);

    // Sidebar live queue counts
    const [queueCounts, setQueueCounts] = useState<AdminQueueCounts>({
        pendingReports: null,
        openBrigade: null,
        openFeedback: null,
    });
    const hasLoadedQueuesRef = useRef(false);

    // 5. System Announcement
    const [annTitle, setAnnTitle] = useState("");
    const [annContent, setAnnContent] = useState("");
    const [annLink, setAnnLink] = useState("");
    const [sendingAnn, setSendingAnn] = useState(false);

    const loadReports = useCallback(async () => {
        setLoadingReports(true);
        try {
            const raw = await reportsApi.getAll(
                reportFilter !== "all" ? { status: reportFilter, limit: 50 } : { limit: 50 }
            );
            setReports(extractReportList(raw));
        } catch (err: unknown) {
            setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.loadReports") });
        } finally {
            setLoadingReports(false);
        }
    }, [reportFilter, t]);

    const loadFeedbacks = useCallback(async () => {
        setLoadingFeedback(true);
        try {
            const res = await feedbackApi.getAll({
                page: 1,
                limit: 50,
                status: feedbackStatusFilter || undefined,
            });
            setFeedbacks(Array.isArray(res?.data) ? res.data : []);
        } catch (err: unknown) {
            setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.loadFeedback") });
        } finally {
            setLoadingFeedback(false);
        }
    }, [feedbackStatusFilter, t]);

    const loadUsers = useCallback(
        async (params: {
            page: number;
            limit: number;
            role: "all" | "admin" | "moderator" | "user";
            search: string;
        }) => {
            setLoadingUsers(true);
            try {
                const trimmedSearch = params.search.trim();
                const raw = (await usersApi.getAll({
                    page: params.page,
                    limit: params.limit,
                    ...(params.role !== "all" ? { role: params.role } : {}),
                    ...(trimmedSearch ? { search: trimmedSearch } : {}),
                })) as unknown;

                if (Array.isArray(raw)) {
                    setUsers(raw as AdminUserRow[]);
                    setUserMeta({
                        total: raw.length,
                        page: 1,
                        limit: params.limit,
                        totalPages: raw.length > 0 ? 1 : 0,
                        hasNextPage: false,
                        hasPreviousPage: false,
                    });
                } else if (
                    raw &&
                    typeof raw === "object" &&
                    Array.isArray((raw as { data?: unknown[] }).data)
                ) {
                    const obj = raw as {
                        data: AdminUserRow[];
                        meta?: AdminUsersPaginationMeta;
                    };
                    setUsers(obj.data);
                    setUserMeta(
                        obj.meta ?? {
                            total: obj.data.length,
                            page: params.page,
                            limit: params.limit,
                            totalPages: obj.data.length > 0 ? 1 : 0,
                            hasNextPage: false,
                            hasPreviousPage: false,
                        }
                    );
                } else {
                    setUsers([]);
                    setUserMeta(null);
                }
            } catch (err: unknown) {
                setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.loadUsers") });
            } finally {
                setLoadingUsers(false);
            }
        },
        [t]
    );

    const loadCommunities = useCallback(async () => {
        setLoadingComms(true);
        try {
            const raw = await communitiesApi.getAll({
                limit: 50,
                includeAll: true,
            } as unknown as Parameters<typeof communitiesApi.getAll>[0]);
            setCommunities(extractCommunityList(raw));
        } catch (err: unknown) {
            setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.loadCommunities") });
        } finally {
            setLoadingComms(false);
        }
    }, [t]);

    const loadQueueCounts = useCallback(async () => {
        const [reportsRes, brigadeRes, feedbackRes] = await Promise.allSettled([
            reportsApi.getAll({ status: "pending", limit: 1 }),
            credibilityApi.getBrigadeIncidents({ status: "open", limit: 1 }),
            feedbackApi.getAll({ status: "open", page: 1, limit: 1 }),
        ]);

        setQueueCounts({
            pendingReports:
                reportsRes.status === "fulfilled"
                    ? extractReportTotal(reportsRes.value)
                    : null,
            openBrigade:
                brigadeRes.status === "fulfilled"
                    ? typeof brigadeRes.value?.meta?.total === "number"
                        ? brigadeRes.value.meta.total
                        : (brigadeRes.value?.data?.length ?? 0)
                    : null,
            openFeedback:
                feedbackRes.status === "fulfilled"
                    ? typeof feedbackRes.value?.meta?.total === "number"
                        ? feedbackRes.value.meta.total
                        : (feedbackRes.value?.data?.length ?? 0)
                    : null,
        });
        hasLoadedQueuesRef.current = true;
    }, []);

    const handleQueuesUpdate = useCallback((next: AdminQueueCounts) => {
        setQueueCounts(next);
        hasLoadedQueuesRef.current = true;
    }, []);

    useEffect(() => {
        if (!isAdmin) return;
        let cancelled = false;
        void Promise.resolve().then(() => {
            if (cancelled) return;
            if (effectiveTab !== "overview" && !hasLoadedQueuesRef.current) {
                void loadQueueCounts();
            }
            if (effectiveTab === "reports") void loadReports();
            if (effectiveTab === "feedback") void loadFeedbacks();
            if (effectiveTab === "users") {
                void loadUsers({
                    page: userPage,
                    limit: USERS_PAGE_SIZE,
                    role: userRoleFilter,
                    search: debouncedUserSearch,
                });
            }
            if (effectiveTab === "communities") void loadCommunities();
        });
        return () => {
            cancelled = true;
        };
    }, [
        isAdmin,
        effectiveTab,
        userPage,
        userRoleFilter,
        debouncedUserSearch,
        loadQueueCounts,
        loadReports,
        loadFeedbacks,
        loadUsers,
        loadCommunities,
    ]);

    const openReportReviewModal = (report: ReportDto) => {
        setReviewingReport(report);
        setReportActionChoice("warning");
        setReportSeverityChoice("");
    };

    const handleResolveReport = async (
        id: string,
        status: "resolved" | "dismissed",
        moderationAction?: "content_removed" | "warning" | "no_action",
        selectedSeverity?: ViolationSeverity | "",
    ) => {
        setResolvingId(id);
        setGlobalMsg(null);
        const wasPending = reports.some((r) => r.id === id && r.status === "pending");
        const violationSeverity = resolveViolationSeverityPayload({
            status,
            selectedSeverity,
            platformRole: user?.role,
        });
        try {
            await reportsApi.resolve(id, {
                status,
                ...(moderationAction ? { moderationAction } : {}),
                ...(violationSeverity ? { violationSeverity } : {}),
            });
            setReports((prev) =>
                reportFilter === "pending" || reportFilter === "in_review"
                    ? prev.filter((r) => r.id !== id)
                    : prev.map((r) => (r.id === id ? { ...r, status } : r))
            );
            if (wasPending) {
                setQueueCounts((prev) => ({
                    ...prev,
                    pendingReports:
                        typeof prev.pendingReports === "number"
                            ? Math.max(0, prev.pendingReports - 1)
                            : prev.pendingReports,
                }));
            }
            const statusLabel = t(`admin.reports.status.${status}`);
            setGlobalMsg({ type: "ok", text: t("admin.reports.statusUpdated", { status: statusLabel }) });
            setReviewingReport((curr) => (curr?.id === id ? null : curr));
        } catch (err: unknown) {
            setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.resolveReport") });
        } finally {
            setResolvingId(null);
        }
    };

    const openFeedbackReviewModal = (fb: FeedbackDto) => {
        setReviewingFeedback(fb);
        setFeedbackStatusChoice(fb.status);
        setFeedbackNoteDraft(fb.adminNote ?? "");
    };

    const handleUpdateFeedback = async (id: string, status: FeedbackStatus, note?: string) => {
        setUpdatingFbId(id);
        setGlobalMsg(null);
        const wasOpen = feedbacks.some((f) => f.id === id && f.status === "open");
        try {
            const updated = await feedbackApi.updateStatus(id, {
                status,
                ...(note !== undefined ? { adminNote: note } : {}),
            });
            setFeedbacks((prev) =>
                feedbackStatusFilter && updated.status !== feedbackStatusFilter
                    ? prev.filter((f) => f.id !== id)
                    : prev.map((f) => (f.id === id ? updated : f))
            );
            if (wasOpen && status !== "open") {
                setQueueCounts((prev) => ({
                    ...prev,
                    openFeedback:
                        typeof prev.openFeedback === "number"
                            ? Math.max(0, prev.openFeedback - 1)
                            : prev.openFeedback,
                }));
            }
            setGlobalMsg({ type: "ok", text: t("admin.feedback.statusUpdated") });
            setReviewingFeedback((curr) => (curr?.id === id ? null : curr));
        } catch (err: unknown) {
            setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.updateFeedback") });
        } finally {
            setUpdatingFbId(null);
        }
    };

    const handleCommunityAction = async (id: string, action: "suspend" | "archive" | "reactivate") => {
        setCommActionId(id);
        setGlobalMsg(null);
        try {
            if (action === "suspend") await communitiesApi.suspend(id);
            if (action === "archive") await communitiesApi.archive(id);
            if (action === "reactivate") await communitiesApi.reactivate(id);
            const actionLabel = t(`admin.communities.${action}`);
            setGlobalMsg({ type: "ok", text: t("admin.communities.actionSuccess", { action: actionLabel }) });
            void loadCommunities();
        } catch (err: unknown) {
            setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.communityAction") });
        } finally {
            setCommActionId(null);
        }
    };

    const handleSendAnnouncement = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!annTitle.trim() || !annContent.trim()) return;
        setSendingAnn(true);
        setGlobalMsg(null);
        try {
            const res = await notificationsApi.createSystemAnnouncement({
                title: annTitle.trim(),
                content: annContent.trim(),
                ...(annLink.trim() ? { link: annLink.trim() } : {}),
            });
            setAnnTitle("");
            setAnnContent("");
            setAnnLink("");
            setGlobalMsg({
                type: "ok",
                text: t("admin.announcements.sentSuccess", { count: res?.deliveredCount ?? 0 }),
            });
        } catch (err: unknown) {
            setGlobalMsg({ type: "err", text: err instanceof Error ? err.message : t("admin.errors.sendAnnouncement") });
        } finally {
            setSendingAnn(false);
        }
    };

    const handleSelectTab = useCallback(
        (nextTab: AdminTab) => {
            if (!isAdmin && nextTab !== "credibility") return;
            setGlobalMsg(null);
            setActiveTab(nextTab);
            try {
                void navigate({
                    to: getAdminTabRoutePath(),
                    search: { tab: nextTab } as Record<string, unknown>,
                    replace: true,
                });
            } catch {
                // Keep local tab state usable if router navigation is unavailable in isolated tests
            }
        },
        [isAdmin, navigate]
    );

    const handleBackToApp = useCallback(() => {
        if (isAdminSubdomain() && typeof window !== "undefined") {
            window.location.assign(getMainAppUrl());
            return;
        }
        void navigate({ to: "/" });
    }, [navigate]);

    if (authLoading) {
        return (
            <div className="min-h-screen bg-bg flex items-center justify-center p-8">
                <Spinner size="md" className="text-primary" />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="admin-console min-h-screen bg-bg text-text flex items-center justify-center p-4">
                <div className="w-full max-w-sm rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-6 space-y-5">
                    <div className="flex items-center gap-2.5">
                        <LudonLogoIcon className="size-5 text-primary shrink-0" />
                        <span className="text-sm font-semibold tracking-[-0.015em] text-text">
                            {t("admin.shell.workspaceTitle", { defaultValue: "Ludon Console" })}
                        </span>
                    </div>
                    <div className="space-y-1.5">
                        <h1 className="text-base font-semibold text-text">
                            {t("admin.signInRequired.title", {
                                defaultValue: "Sign in to Ludon Console",
                            })}
                        </h1>
                        <p className="text-[13px] text-text-muted leading-relaxed">
                            {t("admin.signInRequired.description", {
                                defaultValue:
                                    "Sign in with an administrator or moderator account to continue.",
                            })}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="button"
                            onClick={() =>
                                void navigate({
                                    to: "/auth",
                                    search: { redirect: getAdminTabRoutePath() } as Record<
                                        string,
                                        unknown
                                    >,
                                })
                            }
                            className="flex-1 h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover text-white text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            {t("admin.signInRequired.action", { defaultValue: "Sign in" })}
                        </button>
                        <button
                            type="button"
                            onClick={handleBackToApp}
                            className="h-9 px-3.5 rounded-lg border border-border-subtle/90 text-text-muted hover:text-text hover:bg-surface-hover/60 text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            {t("admin.shell.backToApp", { defaultValue: "Back to Ludon" })}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (!canAccessStaffModeration) {
        return (
            <div className="min-h-screen bg-bg flex items-center justify-center p-4">
                <ErrorState
                    variant="rose"
                    title={t("admin.forbidden.title")}
                    message={t("admin.forbidden.description")}
                    onRetry={handleBackToApp}
                    retryLabel={t("admin.forbidden.backHome")}
                    className="max-w-lg w-full"
                />
            </div>
        );
    }

    const navGroups: AdminNavGroup<AdminTab>[] = isAdmin
        ? [
              {
                  id: "system",
                  label: t("admin.shell.groups.system", { defaultValue: "System" }),
                  items: [
                      {
                          id: "overview",
                          label: t("admin.tabs.overview", { defaultValue: "Overview & Health" }),
                          icon: Pulse,
                      },
                      {
                          id: "audit",
                          label: t("admin.tabs.audit", { defaultValue: "Audit Log" }),
                          icon: ClipboardText,
                      },
                  ],
              },
              {
                  id: "moderation",
                  label: t("admin.shell.groups.moderation", { defaultValue: "Moderation" }),
                  items: [
                      {
                          id: "reports",
                          label: t("admin.tabs.reports"),
                          icon: Flag,
                          badgeCount: queueCounts.pendingReports ?? undefined,
                      },
                      {
                          id: "credibility",
                          label: t("admin.tabs.credibility", { defaultValue: "Credibility & Badges" }),
                          icon: Medal,
                          badgeCount: queueCounts.openBrigade ?? undefined,
                      },
                      {
                          id: "feedback",
                          label: t("admin.tabs.feedback"),
                          icon: Bug,
                          badgeCount: queueCounts.openFeedback ?? undefined,
                      },
                  ],
              },
              {
                  id: "platform",
                  label: t("admin.shell.groups.platform", { defaultValue: "Platform" }),
                  items: [
                      {
                          id: "users",
                          label: t("admin.tabs.users"),
                          icon: Users,
                      },
                      {
                          id: "communities",
                          label: t("admin.tabs.communities"),
                          icon: Buildings,
                      },
                      {
                          id: "announcements",
                          label: t("admin.tabs.announcements"),
                          icon: Megaphone,
                      },
                  ],
              },
          ]
        : [
              {
                  id: "moderation",
                  label: t("admin.shell.groups.moderation", { defaultValue: "Moderation" }),
                  items: [
                      {
                          id: "credibility",
                          label: t("admin.tabs.credibility", { defaultValue: "Credibility & Badges" }),
                          icon: Medal,
                      },
                  ],
              },
          ];

    const tabMeta: Record<AdminTab, { title: string; subtitle?: string }> = {
        overview: {
            title: t("admin.tabs.overview", { defaultValue: "Overview & Health" }),
        },
        audit: {
            title: t("admin.tabs.audit", { defaultValue: "Audit Log" }),
        },
        reports: {
            title: t("admin.tabs.reports"),
        },
        credibility: {
            title: t("admin.tabs.credibility", { defaultValue: "Credibility & Badges" }),
        },
        feedback: {
            title: t("admin.tabs.feedback"),
        },
        users: {
            title: t("admin.tabs.users"),
        },
        communities: {
            title: t("admin.tabs.communities"),
        },
        announcements: {
            title: t("admin.tabs.announcements"),
            subtitle: t("admin.announcements.description"),
        },
    };

    const handleUserRoleFilterChange = (role: "all" | "admin" | "moderator" | "user") => {
        setUserRoleFilter(role);
        setUserPage(1);
    };

    const handleUserSearchChange = (value: string) => {
        setUserSearch(value);
        setUserPage(1);
    };

    const filteredCommunities = communities.filter((c) => {
        const statusVal: string = (c as CommunityDto & { status?: string }).status || "active";
        const matchesStatus =
            commStatusFilter === "all" || statusVal.toLowerCase() === commStatusFilter;
        if (!matchesStatus) return false;
        const q = commSearch.trim().toLowerCase();
        if (!q) return true;
        return (
            c.name.toLowerCase().includes(q) ||
            (c.description || "").toLowerCase().includes(q)
        );
    });

    const activeMeta = tabMeta[effectiveTab];
    const roleLabel = isAdmin
        ? t("admin.shell.roleAdmin", { defaultValue: "Admin" })
        : t("admin.shell.roleModerator", { defaultValue: "Moderator" });

    return (
        <AdminShell<AdminTab>
            navGroups={navGroups}
            activeTab={effectiveTab}
            onSelectTab={handleSelectTab}
            roleLabel={roleLabel}
            userEmail={user?.email}
            pageTitle={activeMeta.title}
            pageSubtitle={activeMeta.subtitle}
            wide={effectiveTab !== "announcements"}
            onBackToApp={handleBackToApp}
        >
            {globalMsg && (
                <div
                    role="status"
                    className={`px-4 py-3 rounded-lg border text-[13px] font-medium flex items-center gap-2 ${
                        globalMsg.type === "ok"
                            ? "bg-emerald-500/8 border-emerald-500/25 text-emerald-700 dark:text-emerald-400"
                            : "bg-rose-500/8 border-rose-500/25 text-rose-600 dark:text-rose-400"
                    }`}
                >
                    {globalMsg.type === "ok" ? (
                        <CheckCircle className="size-4 shrink-0" />
                    ) : (
                        <WarningCircle className="size-4 shrink-0" />
                    )}
                    <span>{globalMsg.text}</span>
                </div>
            )}

            {/* Tab 0: Overview & System Health */}
            {isAdmin && effectiveTab === "overview" && (
                <AdminOverviewPanel
                    onNavigateTab={(target) => handleSelectTab(target)}
                    onQueuesUpdate={handleQueuesUpdate}
                />
            )}

            {/* Tab 0.5: Audit Log */}
            {isAdmin && effectiveTab === "audit" && <AdminAuditLogPanel />}

            {/* TAB 1: REPORTS */}
            {isAdmin && effectiveTab === "reports" && (
                <section className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <h2 className="text-sm font-semibold text-text tabular-nums truncate">
                                {t("admin.reports.heading", { count: reports.length })}
                            </h2>
                            {loadingReports && reports.length > 0 && (
                                <Spinner size="xs" className="text-text-faint shrink-0" />
                            )}
                        </div>
                        <TabBar
                            items={[
                                { id: "pending", label: t("admin.reports.filterPending") },
                                { id: "in_review", label: t("admin.reports.status.in_review", { defaultValue: "In review" }) },
                                { id: "resolved", label: t("admin.reports.filterResolved") },
                                { id: "dismissed", label: t("admin.reports.filterDismissed") },
                                { id: "all", label: t("admin.reports.filterAll") },
                            ]}
                            value={reportFilter}
                            onChange={setReportFilter}
                            ariaLabel={t("admin.reports.filterAria")}
                            variant="segmented"
                            layout="wrap"
                            size="sm"
                        />
                    </div>

                    <AdminTableFrame
                        loading={loadingReports}
                        hasRows={reports.length > 0}
                        loadingText={t("admin.reports.loading")}
                        empty={
                            <EmptyState
                                variant="plain"
                                icon={<Flag />}
                                title={t("admin.reports.empty")}
                            />
                        }
                    >
                        <table className={cn(ADMIN_TABLE_CLASS, "min-w-[760px]")}>
                            <thead className={ADMIN_THEAD_CLASS}>
                                <tr>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[31%]")}>
                                        {t("admin.reports.colTarget", { defaultValue: "Target" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[29%]")}>
                                        {t("admin.reports.colReason", { defaultValue: "Reason" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[13%]")}>
                                        {t("admin.reports.colStatus", { defaultValue: "Status" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[11%]")}>
                                        {t("admin.reports.colTime", { defaultValue: "Time" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[16%] text-right")}>
                                        {t("admin.reports.colActions", { defaultValue: "Actions" })}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {reports.map((r) => {
                                    const targetLabel =
                                        r.post?.title ||
                                        (r.comment?.content
                                            ? `"${r.comment.content.slice(0, 80)}"`
                                            : r.targetUser
                                              ? `@${r.targetUser.username || r.targetUser.name || r.targetId}`
                                              : t("admin.reports.target", { id: r.targetId }));
                                    const statusTone =
                                        r.status === "resolved"
                                            ? "emerald"
                                            : r.status === "in_review"
                                              ? "sky"
                                              : r.status === "dismissed"
                                                ? "neutral"
                                                : "amber";
                                    const canAct =
                                        r.status === "pending" || r.status === "in_review";

                                    return (
                                        <tr key={r.id} className={ADMIN_TR_CLASS}>
                                            <td className={ADMIN_TD_CLASS}>
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <Badge
                                                        variant="neutral"
                                                        size="xs"
                                                        uppercase
                                                        className="shrink-0"
                                                    >
                                                        {r.targetType}
                                                    </Badge>
                                                    <span
                                                        className="text-[13px] font-medium text-text truncate"
                                                        title={targetLabel}
                                                    >
                                                        {targetLabel}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                <div className="min-w-0 leading-snug">
                                                    <p className="text-[13px] text-text truncate" title={r.reason}>
                                                        {r.reason}
                                                    </p>
                                                    {r.description && (
                                                        <p
                                                            className="text-xs text-text-muted truncate mt-0.5"
                                                            title={r.description}
                                                        >
                                                            {r.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                <AdminStatusDot
                                                    tone={statusTone}
                                                    label={t(`admin.reports.status.${r.status}`, {
                                                        defaultValue: r.status,
                                                    })}
                                                    muted={r.status === "dismissed"}
                                                />
                                            </td>
                                            <td
                                                className={cn(
                                                    ADMIN_TD_CLASS,
                                                    "text-xs text-text-muted tabular-nums whitespace-nowrap"
                                                )}
                                            >
                                                {r.createdAt ? formatTimeAgo(r.createdAt, t) : "—"}
                                            </td>
                                            <td className={cn(ADMIN_TD_CLASS, "text-right")}>
                                                {canAct ? (
                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            disabled={resolvingId === r.id}
                                                            onClick={() => openReportReviewModal(r)}
                                                            className="h-7 px-2.5 rounded-md border border-border/70 bg-transparent hover:bg-surface-hover disabled:opacity-50 text-text text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                                                        >
                                                            {t("admin.reports.review", {
                                                                defaultValue: "Review",
                                                            })}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={resolvingId === r.id}
                                                            onClick={() =>
                                                                void handleResolveReport(r.id, "dismissed")
                                                            }
                                                            className="h-7 px-2.5 rounded-md border border-transparent hover:border-border/65 hover:bg-surface-hover/70 disabled:opacity-50 text-text-muted hover:text-text text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                                                        >
                                                            {t("admin.reports.dismiss")}
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-text-faint text-xs">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </AdminTableFrame>
                </section>
            )}

            {/* TAB 1.5: CREDIBILITY & BADGES */}
            {effectiveTab === "credibility" && (
                <AdminCredibilityPanel isAdmin={isAdmin} />
            )}

            {/* TAB 2: FEEDBACK */}
            {isAdmin && effectiveTab === "feedback" && (
                <section className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <h2 className="text-sm font-semibold text-text tabular-nums truncate">
                                {t("admin.feedback.heading", { count: feedbacks.length })}
                            </h2>
                            {loadingFeedback && feedbacks.length > 0 && (
                                <Spinner size="xs" className="text-text-faint shrink-0" />
                            )}
                        </div>
                        <TabBar<"all" | FeedbackStatus>
                            items={[
                                { id: "all", label: t("admin.feedback.filterAll") },
                                { id: "open", label: t("admin.feedback.filterOpen") },
                                { id: "reviewed", label: t("admin.feedback.filterReviewed") },
                                { id: "resolved", label: t("admin.feedback.filterResolved") },
                            ]}
                            value={feedbackStatusFilter || "all"}
                            onChange={(val) => setFeedbackStatusFilter(val === "all" ? "" : val)}
                            ariaLabel={t("admin.feedback.filterAria")}
                            variant="segmented"
                            layout="wrap"
                            size="sm"
                        />
                    </div>

                    <AdminTableFrame
                        loading={loadingFeedback}
                        hasRows={feedbacks.length > 0}
                        loadingText={t("admin.feedback.loading")}
                        empty={
                            <EmptyState
                                variant="plain"
                                icon={<Bug />}
                                title={t("admin.feedback.empty")}
                            />
                        }
                    >
                        <table className={cn(ADMIN_TABLE_CLASS, "min-w-[720px]")}>
                            <thead className={ADMIN_THEAD_CLASS}>
                                <tr>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[10%]")}>
                                        {t("admin.feedback.colType", { defaultValue: "Type" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[48%]")}>
                                        {t("admin.feedback.colSummary", { defaultValue: "Summary" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[16%]")}>
                                        {t("admin.feedback.colStatus", { defaultValue: "Status" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[13%]")}>
                                        {t("admin.feedback.colTime", { defaultValue: "Time" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[13%] text-right")}>
                                        {t("admin.feedback.colActions", { defaultValue: "Actions" })}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {feedbacks.map((fb) => {
                                    const statusTone =
                                        fb.status === "resolved"
                                            ? "emerald"
                                            : fb.status === "reviewed"
                                              ? "sky"
                                              : "amber";

                                    return (
                                        <tr key={fb.id} className={ADMIN_TR_CLASS}>
                                            <td className={ADMIN_TD_CLASS}>
                                                <Badge
                                                    variant={fb.type === "bug" ? "danger" : "primary"}
                                                    size="xs"
                                                    uppercase
                                                >
                                                    {fb.type}
                                                </Badge>
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                <div className="min-w-0 leading-snug">
                                                    <p
                                                        className="text-[13px] font-medium text-text truncate"
                                                        title={fb.title}
                                                    >
                                                        {fb.title}
                                                    </p>
                                                    <p
                                                        className="text-xs text-text-muted truncate mt-0.5"
                                                        title={fb.description}
                                                    >
                                                        {fb.description}
                                                    </p>
                                                    {fb.adminNote && (
                                                        <p
                                                            className="text-[11px] text-text-faint truncate mt-0.5"
                                                            title={fb.adminNote}
                                                        >
                                                            → {fb.adminNote}
                                                        </p>
                                                    )}
                                                </div>
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                <AdminStatusDot
                                                    tone={statusTone}
                                                    label={t(`admin.feedback.status.${fb.status}`, {
                                                        defaultValue: fb.status,
                                                    })}
                                                />
                                            </td>
                                            <td
                                                className={cn(
                                                    ADMIN_TD_CLASS,
                                                    "text-xs text-text-muted tabular-nums whitespace-nowrap"
                                                )}
                                            >
                                                {fb.createdAt ? formatTimeAgo(fb.createdAt, t) : "—"}
                                            </td>
                                            <td className={cn(ADMIN_TD_CLASS, "text-right")}>
                                                <button
                                                    type="button"
                                                    disabled={updatingFbId === fb.id}
                                                    onClick={() => openFeedbackReviewModal(fb)}
                                                    className="h-7 px-2.5 rounded-md border border-border/70 bg-transparent hover:bg-surface-hover disabled:opacity-50 text-text text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                                                >
                                                    {t("admin.feedback.update", {
                                                        defaultValue: "Update",
                                                    })}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </AdminTableFrame>
                </section>
            )}

            {/* TAB 3: USERS */}
            {isAdmin && effectiveTab === "users" && (
                <section className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm font-semibold text-text tabular-nums">
                                {t("admin.users.heading", { count: userMeta?.total ?? users.length })}
                            </h2>
                            {loadingUsers && users.length > 0 && (
                                <Spinner size="xs" className="text-text-faint shrink-0" />
                            )}
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <TabBar<"all" | "admin" | "moderator" | "user">
                                items={[
                                    { id: "all", label: t("admin.reports.filterAll") },
                                    { id: "admin", label: t("admin.users.roleAdmin", { defaultValue: "Admin" }) },
                                    { id: "moderator", label: t("admin.users.roleModerator", { defaultValue: "Mod" }) },
                                    { id: "user", label: t("admin.users.roleUser", { defaultValue: "User" }) },
                                ]}
                                value={userRoleFilter}
                                onChange={handleUserRoleFilterChange}
                                ariaLabel={t("admin.users.roleFilterAria", { defaultValue: "Filter users by role" })}
                                variant="segmented"
                                layout="wrap"
                                size="sm"
                            />
                            <SearchInput
                                value={userSearch}
                                onChange={handleUserSearchChange}
                                placeholder={t("admin.users.searchPlaceholder", { defaultValue: "Search by email…" })}
                                className="w-full sm:w-64"
                                inputClassName="text-[13px] py-1.5"
                            />
                        </div>
                    </div>

                    <AdminTableFrame
                        loading={loadingUsers}
                        hasRows={users.length > 0}
                        loadingText={t("admin.users.loading")}
                        empty={
                            <EmptyState
                                variant="plain"
                                icon={<Users />}
                                title={t("admin.users.emptyFiltered", { defaultValue: "No matching accounts." })}
                            />
                        }
                    >
                        <table className={cn(ADMIN_TABLE_CLASS, "min-w-[640px]")}>
                            <thead className={ADMIN_THEAD_CLASS}>
                                <tr>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[42%]")}>
                                        {t("admin.users.colEmail")}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[16%]")}>
                                        {t("admin.users.colRole")}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[22%]")}>
                                        {t("admin.users.colEmailVerified")}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[20%] text-right")}>
                                        {t("admin.users.colCreatedAt")}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((u) => {
                                    const roleLower = u.role.toLowerCase();
                                    return (
                                        <tr key={u.id} className={ADMIN_TR_CLASS}>
                                            <td className={ADMIN_TD_CLASS}>
                                                <span
                                                    className="font-medium text-text block truncate"
                                                    title={u.email}
                                                >
                                                    {u.email}
                                                </span>
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                {roleLower === "admin" || roleLower === "moderator" ? (
                                                    <Badge
                                                        variant={roleLower === "admin" ? "danger" : "warning"}
                                                        size="xs"
                                                        uppercase
                                                    >
                                                        {u.role}
                                                    </Badge>
                                                ) : (
                                                    <span className="text-text-muted text-xs">
                                                        {t("admin.users.roleUser", { defaultValue: "User" })}
                                                    </span>
                                                )}
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                {u.emailVerifiedAt ? (
                                                    <AdminStatusDot
                                                        tone="emerald"
                                                        label={t("admin.users.verified")}
                                                        muted
                                                    />
                                                ) : (
                                                    <AdminStatusDot
                                                        tone="amber"
                                                        label={t("admin.users.unverified")}
                                                    />
                                                )}
                                            </td>
                                            <td
                                                className={cn(
                                                    ADMIN_TD_CLASS,
                                                    "text-right text-text-muted tabular-nums whitespace-nowrap text-xs"
                                                )}
                                            >
                                                {u.createdAt
                                                    ? new Date(u.createdAt).toLocaleDateString(
                                                          language === "vi" ? "vi-VN" : "en-US"
                                                      )
                                                    : "—"}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </AdminTableFrame>

                    {userMeta && userMeta.total > 0 && (
                        <div className="pt-3.5 border-t border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-text-muted">
                            <span className="tabular-nums">
                                {t("admin.users.showingRange", {
                                    from: (userMeta.page - 1) * userMeta.limit + 1,
                                    to: Math.min(userMeta.page * userMeta.limit, userMeta.total),
                                    total: userMeta.total,
                                    defaultValue: "Showing {from}–{to} of {total}",
                                })}
                            </span>
                            {userMeta.totalPages > 1 && (
                                <div className="flex items-center gap-2">
                                    <span className="tabular-nums text-text-faint mr-1">
                                        {t("admin.users.pageOf", {
                                            page: userMeta.page,
                                            totalPages: userMeta.totalPages,
                                            defaultValue: "Page {page} / {totalPages}",
                                        })}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={!userMeta.hasPreviousPage || loadingUsers}
                                        onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                                        className="h-8 px-2.5 rounded-lg border border-border/65 bg-transparent hover:bg-surface-hover/70 disabled:opacity-40 disabled:cursor-not-allowed text-text text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                                    >
                                        <CaretLeft weight="bold" className="size-3.5" />
                                        <span>{t("admin.users.prevPage", { defaultValue: "Previous" })}</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!userMeta.hasNextPage || loadingUsers}
                                        onClick={() => setUserPage((p) => Math.min(userMeta.totalPages, p + 1))}
                                        className="h-8 px-2.5 rounded-lg border border-border/65 bg-transparent hover:bg-surface-hover/70 disabled:opacity-40 disabled:cursor-not-allowed text-text text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                                    >
                                        <span>{t("admin.users.nextPage", { defaultValue: "Next" })}</span>
                                        <CaretRight weight="bold" className="size-3.5" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </section>
            )}

            {/* TAB 4: COMMUNITIES */}
            {isAdmin && effectiveTab === "communities" && (
                <section className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-5 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm font-semibold text-text tabular-nums">
                                {t("admin.communities.heading", { count: communities.length })}
                            </h2>
                            {filteredCommunities.length !== communities.length && (
                                <span className="text-xs text-text-faint tabular-nums">
                                    {filteredCommunities.length} / {communities.length}
                                </span>
                            )}
                            {loadingComms && communities.length > 0 && (
                                <Spinner size="xs" className="text-text-faint shrink-0" />
                            )}
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <TabBar<"all" | "active" | "suspended" | "archived">
                                items={[
                                    { id: "all", label: t("admin.reports.filterAll") },
                                    { id: "active", label: t("admin.communities.filterActive", { defaultValue: "Active" }) },
                                    { id: "suspended", label: t("admin.communities.filterSuspended", { defaultValue: "Suspended" }) },
                                    { id: "archived", label: t("admin.communities.filterArchived", { defaultValue: "Archived" }) },
                                ]}
                                value={commStatusFilter}
                                onChange={setCommStatusFilter}
                                ariaLabel={t("admin.communities.statusFilterAria", { defaultValue: "Filter communities by status" })}
                                variant="segmented"
                                layout="wrap"
                                size="sm"
                            />
                            <SearchInput
                                value={commSearch}
                                onChange={setCommSearch}
                                placeholder={t("admin.communities.searchPlaceholder", { defaultValue: "Filter community name…" })}
                                className="w-full sm:w-64"
                                inputClassName="text-[13px] py-1.5"
                            />
                        </div>
                    </div>

                    <AdminTableFrame
                        loading={loadingComms}
                        hasRows={filteredCommunities.length > 0}
                        loadingText={t("admin.communities.loading")}
                        empty={
                            <EmptyState
                                variant="plain"
                                icon={<Buildings />}
                                title={t("admin.communities.emptyFiltered", { defaultValue: "No matching communities." })}
                            />
                        }
                    >
                        <table className={cn(ADMIN_TABLE_CLASS, "min-w-[680px]")}>
                            <thead className={ADMIN_THEAD_CLASS}>
                                <tr>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[48%]")}>
                                        {t("admin.communities.colCommunity", { defaultValue: "Community" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[18%]")}>
                                        {t("admin.communities.colStatus", { defaultValue: "Status" })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[34%] text-right")}>
                                        {t("admin.communities.colActions", { defaultValue: "Actions" })}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCommunities.map((c) => {
                                    const statusVal: string = (c as CommunityDto & { status?: string }).status || "active";
                                    const statusLower = statusVal.toLowerCase();
                                    const statusTone =
                                        statusLower === "active"
                                            ? "emerald"
                                            : statusLower === "suspended"
                                              ? "amber"
                                              : "neutral";
                                    const statusLabel =
                                        statusLower === "active"
                                            ? t("admin.communities.filterActive", { defaultValue: "Active" })
                                            : statusLower === "suspended"
                                              ? t("admin.communities.filterSuspended", { defaultValue: "Suspended" })
                                              : t("admin.communities.filterArchived", { defaultValue: "Archived" });

                                    return (
                                        <tr key={c.id} className={ADMIN_TR_CLASS}>
                                            <td className={ADMIN_TD_CLASS}>
                                                <div className="min-w-0 leading-snug">
                                                    <p
                                                        className="text-[13px] font-medium text-text truncate"
                                                        title={c.name}
                                                    >
                                                        {c.name}
                                                    </p>
                                                    <p
                                                        className="text-xs text-text-muted truncate mt-0.5"
                                                        title={c.description || undefined}
                                                    >
                                                        {c.description || t("admin.communities.noDescription")}
                                                    </p>
                                                </div>
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                <AdminStatusDot
                                                    tone={statusTone}
                                                    label={statusLabel}
                                                    muted={statusLower === "active"}
                                                />
                                            </td>
                                            <td className={cn(ADMIN_TD_CLASS, "text-right")}>
                                                <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                                                    {statusLower === "active" && (
                                                        <button
                                                            type="button"
                                                            disabled={commActionId === c.id}
                                                            onClick={() =>
                                                                setPendingCommConfirm({
                                                                    id: c.id,
                                                                    name: c.name,
                                                                    action: "suspend",
                                                                })
                                                            }
                                                            className="h-7 px-2.5 rounded-md border border-border/65 bg-transparent hover:border-amber-500/35 hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-400 disabled:opacity-50 text-text-muted text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                                                        >
                                                            <PauseCircle className="size-3.5" />
                                                            <span>{t("admin.communities.suspend")}</span>
                                                        </button>
                                                    )}
                                                    {statusLower !== "archived" && (
                                                        <button
                                                            type="button"
                                                            disabled={commActionId === c.id}
                                                            onClick={() =>
                                                                setPendingCommConfirm({
                                                                    id: c.id,
                                                                    name: c.name,
                                                                    action: "archive",
                                                                })
                                                            }
                                                            className="h-7 px-2.5 rounded-md border border-border/65 bg-transparent hover:bg-surface-hover disabled:opacity-50 text-text-muted hover:text-text text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                                                        >
                                                            <Archive className="size-3.5" />
                                                            <span>{t("admin.communities.archive")}</span>
                                                        </button>
                                                    )}
                                                    {statusLower === "suspended" && (
                                                        <button
                                                            type="button"
                                                            disabled={commActionId === c.id}
                                                            onClick={() =>
                                                                void handleCommunityAction(c.id, "reactivate")
                                                            }
                                                            className="h-7 px-2.5 rounded-md border border-border/65 bg-transparent hover:border-emerald-500/35 hover:bg-emerald-500/10 hover:text-emerald-700 dark:hover:text-emerald-400 disabled:opacity-50 text-text-muted text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                                                        >
                                                            <PlayCircle className="size-3.5" />
                                                            <span>{t("admin.communities.reactivate")}</span>
                                                        </button>
                                                    )}
                                                    {statusLower === "archived" && (
                                                        <span className="text-text-faint text-xs">—</span>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </AdminTableFrame>
                </section>
            )}

            {/* Report Review Modal */}
            <AppModal
                isOpen={Boolean(reviewingReport)}
                onClose={() => {
                    if (resolvingId) return;
                    setReviewingReport(null);
                }}
                title={t("admin.reports.reviewTitle", { defaultValue: "Review Report" })}
                maxWidth="md"
                footer={
                    reviewingReport && (
                        <>
                            <button
                                type="button"
                                disabled={resolvingId === reviewingReport.id}
                                onClick={() => setReviewingReport(null)}
                                className="h-8 px-3.5 rounded-lg border border-border/70 bg-transparent hover:bg-surface-hover text-text-muted hover:text-text text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {t("common.cancel", { defaultValue: "Cancel" })}
                            </button>
                            <button
                                type="button"
                                disabled={resolvingId === reviewingReport.id}
                                onClick={() => {
                                    const canRemove =
                                        reviewingReport.targetType === "post" ||
                                        reviewingReport.targetType === "comment";
                                    const modAction =
                                        canRemove && reportActionChoice === "content_removed"
                                            ? "content_removed"
                                            : "warning";
                                    void handleResolveReport(
                                        reviewingReport.id,
                                        "resolved",
                                        modAction,
                                        reportSeverityChoice
                                    );
                                }}
                                className={cn(
                                    "h-8 px-4 rounded-lg text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50",
                                    (reviewingReport.targetType === "post" ||
                                        reviewingReport.targetType === "comment") &&
                                        reportActionChoice === "content_removed"
                                        ? "bg-rose-600 hover:bg-rose-500"
                                        : "bg-emerald-600 hover:bg-emerald-500"
                                )}
                            >
                                {resolvingId === reviewingReport.id && <Spinner size="xs" />}
                                <span>
                                    {(reviewingReport.targetType === "post" ||
                                        reviewingReport.targetType === "comment") &&
                                    reportActionChoice === "content_removed"
                                        ? t("admin.reports.confirmRemoveResolve", {
                                              defaultValue: "Remove & resolve",
                                          })
                                        : t("admin.reports.confirmResolve", {
                                              defaultValue: "Confirm resolution",
                                          })}
                                </span>
                            </button>
                        </>
                    )
                }
            >
                {reviewingReport && (
                    <div className="space-y-4">
                        <div className="rounded-lg bg-bg/60 border border-border-subtle/80 p-3 space-y-1.5 text-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="neutral" size="xs" uppercase>
                                    {reviewingReport.targetType}
                                </Badge>
                                <span className="font-medium text-text break-words">
                                    {reviewingReport.post?.title ||
                                        (reviewingReport.comment?.content
                                            ? `"${reviewingReport.comment.content.slice(0, 120)}"`
                                            : reviewingReport.targetUser
                                              ? `@${reviewingReport.targetUser.username || reviewingReport.targetUser.name || reviewingReport.targetId}`
                                              : t("admin.reports.target", { id: reviewingReport.targetId }))}
                                </span>
                            </div>
                            <p className="text-[13px] text-text">{reviewingReport.reason}</p>
                            {reviewingReport.description && (
                                <p className="text-xs text-text-muted whitespace-pre-wrap">
                                    {reviewingReport.description}
                                </p>
                            )}
                        </div>

                        {(reviewingReport.targetType === "post" ||
                            reviewingReport.targetType === "comment") && (
                            <div className="space-y-2">
                                <p className="text-xs font-medium text-text">
                                    {t("admin.reports.actionLabel", {
                                        defaultValue: "Content action",
                                    })}
                                </p>
                                <label
                                    className={cn(
                                        "flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors",
                                        reportActionChoice === "warning"
                                            ? "border-emerald-500/45 bg-emerald-500/8"
                                            : "border-border-subtle/90 hover:bg-surface-hover/40"
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="report-content-action"
                                        checked={reportActionChoice === "warning"}
                                        onChange={() => setReportActionChoice("warning")}
                                        className="mt-0.5 accent-emerald-500"
                                    />
                                    <div className="min-w-0">
                                        <p className="text-[13px] font-medium text-text">
                                            {t("admin.reports.actionKeep", {
                                                defaultValue: "Keep content & mark resolved",
                                            })}
                                        </p>
                                        <p className="text-xs text-text-muted mt-0.5">
                                            {t("admin.reports.actionKeepHint", {
                                                defaultValue:
                                                    "Leave the post or comment visible and close this report.",
                                            })}
                                        </p>
                                    </div>
                                </label>
                                <label
                                    className={cn(
                                        "flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors",
                                        reportActionChoice === "content_removed"
                                            ? "border-rose-500/45 bg-rose-500/8"
                                            : "border-border-subtle/90 hover:bg-surface-hover/40"
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="report-content-action"
                                        checked={reportActionChoice === "content_removed"}
                                        onChange={() => setReportActionChoice("content_removed")}
                                        className="mt-0.5 accent-rose-500"
                                    />
                                    <div className="min-w-0">
                                        <p className="text-[13px] font-medium text-text">
                                            {t("admin.reports.actionRemove", {
                                                defaultValue: "Remove violating content",
                                            })}
                                        </p>
                                        <p className="text-xs text-text-muted mt-0.5">
                                            {t("admin.reports.actionRemoveHint", {
                                                defaultValue:
                                                    "Hide the post or comment and refund voter friction.",
                                            })}
                                        </p>
                                    </div>
                                </label>
                            </div>
                        )}

                        {allowedSeverityOptions.length > 0 && (
                            <div className="space-y-1.5">
                                <label className="text-xs font-medium block text-text">
                                    {t("admin.reports.penaltyLabel", {
                                        defaultValue: "Author DTT penalty (optional)",
                                    })}
                                </label>
                                <select
                                    aria-label={t("admin.reports.severityAria", {
                                        defaultValue: "Violation severity",
                                    })}
                                    value={reportSeverityChoice}
                                    onChange={(e) =>
                                        setReportSeverityChoice(
                                            e.target.value as ViolationSeverity | ""
                                        )
                                    }
                                    className="w-full h-9 px-3 rounded-lg bg-bg/60 border border-border/70 text-[13px] text-text focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                                >
                                    <option value="">
                                        {t("admin.reports.severityNone", {
                                            defaultValue: "No DTT penalty",
                                        })}
                                    </option>
                                    {allowedSeverityOptions.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {formatViolationSeverityOptionLabel(opt, t)}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-[11px] text-text-faint">
                                    {t("admin.reports.penaltyHint", {
                                        defaultValue:
                                            "Deduct credibility points from the author if this violation warrants it.",
                                    })}
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </AppModal>

            {/* Feedback Review Modal */}
            <AppModal
                isOpen={Boolean(reviewingFeedback)}
                onClose={() => {
                    if (updatingFbId) return;
                    setReviewingFeedback(null);
                }}
                title={t("admin.feedback.reviewTitle", { defaultValue: "Update Feedback" })}
                maxWidth="md"
                footer={
                    reviewingFeedback && (
                        <>
                            <button
                                type="button"
                                disabled={updatingFbId === reviewingFeedback.id}
                                onClick={() => setReviewingFeedback(null)}
                                className="h-8 px-3.5 rounded-lg border border-border/70 bg-transparent hover:bg-surface-hover text-text-muted hover:text-text text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {t("common.cancel", { defaultValue: "Cancel" })}
                            </button>
                            <button
                                type="button"
                                disabled={updatingFbId === reviewingFeedback.id}
                                onClick={() =>
                                    void handleUpdateFeedback(
                                        reviewingFeedback.id,
                                        feedbackStatusChoice,
                                        feedbackNoteDraft
                                    )
                                }
                                className="h-8 px-4 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                {updatingFbId === reviewingFeedback.id && <Spinner size="xs" />}
                                <span>
                                    {t("admin.feedback.saveChanges", {
                                        defaultValue: "Save changes",
                                    })}
                                </span>
                            </button>
                        </>
                    )
                }
            >
                {reviewingFeedback && (
                    <div className="space-y-4">
                        <div className="rounded-lg bg-bg/60 border border-border-subtle/80 p-3 space-y-1.5">
                            <div className="flex items-center gap-2">
                                <Badge
                                    variant={reviewingFeedback.type === "bug" ? "danger" : "primary"}
                                    size="xs"
                                    uppercase
                                >
                                    {reviewingFeedback.type}
                                </Badge>
                                <p className="text-[13px] font-medium text-text break-words">
                                    {reviewingFeedback.title}
                                </p>
                            </div>
                            <p className="text-xs text-text-muted whitespace-pre-wrap max-h-48 overflow-y-auto">
                                {reviewingFeedback.description}
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <p className="text-xs font-medium text-text">
                                {t("admin.feedback.statusLabel", { defaultValue: "Status" })}
                            </p>
                            <TabBar<FeedbackStatus>
                                items={[
                                    { id: "open", label: t("admin.feedback.filterOpen") },
                                    { id: "reviewed", label: t("admin.feedback.filterReviewed") },
                                    { id: "resolved", label: t("admin.feedback.filterResolved") },
                                ]}
                                value={feedbackStatusChoice}
                                onChange={setFeedbackStatusChoice}
                                ariaLabel={t("admin.feedback.statusLabel", { defaultValue: "Status" })}
                                variant="segmented"
                                layout="equal"
                                size="sm"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-medium block text-text">
                                {t("admin.feedback.noteLabel", {
                                    defaultValue: "Reply note (optional)",
                                })}
                            </label>
                            <textarea
                                rows={3}
                                value={feedbackNoteDraft}
                                onChange={(e) => setFeedbackNoteDraft(e.target.value)}
                                placeholder={t("admin.feedback.notePlaceholder")}
                                className="w-full bg-bg/60 border border-border/70 rounded-lg p-3 text-[13px] text-text placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                            />
                        </div>
                    </div>
                )}
            </AppModal>

            <ConfirmDialog
                isOpen={Boolean(pendingCommConfirm)}
                onClose={() => setPendingCommConfirm(null)}
                onConfirm={() => {
                    if (!pendingCommConfirm) return;
                    const target = pendingCommConfirm;
                    setPendingCommConfirm(null);
                    void handleCommunityAction(target.id, target.action);
                }}
                title={pendingCommConfirm ? t(`admin.communities.${pendingCommConfirm.action}`) : ""}
                description={
                    pendingCommConfirm ? (
                        <>
                            {t(`admin.communities.${pendingCommConfirm.action}`)}:{" "}
                            <strong className="text-text">{pendingCommConfirm.name}</strong>
                        </>
                    ) : undefined
                }
                variant="security"
                cancelLabel={t("common.cancel")}
                confirmLabel={t("common.confirm")}
            />

            {/* TAB 5: SYSTEM ANNOUNCEMENTS */}
            {isAdmin && effectiveTab === "announcements" && (
                <form
                    onSubmit={handleSendAnnouncement}
                    className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-6 space-y-4 max-w-2xl"
                >
                    <div className="space-y-1.5">
                        <label className="text-[13px] font-medium block text-text">
                            {t("admin.announcements.titleLabel")}
                        </label>
                        <input
                            type="text"
                            required
                            value={annTitle}
                            onChange={(e) => setAnnTitle(e.target.value)}
                            placeholder={t("admin.announcements.titlePlaceholder")}
                            className="w-full bg-bg/60 border border-border/70 rounded-lg px-3.5 py-2.5 text-[13px] text-text placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[13px] font-medium block text-text">
                            {t("admin.announcements.contentLabel")}
                        </label>
                        <textarea
                            rows={5}
                            required
                            value={annContent}
                            onChange={(e) => setAnnContent(e.target.value)}
                            placeholder={t("admin.announcements.contentPlaceholder")}
                            className="w-full bg-bg/60 border border-border/70 rounded-lg p-3.5 text-[13px] text-text placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-primary resize-y"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[13px] font-medium block text-text">
                            {t("admin.announcements.linkLabel")}
                        </label>
                        <input
                            type="text"
                            value={annLink}
                            onChange={(e) => setAnnLink(e.target.value)}
                            placeholder={t("admin.announcements.linkPlaceholder")}
                            className="w-full bg-bg/60 border border-border/70 rounded-lg px-3.5 py-2.5 text-[13px] text-text placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                    </div>

                    <div className="pt-1">
                        <button
                            type="submit"
                            disabled={sendingAnn || !annTitle.trim() || !annContent.trim()}
                            className="h-9 px-5 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-50 text-white font-medium text-[13px] inline-flex items-center gap-2 cursor-pointer transition-colors"
                        >
                            {sendingAnn ? (
                                <Spinner size="sm" />
                            ) : (
                                <PaperPlaneRight className="size-4" />
                            )}
                            <span>{t("admin.announcements.sendButton")}</span>
                        </button>
                    </div>
                </form>
            )}
        </AdminShell>
    );
}
