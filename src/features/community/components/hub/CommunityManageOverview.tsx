import { useMemo } from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { TabBar, EmptyState } from "@/shared/components/ui";
import { ArrowRight as faArrowRight, Gavel as faGavel, Warning as faTriangleExclamation, Flag as faFlag, Users as faUsers, Gear as faGear } from "@phosphor-icons/react";
import {
    useCommunityMembersQuery,
    usePendingMembersQuery,
    useReportsQuery,
    usePostsQuery,
    useCommunityStatsQuery,
} from "@/shared/api/useQueries";
import { extractMemberList, extractReportList } from "@/shared/api";
import { formatCompactNumber } from "../../constants";

interface CommunityManageOverviewProps {
    communityId?: string;
    communityName: string;
    onNavigate: (navId: string) => void;
    userRole?: "owner" | "admin" | "moderator" | "member";
    totalMembers?: number;
    description?: string;
    avatarUrl?: string;
}

export const CommunityManageOverview = ({
    communityId,
    onNavigate,
    userRole = "owner",
    totalMembers,
}: CommunityManageOverviewProps) => {
    const { t, language } = useTranslation();
    const isVi = language === "vi";
    // TanStack queries for operational management state
    const { data: statsData } = useCommunityStatsQuery(communityId || "");
    const { data: membersData } = useCommunityMembersQuery(communityId || "");
    const { data: pendingData } = usePendingMembersQuery(communityId || "");
    const { data: reportsData } = useReportsQuery(
        { communityId },
        { enabled: Boolean(communityId) }
    );
    const { data: postsData } = usePostsQuery({ communityId });

    const pendingList = extractMemberList(pendingData);
    const pendingCount = statsData?.pendingMembers ?? pendingList.length;

    const rawReportsList = extractReportList(reportsData);
    const reportsCount = rawReportsList.filter((r) => r.status === "pending").length;

    const rawMembersList = extractMemberList(membersData);
    const calcMembersCount = statsData?.totalMembers ?? totalMembers ?? rawMembersList.length;
    const calcOnlineCount = statsData?.onlineNow ?? (calcMembersCount > 0 ? Math.max(1, Math.round(calcMembersCount * 0.064)) : 0);

    const postsCount = postsData
        ? Array.isArray(postsData)
            ? postsData.length
            : (postsData as { meta?: { total?: number } }).meta?.total ??
              (postsData as { total?: number }).total ??
              (postsData as { data?: unknown[] }).data?.length ??
              (postsData as { items?: unknown[] }).items?.length ??
              0
        : 0;

    const isOwnerOrAdmin = userRole === "owner" || userRole === "admin";

    // Sub-navigation for admin hub
    const adminTabs = [
        { id: "manage-overview", label: t('hub.communitymanageoverview_131') },
        { id: "manage-moderation", label: t('hub.communitymanageoverview_132'), badge: pendingCount > 0 ? String(pendingCount) : undefined },
        { id: "manage-members", label: t('hub.communitymanageoverview_133') },
        { id: "manage-reports", label: t('hub.communitymanageoverview_134'), badge: reportsCount > 0 ? String(reportsCount) : undefined },
        ...(isOwnerOrAdmin ? [{ id: "manage-settings", label: t('hub.communitymanageoverview_135') }] : []),
    ];

    // NEEDS ATTENTION items (Highest priority!)
    const attentionItems = [];
    if (reportsCount > 0) {
        attentionItems.push({
            id: "att-reports",
            severity: "high" as const,
            label: t("hub.reportsWaitingLabel", { count: reportsCount }),
            desc: t('hub.communitymanageoverview_136'),
            action: () => onNavigate("manage-reports"),
            actionText: t('hub.communitymanageoverview_137'),
        });
    }

    if (pendingCount > 0) {
        attentionItems.push({
            id: "att-pending",
            severity: "medium" as const,
            label: t("hub.pendingRequestsLabel", { count: pendingCount }),
            desc: t('hub.communitymanageoverview_141'),
            action: () => onNavigate("manage-moderation"),
            actionText: t('hub.communitymanageoverview_142'),
        });
    }

    // Operational Recent Activity (Meaningful community & admin events)
    const recentActivity = useMemo(() => {
        const items: Array<{
            id: string;
            text: string;
            time: string;
            actionLabel: string;
            onAction: () => void;
        }> = [];

        rawReportsList.slice(0, 3).forEach((r) => {
            items.push({
                id: `rep-${r.id}`,
                text: t("hub.recentNewReport", { reason: r.reason || t("hub.defaultRuleViolation") }),
                time: r.createdAt ? new Date(r.createdAt).toLocaleDateString(isVi ? "vi-VN" : "en-US") : t("hub.communitymanagemoderation_83"),
                actionLabel: t("hub.viewReport"),
                onAction: () => onNavigate("manage-reports"),
            });
        });

        pendingList.slice(0, 2).forEach((p) => {
            const name = p.user?.name || p.user?.username || (p.userId ? t("hub.userWithId", { id: p.userId.slice(0, 6) }) : t("hub.memberFallback"));
            items.push({
                id: `pend-${p.userId}`,
                text: t("hub.recentJoinRequest", { name }),
                time: p.joinedAt ? new Date(p.joinedAt).toLocaleDateString(isVi ? "vi-VN" : "en-US") : t("hub.communitymanagemoderation_83"),
                actionLabel: t("hub.reviewAction"),
                onAction: () => onNavigate("manage-moderation"),
            });
        });

        return items;
    }, [rawReportsList, pendingList, isVi, onNavigate, t]);

    return (
        <div className="w-full flex flex-col gap-6 text-text select-none animate-fade-in pb-10">
            {/* 1. ADMIN HEADER: Clear Navigation */}
            <div className="flex flex-col gap-3 pb-3 border-b border-border/50">
                <TabBar
                    items={adminTabs.map((tab) => ({
                        id: tab.id,
                        label: tab.label,
                        badge: tab.badge,
                    }))}
                    value="manage-overview"
                    onChange={onNavigate}
                    ariaLabel={t("hub.sidebarManage", { defaultValue: "Quản lý cộng đồng" })}
                    variant="segmented"
                    layout="scroll"
                    size="sm"
                    className="w-fit self-start"
                />
            </div>

            {/* 2. COMPACT OVERVIEW STRIP */}
            <div className="p-4 rounded-2xl bg-surface-inner/60 border border-border/60">
                <div className="text-xs font-bold uppercase tracking-wider text-text-muted pb-2.5 mb-3 border-b border-border/40">
                    {t("hub.overviewSectionTitle")}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
                    <div className="flex flex-col">
                        <span className="text-lg font-extrabold text-text leading-tight">
                            {formatCompactNumber(calcMembersCount)}
                        </span>
                        <span className="text-[11px] text-text-muted mt-0.5">
                            {t('hub.communitymanageoverview_154')}
                        </span>
                    </div>

                    <div className="flex flex-col">
                        <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 leading-tight flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                            {formatCompactNumber(calcOnlineCount)}
                        </span>
                        <span className="text-[11px] text-text-muted mt-0.5">
                            {t('hub.communitymanageoverview_155')}
                        </span>
                    </div>

                    <div className="flex flex-col">
                        <span className={`text-lg font-extrabold leading-tight ${reportsCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-text"}`}>
                            {reportsCount}
                        </span>
                        <span className="text-[11px] text-text-muted mt-0.5">
                            {t('hub.communitymanageoverview_156')}
                        </span>
                    </div>

                    <div className="flex flex-col">
                        <span className={`text-lg font-extrabold leading-tight ${pendingCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-text"}`}>
                            {pendingCount}
                        </span>
                        <span className="text-[11px] text-text-muted mt-0.5">
                            {t('hub.communitymanageoverview_157')}
                        </span>
                    </div>

                    <div className="flex flex-col">
                        <span className="text-lg font-extrabold text-primary leading-tight">
                            {postsCount}
                        </span>
                        <span className="text-[11px] text-text-muted mt-0.5">
                            {t('hub.communitymanageoverview_158')}
                        </span>
                    </div>
                </div>
            </div>

            {/* 3. NEEDS ATTENTION */}
            {attentionItems.length > 0 && (
                <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                            <FontAwesomeIcon icon={faTriangleExclamation} />
                            <span>{t("hub.needsAttentionTitle")}</span>
                        </span>
                        <span className="text-[11px] font-medium text-text-faint tabular-nums">
                            {attentionItems.length} {t('hub.communitymanageoverview_159')}
                        </span>
                    </div>

                    <div className="flex flex-col gap-2">
                        {attentionItems.map((item) => (
                            <div
                                key={item.id}
                                onClick={item.action}
                                className="p-3.5 rounded-xl bg-surface-inner/60 hover:bg-surface-inner border border-border/60 hover:border-border transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                            >
                                <div className="flex items-start gap-3 min-w-0">
                                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1 ${item.severity === "high" ? "bg-rose-500 animate-pulse" : "bg-amber-400"}`} />
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-xs font-bold text-text group-hover:text-primary transition-colors">
                                            {item.label}
                                        </span>
                                        <span className="text-xs text-text-muted mt-0.5">
                                            {item.desc}
                                        </span>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    className="px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text flex items-center gap-1.5 self-end sm:self-auto shrink-0 transition-colors cursor-pointer"
                                >
                                    <span>{item.actionText}</span>
                                    <FontAwesomeIcon icon={faArrowRight} className="text-[10px] text-text-faint group-hover:translate-x-0.5 transition-transform" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* 4. QUICK ACTIONS */}
            <div className="flex flex-col gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    {t("hub.quickActionsTitle")}
                </span>
                <div className={`grid grid-cols-2 ${isOwnerOrAdmin ? "sm:grid-cols-4" : "sm:grid-cols-3"} gap-2.5`}>
                    <button
                        type="button"
                        onClick={() => onNavigate("manage-moderation")}
                        className="p-3.5 rounded-xl bg-surface-inner/60 hover:bg-surface-inner border border-border/50 hover:border-primary/40 text-left transition-colors cursor-pointer flex items-center gap-3 group"
                    >
                        <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <FontAwesomeIcon icon={faGavel} className="text-sm" />
                        </div>
                        <div className="flex flex-col min-w-0 leading-tight">
                            <span className="text-xs font-bold text-text group-hover:text-primary transition-colors">
                                {t('hub.communitymanageoverview_161')}
                            </span>
                            <span className="text-[11px] text-text-muted mt-0.5 truncate">
                                {t('hub.communitymanageoverview_162')}
                            </span>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => onNavigate("manage-members")}
                        className="p-3.5 rounded-xl bg-surface-inner/60 hover:bg-surface-inner border border-border/50 hover:border-primary/40 text-left transition-colors cursor-pointer flex items-center gap-3 group"
                    >
                        <div className="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                            <FontAwesomeIcon icon={faUsers} className="text-sm" />
                        </div>
                        <div className="flex flex-col min-w-0 leading-tight">
                            <span className="text-xs font-bold text-text group-hover:text-primary transition-colors">
                                {t('hub.communitymanageoverview_163')}
                            </span>
                            <span className="text-[11px] text-text-muted mt-0.5 truncate">
                                {t('hub.communitymanageoverview_164')}
                            </span>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => onNavigate("manage-reports")}
                        className="p-3.5 rounded-xl bg-surface-inner/60 hover:bg-surface-inner border border-border/50 hover:border-primary/40 text-left transition-colors cursor-pointer flex items-center gap-3 group"
                    >
                        <div className="w-9 h-9 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                            <FontAwesomeIcon icon={faFlag} className="text-sm" />
                        </div>
                        <div className="flex flex-col min-w-0 leading-tight">
                            <span className="text-xs font-bold text-text group-hover:text-primary transition-colors">
                                {t('hub.communitymanageoverview_165')}
                            </span>
                            <span className="text-[11px] text-text-muted mt-0.5 truncate">
                                {t('hub.communitymanageoverview_166')}
                            </span>
                        </div>
                    </button>

                    {isOwnerOrAdmin && (
                        <button
                            type="button"
                            onClick={() => onNavigate("manage-settings")}
                            className="p-3.5 rounded-xl bg-surface-inner/60 hover:bg-surface-inner border border-border/50 hover:border-primary/40 text-left transition-colors cursor-pointer flex items-center gap-3 group"
                        >
                            <div className="w-9 h-9 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                                <FontAwesomeIcon icon={faGear} className="text-sm" />
                            </div>
                            <div className="flex flex-col min-w-0 leading-tight">
                                <span className="text-xs font-bold text-text group-hover:text-primary transition-colors">
                                    {t('hub.communitymanageoverview_167')}
                                </span>
                                <span className="text-[11px] text-text-muted mt-0.5 truncate">
                                    {t('hub.communitymanageoverview_168')}
                                </span>
                            </div>
                        </button>
                    )}
                </div>
            </div>

            {/* 5. RECENT OPERATIONAL ACTIVITY */}
            <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                        {t("hub.recentActivityTitle")}
                    </span>
                    <button
                        type="button"
                        onClick={() => onNavigate("manage-moderation")}
                        className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                        <span>{t('hub.communitymanageoverview_169')}</span>
                        <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
                    </button>
                </div>

                {recentActivity.length === 0 ? (
                    <EmptyState
                        variant="inner"
                        title={t("hub.noRecentActivityTitle")}
                        description={t("hub.noRecentActivityDesc")}
                        className="py-10"
                    />
                ) : (
                    <div className="divide-y divide-border/40 border border-border/60 bg-surface-inner/40 rounded-2xl overflow-hidden">
                        {recentActivity.map((item) => (
                            <div
                                key={item.id}
                                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-surface-hover/40 transition-colors text-xs"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                                    <span className="text-text font-medium truncate">
                                        {item.text}
                                    </span>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-text-faint text-[11px] tabular-nums">
                                        {item.time}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={item.onAction}
                                        className="px-2.5 py-1 rounded-lg bg-surface hover:bg-surface-hover border border-border/60 text-[11px] font-semibold text-text-muted hover:text-text cursor-pointer transition-colors"
                                    >
                                        {item.actionLabel}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
