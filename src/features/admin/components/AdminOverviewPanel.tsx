import { useCallback, useEffect, useRef, useState } from "react";
import {
    ArrowsClockwise,
    Bug,
    CaretDown,
    CaretRight,
    Cloud,
    Cpu,
    Database,
    EnvelopeSimple,
    Flag,
    GameController,
    Globe,
    Pause,
    Play,
    ShieldWarning,
    WarningCircle,
    WifiHigh,
} from "@phosphor-icons/react";
import {
    ADMIN_THRESHOLDS,
    adminMetricsApi,
    extractReportTotal,
    formatCompactNumber,
    formatErrorRatePct,
    formatUptime,
    type AdminQueueCounts,
    type IntegrationStatus,
    type SystemMetricsSnapshot,
} from "../api/adminMetrics.api";
import {
    ActivityBarChart,
    HttpTrafficComboChart,
    MiniSparkline,
    ShareTrack,
    ThresholdMeter,
    type ActivityChartMode,
    type TelemetryTone,
} from "./AdminTelemetryPrimitives";
import { credibilityApi, feedbackApi, reportsApi } from "@/shared/api";
import { Badge, EmptyState, Spinner } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

export type OverviewQueueTarget = "reports" | "credibility" | "feedback";

export interface AdminOverviewPanelProps {
    onNavigateTab?: (tab: OverviewQueueTarget) => void;
    initialMetrics?: SystemMetricsSnapshot | null;
    initialError?: string | null;
    initialQueues?: AdminQueueCounts;
    onQueuesUpdate?: (queues: AdminQueueCounts) => void;
}

interface MetricHistory {
    p95: number[];
    heapPct: number[];
    reqDelta: number[];
    online: number[];
}

const POLL_INTERVAL_MS = 15_000;
const MAX_HISTORY = 16;
const SQL_COLLAPSE_LENGTH = 140;
const DEFAULT_VISIBLE_ROUTES = 5;

function formatClockTime(iso: string): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });
}

function formatMs(value: number): string {
    return Number.isFinite(value) ? value.toFixed(1) : "—";
}

