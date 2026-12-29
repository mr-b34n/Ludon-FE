import { useCallback, useEffect, useState } from "react";
import {
    ArrowsClockwise,
    CaretLeft,
    CaretRight,
    ClipboardText,
} from "@phosphor-icons/react";
import {
    adminAuditApi,
    type AdminAuditLogItem,
    type AdminAuditPageResponse,
} from "../api/adminAudit.api";
import {
    ADMIN_TABLE_CLASS,
    ADMIN_TD_CLASS,
    ADMIN_TH_CLASS,
    ADMIN_THEAD_CLASS,
    ADMIN_TR_CLASS,
    AdminStatusDot,
    AdminTableFrame,
    type AdminStatusTone,
} from "./AdminTablePrimitives";
import {
    EmptyState,
    ErrorState,
    SearchInput,
    Spinner,
    TabBar,
} from "@/shared/components/ui";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { cn } from "@/shared/utils/cn";

type AuditCategory =
    | "all"
    | "report"
    | "brigade_incident"
    | "user"
    | "community"
    | "feedback"
    | "system";

const PAGE_SIZE = 20;

const CATEGORY_OPTIONS: Array<{ id: AuditCategory; labelKey: string; fallback: string }> = [
    { id: "all", labelKey: "admin.audit.filterAll", fallback: "All" },
    { id: "report", labelKey: "admin.audit.filterReports", fallback: "Reports" },
    { id: "brigade_incident", labelKey: "admin.audit.filterBrigade", fallback: "Brigade" },
    { id: "user", labelKey: "admin.audit.filterUsers", fallback: "Users & Badges" },
    { id: "community", labelKey: "admin.audit.filterCommunities", fallback: "Communities" },
    { id: "feedback", labelKey: "admin.audit.filterFeedback", fallback: "Feedback" },
    { id: "system", labelKey: "admin.audit.filterSystem", fallback: "Announcements" },
];

function getActionTone(action: string): AdminStatusTone {
    if (
        action.endsWith(".deleted") ||
        action.endsWith(".suspended") ||
        action.endsWith(".revoked")
    ) {
        return "rose";
    }
    if (action.endsWith(".archived") || action.endsWith(".dismissed")) {
        return "amber";
    }
    if (
        action.endsWith(".resolved") ||
        action.endsWith(".reactivated") ||
        action.endsWith(".granted")
    ) {
        return "emerald";
    }
    if (action.startsWith("announcement.")) {
        return "sky";
    }
    return "neutral";
}

