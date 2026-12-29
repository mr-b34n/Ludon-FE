import { apiRequest } from "@/shared/api/client";
import { extractReportList } from "@/shared/api/extractors";

export type SystemHealthStatus = "ok" | "warning" | "error";

export const ADMIN_THRESHOLDS = {
    httpErrorRateWarnPct: 1,
    heapWarnPct: 80,
    heapDangerPct: 92,
    poolWarnPct: 80,
    poolDangerPct: 92,
    eventLoopP99WarnMs: 100,
    dbPingWarnMs: 50,
    redisPingWarnMs: 25,
} as const;

export interface AdminQueueCounts {
    pendingReports: number | null;
    openBrigade: number | null;
    openFeedback: number | null;
}

export interface RouteMetricStats {
    route: string;
    count: number;
    errors5xx: number;
    slowCount: number;
    avgMs: number;
    maxMs: number;
}

export interface SlowQueryEntry {
    timestamp: string;
    durationMs: number;
    query: string;
}

export type IntegrationStatus =
    | "ok"
    | "degraded"
    | "idle"
    | "dev_noop"
    | "unconfigured";

export interface IntegrationMetricSnapshot {
    status: IntegrationStatus;
    configured: boolean;
    calls: number;
    errors: number;
    avgLatencyMs: number;
    lastCallAt: string | null;
    lastErrorAt: string | null;
    lastError: string | null;
    meta: Record<string, string | boolean | null>;
}

export interface HttpTimelinePoint {
    timestamp: string;
    requests: number;
    errors4xx: number;
    errors5xx: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
}

export interface ProductPulseDailyPoint {
    date: string;
    users: number;
    posts: number;
    comments: number;
}

export interface ProductPulseSnapshot {
    windowDays: number;
    newUsers7d: number;
    verifiedUsers7d: number;
    totalUsers: number;
    verifiedUsersTotal: number;
    newPosts7d: number;
    newComments7d: number;
    activeSquads: number;
    steamLinkedUsers: number;
    daily?: ProductPulseDailyPoint[];
}

export interface SystemMetricsSnapshot {
    status: SystemHealthStatus;
    timestamp: string;
    warnings: string[];
    process: {
        uptimeSeconds: number;
        nodeVersion: string;
        memory: {
            rssMb: number;
            heapUsedMb: number;
            heapTotalMb: number;
            heapLimitMb: number;
            heapUsedPct: number;
        };
        eventLoopDelayMs: {
            mean: number;
            p95: number;
            p99: number;
            max: number;
        };
    };
    db: {
        status: "up" | "down";
        latencyMs: number;
        pool: {
            total: number;
            idle: number;
            waiting: number;
            max: number;
        };
    };
    redis: {
        auth: "up" | "down";
        cache: "up" | "down" | "shared";
        latencyMs: number;
    };
    websocket: {
        connectedSockets: number;
        onlineUsers: number;
        visibleOnlineUsers: number;
    } | null;
    http: {
        totalRequests: number;
        status4xx: number;
        status5xx: number;
        slowRequests: number;
        slowThresholdMs: number;
        avgLatencyMs: number;
        p95LatencyMs: number;
        maxLatencyMs: number;
        slowestRoutes: RouteMetricStats[];
        timeline?: HttpTimelinePoint[];
    };
    sql: {
        slowQueryCount: number;
        slowThresholdMs: number;
        recentSlowQueries: SlowQueryEntry[];
    };
    integrations?: {
        steam: IntegrationMetricSnapshot;
        r2: IntegrationMetricSnapshot;
        mail: IntegrationMetricSnapshot;
    };
    productPulse?: ProductPulseSnapshot | null;
}

export const adminMetricsApi = {
    getSystemMetrics: () =>
        apiRequest<SystemMetricsSnapshot>("/health/metrics", {
            method: "GET",
        }),
};

export function formatUptime(uptimeSeconds: number): string {
    if (!Number.isFinite(uptimeSeconds) || uptimeSeconds <= 0) return "0s";
    const total = Math.floor(uptimeSeconds);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;

    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
}

export function formatErrorRatePct(errors: number, total: number): string {
    if (!Number.isFinite(errors) || !Number.isFinite(total) || total <= 0) {
        return "—";
    }
    const clampedErrors = Math.max(0, errors);
    if (clampedErrors === 0) return "0%";
    const pct = (clampedErrors / total) * 100;
    if (pct < 0.1) return "<0.1%";
    return `${pct.toFixed(1)}%`;
}

/**
 * Truncates compact numbers toward zero so values never round up past reality
 * (e.g. 999,999 -> "999.9K", 1,250,000 -> "1.2M").
 */
export function formatCompactNumber(value: number): string {
    if (!Number.isFinite(value)) return "—";
    const truncated = Math.trunc(value);
    const abs = Math.abs(truncated);
    const sign = truncated < 0 ? "-" : "";

    if (abs < 1000) return truncated.toLocaleString("en-US");
    if (abs < 1_000_000) {
        const k = Math.floor(abs / 100) / 10;
        return `${sign}${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}K`;
    }
    if (abs < 1_000_000_000) {
        const m = Math.floor(abs / 100_000) / 10;
        return `${sign}${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
    }
    const b = Math.floor(abs / 100_000_000) / 10;
    return `${sign}${b % 1 === 0 ? b.toFixed(0) : b.toFixed(1)}B`;
}

/**
 * Reads the real total from paginated GET /reports ({ data, meta: { total } })
 * and falls back to counting pending rows if meta.total is absent.
 */
export function extractReportTotal(res: unknown): number {
    if (res && typeof res === "object") {
        const meta = (res as { meta?: { total?: unknown } }).meta;
        if (meta && typeof meta.total === "number" && Number.isFinite(meta.total)) {
            return Math.max(0, Math.trunc(meta.total));
        }
    }
    return extractReportList(res).filter((r) => r.status === "pending").length;
}
