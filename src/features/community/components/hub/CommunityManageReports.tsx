
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useMemo, useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { TabBar, EmptyState, Badge } from "@/shared/components/ui";
import { Flag as faFlag, X as faXmark, MicrophoneSlash as faMicrophoneSlash, Trash as faTrashCan } from "@phosphor-icons/react";
import { useReportsQuery, useProfilesListQuery } from "@/shared/api/useQueries";
import { extractReportList, reportsApi, communityMembersApi } from "@/shared/api";
import { toast } from "@/shared/store/useToastStore";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/features/auth";
import type { ViolationSeverity } from "@/shared/api/types";
import {
    formatViolationSeverityOptionLabel,
    getAllowedViolationSeverityOptions,
    resolveViolationSeverityPayload,
} from "@/features/admin/components/adminModerationConstants";

interface ReportItem {
    id: string;
    targetType: "post" | "comment" | "user";
    targetTitle: string;
    targetExcerpt: string;
    authorId?: string;
    authorName: string;
    authorHandle: string;
    reporterName: string;
    reason: string;
    description?: string;
    createdAt: string;
    status: "pending" | "resolved" | "dismissed";
}

interface CommunityManageReportsProps {
    communityId?: string;
    communityName: string;
    onNavigateRules: () => void;
    userRole?: "owner" | "admin" | "moderator" | "member";
}