function formatShortId(value: string | null): string | null {
    if (!value) return null;
    if (value.length <= 14) return value;
    return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function getMetadataChips(metadata: Record<string, unknown> | undefined): string[] {
    if (!metadata || typeof metadata !== "object") return [];
    const chips: string[] = [];
    for (const [key, val] of Object.entries(metadata)) {
        if (val === null || val === undefined || val === "") continue;
        if (typeof val === "boolean") {
            if (val) chips.push(key);
            continue;
        }
        if (typeof val === "string" || typeof val === "number") {
            chips.push(`${key}: ${String(val)}`);
        }
    }
    return chips.slice(0, 3);
}

export interface AdminAuditLogPanelProps {
    initialResponse?: AdminAuditPageResponse | null;
    initialError?: string | null;
}

export function AdminAuditLogPanel({
    initialResponse,
    initialError,
}: AdminAuditLogPanelProps) {
    const { t } = useTranslation();
    const isControlled =
        initialResponse !== undefined || initialError !== undefined;

    const [items, setItems] = useState<AdminAuditLogItem[]>(
        initialResponse?.data ?? []
    );
    const [meta, setMeta] = useState<AdminAuditPageResponse["meta"] | null>(
        initialResponse?.meta ?? null
    );
    const [page, setPage] = useState(1);
    const [category, setCategory] = useState<AuditCategory>("all");
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 250);
    const [loading, setLoading] = useState(!isControlled);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(initialError ?? null);

    const loadLogs = useCallback(
        async (isManual = false) => {
            if (isManual) setRefreshing(true);
            else setLoading(true);
            setError(null);
            try {
                const res = await adminAuditApi.list({
                    page,
                    limit: PAGE_SIZE,
                    targetType: category === "all" ? undefined : category,
                    search: debouncedSearch.trim() || undefined,
                });
                setItems(Array.isArray(res?.data) ? res.data : []);
                setMeta(res?.meta ?? null);
            } catch (err: unknown) {
                setError(
                    err instanceof Error && err.message
                        ? err.message
                        : t("admin.audit.loadError", {
                              defaultValue: "Failed to load audit logs.",
                          })
                );
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [page, category, debouncedSearch, t]
    );

    useEffect(() => {
        if (isControlled) return;
        let cancelled = false;
        void Promise.resolve().then(() => {
            if (!cancelled) void loadLogs(false);
        });
        return () => {
            cancelled = true;
        };
    }, [isControlled, loadLogs]);

    const handleCategoryChange = (next: AuditCategory) => {
        setCategory(next);
        setPage(1);
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        setPage(1);
    };

    const total = meta?.total ?? items.length;
    const totalPages = meta?.totalPages ?? 1;
    const fromIdx = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
    const toIdx = Math.min(total, page * PAGE_SIZE);

    return (
        <section className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-5 space-y-4">
            {/* Header & Standard TabBar */}
            <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                        <h2 className="text-sm font-semibold text-text tabular-nums truncate">
                            {t("admin.audit.heading", {
                                count: total,
                                defaultValue: "Admin actions ({count})",
                            })}
                        </h2>
                        {(refreshing || (loading && items.length > 0)) && (
                            <Spinner size="xs" className="text-text-faint shrink-0" />
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <SearchInput
                            value={search}
                            onChange={handleSearchChange}
                            onClear={() => handleSearchChange("")}
                            placeholder={t("admin.audit.searchPlaceholder", {
                                defaultValue: "Search actor, target, action…",
                            })}
                            className="w-full sm:w-64"
                            inputClassName="text-[13px] py-1.5"
                        />
                        <button
                            type="button"
                            disabled={refreshing}
                            onClick={() => void loadLogs(true)}
                            aria-label={t("admin.audit.refresh", {
                                defaultValue: "Refresh",
                            })}
                            className="h-8 px-2.5 rounded-lg border border-border/65 bg-transparent hover:bg-surface-hover/70 text-xs font-medium text-text flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 transition-colors"
                        >
                            <ArrowsClockwise
                                className={cn("size-3.5", refreshing && "animate-spin")}
                            />
                            <span className="hidden sm:inline">
                                {t("admin.audit.refresh", { defaultValue: "Refresh" })}
                            </span>
                        </button>
                    </div>
                </div>

                <TabBar<AuditCategory>
                    items={CATEGORY_OPTIONS.map((opt) => ({
                        id: opt.id,
                        label: t(opt.labelKey, { defaultValue: opt.fallback }),
                    }))}
                    value={category}
                    onChange={handleCategoryChange}
                    ariaLabel={t("admin.audit.filterAria", {
                        defaultValue: "Filter audit logs by category",
                    })}
                    variant="segmented"
                    layout="wrap"
                    size="sm"
                />
            </div>

            {/* Unified Fixed-Height Table */}
            <AdminTableFrame
                loading={loading}
                hasRows={items.length > 0}
                loadingText={t("admin.audit.loading", {
                    defaultValue: "Loading audit logs…",
                })}
                error={
                    error ? (
                        <ErrorState
                            variant="rose"
                            title={t("admin.audit.loadError", {
                                defaultValue: "Failed to load audit logs.",
                            })}
                            message={error}
                            onRetry={() => void loadLogs(true)}
                            retryLabel={t("admin.overview.retry", { defaultValue: "Retry" })}
                        />
                    ) : undefined
                }
                empty={
                    <EmptyState
                        variant="plain"
                        icon={<ClipboardText className="size-8 text-text-faint" />}
                        title={t("admin.audit.empty", {
                            defaultValue: "No audit logs recorded yet.",
                        })}
                    />
                }
            >
                <table className={cn(ADMIN_TABLE_CLASS, "min-w-[820px]")}>
                    <thead className={ADMIN_THEAD_CLASS}>
                        <tr>
                            <th className={cn(ADMIN_TH_CLASS, "w-[118px]")}>
                                {t("admin.audit.colTime", { defaultValue: "Time" })}
                            </th>
                            <th className={cn(ADMIN_TH_CLASS, "w-[175px]")}>
                                {t("admin.audit.colAction", { defaultValue: "Action" })}
                            </th>
                            <th className={cn(ADMIN_TH_CLASS, "w-[195px]")}>
                                {t("admin.audit.colActor", { defaultValue: "Actor" })}
                            </th>
                            <th className={cn(ADMIN_TH_CLASS, "w-[175px]")}>
                                {t("admin.audit.colTargetOnly", { defaultValue: "Target" })}
                            </th>
                            <th className={ADMIN_TH_CLASS}>
                                {t("admin.audit.colDetails", { defaultValue: "Details" })}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.map((log) => {
                            const actionKey = log.action.replace(/\./g, "_");
                            const actionLabel = t(`admin.audit.actions.${actionKey}`, {
                                defaultValue: log.action,
                            });
                            const chips = getMetadataChips(log.metadata);
                            const shortTarget = formatShortId(log.targetId);
                            const exactTime = new Date(log.createdAt).toLocaleString();

                            return (
                                <tr key={log.id} className={ADMIN_TR_CLASS}>
                                    <td
                                        className={cn(
                                            ADMIN_TD_CLASS,
                                            "text-xs text-text-muted tabular-nums whitespace-nowrap"
                                        )}
                                        title={exactTime}
                                    >
                                        {formatTimeAgo(log.createdAt, t)}
                                    </td>
                                    <td className={ADMIN_TD_CLASS}>
                                        <AdminStatusDot
                                            tone={getActionTone(log.action)}
                                            label={actionLabel}
                                            muted
                                            className="max-w-full"
                                        />
                                    </td>
                                    <td className={ADMIN_TD_CLASS}>
                                        <div className="min-w-0 leading-tight">
                                            <p
                                                className="text-[13px] font-medium text-text truncate"
                                                title={log.actorEmail || log.actorId || undefined}
                                            >
                                                {log.actorEmail ||
                                                    formatShortId(log.actorId) ||
                                                    "—"}
                                            </p>
                                            <p className="text-[11px] text-text-faint uppercase mt-0.5 truncate">
                                                {log.actorRole}
                                            </p>
                                        </div>
                                    </td>
                                    <td className={ADMIN_TD_CLASS}>
                                        {log.targetType || shortTarget ? (
                                            <div className="min-w-0 leading-tight">
                                                <p className="font-mono text-[11px] text-text-muted truncate">
                                                    {log.targetType || "—"}
                                                </p>
                                                {shortTarget && (
                                                    <p
                                                        className="font-mono text-[11px] text-text-faint truncate mt-0.5"
                                                        title={log.targetId || undefined}
                                                    >
                                                        #{shortTarget}
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-text-faint">—</span>
                                        )}
                                    </td>
                                    <td className={ADMIN_TD_CLASS}>
                                        <div className="min-w-0 space-y-1">
                                            {log.summary ? (
                                                <p
                                                    className="text-[13px] text-text truncate"
                                                    title={log.summary}
                                                >
                                                    {log.summary}
                                                </p>
                                            ) : chips.length === 0 ? (
                                                <span className="text-text-faint">—</span>
                                            ) : null}
                                            {chips.length > 0 && (
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    {chips.map((chip) => (
                                                        <span
                                                            key={chip}
                                                            className="px-1.5 py-0.5 rounded bg-surface-inner text-[11px] text-text-muted font-mono truncate max-w-full"
                                                        >
                                                            {chip}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </AdminTableFrame>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="pt-3.5 border-t border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-text-muted">
                    <span className="tabular-nums">
                        {t("admin.audit.showingRange", {
                            from: fromIdx,
                            to: toIdx,
                            total,
                            defaultValue: "Showing {from}–{to} of {total}",
                        })}
                    </span>
                    <div className="flex items-center gap-2">
                        <span className="tabular-nums text-text-faint mr-1">
                            {t("admin.users.pageOf", {
                                page,
                                totalPages,
                                defaultValue: "Page {page} / {totalPages}",
                            })}
                        </span>
                        <button
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="h-8 px-2.5 rounded-lg border border-border/65 bg-transparent hover:bg-surface-hover/70 disabled:opacity-40 disabled:cursor-not-allowed text-text text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                            <CaretLeft weight="bold" className="size-3.5" />
                            <span>
                                {t("admin.users.prevPage", {
                                    defaultValue: "Previous",
                                })}
                            </span>
                        </button>
                        <button
                            type="button"
                            disabled={page >= totalPages}
                            onClick={() =>
                                setPage((p) => Math.min(totalPages, p + 1))
                            }
                            className="h-8 px-2.5 rounded-lg border border-border/65 bg-transparent hover:bg-surface-hover/70 disabled:opacity-40 disabled:cursor-not-allowed text-text text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                            <span>
                                {t("admin.users.nextPage", {
                                    defaultValue: "Next",
                                })}
                            </span>
                            <CaretRight weight="bold" className="size-3.5" />
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}