function appendBounded(prev: number[], value: number): number[] {
    if (!Number.isFinite(value)) return prev;
    const next = [...prev, value];
    return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

function ServiceStatusLabel({
    status,
    healthy,
    danger = false,
    muted = false,
}: {
    status: string;
    healthy: boolean;
    danger?: boolean;
    muted?: boolean;
}) {
    if (healthy) {
        return (
            <span
                className={cn(
                    "inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap",
                    muted ? "text-text-faint" : "text-text-muted"
                )}
            >
                <span
                    aria-hidden="true"
                    className={cn(
                        "size-1.5 rounded-full",
                        muted ? "bg-text-faint/55" : "bg-emerald-500"
                    )}
                />
                <span>{status}</span>
            </span>
        );
    }
    return (
        <Badge variant={danger ? "danger" : "warning"} size="xs" uppercase>
            {status}
        </Badge>
    );
}

type ResolvedIntegrationState = "healthy" | "degraded" | "offline" | "idle";

function resolveIntegrationState(data: {
    status: IntegrationStatus;
    configured: boolean;
    calls: number;
    errors: number;
}): ResolvedIntegrationState {
    if (!data.configured && data.status === "unconfigured") return "offline";
    if (data.status === "dev_noop") return "idle";
    if (data.status === "degraded" || data.errors > 0) return "degraded";
    if (data.calls === 0 || data.status === "idle") return "idle";
    return "healthy";
}

function formatProxyProtocolLabel(
    target: unknown,
    formatWithProtocol: (protocol: string) => string,
    genericLabel: string
): string {
    if (typeof target !== "string" || !target.trim()) return genericLabel;
    const match = /^([a-z0-9+.-]+):\/\//i.exec(target.trim());
    if (!match) return genericLabel;
    const raw = match[1].toLowerCase();
    const normalized =
        raw === "socks5h" || raw === "socks5"
            ? "SOCKS5"
            : raw === "socks4a" || raw === "socks4"
            ? "SOCKS4"
            : raw.toUpperCase();
    return formatWithProtocol(normalized);
}

function splitHttpRoute(route: string): { method: string | null; path: string } {
    const match = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(.+)$/.exec(route);
    if (!match) return { method: null, path: route };
    return { method: match[1], path: match[2] };
}

export function AdminOverviewPanel({
    onNavigateTab,
    initialMetrics,
    initialError,
    initialQueues,
    onQueuesUpdate,
}: AdminOverviewPanelProps) {
    const { t } = useTranslation();

    const isControlledSnapshot =
        initialMetrics !== undefined ||
        initialError !== undefined ||
        initialQueues !== undefined;

    const [metrics, setMetrics] = useState<SystemMetricsSnapshot | null>(
        initialMetrics ?? null
    );
    const [loadError, setLoadError] = useState<string | null>(
        initialError ?? null
    );
    const [loading, setLoading] = useState<boolean>(!isControlledSnapshot);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
    const [pulseMode, setPulseMode] = useState<ActivityChartMode>("activity");
    const [showAllRoutes, setShowAllRoutes] = useState<boolean>(false);
    const [expandedSqlKeys, setExpandedSqlKeys] = useState<Record<string, boolean>>({});
    const [queues, setQueues] = useState<AdminQueueCounts>(
        initialQueues ?? {
            pendingReports: null,
            openBrigade: null,
            openFeedback: null,
        }
    );
    const [history, setHistory] = useState<MetricHistory>(() =>
        initialMetrics
            ? {
                  p95: [initialMetrics.http.p95LatencyMs],
                  heapPct: [initialMetrics.process.memory.heapUsedPct],
                  reqDelta: [],
                  online: initialMetrics.websocket
                      ? [initialMetrics.websocket.onlineUsers]
                      : [],
              }
            : { p95: [], heapPct: [], reqDelta: [], online: [] }
    );

    const prevTotalRequestsRef = useRef<number | null>(
        initialMetrics ? initialMetrics.http.totalRequests : null
    );
    const lastSampleAtRef = useRef<number | null>(null);
    const onQueuesUpdateRef = useRef(onQueuesUpdate);
    useEffect(() => {
        onQueuesUpdateRef.current = onQueuesUpdate;
    }, [onQueuesUpdate]);

    const fetchOverview = useCallback(
        async (isManual = false) => {
            if (isManual) setRefreshing(true);
            const [metricsRes, reportsRes, brigadeRes, feedbackRes] =
                await Promise.allSettled([
                    adminMetricsApi.getSystemMetrics(),
                    reportsApi.getAll({ status: "pending", limit: 1 }),
                    credibilityApi.getBrigadeIncidents({ status: "open", limit: 1 }),
                    feedbackApi.getAll({ status: "open", page: 1, limit: 1 }),
                ]);

            if (metricsRes.status === "fulfilled") {
                const snap = metricsRes.value;
                setMetrics(snap);
                setLoadError(null);

                const now = Date.now();
                const shouldAppendSample =
                    lastSampleAtRef.current === null ||
                    now - lastSampleAtRef.current >= 5_000;

                if (shouldAppendSample) {
                    lastSampleAtRef.current = now;
                    const prevReq = prevTotalRequestsRef.current;
                    const reqDelta =
                        prevReq !== null && snap.http.totalRequests >= prevReq
                            ? snap.http.totalRequests - prevReq
                            : null;
                    prevTotalRequestsRef.current = snap.http.totalRequests;

                    setHistory((prev) => ({
                        p95: appendBounded(prev.p95, snap.http.p95LatencyMs),
                        heapPct: appendBounded(prev.heapPct, snap.process.memory.heapUsedPct),
                        reqDelta:
                            reqDelta !== null
                                ? appendBounded(prev.reqDelta, reqDelta)
                                : prev.reqDelta,
                        online: snap.websocket
                            ? appendBounded(prev.online, snap.websocket.onlineUsers)
                            : prev.online,
                    }));
                }
            } else {
                const err = metricsRes.reason;
                setLoadError(
                    err instanceof Error && err.message
                        ? err.message
                        : t("admin.overview.loadError", {
                              defaultValue: "Failed to load system metrics.",
                          })
                );
            }

            const nextQueues: AdminQueueCounts = {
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
            };

            setQueues(nextQueues);
            onQueuesUpdateRef.current?.(nextQueues);

            setLoading(false);
            setRefreshing(false);
        },
        [t]
    );

    useEffect(() => {
        if (isControlledSnapshot) return;
        let cancelled = false;
        void Promise.resolve().then(() => {
            if (!cancelled) void fetchOverview(false);
        });
        return () => {
            cancelled = true;
        };
    }, [isControlledSnapshot, fetchOverview]);

    useEffect(() => {
        if (isControlledSnapshot || !autoRefresh) return;
        const timer = window.setInterval(() => {
            if (typeof document !== "undefined" && document.hidden) return;
            void fetchOverview(false);
        }, POLL_INTERVAL_MS);
        return () => window.clearInterval(timer);
    }, [isControlledSnapshot, autoRefresh, fetchOverview]);

    if (loading && !metrics) {
        return (
            <div className="rounded-lg bg-surface border border-border/70 p-12 text-center flex flex-col items-center gap-2.5 text-xs text-text-muted">
                <Spinner size="md" className="text-primary" />
                <span>
                    {t("admin.overview.loading", {
                        defaultValue: "Loading system metrics…",
                    })}
                </span>
            </div>
        );
    }

    if (loadError && !metrics) {
        return (
            <div className="rounded-lg bg-surface border border-border/70 p-8 text-center space-y-3">
                <div className="inline-flex items-center gap-2 text-rose-600 dark:text-rose-400 text-sm font-medium">
                    <WarningCircle className="size-5 shrink-0" />
                    <span>{loadError}</span>
                </div>
                <div>
                    <button
                        type="button"
                        onClick={() => void fetchOverview(true)}
                        className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-medium cursor-pointer"
                    >
                        {t("admin.overview.retry", { defaultValue: "Retry" })}
                    </button>
                </div>
            </div>
        );
    }

    if (!metrics) return null;

    const statusMeta =
        metrics.status === "error"
            ? {
                  label: t("admin.overview.critical", { defaultValue: "Critical" }),
                  pill: "bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-400",
                  dot: "bg-rose-500",
                  alertSurface: "bg-rose-500/8 border-rose-500/30",
                  alertText: "text-rose-600 dark:text-rose-400",
              }
            : metrics.status === "warning"
            ? {
                  label: t("admin.overview.warning", { defaultValue: "Warning" }),
                  pill: "bg-amber-500/12 border-amber-500/30 text-amber-700 dark:text-amber-400",
                  dot: "bg-amber-500",
                  alertSurface: "bg-amber-500/8 border-amber-500/30",
                  alertText: "text-amber-700 dark:text-amber-400",
              }
            : {
                  label: t("admin.overview.healthy", { defaultValue: "Healthy" }),
                  pill: "bg-transparent border-border-subtle/90 text-text",
                  dot: "bg-emerald-500",
                  alertSurface: "bg-surface border-border-subtle/90",
                  alertText: "text-emerald-700 dark:text-emerald-400",
              };

    const errorRatePct = formatErrorRatePct(
        metrics.http.status5xx,
        metrics.http.totalRequests
    );
    const errorRateNumeric =
        metrics.http.totalRequests > 0
            ? (metrics.http.status5xx / metrics.http.totalRequests) * 100
            : 0;
    const errorRateTone: TelemetryTone =
        errorRateNumeric >= ADMIN_THRESHOLDS.httpErrorRateWarnPct
            ? "danger"
            : metrics.http.status5xx > 0
            ? "warning"
            : "neutral";

    const p95Tone: TelemetryTone =
        metrics.http.p95LatencyMs >= metrics.http.slowThresholdMs
            ? "warning"
            : "accent";

    const heapTone: TelemetryTone =
        metrics.process.memory.heapUsedPct >= ADMIN_THRESHOLDS.heapDangerPct
            ? "danger"
            : metrics.process.memory.heapUsedPct >= ADMIN_THRESHOLDS.heapWarnPct
            ? "warning"
            : "neutral";

    const dbActive = Math.max(0, metrics.db.pool.total - metrics.db.pool.idle);
    const dbPoolPct =
        metrics.db.pool.max > 0 ? (dbActive / metrics.db.pool.max) * 100 : 0;
    const dbPoolWarn =
        metrics.db.pool.waiting > 0 ||
        (metrics.db.pool.max >= 10 && dbPoolPct >= ADMIN_THRESHOLDS.poolWarnPct) ||
        dbPoolPct >= ADMIN_THRESHOLDS.poolDangerPct;
    const dbWarn =
        metrics.db.status !== "up" ||
        dbPoolWarn ||
        metrics.db.latencyMs >= ADMIN_THRESHOLDS.dbPingWarnMs;
    const redisWarn =
        metrics.redis.auth !== "up" ||
        metrics.redis.cache === "down" ||
        metrics.redis.latencyMs >= ADMIN_THRESHOLDS.redisPingWarnMs;
    const eventLoopWarn =
        metrics.process.eventLoopDelayMs.p99 >= ADMIN_THRESHOLDS.eventLoopP99WarnMs;

    const queueValues = [
        queues.pendingReports,
        queues.openBrigade,
        queues.openFeedback,
    ];
    const hasAnyQueueCount = queueValues.some((v) => v !== null);
    const totalPendingActions = hasAnyQueueCount
        ? queueValues.reduce<number>((sum, v) => sum + (v ?? 0), 0)
        : null;
    const urgentQueueCount = (queues.pendingReports ?? 0) + (queues.openBrigade ?? 0);

    const pendingBreakdownParts: string[] = [];
    if ((queues.pendingReports ?? 0) > 0) {
        pendingBreakdownParts.push(
            `${queues.pendingReports} ${t("admin.overview.shortReports", { defaultValue: "reports" })}`
        );
    }
    if ((queues.openBrigade ?? 0) > 0) {
        pendingBreakdownParts.push(
            `${queues.openBrigade} ${t("admin.overview.shortBrigade", { defaultValue: "brigade" })}`
        );
    }
    if ((queues.openFeedback ?? 0) > 0) {
        pendingBreakdownParts.push(
            `${queues.openFeedback} ${t("admin.overview.shortFeedback", { defaultValue: "feedback" })}`
        );
    }

    const queueRows: Array<{
        id: OverviewQueueTarget;
        label: string;
        count: number | null;
        icon: typeof Flag;
        activeAccent: string;
        countColor: string;
    }> = [
        {
            id: "reports",
            label: t("admin.overview.pendingReports", {
                defaultValue: "Pending reports",
            }),
            count: queues.pendingReports,
            icon: Flag,
            activeAccent: "text-rose-600 dark:text-rose-400",
            countColor: "text-rose-600 dark:text-rose-400",
        },
        {
            id: "credibility",
            label: t("admin.overview.openBrigade", {
                defaultValue: "Open Brigade incidents",
            }),
            count: queues.openBrigade,
            icon: ShieldWarning,
            activeAccent: "text-amber-700 dark:text-amber-400",
            countColor: "text-amber-700 dark:text-amber-400",
        },
        {
            id: "feedback",
            label: t("admin.overview.openFeedback", {
                defaultValue: "Open feedback",
            }),
            count: queues.openFeedback,
            icon: Bug,
            activeAccent: "text-primary",
            countColor: "text-primary",
        },
    ];

    const routeScaleMax = Math.max(
        ...metrics.http.slowestRoutes.map((r) => r.avgMs),
        1
    );
    const hasSlowQueries = metrics.sql.recentSlowQueries.length > 0;

    const toggleSqlExpand = (key: string) => {
        setExpandedSqlKeys((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const visibleRoutes = showAllRoutes
        ? metrics.http.slowestRoutes
        : metrics.http.slowestRoutes.slice(0, DEFAULT_VISIBLE_ROUTES);
    const hasHiddenRoutes = metrics.http.slowestRoutes.length > DEFAULT_VISIBLE_ROUTES;

    const httpCard = (
        <div className="flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-2.5 px-0.5">
                <h2 className="text-[13px] font-semibold text-text">
                    {t("admin.overview.httpHeading", {
                        defaultValue: "HTTP traffic & latency",
                    })}
                </h2>
                <div className="flex items-center gap-2.5 flex-wrap text-xs text-text-muted tabular-nums">
                    <span>
                        {t("admin.overview.totalRequests", {
                            defaultValue: "Requests",
                        })}{" "}
                        <strong className="text-text font-medium">
                            {formatCompactNumber(metrics.http.totalRequests)}
                        </strong>
                    </span>
                    <span aria-hidden="true" className="text-border-strong">
                        ·
                    </span>
                    <span>
                        4xx{" "}
                        <strong className="text-text font-medium">
                            {formatCompactNumber(metrics.http.status4xx)}
                        </strong>
                    </span>
                    <span aria-hidden="true" className="text-border-strong">
                        ·
                    </span>
                    <span
                        className={cn(
                            metrics.http.status5xx > 0 &&
                                "text-rose-600 dark:text-rose-400 font-medium"
                        )}
                    >
                        5xx {formatCompactNumber(metrics.http.status5xx)}
                    </span>
                    <span aria-hidden="true" className="text-border-strong">
                        ·
                    </span>
                    <span>
                        {t("admin.overview.slowRequests", {
                            ms: metrics.http.slowThresholdMs,
                            defaultValue: "Slow (>={ms}ms)",
                        })}{" "}
                        <strong className="text-text font-medium">
                            {formatCompactNumber(metrics.http.slowRequests)}
                        </strong>
                    </span>
                </div>
            </div>

            <div className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] overflow-hidden">
                {metrics.http.timeline && metrics.http.timeline.length > 0 && (
                    <div
                        className={cn(
                            "px-4 sm:px-5 pt-4 pb-3",
                            metrics.http.slowestRoutes.length > 0 &&
                                "border-b border-border-subtle/75"
                        )}
                    >
                        <HttpTrafficComboChart
                            timeline={metrics.http.timeline}
                            slowThresholdMs={metrics.http.slowThresholdMs}
                            labels={{
                                ariaLabel: t("admin.overview.httpChartAria", {
                                    defaultValue:
                                        "HTTP requests and p95 latency over the last 30 minutes",
                                }),
                                windowLabel: t("admin.overview.httpTimelineWindow", {
                                    defaultValue: "Last 30m",
                                }),
                                reqPerMin: t("admin.overview.httpReqPerMin", {
                                    defaultValue: "req/min",
                                }),
                                p95Label: t("admin.overview.httpP95Label", {
                                    defaultValue: "p95 ms",
                                }),
                                noTimeline: t("admin.overview.httpNoTimeline", {
                                    defaultValue: "No HTTP traffic in the last 30 minutes.",
                                }),
                            }}
                        />
                    </div>
                )}

                {metrics.http.slowestRoutes.length === 0 ? (
                    <EmptyState
                        variant="plain"
                        className="py-8 px-4 sm:px-5"
                        title={t("admin.overview.noRoutes", {
                            defaultValue: "No HTTP requests recorded yet.",
                        })}
                    />
                ) : (
                    <div className="overflow-x-auto p-1.5">
                        <table className="w-full text-left text-[13px] border-separate border-spacing-0">
                            <thead className="text-xs text-text-faint">
                                <tr>
                                    <th className="py-2.5 pl-3.5 pr-4 font-medium whitespace-nowrap border-b border-border-subtle/80">
                                        {t("admin.overview.colRoute", {
                                            defaultValue: "Route",
                                        })}
                                    </th>
                                    <th className="py-2.5 px-2 text-right font-medium whitespace-nowrap border-b border-border-subtle/80">
                                        {t("admin.overview.colCount", {
                                            defaultValue: "Hits",
                                        })}
                                    </th>
                                    <th className="py-2.5 px-2 text-right font-medium whitespace-nowrap border-b border-border-subtle/80">
                                        {t("admin.overview.colAvgMs", {
                                            defaultValue: "Avg ms",
                                        })}
                                    </th>
                                    <th className="py-2.5 px-2 text-right font-medium whitespace-nowrap hidden sm:table-cell border-b border-border-subtle/80">
                                        {t("admin.overview.colMaxMs", {
                                            defaultValue: "Max ms",
                                        })}
                                    </th>
                                    <th className="py-2.5 px-2 text-right font-medium whitespace-nowrap hidden sm:table-cell border-b border-border-subtle/80">
                                        {t("admin.overview.colSlow", {
                                            defaultValue: "Slow",
                                        })}
                                    </th>
                                    <th className="py-2.5 pl-2 pr-3.5 text-right font-medium whitespace-nowrap border-b border-border-subtle/80">
                                        {t("admin.overview.col5xx", {
                                            defaultValue: "5xx",
                                        })}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleRoutes.map((route) => {
                                    const has5xx = route.errors5xx > 0;
                                    const isAvgSlow =
                                        route.avgMs >= metrics.http.slowThresholdMs;
                                    const isMaxSlow =
                                        route.maxMs >= metrics.http.slowThresholdMs;
                                    const hasSlow = route.slowCount > 0;
                                    const isAbnormal = has5xx || isAvgSlow || hasSlow;
                                    const trackTone = has5xx
                                        ? "danger"
                                        : isAvgSlow || hasSlow
                                        ? "warning"
                                        : "neutral";
                                    const indicatorClass = has5xx
                                        ? "bg-rose-500"
                                        : isAvgSlow || hasSlow
                                        ? "bg-amber-500"
                                        : null;
                                    const { method, path } = splitHttpRoute(route.route);
                                    return (
                                        <tr
                                            key={route.route}
                                            className="group"
                                        >
                                            <td className="relative py-2.5 pl-3.5 pr-4 rounded-l-lg min-w-0 max-w-[160px] sm:max-w-[300px] group-hover:bg-surface-hover/45 transition-colors">
                                                {indicatorClass && (
                                                    <span
                                                        aria-hidden="true"
                                                        className={cn(
                                                            "absolute left-0 top-2 bottom-2 w-[2px] rounded-full",
                                                            indicatorClass
                                                        )}
                                                    />
                                                )}
                                                <div className="space-y-1.5">
                                                    <p
                                                        className="font-mono text-xs truncate"
                                                        title={route.route}
                                                    >
                                                        {method && (
                                                            <span className="text-[10.5px] font-medium text-text-faint mr-1.5">
                                                                {method}
                                                            </span>
                                                        )}
                                                        <span
                                                            className={cn(
                                                                isAbnormal
                                                                    ? "text-text font-medium"
                                                                    : "text-text"
                                                            )}
                                                        >
                                                            {path}
                                                        </span>
                                                    </p>
                                                    <ShareTrack
                                                        ratio={route.avgMs / routeScaleMax}
                                                        tone={trackTone}
                                                    />
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-2 text-right tabular-nums text-text-muted align-top group-hover:bg-surface-hover/45 transition-colors">
                                                {route.count}
                                            </td>
                                            <td
                                                className={cn(
                                                    "py-2.5 px-2 text-right tabular-nums font-medium align-top group-hover:bg-surface-hover/45 transition-colors",
                                                    isAvgSlow
                                                        ? "text-amber-700 dark:text-amber-400"
                                                        : "text-text"
                                                )}
                                            >
                                                {formatMs(route.avgMs)}
                                            </td>
                                            <td
                                                className={cn(
                                                    "py-2.5 px-2 text-right tabular-nums align-top hidden sm:table-cell group-hover:bg-surface-hover/45 transition-colors",
                                                    isMaxSlow
                                                        ? "text-amber-700 dark:text-amber-400 font-medium"
                                                        : "text-text-muted"
                                                )}
                                            >
                                                {formatMs(route.maxMs)}
                                            </td>
                                            <td
                                                className={cn(
                                                    "py-2.5 px-2 text-right tabular-nums align-top hidden sm:table-cell group-hover:bg-surface-hover/45 transition-colors",
                                                    hasSlow
                                                        ? "text-amber-700 dark:text-amber-400 font-medium"
                                                        : "text-text-faint"
                                                )}
                                            >
                                                {route.slowCount}
                                            </td>
                                            <td
                                                className={cn(
                                                    "py-2.5 pl-2 pr-3.5 rounded-r-lg text-right tabular-nums align-top group-hover:bg-surface-hover/45 transition-colors",
                                                    has5xx
                                                        ? "font-medium text-rose-600 dark:text-rose-400"
                                                        : "text-text-faint"
                                                )}
                                            >
                                                {route.errors5xx}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                {hasHiddenRoutes && (
                    <div className="border-t border-border-subtle/75 px-4 py-2 flex items-center justify-end">
                        <button
                            type="button"
                            onClick={() => setShowAllRoutes((prev) => !prev)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-text-muted hover:text-text transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 rounded"
                        >
                            {showAllRoutes ? (
                                <>
                                    <CaretDown weight="bold" className="size-3" />
                                    <span>
                                        {t("admin.overview.showTopRoutes", {
                                            count: DEFAULT_VISIBLE_ROUTES,
                                            defaultValue: "Show top {count}",
                                        })}
                                    </span>
                                </>
                            ) : (
                                <>
                                    <CaretRight weight="bold" className="size-3" />
                                    <span>
                                        {t("admin.overview.showAllRoutes", {
                                            count: metrics.http.slowestRoutes.length,
                                            defaultValue: "Show all ({count})",
                                        })}
                                    </span>
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );

    const slowSqlCard = hasSlowQueries ? (
        <div className="flex flex-col">
            <div className="flex items-baseline justify-between gap-2 mb-2.5 px-0.5 flex-wrap">
                <h2 className="text-[13px] font-semibold text-text">
                    {t("admin.overview.sqlHeading", {
                        defaultValue: "Slow SQL queries",
                    })}
                </h2>
                <div className="flex items-center gap-2">
                    <Badge
                        variant={metrics.sql.slowQueryCount >= 10 ? "warning" : "neutral"}
                        size="xs"
                    >
                        {metrics.sql.slowQueryCount}
                    </Badge>
                    <span className="text-xs text-text-faint tabular-nums">
                        {t("admin.overview.sqlThreshold", {
                            ms: metrics.sql.slowThresholdMs,
                            defaultValue: ">={ms}ms",
                        })}
                    </span>
                </div>
            </div>

            <div className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-1.5">
                <ul className="space-y-1">
                    {metrics.sql.recentSlowQueries.map((entry, idx) => {
                        const entryKey = `${entry.timestamp}-${idx}`;
                        const isLong = entry.query.length > SQL_COLLAPSE_LENGTH;
                        const isExpanded = Boolean(expandedSqlKeys[entryKey]);
                        return (
                            <li
                                key={entryKey}
                                className="rounded-lg bg-surface-inner/45 px-3.5 py-3 space-y-1.5"
                            >
                                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                                    <span className="font-medium text-amber-700 dark:text-amber-400">
                                        {formatMs(entry.durationMs)} ms
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-text-faint">
                                            {formatClockTime(entry.timestamp)}
                                        </span>
                                        {isLong && (
                                            <button
                                                type="button"
                                                onClick={() => toggleSqlExpand(entryKey)}
                                                className="inline-flex items-center gap-0.5 text-text-muted hover:text-text font-medium cursor-pointer"
                                            >
                                                {isExpanded ? (
                                                    <>
                                                        <CaretDown weight="bold" className="size-3" />
                                                        <span>
                                                            {t("admin.overview.collapse", {
                                                                defaultValue: "Less",
                                                            })}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <CaretRight weight="bold" className="size-3" />
                                                        <span>
                                                            {t("admin.overview.expand", {
                                                                defaultValue: "More",
                                                            })}
                                                        </span>
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <pre
                                    className={cn(
                                        "font-mono text-xs text-text overflow-x-auto whitespace-pre-wrap break-all",
                                        isLong && !isExpanded && "line-clamp-2"
                                    )}
                                >
                                    {entry.query}
                                </pre>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    ) : (
        <div className="px-0.5 pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs text-text-faint">
            <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="text-xs font-medium text-text-muted whitespace-nowrap">
                    {t("admin.overview.sqlHeading", {
                        defaultValue: "Slow SQL queries",
                    })}
                </h2>
                <span className="tabular-nums">
                    {t("admin.overview.sqlThreshold", {
                        ms: metrics.sql.slowThresholdMs,
                        defaultValue: ">={ms}ms",
                    })}
                </span>
                <span className="text-text-muted tabular-nums font-medium">
                    {metrics.sql.slowQueryCount}
                </span>
            </div>
            <p className="text-text-faint">
                {t("admin.overview.noSlowQueries", {
                    defaultValue: "No slow SQL queries recorded.",
                })}
            </p>
        </div>
    );

    return (
        <div className={cn("space-y-4 sm:space-y-5", refreshing && "opacity-90 transition-opacity")}>
            {/* 1. Inline Quiet Status Toolbar */}
            <section className="space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                        <span
                            className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium",
                                statusMeta.pill
                            )}
                        >
                            <span
                                aria-hidden="true"
                                className={cn("size-1.5 rounded-full", statusMeta.dot)}
                            />
                            <span>{statusMeta.label}</span>
                        </span>
                        <span className="text-xs text-text-muted tabular-nums">
                            {t("admin.overview.uptime", { defaultValue: "Uptime" })}{" "}
                            <strong className="font-medium text-text">
                                {formatUptime(metrics.process.uptimeSeconds)}
                            </strong>
                        </span>
                        <span aria-hidden="true" className="text-border-strong hidden sm:inline">
                            ·
                        </span>
                        <span className="text-xs text-text-muted tabular-nums">
                            {t("admin.overview.nodeVersion", { defaultValue: "Node" })}{" "}
                            {metrics.process.nodeVersion}
                        </span>
                        <span aria-hidden="true" className="text-border-strong hidden sm:inline">
                            ·
                        </span>
                        <span
                            className="text-xs text-text-faint tabular-nums"
                            title={t("admin.overview.autoRefreshOn", {
                                defaultValue: "Auto-refresh on (15s)",
                            })}
                        >
                            {t("admin.overview.lastUpdated", {
                                time: formatClockTime(metrics.timestamp),
                                defaultValue: "Updated {time}",
                            })}
                        </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setAutoRefresh((prev) => !prev)}
                            title={
                                autoRefresh
                                    ? t("admin.overview.autoRefreshOn", {
                                          defaultValue: "Auto-refresh on (15s)",
                                      })
                                    : t("admin.overview.autoRefreshOff", {
                                          defaultValue: "Auto-refresh paused",
                                      })
                            }
                            className={cn(
                                "h-8 px-2.5 rounded-md border border-border-subtle/90 bg-transparent text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                autoRefresh
                                    ? "text-text hover:bg-surface-hover/60"
                                    : "text-text-muted hover:text-text hover:bg-surface-hover/60"
                            )}
                        >
                            {autoRefresh ? (
                                <span
                                    aria-hidden="true"
                                    className="size-1.5 rounded-full bg-emerald-500 motion-safe:animate-pulse"
                                />
                            ) : (
                                <Play className="size-3.5" />
                            )}
                            <span>
                                {autoRefresh
                                    ? t("admin.overview.autoRefresh", {
                                          defaultValue: "Auto (15s)",
                                      })
                                    : t("admin.overview.paused", {
                                          defaultValue: "Paused",
                                      })}
                            </span>
                            {autoRefresh && <Pause className="size-3 text-text-faint" />}
                        </button>
                        <button
                            type="button"
                            disabled={refreshing}
                            onClick={() => void fetchOverview(true)}
                            className="h-8 px-2.5 rounded-md border border-border-subtle/90 dark:border-t-white/[0.07] bg-surface hover:bg-surface-hover disabled:opacity-60 text-text text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <ArrowsClockwise
                                className={cn("size-3.5", refreshing && "animate-spin")}
                            />
                            <span>
                                {t("admin.overview.refresh", { defaultValue: "Refresh" })}
                            </span>
                        </button>
                    </div>
                </div>

                {(metrics.warnings.length > 0 || loadError) && (
                    <div
                        className={cn(
                            "rounded-lg border px-4 py-3 space-y-2",
                            loadError && metrics.warnings.length === 0
                                ? "bg-rose-500/8 border-rose-500/30"
                                : statusMeta.alertSurface
                        )}
                    >
                        {metrics.warnings.length > 0 && (
                            <div className="space-y-1">
                                <p className={cn("text-xs font-medium", statusMeta.alertText)}>
                                    {t("admin.overview.warningsHeading", {
                                        count: metrics.warnings.length,
                                        defaultValue: "Active warnings ({count})",
                                    })}
                                </p>
                                <ul className="list-disc list-inside text-xs text-text space-y-0.5">
                                    {metrics.warnings.map((warning) => (
                                        <li key={warning}>{warning}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {loadError && (
                            <div
                                role="alert"
                                className={cn(
                                    "flex items-center justify-between gap-2 flex-wrap text-xs text-rose-600 dark:text-rose-400",
                                    metrics.warnings.length > 0 && "pt-2 border-t border-rose-500/20"
                                )}
                            >
                                <span className="font-medium">
                                    {t("admin.overview.staleNotice", {
                                        defaultValue: "Stale data —",
                                    })}{" "}
                                    {loadError}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => void fetchOverview(true)}
                                    className="px-2.5 py-1 rounded-md bg-rose-500/12 hover:bg-rose-500/20 font-medium cursor-pointer"
                                >
                                    {t("admin.overview.retry", { defaultValue: "Retry" })}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </section>

            {/* 2. Row 1 — Open Canvas KPI Strip (Operations | Performance) */}
            <section
                aria-label={t("admin.overview.kpiHeading", {
                    defaultValue: "Key metrics",
                })}
                className="pb-4 border-b border-border-subtle/80 grid grid-cols-1 lg:grid-cols-12 gap-y-4 lg:gap-y-0 lg:gap-x-6"
            >
                {/* Operations Group */}
                <div className="lg:col-span-5 space-y-2">
                    <p className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-text-faint/80">
                        {t("admin.overview.kpiGroupOps", {
                            defaultValue: "Operations",
                        })}
                    </p>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                        {/* KPI 1: Pending actions */}
                        <button
                            type="button"
                            onClick={() => {
                                if ((queues.pendingReports ?? 0) > 0) {
                                    onNavigateTab?.("reports");
                                } else if ((queues.openBrigade ?? 0) > 0) {
                                    onNavigateTab?.("credibility");
                                } else if ((queues.openFeedback ?? 0) > 0) {
                                    onNavigateTab?.("feedback");
                                } else {
                                    onNavigateTab?.("reports");
                                }
                            }}
                            title={t("admin.overview.pendingActionsHint", {
                                defaultValue: "Reports · Brigade incidents · Feedback",
                            })}
                            className="text-left -mx-2.5 px-2.5 py-1.5 -my-1.5 rounded-lg hover:bg-surface/80 flex flex-col gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted truncate">
                                        {urgentQueueCount > 0 ? (
                                            <span
                                                aria-hidden="true"
                                                className="size-1.5 rounded-full bg-rose-500 shrink-0"
                                            />
                                        ) : (totalPendingActions ?? 0) > 0 ? (
                                            <span
                                                aria-hidden="true"
                                                className="size-1.5 rounded-full bg-amber-500 shrink-0"
                                            />
                                        ) : null}
                                        <span className="truncate">
                                            {t("admin.overview.kpiPending", {
                                                defaultValue: "Pending actions",
                                            })}
                                        </span>
                                    </span>
                                    <Flag
                                        className={cn(
                                            "size-3.5 shrink-0",
                                            urgentQueueCount > 0
                                                ? "text-rose-600 dark:text-rose-400"
                                                : (totalPendingActions ?? 0) > 0
                                                ? "text-amber-600 dark:text-amber-400"
                                                : "text-text-faint"
                                        )}
                                    />
                                </div>
                                <p
                                    className={cn(
                                        "mt-1.5 text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none",
                                        urgentQueueCount > 0
                                            ? "text-rose-600 dark:text-rose-400"
                                            : (totalPendingActions ?? 0) > 0
                                            ? "text-amber-700 dark:text-amber-400"
                                            : "text-text"
                                    )}
                                >
                                    {totalPendingActions !== null
                                        ? formatCompactNumber(totalPendingActions)
                                        : "—"}
                                </p>
                            </div>
                            <p className="text-[11.5px] text-text-faint tabular-nums truncate">
                                {totalPendingActions === null
                                    ? "—"
                                    : pendingBreakdownParts.length > 0
                                    ? pendingBreakdownParts.join(" · ")
                                    : t("admin.overview.allClear", {
                                          defaultValue: "All clear",
                                      })}
                            </p>
                        </button>

                        {/* KPI 2: Live online */}
                        <div className="flex flex-col gap-1.5 py-0.5">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-text-muted truncate">
                                        {t("admin.overview.onlineUsers", {
                                            defaultValue: "Online users",
                                        })}
                                    </span>
                                    <Globe className="size-3.5 text-text-faint shrink-0" />
                                </div>
                                <p className="mt-1.5 text-[26px] font-semibold tracking-[-0.03em] text-text tabular-nums leading-none">
                                    {metrics.websocket
                                        ? formatCompactNumber(metrics.websocket.onlineUsers)
                                        : "—"}
                                </p>
                            </div>
                            {metrics.websocket ? (
                                <div className="mt-0.5 space-y-1">
                                    <MiniSparkline
                                        points={history.online}
                                        tone="neutral"
                                        ariaLabel={t("admin.overview.onlineTrend", {
                                            count: metrics.websocket.onlineUsers,
                                            defaultValue: "Online users trend, latest {count}",
                                        })}
                                        className="h-4"
                                    />
                                    <p className="text-[11.5px] text-text-faint tabular-nums truncate">
                                        {metrics.websocket.visibleOnlineUsers}{" "}
                                        {t("admin.overview.visibleUsersShort", {
                                            defaultValue: "visible",
                                        })}{" "}
                                        · {metrics.websocket.connectedSockets}{" "}
                                        {t("admin.overview.socketsShort", {
                                            defaultValue: "sockets",
                                        })}
                                    </p>
                                </div>
                            ) : (
                                <p className="text-[11.5px] text-text-faint">
                                    {t("admin.overview.wsUnavailable", {
                                        defaultValue: "Gateway stats unavailable.",
                                    })}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Performance Group */}
                <div className="lg:col-span-7 lg:border-l lg:border-border-subtle/60 lg:pl-6 space-y-2">
                    <p className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-text-faint/80">
                        {t("admin.overview.kpiGroupPerf", {
                            defaultValue: "Performance",
                        })}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3">
                        {/* KPI 3: HTTP p95 latency */}
                        <div className="flex flex-col gap-1.5 py-0.5">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted truncate">
                                        {p95Tone === "warning" && (
                                            <span
                                                aria-hidden="true"
                                                className="size-1.5 rounded-full bg-amber-500 shrink-0"
                                            />
                                        )}
                                        <span className="truncate">
                                            {t("admin.overview.kpiP95", {
                                                defaultValue: "HTTP p95",
                                            })}
                                        </span>
                                    </span>
                                    <span className="text-[10.5px] text-text-faint tabular-nums shrink-0">
                                        &lt;{metrics.http.slowThresholdMs}ms
                                    </span>
                                </div>
                                <p
                                    className={cn(
                                        "mt-1.5 text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none whitespace-nowrap",
                                        p95Tone === "warning"
                                            ? "text-amber-700 dark:text-amber-400"
                                            : "text-text"
                                    )}
                                >
                                    {formatMs(metrics.http.p95LatencyMs)}
                                    <span className="text-xs font-normal text-text-muted ml-1">ms</span>
                                </p>
                            </div>
                            <div className="mt-0.5 space-y-1">
                                <MiniSparkline
                                    points={(() => {
                                        if (history.p95.length >= 2) return history.p95;
                                        const seeded = (metrics.http.timeline ?? [])
                                            .filter((pt) => pt.requests > 0)
                                            .map((pt) => pt.p95LatencyMs);
                                        return seeded.length >= 2 ? seeded : history.p95;
                                    })()}
                                    tone={p95Tone}
                                    ariaLabel={t("admin.overview.kpiP95Trend", {
                                        ms: metrics.http.p95LatencyMs,
                                        defaultValue: "HTTP p95 latency trend, latest {ms} ms",
                                    })}
                                    className="h-4"
                                />
                                <p className="text-[11.5px] text-text-faint tabular-nums truncate">
                                    avg {formatMs(metrics.http.avgLatencyMs)} · max{" "}
                                    {formatMs(metrics.http.maxLatencyMs)} ms
                                </p>
                            </div>
                        </div>

                        {/* KPI 4: 5xx error rate */}
                        <div className="flex flex-col gap-1.5 py-0.5">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted truncate">
                                        {errorRateTone !== "neutral" && (
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "size-1.5 rounded-full shrink-0",
                                                    errorRateTone === "danger"
                                                        ? "bg-rose-500"
                                                        : "bg-amber-500"
                                                )}
                                            />
                                        )}
                                        <span className="truncate">
                                            {t("admin.overview.kpiErrorRate", {
                                                defaultValue: "5xx rate",
                                            })}
                                        </span>
                                    </span>
                                    <span className="text-[10.5px] text-text-faint tabular-nums shrink-0">
                                        &lt;{ADMIN_THRESHOLDS.httpErrorRateWarnPct}%
                                    </span>
                                </div>
                                <p
                                    className={cn(
                                        "mt-1.5 text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none",
                                        errorRateTone === "danger"
                                            ? "text-rose-600 dark:text-rose-400"
                                            : errorRateTone === "warning"
                                            ? "text-amber-700 dark:text-amber-400"
                                            : "text-text"
                                    )}
                                >
                                    {errorRatePct}
                                </p>
                            </div>
                            <p
                                className="text-[11.5px] text-text-faint tabular-nums truncate"
                                title={`${metrics.http.status5xx} 5xx / ${metrics.http.totalRequests} requests`}
                            >
                                {metrics.http.status5xx} / {formatCompactNumber(metrics.http.totalRequests)}{" "}
                                · 4xx {formatCompactNumber(metrics.http.status4xx)}
                            </p>
                        </div>

                        {/* KPI 5: V8 Heap */}
                        <div className="col-span-2 sm:col-span-1 flex flex-col gap-1.5 py-0.5">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted truncate">
                                        {heapTone !== "neutral" && (
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "size-1.5 rounded-full shrink-0",
                                                    heapTone === "danger"
                                                        ? "bg-rose-500"
                                                        : "bg-amber-500"
                                                )}
                                            />
                                        )}
                                        <span className="truncate">
                                            {t("admin.overview.heapUsage", {
                                                defaultValue: "V8 heap",
                                            })}
                                        </span>
                                    </span>
                                    <span className="text-[10.5px] text-text-faint tabular-nums shrink-0">
                                        {metrics.process.memory.heapLimitMb} MB
                                    </span>
                                </div>
                                <p
                                    className={cn(
                                        "mt-1.5 text-[26px] font-semibold tracking-[-0.03em] tabular-nums leading-none",
                                        heapTone === "danger"
                                            ? "text-rose-600 dark:text-rose-400"
                                            : heapTone === "warning"
                                            ? "text-amber-700 dark:text-amber-400"
                                            : "text-text"
                                    )}
                                >
                                    {metrics.process.memory.heapUsedPct}%
                                </p>
                            </div>
                            <div className="mt-1 space-y-1.5">
                                <ThresholdMeter
                                    value={metrics.process.memory.heapUsedMb}
                                    max={metrics.process.memory.heapLimitMb}
                                    warnPct={ADMIN_THRESHOLDS.heapWarnPct}
                                    dangerPct={ADMIN_THRESHOLDS.heapDangerPct}
                                    ariaLabel={t("admin.overview.heapUsage", {
                                        defaultValue: "V8 heap",
                                    })}
                                />
                                <p className="text-[11.5px] text-text-faint tabular-nums truncate">
                                    {metrics.process.memory.heapUsedMb} MB · EL{" "}
                                    {metrics.process.eventLoopDelayMs.p99}ms
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 3. Asymmetric 7/5 Main Workspace (Natural Heights) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Primary Column */}
                <div className="lg:col-span-7 space-y-5 min-w-0">
                    {metrics.productPulse && (() => {
                        const pulse = metrics.productPulse;
                        const verifiedRate =
                            pulse.totalUsers > 0
                                ? Math.round((pulse.verifiedUsersTotal / pulse.totalUsers) * 100)
                                : 0;
                        const steamLinkedPct =
                            pulse.totalUsers > 0
                                ? Math.round((pulse.steamLinkedUsers / pulse.totalUsers) * 100)
                                : 0;

                        const pulseModes: Array<{ id: ActivityChartMode; label: string }> = [
                            {
                                id: "activity",
                                label: t("admin.overview.productPulse.seriesActivity", {
                                    defaultValue: "Activity",
                                }),
                            },
                            {
                                id: "posts",
                                label: t("admin.overview.productPulse.seriesPosts", {
                                    defaultValue: "Posts",
                                }),
                            },
                            {
                                id: "users",
                                label: t("admin.overview.productPulse.seriesUsers", {
                                    defaultValue: "Users",
                                }),
                            },
                        ];

                        const headlineValue =
                            pulseMode === "users"
                                ? pulse.newUsers7d
                                : pulseMode === "posts"
                                ? pulse.newPosts7d
                                : pulse.newPosts7d + pulse.newComments7d;

                        const headlineDetail =
                            pulseMode === "users"
                                ? t("admin.overview.productPulse.verifiedDetail", {
                                      count: pulse.verifiedUsers7d,
                                      rate: verifiedRate,
                                      defaultValue: "{count} verified · {rate}% overall",
                                  })
                                : pulseMode === "posts"
                                ? `${pulse.newPosts7d.toLocaleString("en-US")} ${t("admin.overview.productPulse.postsUnit", {
                                      defaultValue: "posts",
                                  })}`
                                : t("admin.overview.productPulse.contentDetail", {
                                      posts: pulse.newPosts7d.toLocaleString("en-US"),
                                      comments: pulse.newComments7d.toLocaleString("en-US"),
                                      defaultValue: "{posts} posts · {comments} comments",
                                  });

                        return (
                            <div className="flex flex-col">
                                <div className="flex items-baseline justify-between gap-2 mb-2.5 px-0.5">
                                    <h2 className="text-[13px] font-semibold text-text">
                                        {t("admin.overview.productPulse.heading", {
                                            days: pulse.windowDays,
                                            defaultValue: "Product pulse ({days}d)",
                                        })}
                                    </h2>
                                    <span className="text-xs text-text-faint tabular-nums">
                                        {formatCompactNumber(pulse.totalUsers)}{" "}
                                        {t("admin.overview.productPulse.totalUsersUnit", {
                                            defaultValue: "total users",
                                        })}
                                    </span>
                                </div>

                                <div className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] overflow-hidden">
                                    <div className="px-4 sm:px-5 pt-4 pb-3.5 space-y-3.5">
                                        <div className="flex items-start justify-between gap-3 flex-wrap">
                                            <div className="min-w-0">
                                                <p className="text-[28px] font-semibold tracking-[-0.03em] text-text tabular-nums leading-none">
                                                    {formatCompactNumber(headlineValue)}
                                                </p>
                                                <p className="mt-1.5 text-[11.5px] text-text-faint tabular-nums truncate">
                                                    {headlineDetail}
                                                </p>
                                            </div>

                                            <div
                                                role="group"
                                                aria-label={t("admin.overview.productPulse.heading", {
                                                    days: pulse.windowDays,
                                                    defaultValue: "Product pulse ({days}d)",
                                                })}
                                                className="inline-flex items-center p-0.5 rounded-lg bg-surface-inner/65 border border-border-subtle/75 shrink-0"
                                            >
                                                {pulseModes.map((item) => {
                                                    const isActive = pulseMode === item.id;
                                                    return (
                                                        <button
                                                            key={item.id}
                                                            type="button"
                                                            aria-pressed={isActive}
                                                            onClick={() => setPulseMode(item.id)}
                                                            className={cn(
                                                                "px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                                                                isActive
                                                                    ? "bg-surface text-text border border-border-subtle/80 dark:border-t-white/[0.08]"
                                                                    : "text-text-muted hover:text-text border border-transparent"
                                                            )}
                                                        >
                                                            {item.label}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {pulse.daily && pulse.daily.length > 0 && (
                                            <ActivityBarChart
                                                data={pulse.daily}
                                                mode={pulseMode}
                                                labels={{
                                                    ariaLabel: t("admin.overview.productPulse.chartAria", {
                                                        defaultValue:
                                                            "Daily product activity over the last 7 days",
                                                    }),
                                                    postsUnit: t("admin.overview.productPulse.postsUnit", {
                                                        defaultValue: "posts",
                                                    }),
                                                    commentsUnit: t(
                                                        "admin.overview.productPulse.commentsUnit",
                                                        {
                                                            defaultValue: "comments",
                                                        }
                                                    ),
                                                    usersUnit: t("admin.overview.productPulse.usersUnit", {
                                                        defaultValue: "new users",
                                                    }),
                                                    noActivityDay: t(
                                                        "admin.overview.productPulse.noActivityDay",
                                                        {
                                                            defaultValue: "No activity",
                                                        }
                                                    ),
                                                    noPeriodActivity: t(
                                                        "admin.overview.productPulse.noPeriodActivity",
                                                        {
                                                            defaultValue:
                                                                "No activity recorded in this period.",
                                                        }
                                                    ),
                                                }}
                                            />
                                        )}
                                    </div>

                                    <div className="bg-surface-inner/25 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-subtle/70 border-t border-border-subtle/75">
                                        <div className="px-4 py-2.5 min-w-0">
                                            <p className="text-[11px] text-text-muted truncate">
                                                {t("admin.overview.productPulse.newUsers", {
                                                    defaultValue: "New users (7d)",
                                                })}
                                            </p>
                                            <p className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-text tabular-nums leading-tight">
                                                {formatCompactNumber(pulse.newUsers7d)}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-text-faint tabular-nums truncate">
                                                {t("admin.overview.productPulse.verifiedDetail", {
                                                    count: pulse.verifiedUsers7d,
                                                    rate: verifiedRate,
                                                    defaultValue: "{count} verified · {rate}% overall",
                                                })}
                                            </p>
                                        </div>

                                        <div className="px-4 py-2.5 min-w-0">
                                            <p className="text-[11px] text-text-muted truncate">
                                                {t("admin.overview.productPulse.activeSquads", {
                                                    defaultValue: "Open Squad rooms",
                                                })}
                                            </p>
                                            <p className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-text tabular-nums leading-tight">
                                                {formatCompactNumber(pulse.activeSquads)}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-text-faint truncate">
                                                {t("admin.overview.productPulse.activeSquadsHint", {
                                                    defaultValue: "Currently recruiting",
                                                })}
                                            </p>
                                        </div>

                                        <div className="px-4 py-2.5 min-w-0">
                                            <p className="text-[11px] text-text-muted truncate">
                                                {t("admin.overview.productPulse.steamLinked", {
                                                    defaultValue: "Steam linked",
                                                })}
                                            </p>
                                            <p className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-text tabular-nums leading-tight">
                                                {formatCompactNumber(pulse.steamLinkedUsers)}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-text-faint tabular-nums truncate">
                                                {t("admin.overview.productPulse.steamLinkedDetail", {
                                                    pct: steamLinkedPct,
                                                    defaultValue: "{pct}% of accounts",
                                                })}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                    {httpCard}

                    {hasSlowQueries && slowSqlCard}
                </div>

                {/* Right Secondary Column (Natural Heights) */}
                <div className="lg:col-span-5 space-y-5 min-w-0">
                    {/* Moderation Queues */}
                    <div className="flex flex-col">
                        <div className="flex items-baseline justify-between gap-2 mb-2.5 px-0.5">
                            <h2 className="text-[13px] font-semibold text-text">
                                {t("admin.overview.queuesHeading", {
                                    defaultValue: "Moderation queues",
                                })}
                            </h2>
                            <span
                                className={cn(
                                    "text-xs tabular-nums",
                                    urgentQueueCount > 0
                                        ? "text-rose-600 dark:text-rose-400 font-medium"
                                        : (totalPendingActions ?? 0) > 0
                                        ? "text-amber-700 dark:text-amber-400 font-medium"
                                        : "text-text-faint"
                                )}
                            >
                                {totalPendingActions !== null
                                    ? totalPendingActions === 0
                                        ? t("admin.overview.allClear", { defaultValue: "All clear" })
                                        : `${totalPendingActions} ${t("admin.overview.openSuffix", {
                                              defaultValue: "open",
                                          })}`
                                    : "—"}
                            </span>
                        </div>

                        <div className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-1.5 space-y-0.5">
                            {queueRows.map((row) => {
                                const Icon = row.icon;
                                const count = row.count ?? 0;
                                const hasItems = count > 0;
                                const isUrgent =
                                    hasItems && (row.id === "reports" || row.id === "credibility");
                                const countPillClass = isUrgent
                                    ? row.id === "reports"
                                        ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                                        : "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                                    : hasItems
                                    ? "bg-primary/12 text-primary"
                                    : "text-text-faint";
                                return (
                                    <button
                                        key={row.id}
                                        type="button"
                                        onClick={() => onNavigateTab?.(row.id)}
                                        className={cn(
                                            "w-full px-3 py-2 rounded-lg hover:bg-surface-hover/55 flex items-center justify-between gap-3 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                            !hasItems && "opacity-75 hover:opacity-100"
                                        )}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <Icon
                                                className={cn(
                                                    "size-4 shrink-0 transition-colors",
                                                    hasItems ? row.activeAccent : "text-text-faint"
                                                )}
                                            />
                                            <div className="min-w-0">
                                                <p
                                                    className={cn(
                                                        "text-[13px] font-medium truncate",
                                                        hasItems ? "text-text" : "text-text-muted"
                                                    )}
                                                >
                                                    {row.label}
                                                </p>
                                                <p className="text-[11px] text-text-faint truncate">
                                                    {hasItems
                                                        ? t("admin.overview.openQueue", {
                                                              defaultValue: "Open queue",
                                                          })
                                                        : t("admin.overview.queueClear", {
                                                              defaultValue: "All clear",
                                                          })}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span
                                                className={cn(
                                                    "min-w-[26px] text-center text-[13px] font-semibold tabular-nums rounded-md px-1.5 py-0.5 leading-tight",
                                                    countPillClass
                                                )}
                                            >
                                                {row.count ?? "—"}
                                            </span>
                                            <CaretRight weight="bold" className="size-3.5 text-text-faint" />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Service Health */}
                    <div className="flex flex-col">
                        <div className="flex items-baseline justify-between gap-2 mb-2.5 px-0.5">
                            <h2 className="text-[13px] font-semibold text-text">
                                {t("admin.overview.servicesHeading", {
                                    defaultValue: "Service health",
                                })}
                            </h2>
                            <span className="text-xs text-text-faint tabular-nums">
                                4 {t("admin.overview.servicesUnit", { defaultValue: "services" })}
                            </span>
                        </div>

                        <div className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-1.5 divide-y divide-border-subtle/50">
                            {/* PostgreSQL */}
                            <div className="px-3 py-2.5 rounded-lg hover:bg-surface-hover/40 transition-colors space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <Database
                                            className={cn(
                                                "size-4 shrink-0",
                                                dbWarn
                                                    ? "text-amber-600 dark:text-amber-400"
                                                    : "text-text-muted"
                                            )}
                                        />
                                        <span className="text-[13px] font-medium text-text truncate">
                                            {t("admin.overview.dbTitle", {
                                                defaultValue: "PostgreSQL",
                                            })}
                                        </span>
                                        <ServiceStatusLabel
                                            status={metrics.db.status}
                                            healthy={metrics.db.status === "up"}
                                            danger={metrics.db.status !== "up"}
                                        />
                                    </div>
                                    <span
                                        className={cn(
                                            "text-[13px] font-medium tabular-nums whitespace-nowrap shrink-0",
                                            metrics.db.latencyMs >= ADMIN_THRESHOLDS.dbPingWarnMs
                                                ? "text-amber-700 dark:text-amber-400"
                                                : "text-text"
                                        )}
                                    >
                                        {metrics.db.latencyMs} ms
                                    </span>
                                </div>
                                <div className="pl-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11.5px] text-text-faint tabular-nums">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="whitespace-nowrap">
                                            {t("admin.overview.dbPool", { defaultValue: "Pool" })}{" "}
                                            <strong className="font-medium text-text-muted">
                                                {dbActive} / {metrics.db.pool.max || "—"}
                                            </strong>
                                        </span>
                                        <ThresholdMeter
                                            value={dbActive}
                                            max={metrics.db.pool.max}
                                            warnPct={
                                                metrics.db.pool.max >= 10
                                                    ? ADMIN_THRESHOLDS.poolWarnPct
                                                    : ADMIN_THRESHOLDS.poolDangerPct
                                            }
                                            dangerPct={ADMIN_THRESHOLDS.poolDangerPct}
                                            forceWarn={dbPoolWarn}
                                            ariaLabel={t("admin.overview.dbPool", {
                                                defaultValue: "Pool usage",
                                            })}
                                            className="w-20 sm:w-24 shrink-0"
                                        />
                                    </div>
                                    <span className="whitespace-nowrap truncate">
                                        {t("admin.overview.dbWaiting", { defaultValue: "Waiting" })}{" "}
                                        {metrics.db.pool.waiting} · idle {metrics.db.pool.idle}
                                    </span>
                                </div>
                            </div>

                            {/* Redis */}
                            <div className="px-3 py-2.5 rounded-lg hover:bg-surface-hover/40 transition-colors space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <WifiHigh
                                            className={cn(
                                                "size-4 shrink-0",
                                                redisWarn
                                                    ? "text-amber-600 dark:text-amber-400"
                                                    : "text-text-muted"
                                            )}
                                        />
                                        <span className="text-[13px] font-medium text-text truncate">
                                            {t("admin.overview.redisTitle", { defaultValue: "Redis" })}
                                        </span>
                                        <ServiceStatusLabel
                                            status={metrics.redis.auth}
                                            healthy={metrics.redis.auth === "up"}
                                            danger={metrics.redis.auth !== "up"}
                                        />
                                    </div>
                                    <span
                                        className={cn(
                                            "text-[13px] font-medium tabular-nums whitespace-nowrap shrink-0",
                                            metrics.redis.latencyMs >= ADMIN_THRESHOLDS.redisPingWarnMs
                                                ? "text-amber-700 dark:text-amber-400"
                                                : "text-text"
                                        )}
                                    >
                                        {metrics.redis.latencyMs} ms
                                    </span>
                                </div>
                                <div className="pl-6 flex items-center gap-2.5 flex-wrap text-[11.5px] text-text-faint">
                                    <span>
                                        {t("admin.overview.redisAuth", { defaultValue: "Auth" })}:{" "}
                                        <strong className="font-medium text-text-muted">
                                            {metrics.redis.auth}
                                        </strong>
                                    </span>
                                    <span aria-hidden="true" className="text-border-strong">
                                        ·
                                    </span>
                                    <span>
                                        {t("admin.overview.redisCache", { defaultValue: "Cache" })}:{" "}
                                        <strong
                                            className={cn(
                                                "font-medium",
                                                metrics.redis.cache === "down"
                                                    ? "text-amber-700 dark:text-amber-400"
                                                    : "text-text-muted"
                                            )}
                                        >
                                            {metrics.redis.cache}
                                        </strong>
                                    </span>
                                </div>
                            </div>

                            {/* Node Runtime */}
                            <div className="px-3 py-2.5 rounded-lg hover:bg-surface-hover/40 transition-colors space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <Cpu
                                            className={cn(
                                                "size-4 shrink-0",
                                                heapTone !== "neutral" || eventLoopWarn
                                                    ? "text-amber-600 dark:text-amber-400"
                                                    : "text-text-muted"
                                            )}
                                        />
                                        <span className="text-[13px] font-medium text-text truncate">
                                            {t("admin.overview.runtimeTitle", {
                                                defaultValue: "Node runtime",
                                            })}
                                        </span>
                                        <span className="text-[11px] text-text-faint truncate">
                                            {t("admin.overview.eventLoopP99", {
                                                defaultValue: "Event loop p99",
                                            })}
                                        </span>
                                    </div>
                                    <span
                                        className={cn(
                                            "text-[13px] font-medium tabular-nums whitespace-nowrap shrink-0",
                                            eventLoopWarn
                                                ? "text-amber-700 dark:text-amber-400"
                                                : "text-text"
                                        )}
                                    >
                                        {metrics.process.eventLoopDelayMs.p99} ms
                                    </span>
                                </div>
                                <div className="pl-6 flex items-center gap-2.5 flex-wrap text-[11.5px] text-text-faint tabular-nums">
                                    <span>
                                        {t("admin.overview.rssMemory", { defaultValue: "RSS" })}{" "}
                                        <strong className="font-medium text-text-muted">
                                            {metrics.process.memory.rssMb} MB
                                        </strong>
                                    </span>
                                    <span aria-hidden="true" className="text-border-strong">
                                        ·
                                    </span>
                                    <span>
                                        {t("admin.overview.heapUsage", { defaultValue: "Heap" })}{" "}
                                        <strong className="font-medium text-text-muted">
                                            {metrics.process.memory.heapUsedMb} MB
                                        </strong>
                                    </span>
                                </div>
                            </div>

                            {/* Live WebSocket */}
                            <div className="px-3 py-2.5 rounded-lg hover:bg-surface-hover/40 transition-colors space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <Globe
                                            className={cn(
                                                "size-4 shrink-0",
                                                !metrics.websocket
                                                    ? "text-amber-600 dark:text-amber-400"
                                                    : "text-text-muted"
                                            )}
                                        />
                                        <span className="text-[13px] font-medium text-text truncate">
                                            {t("admin.overview.wsTitle", {
                                                defaultValue: "Live WebSocket",
                                            })}
                                        </span>
                                        <ServiceStatusLabel
                                            status={metrics.websocket ? "up" : "n/a"}
                                            healthy={Boolean(metrics.websocket)}
                                        />
                                    </div>
                                    <span className="text-[13px] font-medium text-text tabular-nums whitespace-nowrap shrink-0">
                                        {metrics.websocket
                                            ? `${metrics.websocket.onlineUsers} online`
                                            : "—"}
                                    </span>
                                </div>
                                {metrics.websocket ? (
                                    <div className="pl-6 flex items-center gap-2.5 flex-wrap text-[11.5px] text-text-faint tabular-nums">
                                        <span>/notifications</span>
                                        <span aria-hidden="true" className="text-border-strong">
                                            ·
                                        </span>
                                        <span>
                                            {t("admin.overview.visibleUsers", {
                                                defaultValue: "Visible",
                                            })}{" "}
                                            <strong className="font-medium text-text-muted">
                                                {metrics.websocket.visibleOnlineUsers}
                                            </strong>
                                        </span>
                                        <span aria-hidden="true" className="text-border-strong">
                                            ·
                                        </span>
                                        <span>
                                            {t("admin.overview.connectedSockets", {
                                                defaultValue: "Sockets",
                                            })}{" "}
                                            <strong className="font-medium text-text-muted">
                                                {metrics.websocket.connectedSockets}
                                            </strong>
                                        </span>
                                    </div>
                                ) : (
                                    <p className="pl-6 text-[11.5px] text-text-faint">
                                        {t("admin.overview.wsUnavailable", {
                                            defaultValue: "Gateway stats unavailable.",
                                        })}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* External Integrations */}
                    {metrics.integrations && (() => {
                        const { steam, r2, mail } = metrics.integrations;
                        const rows = [
                            {
                                id: "steam",
                                title: t("admin.overview.integrations.steamTitle", {
                                    defaultValue: "Steam API / Proxy",
                                }),
                                icon: GameController,
                                data: steam,
                                state: resolveIntegrationState(steam),
                                detail: steam.meta.proxyConfigured
                                    ? formatProxyProtocolLabel(
                                          steam.meta.proxyTarget,
                                          (protocol) =>
                                              t("admin.overview.integrations.proxyEnabled", {
                                                  protocol,
                                                  defaultValue: "Proxy enabled ({protocol})",
                                              }),
                                          t("admin.overview.integrations.proxyEnabledGeneric", {
                                              defaultValue: "Proxy enabled",
                                          })
                                      )
                                    : t("admin.overview.integrations.directMode", {
                                          defaultValue: "Direct connection",
                                      }),
                            },
                            {
                                id: "r2",
                                title: t("admin.overview.integrations.r2Title", {
                                    defaultValue: "Cloudflare R2",
                                }),
                                icon: Cloud,
                                data: r2,
                                state: resolveIntegrationState(r2),
                                detail: r2.meta.bucket
                                    ? `${t("admin.overview.integrations.bucketPrefix", {
                                          defaultValue: "Bucket",
                                      })}: ${String(r2.meta.bucket)}`
                                    : t("admin.overview.integrations.notConfiguredHint", {
                                          defaultValue: "Missing R2 config",
                                      }),
                            },
                            {
                                id: "mail",
                                title: t("admin.overview.integrations.mailTitle", {
                                    defaultValue: "Mail",
                                }),
                                icon: EnvelopeSimple,
                                data: mail,
                                state: resolveIntegrationState(mail),
                                detail: `${t("admin.overview.integrations.providerPrefix", {
                                    defaultValue: "Provider",
                                })}: ${String(mail.meta.provider || "resend")}${
                                    mail.meta.devNoop ? " (dev noop)" : ""
                                }`,
                            },
                        ];

                        const degradedCount = rows.filter((r) => r.state === "degraded").length;
                        const offlineCount = rows.filter((r) => r.state === "offline").length;
                        const summaryParts: string[] = [];
                        if (degradedCount > 0) {
                            summaryParts.push(
                                t("admin.overview.integrations.degradedSummary", {
                                    count: degradedCount,
                                    defaultValue: "{count} degraded",
                                })
                            );
                        }
                        if (offlineCount > 0) {
                            summaryParts.push(
                                t("admin.overview.integrations.offlineSummary", {
                                    count: offlineCount,
                                    defaultValue: "{count} offline",
                                })
                            );
                        }

                        const renderStateLabel = (
                            state: ResolvedIntegrationState,
                            isDevNoop: boolean
                        ) => {
                            if (state === "degraded") {
                                return t("admin.overview.integrations.statusDegraded", {
                                    defaultValue: "Degraded",
                                });
                            }
                            if (state === "offline") {
                                return t("admin.overview.integrations.statusOffline", {
                                    defaultValue: "Offline",
                                });
                            }
                            if (state === "idle") {
                                return isDevNoop
                                    ? t("admin.overview.integrations.statusIdleDev", {
                                          defaultValue: "Idle · dev noop",
                                      })
                                    : t("admin.overview.integrations.statusIdle", {
                                          defaultValue: "Idle",
                                      });
                            }
                            return t("admin.overview.integrations.statusHealthy", {
                                defaultValue: "Healthy",
                            });
                        };

                        return (
                            <div className="flex flex-col">
                                <div className="flex items-baseline justify-between gap-2 mb-2.5 px-0.5">
                                    <h2 className="text-[13px] font-semibold text-text">
                                        {t("admin.overview.integrations.heading", {
                                            defaultValue: "External integrations",
                                        })}
                                    </h2>
                                    <span
                                        className={cn(
                                            "text-xs tabular-nums",
                                            offlineCount > 0
                                                ? "text-rose-600 dark:text-rose-400 font-medium"
                                                : degradedCount > 0
                                                ? "text-amber-700 dark:text-amber-400 font-medium"
                                                : "text-text-faint"
                                        )}
                                    >
                                        {summaryParts.length > 0
                                            ? summaryParts.join(" · ")
                                            : `3 ${t("admin.overview.servicesUnit", {
                                                  defaultValue: "services",
                                              })}`}
                                    </span>
                                </div>

                                <div className="rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-1.5 divide-y divide-border-subtle/50">
                                    {rows.map((row) => {
                                        const Icon = row.icon;
                                        const isDegraded = row.state === "degraded";
                                        const isOffline = row.state === "offline";
                                        const isIdle = row.state === "idle";
                                        const showErrorDetail =
                                            (isDegraded || isOffline) &&
                                            Boolean(row.data.lastError);
                                        return (
                                            <div
                                                key={row.id}
                                                className="px-3 py-2.5 rounded-lg hover:bg-surface-hover/40 transition-colors space-y-1.5"
                                            >
                                                <div className="flex items-center justify-between gap-2.5">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <Icon
                                                            className={cn(
                                                                "size-4 shrink-0",
                                                                isOffline
                                                                    ? "text-rose-600 dark:text-rose-400"
                                                                    : isDegraded
                                                                    ? "text-amber-600 dark:text-amber-400"
                                                                    : "text-text-muted"
                                                            )}
                                                        />
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="text-[13px] font-medium text-text truncate">
                                                                    {row.title}
                                                                </span>
                                                                <ServiceStatusLabel
                                                                    status={renderStateLabel(
                                                                        row.state,
                                                                        Boolean(row.data.meta.devNoop)
                                                                    )}
                                                                    healthy={!isDegraded && !isOffline}
                                                                    danger={isOffline}
                                                                    muted={isIdle}
                                                                />
                                                            </div>
                                                            <p
                                                                className="text-[11.5px] text-text-faint truncate"
                                                                title={row.detail}
                                                            >
                                                                {row.detail}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="text-right shrink-0 tabular-nums">
                                                        <p className="text-xs font-medium text-text">
                                                            {row.data.calls}{" "}
                                                            {t("admin.overview.integrations.callsUnit", {
                                                                defaultValue: "calls",
                                                            })}
                                                        </p>
                                                        <p className="text-[11px] text-text-faint">
                                                            <span
                                                                className={cn(
                                                                    row.data.errors > 0 &&
                                                                        "text-amber-700 dark:text-amber-400 font-medium"
                                                                )}
                                                            >
                                                                {row.data.errors}{" "}
                                                                {t(
                                                                    "admin.overview.integrations.errorsUnit",
                                                                    {
                                                                        defaultValue: "err",
                                                                    }
                                                                )}
                                                            </span>
                                                            {row.data.calls > 0
                                                                ? ` · ${formatMs(row.data.avgLatencyMs)} ms`
                                                                : ""}
                                                        </p>
                                                    </div>
                                                </div>
                                                {showErrorDetail && (
                                                    <div className="pl-6">
                                                        <p
                                                            className={cn(
                                                                "text-[11px] font-mono rounded-md px-2 py-1 truncate",
                                                                isOffline
                                                                    ? "bg-rose-500/8 text-rose-600 dark:text-rose-400"
                                                                    : "bg-amber-500/8 text-amber-700 dark:text-amber-400"
                                                            )}
                                                            title={row.data.lastError ?? undefined}
                                                        >
                                                            {row.data.lastError}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })()}
                </div>
            </section>

            {/* 4. Whisper Slow SQL Footer (when empty) */}
            {!hasSlowQueries && slowSqlCard}
        </div>
    );
}