export const CommunityManageReports = ({
    communityId,
}: CommunityManageReportsProps) => {
    const { t, language } = useTranslation();
    const isVi = language === "vi";
    const queryClient = useQueryClient();
    const authUser = useAuthStore((s) => s.user);
    const allowedSeverityOptions = getAllowedViolationSeverityOptions(authUser?.role);
    const [reportFilter, setReportFilter] = useState<"all" | "pending" | "resolved" | "dismissed">("all");
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
    const [reportSeverities, setReportSeverities] = useState<Record<string, ViolationSeverity | "">>({});

    const handleResolve = async (
        reportId: string,
        status: "resolved" | "dismissed",
        note: string,
        action?: "none" | "warning" | "content_removed" | "user_banned" | "no_action",
        muteAuthorId?: string
    ) => {
        try {
            setActionLoadingId(reportId);
            if (muteAuthorId && communityId) {
                await communityMembersApi.muteMember(communityId, muteAuthorId, { muteMinutes: 1440 });
                await queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            }
            const violationSeverity = resolveViolationSeverityPayload({
                status,
                selectedSeverity: reportSeverities[reportId],
                platformRole: authUser?.role,
            });
            await reportsApi.resolve(reportId, {
                status,
                moderatorNote: note,
                moderationAction: action,
                ...(violationSeverity ? { violationSeverity } : {}),
            });
            await queryClient.invalidateQueries({ queryKey: ["reports"] });
            if (action === "content_removed") {
                await queryClient.invalidateQueries({ queryKey: ["posts"] });
                await queryClient.invalidateQueries({ queryKey: ["comments"] });
            }
            toast.success(t("hub.toastReportResolved", { defaultValue: "Đã xử lý báo cáo." }));
        } catch (err) {
            console.error("Failed to resolve report:", err);
            toast.error(t("hub.toastReportResolveFailed", { defaultValue: "Không thể xử lý báo cáo. Vui lòng thử lại." }));
        } finally {
            setActionLoadingId(null);
        }
    };

    const { data: reportsData } = useReportsQuery(
        communityId ? { communityId } : undefined,
        { enabled: Boolean(communityId) }
    );

    const { data: profilesData } = useProfilesListQuery({ limit: 100 });
    const profilesMap = useMemo(() => {
        const map = new Map<string, { name: string; username: string; avatar: string }>();
        if (!profilesData) return map;
        interface RawProfile {
            id?: string | number;
            userId?: string | number;
            displayName?: string;
            name?: string;
            username?: string;
            avatarUrl?: string;
            avatar?: string;
        }
        const rawProfiles: RawProfile[] = Array.isArray(profilesData)
            ? (profilesData as RawProfile[])
            : (profilesData as { data?: RawProfile[]; items?: RawProfile[] } | undefined)?.data
              || (profilesData as { data?: RawProfile[]; items?: RawProfile[] } | undefined)?.items
              || [];
        for (const p of rawProfiles) {
            const uid = String(p.id || p.userId || "");
            if (uid) {
                map.set(uid, {
                    name: String(p.displayName || p.name || p.username || ""),
                    username: String(p.username || p.name || ""),
                    avatar: String(p.avatarUrl || p.avatar || ""),
                });
            }
        }
        return map;
    }, [profilesData]);

    const reports: ReportItem[] = useMemo(() => {
        interface RawReportRecord {
            id: string;
            communityId?: string;
            reporterId?: string;
            reporter?: { name?: string; username?: string };
            targetType?: string;
            targetId?: string;
            postId?: string;
            commentId?: string;
            post?: { id?: string; title?: string; content?: string; authorId?: string; author?: { name?: string; username?: string } };
            comment?: { id?: string; content?: string; authorId?: string; author?: { name?: string; username?: string } };
            targetAuthor?: { name?: string; username?: string };
            targetUser?: { name?: string; username?: string };
            reason?: string;
            description?: string;
            status?: string;
            createdAt?: string;
            moderatorNote?: string;
            resolutionNote?: string;
        }
        const items = extractReportList(reportsData) as RawReportRecord[];
        const filteredByCommunity = communityId
            ? items.filter((r) => !r.communityId || r.communityId === communityId)
            : items;
        return filteredByCommunity.map((r) => {
            const reporterProfile = r.reporterId ? profilesMap.get(r.reporterId) : undefined;
            const reporterHandle = r.reporter?.username
                ? `@${r.reporter.username}`
                : reporterProfile?.username
                ? `@${reporterProfile.username}`
                : r.reporter?.name || reporterProfile?.name || (r.reporterId ? `@user_${r.reporterId.slice(0, 6)}` : t("hub.reporterFallback"));

            const contentAuthorObj = r.post?.author || r.comment?.author || r.targetAuthor || r.targetUser;
            const contentAuthorId = r.post?.authorId || r.comment?.authorId || (r.targetType === "user" ? r.targetId : undefined);
            const contentAuthorProfile = contentAuthorId ? profilesMap.get(contentAuthorId) : undefined;
            const authorName =
                contentAuthorObj?.name ||
                contentAuthorObj?.username ||
                contentAuthorProfile?.name ||
                contentAuthorProfile?.username ||
                (contentAuthorId ? t("hub.userWithId", { id: contentAuthorId.slice(0, 6) }) : "");
            const authorHandle = contentAuthorObj?.username
                ? `@${contentAuthorObj.username}`
                : contentAuthorProfile?.username
                ? `@${contentAuthorProfile.username}`
                : authorName;

            const targetType = (r.targetType || (r.postId ? "post" : r.commentId ? "comment" : "user")) as "post" | "comment" | "user";
            const targetTitle =
                r.post?.title ||
                (targetType === "user"
                    ? t("hub.reportedUserTitle", { target: r.targetUser?.username || r.targetId || t("hub.accountFallback") })
                    : targetType === "post"
                    ? t("hub.postNumber", { id: (r.post?.id || r.postId || r.targetId || r.id).slice(0, 8) })
                    : t("hub.commentNumber", { id: (r.comment?.id || r.commentId || r.targetId || r.id).slice(0, 8) }));
            const targetExcerpt =
                r.post?.content?.slice(0, 120) ||
                r.comment?.content?.slice(0, 120) ||
                r.reason ||
                t("hub.reportContentUnavailable");
            const status = (
                r.status === "resolved" ? "resolved" : r.status === "dismissed" ? "dismissed" : "pending"
            ) as "pending" | "resolved" | "dismissed";

            return {
                id: r.id,
                targetType,
                targetTitle,
                targetExcerpt,
                authorId: contentAuthorId,
                authorName,
                authorHandle,
                reporterName: reporterHandle,
                reason: r.reason || t("hub.reportReasonUnspecified"),
                description: r.description,
                createdAt: r.createdAt ? new Date(r.createdAt).toLocaleDateString(isVi ? "vi-VN" : "en-US", { hour: '2-digit', minute: '2-digit' }) : t("hub.communitymanagemoderation_83"),
                status,
            };
        });
    }, [reportsData, profilesMap, isVi, communityId, t]);

    const reportFilterItems = (["all", "pending", "resolved", "dismissed"] as const).map((mode) => {
        const label =
            mode === "all"
                ? t("hub.communitymanagemoderation_105")
                : mode === "pending"
                  ? t("hub.communitymanagemoderation_106")
                  : mode === "resolved"
                    ? t("hub.communitymanagemoderation_107")
                    : t("hub.communitymanagemoderation_108");
        return {
            id: mode,
            label,
        };
    });

    const filteredReports = reports.filter((r) => reportFilter === "all" || r.status === reportFilter);

    return (
        <div className="w-full flex flex-col gap-5 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col gap-0.5 pb-1">
                <h1 className="text-lg font-extrabold text-text">
                    {t("hub.manageReportsTitle")}
                </h1>
                <p className="text-xs text-text-muted">
                    {t("hub.manageReportsSubtitle")}
                </p>
            </div>

            <div className="flex flex-col gap-4">
                {/* Filter Tabs */}
                <TabBar
                    items={reportFilterItems}
                    value={reportFilter}
                    onChange={setReportFilter}
                    ariaLabel={t("hub.manageReportsTitle")}
                    variant="segmented"
                    layout="scroll"
                    size="sm"
                    className="w-fit self-start"
                />

                {/* Report List */}
                <div className="flex flex-col gap-3">
                    {filteredReports.length === 0 ? (
                        <EmptyState
                            variant="inner"
                            icon={<FontAwesomeIcon icon={faFlag} />}
                            title={t("hub.noReportsFound")}
                            className="py-12 border-0"
                        />
                    ) : (
                        filteredReports.map((report) => (
                            <div
                                key={report.id}
                                className="p-4 rounded-2xl bg-surface-inner/60 flex flex-col gap-3"
                            >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-2">
                                        <Badge variant="danger" className="capitalize">
                                            {report.targetType}
                                        </Badge>
                                        <Badge
                                            variant={
                                                report.status === "resolved"
                                                    ? "success"
                                                    : report.status === "dismissed"
                                                      ? "neutral"
                                                      : "warning"
                                            }
                                        >
                                            {report.status === "resolved"
                                                ? t("hub.communitymanagemoderation_107")
                                                : report.status === "dismissed"
                                                  ? t("hub.communitymanagemoderation_108")
                                                  : t("hub.communitymanagemoderation_106")}
                                        </Badge>
                                    </div>
                                    <span className="text-[11px] text-text-faint tabular-nums">{report.createdAt}</span>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <h3 className="text-sm font-bold text-text">{report.targetTitle}</h3>
                                    <p className="text-xs text-text-muted line-clamp-2 leading-relaxed">
                                        "{report.targetExcerpt}"
                                    </p>
                                </div>

                                <div className="flex items-center gap-4 text-xs text-text-muted flex-wrap">
                                    {report.authorHandle && (
                                        <div className="flex items-center gap-1.5">
                                            <span>{t("hub.reportAuthorLabel")}</span>
                                            <span className="text-text font-semibold">{report.authorHandle}</span>
                                        </div>
                                    )}
                                    <div className="flex items-center gap-1.5">
                                        <span>{t("hub.reportedByLabel")}</span>
                                        <span className="text-primary font-semibold">{report.reporterName}</span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-0.5">
                                    <div className="flex items-start gap-2">
                                        <FontAwesomeIcon icon={faFlag} className="text-xs text-amber-500 mt-0.5 shrink-0" />
                                        <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">{report.reason}</span>
                                    </div>
                                    {report.description && (
                                        <p className="text-xs text-text-muted pl-5">{report.description}</p>
                                    )}
                                </div>

                                {report.status === "pending" && (
                                    <div className="flex items-center gap-2 pt-3 flex-wrap">
                                        {allowedSeverityOptions.length > 0 && (
                                            <select
                                                aria-label={t("admin.reports.severityAria", { defaultValue: "Violation severity" })}
                                                value={reportSeverities[report.id] ?? ""}
                                                onChange={(e) =>
                                                    setReportSeverities((prev) => ({
                                                        ...prev,
                                                        [report.id]: e.target.value as ViolationSeverity | "",
                                                    }))
                                                }
                                                disabled={actionLoadingId === report.id}
                                                className="px-2.5 py-1.5 rounded-lg bg-surface border border-border/70 text-xs font-medium text-text focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                                            >
                                                <option value="">
                                                    {t("admin.reports.severityNone", { defaultValue: "No DTT penalty" })}
                                                </option>
                                                {allowedSeverityOptions.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>
                                                        {formatViolationSeverityOptionLabel(opt, t)}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                        <button
                                            type="button"
                                            disabled={actionLoadingId === report.id}
                                            onClick={() => handleResolve(report.id, "dismissed", t("hub.reportDismissNote"), "no_action")}
                                            className="px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-hover text-xs font-semibold text-text-muted hover:text-text transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                                        >
                                            <FontAwesomeIcon icon={faXmark} /> {t("hub.communitymanagemoderation_111")}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={actionLoadingId === report.id}
                                            onClick={() => handleResolve(report.id, "resolved", t("hub.reportWarnNote"), "warning", report.authorId)}
                                            className="px-3 py-1.5 rounded-lg bg-amber-500/12 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
                                        >
                                            <FontAwesomeIcon icon={faMicrophoneSlash} /> {t("hub.communitymanagemoderation_113")}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={actionLoadingId === report.id}
                                            onClick={() => handleResolve(report.id, "resolved", t("hub.reportRemoveNote"), "content_removed")}
                                            className="px-3 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ml-auto disabled:opacity-50"
                                        >
                                            <FontAwesomeIcon icon={faTrashCan} /> {t("hub.communitymanagemoderation_115")}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};
