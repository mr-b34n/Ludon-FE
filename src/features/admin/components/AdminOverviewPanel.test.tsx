import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
    extractReportTotal,
    formatCompactNumber,
    formatErrorRatePct,
    formatUptime,
    type SystemMetricsSnapshot,
} from "../api/adminMetrics.api";
import { AdminOverviewPanel } from "./AdminOverviewPanel";
import { AdminDashboardPage } from "./AdminDashboardPage";

let mockAuthUser: { id: string; role: string; email?: string } | null = {
    id: "u-admin",
    role: "admin",
    email: "admin@ludon.games",
};
let mockSearch: Record<string, unknown> = {};

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
    useSearch: () => mockSearch,
}));

vi.mock("@/features/auth", () => ({
    useAuthStore: (
        selector: (s: { user: typeof mockAuthUser; loading: boolean }) => unknown
    ) => selector({ user: mockAuthUser, loading: false }),
}));

vi.mock("@/shared/api/useQueries", () => ({
    useBrigadeIncidentsQuery: () => ({
        data: { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    }),
    useResolveBrigadeIncidentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useGrantBadgeAdminMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRevokeBadgeAdminMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function makeSnapshot(
    overrides: Partial<SystemMetricsSnapshot> = {}
): SystemMetricsSnapshot {
    return {
        status: "ok",
        timestamp: "2026-12-29T07:45:00.000Z",
        warnings: [],
        process: {
            uptimeSeconds: 14520,
            nodeVersion: "v22.12.0",
            memory: {
                rssMb: 182.5,
                heapUsedMb: 94.2,
                heapTotalMb: 128.0,
                heapLimitMb: 256.0,
                heapUsedPct: 36.8,
            },
            eventLoopDelayMs: {
                mean: 20.1,
                p95: 25.4,
                p99: 31.2,
                max: 48.0,
            },
        },
        db: {
            status: "up",
            latencyMs: 8.4,
            pool: { total: 4, idle: 3, waiting: 0, max: 10 },
        },
        redis: {
            auth: "up",
            cache: "shared",
            latencyMs: 1.9,
        },
        websocket: {
            connectedSockets: 14,
            onlineUsers: 11,
            visibleOnlineUsers: 9,
        },
        http: {
            totalRequests: 240,
            status4xx: 6,
            status5xx: 2,
            slowRequests: 1,
            slowThresholdMs: 500,
            avgLatencyMs: 42.5,
            p95LatencyMs: 165.3,
            maxLatencyMs: 612.8,
            slowestRoutes: [
                {
                    route: "GET /games/:appid/unified",
                    count: 18,
                    errors5xx: 1,
                    slowCount: 1,
                    avgMs: 192.4,
                    maxMs: 612.8,
                },
            ],
        },
        sql: {
            slowQueryCount: 0,
            slowThresholdMs: 200,
            recentSlowQueries: [],
        },
        ...overrides,
    };
}

describe("adminMetrics formatters", () => {
    it("formats uptime across seconds, minutes, hours, and days", () => {
        expect(formatUptime(0)).toBe("0s");
        expect(formatUptime(-10)).toBe("0s");
        expect(formatUptime(45)).toBe("45s");
        expect(formatUptime(750)).toBe("12m 30s");
        expect(formatUptime(14520)).toBe("4h 2m");
        expect(formatUptime(183600)).toBe("2d 3h");
    });

    it("formats error rate honestly across zero, tiny, normal, and invalid totals", () => {
        expect(formatErrorRatePct(0, 0)).toBe("—");
        expect(formatErrorRatePct(5, -1)).toBe("—");
        expect(formatErrorRatePct(0, 100)).toBe("0%");
        expect(formatErrorRatePct(1, 2000)).toBe("<0.1%");
        expect(formatErrorRatePct(2, 240)).toBe("0.8%");
        expect(formatErrorRatePct(12, 100)).toBe("12.0%");
    });

    it("truncates compact numbers without rounding up", () => {
        expect(formatCompactNumber(0)).toBe("0");
        expect(formatCompactNumber(999)).toBe("999");
        expect(formatCompactNumber(1250)).toBe("1.2K");
        expect(formatCompactNumber(999_999)).toBe("999.9K");
        expect(formatCompactNumber(1_500_000)).toBe("1.5M");
        expect(formatCompactNumber(Number.NaN)).toBe("—");
    });

    it("extracts report totals from meta.total with fallback to pending rows", () => {
        expect(extractReportTotal({ data: [{ status: "pending" }], meta: { total: 84 } })).toBe(84);
        expect(
            extractReportTotal([
                { status: "pending" },
                { status: "resolved" },
                { status: "pending" },
            ])
        ).toBe(2);
    });
});

describe("AdminOverviewPanel", () => {
    it("renders healthy infrastructure metrics, HTTP routes, and wordless empty warnings", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel initialMetrics={makeSnapshot()} />
        );

        expect(html).toContain("Healthy");
        expect(html).toContain("4h 2m");
        expect(html).toContain("v22.12.0");
        expect(html).toContain("PostgreSQL");
        expect(html).toContain("8.4 ms");
        expect(html).toContain("1 / 10");
        expect(html).toContain("Redis");
        expect(html).toContain("shared");
        expect(html).toContain("36.8%");
        expect(html).toContain("31.2 ms");
        expect(html).toContain("Online users");
        expect(html).toContain("11");
        expect(html).toContain("GET /games/:appid/unified");
        expect(html).toContain("0.8%");
        expect(html).not.toContain("No active bottleneck warnings.");
        expect(html).toContain("No slow SQL queries recorded.");
    });

    it("reconciles known queue totals across the Pending actions KPI tile and queue rows", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot()}
                initialQueues={{
                    pendingReports: 3,
                    openBrigade: 2,
                    openFeedback: 5,
                }}
            />
        );

        expect(html).toContain("Pending actions");
        expect(html).toContain(">10<");
        expect(html).toContain("3 reports · 2 brigade · 5 feedback");
        expect(html).toContain("10 open");
    });

    it("displays active DB pool connections instead of idle total", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot({
                    db: {
                        status: "up",
                        latencyMs: 3.2,
                        pool: { total: 5, idle: 5, waiting: 0, max: 5 },
                    },
                })}
            />
        );

        expect(html).toContain("0 / 5");
        expect(html).toContain("Healthy");
    });

    it("renders productPulse (7d) and external integrations without exposing secrets", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot({
                    productPulse: {
                        windowDays: 7,
                        newUsers7d: 14,
                        verifiedUsers7d: 10,
                        totalUsers: 120,
                        verifiedUsersTotal: 96,
                        newPosts7d: 25,
                        newComments7d: 70,
                        activeSquads: 6,
                        steamLinkedUsers: 24,
                    },
                    integrations: {
                        steam: {
                            status: "degraded",
                            configured: true,
                            calls: 12,
                            errors: 3,
                            avgLatencyMs: 310.5,
                            lastCallAt: "2026-12-29T07:45:00.000Z",
                            lastErrorAt: "2026-12-29T07:44:00.000Z",
                            lastError: "ECONNRESET",
                            meta: {
                                proxyConfigured: true,
                                proxyTarget: "socks5h://byedpi:10808",
                                apiKeyConfigured: true,
                            },
                        },
                        r2: {
                            status: "ok",
                            configured: true,
                            calls: 8,
                            errors: 0,
                            avgLatencyMs: 45.2,
                            lastCallAt: "2026-12-29T07:43:00.000Z",
                            lastErrorAt: null,
                            lastError: null,
                            meta: {
                                bucket: "ludon-media",
                                publicDomainConfigured: true,
                            },
                        },
                        mail: {
                            status: "dev_noop",
                            configured: false,
                            calls: 1,
                            errors: 0,
                            avgLatencyMs: 0,
                            lastCallAt: "2026-12-29T07:40:00.000Z",
                            lastErrorAt: null,
                            lastError: null,
                            meta: {
                                provider: "resend",
                                devNoop: true,
                            },
                        },
                    },
                })}
            />
        );

        expect(html).toContain("Product pulse (7d)");
        expect(html).toContain("14");
        expect(html).toContain("25 posts · 70 comments");
        expect(html).toContain("20% of accounts");
        expect(html).toContain("External integrations");
        expect(html).not.toContain("byedpi:10808");
        expect(html).toContain("SOCKS5");
        expect(html).toContain("ECONNRESET");
        expect(html).toContain("Degraded");
        expect(html).toContain("ludon-media");
        expect(html).toContain("dev noop");
    });

    it("never renders Healthy when an integration has recorded errors, and distinguishes Idle and Offline", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot({
                    integrations: {
                        steam: {
                            status: "ok",
                            configured: true,
                            calls: 4,
                            errors: 1,
                            avgLatencyMs: 210.0,
                            lastCallAt: "2026-12-29T07:45:00.000Z",
                            lastErrorAt: "2026-12-29T07:44:00.000Z",
                            lastError: "SOCKS5 connect failed with reply code 0x04",
                            meta: {
                                proxyConfigured: true,
                                proxyTarget: "socks5h://byedpi:10808",
                                apiKeyConfigured: true,
                            },
                        },
                        r2: {
                            status: "unconfigured",
                            configured: false,
                            calls: 0,
                            errors: 0,
                            avgLatencyMs: 0,
                            lastCallAt: null,
                            lastErrorAt: null,
                            lastError: null,
                            meta: {
                                bucket: "",
                                publicDomainConfigured: false,
                            },
                        },
                        mail: {
                            status: "ok",
                            configured: true,
                            calls: 0,
                            errors: 0,
                            avgLatencyMs: 0,
                            lastCallAt: null,
                            lastErrorAt: null,
                            lastError: null,
                            meta: {
                                provider: "resend",
                                devNoop: false,
                            },
                        },
                    },
                })}
            />
        );

        expect(html).not.toContain("byedpi:10808");
        expect(html).toContain("Proxy enabled (SOCKS5)");
        expect(html).toContain("Degraded");
        expect(html).toContain("1 degraded");
        expect(html).toContain("1 offline");
        expect(html).toContain("SOCKS5 connect failed with reply code 0x04");
        expect(html).toContain("Offline");
        expect(html).toContain("Idle");
    });

    it("retains existing telemetry and shows stale notice when initialError accompanies metrics", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot()}
                initialError="Gateway timeout"
            />
        );

        expect(html).toContain("Stale data —");
        expect(html).toContain("Gateway timeout");
        expect(html).toContain("GET /games/:appid/unified");
    });

    it("renders active warnings and slow SQL queries when snapshot reports warning", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot({
                    status: "warning",
                    warnings: ["High V8 heap usage (84% of heap limit)"],
                    websocket: null,
                    sql: {
                        slowQueryCount: 12,
                        slowThresholdMs: 200,
                        recentSlowQueries: [
                            {
                                timestamp: "2026-12-29T07:44:00.000Z",
                                durationMs: 342.5,
                                query: "SELECT * FROM posts WHERE community_id = $1",
                            },
                        ],
                    },
                })}
            />
        );

        expect(html).toContain("Warning");
        expect(html).toContain("High V8 heap usage (84% of heap limit)");
        expect(html).toContain("Gateway stats unavailable.");
        expect(html).toContain("342.5 ms");
        expect(html).toContain("SELECT * FROM posts WHERE community_id = $1");
    });

    it("renders error state with retry action when initialError is provided", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={null}
                initialError="Metrics endpoint returned 503"
            />
        );

        expect(html).toContain("Metrics endpoint returned 503");
        expect(html).toContain("Retry");
    });

    it("renders 7-day product activity bar chart and 30-minute HTTP combo chart when series exist", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot({
                    http: {
                        totalRequests: 240,
                        status4xx: 6,
                        status5xx: 2,
                        slowRequests: 1,
                        slowThresholdMs: 500,
                        avgLatencyMs: 42.5,
                        p95LatencyMs: 165.3,
                        maxLatencyMs: 612.8,
                        slowestRoutes: [
                            {
                                route: "GET /games/:appid/unified",
                                count: 18,
                                errors5xx: 1,
                                slowCount: 1,
                                avgMs: 192.4,
                                maxMs: 612.8,
                            },
                        ],
                        timeline: [
                            {
                                timestamp: "2026-12-29T07:43:00.000Z",
                                requests: 12,
                                errors4xx: 0,
                                errors5xx: 0,
                                avgLatencyMs: 38.2,
                                p95LatencyMs: 110.4,
                            },
                            {
                                timestamp: "2026-12-29T07:44:00.000Z",
                                requests: 0,
                                errors4xx: 0,
                                errors5xx: 0,
                                avgLatencyMs: 0,
                                p95LatencyMs: 0,
                            },
                            {
                                timestamp: "2026-12-29T07:45:00.000Z",
                                requests: 25,
                                errors4xx: 1,
                                errors5xx: 1,
                                avgLatencyMs: 74.5,
                                p95LatencyMs: 420.0,
                            },
                        ],
                    },
                    productPulse: {
                        windowDays: 7,
                        newUsers7d: 14,
                        verifiedUsers7d: 10,
                        totalUsers: 120,
                        verifiedUsersTotal: 96,
                        newPosts7d: 25,
                        newComments7d: 70,
                        activeSquads: 6,
                        steamLinkedUsers: 24,
                        daily: [
                            { date: "2026-12-23", users: 2, posts: 10, comments: 20 },
                            { date: "2026-12-24", users: 3, posts: 5, comments: 15 },
                            { date: "2026-12-25", users: 1, posts: 2, comments: 10 },
                            { date: "2026-12-26", users: 0, posts: 0, comments: 0 },
                            { date: "2026-12-27", users: 4, posts: 3, comments: 12 },
                            { date: "2026-12-28", users: 2, posts: 3, comments: 8 },
                            { date: "2026-12-29", users: 2, posts: 2, comments: 5 },
                        ],
                    },
                })}
            />
        );

        expect(html).toContain("Daily product activity over the last 7 days");
        expect(html).toContain("23/12");
        expect(html).toContain("29/12");
        expect(html).toContain("HTTP requests and p95 latency over the last 30 minutes");
        expect(html).toContain("Last 30m");
        expect(html).toContain("25 req");
        expect(html).toContain("p95 420.0 ms");
        expect(html).toContain("1 5xx");
        // Threshold line label appears because maxP95 (420) >= 500 * 0.65 (325)
        expect(html).toContain("500ms");
    });

    it("shows quiet empty strip when all HTTP timeline buckets have zero traffic", () => {
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot({
                    http: {
                        totalRequests: 0,
                        status4xx: 0,
                        status5xx: 0,
                        slowRequests: 0,
                        slowThresholdMs: 500,
                        avgLatencyMs: 0,
                        p95LatencyMs: 0,
                        maxLatencyMs: 0,
                        slowestRoutes: [],
                        timeline: [
                            {
                                timestamp: "2026-12-29T07:45:00.000Z",
                                requests: 0,
                                errors4xx: 0,
                                errors5xx: 0,
                                avgLatencyMs: 0,
                                p95LatencyMs: 0,
                            },
                        ],
                    },
                })}
            />
        );

        expect(html).toContain("No HTTP traffic in the last 30 minutes.");
        expect(html).not.toContain("HTTP requests and p95 latency over the last 30 minutes");
    });

    it("caps slowest routes table to top 5 by default with a Show all toggle", () => {
        const routes = Array.from({ length: 7 }, (_, i) => ({
            route: `GET /route-${i + 1}`,
            count: 10 - i,
            errors5xx: 0,
            slowCount: 0,
            avgMs: 200 - i * 20,
            maxMs: 250 - i * 20,
        }));
        const html = renderToStaticMarkup(
            <AdminOverviewPanel
                initialMetrics={makeSnapshot({
                    http: {
                        totalRequests: 50,
                        status4xx: 0,
                        status5xx: 0,
                        slowRequests: 0,
                        slowThresholdMs: 500,
                        avgLatencyMs: 120,
                        p95LatencyMs: 190,
                        maxLatencyMs: 250,
                        slowestRoutes: routes,
                    },
                })}
            />
        );

        expect(html).toContain("GET /route-1");
        expect(html).toContain("GET /route-5");
        expect(html).not.toContain("GET /route-6");
        expect(html).not.toContain("GET /route-7");
        expect(html).toContain("Show all (7)");
    });
});

describe("AdminDashboardPage shell isolation & RBAC", () => {
    it("renders standalone AdminShell with Overview tab by default for ADMIN", () => {
        mockAuthUser = { id: "u-admin", role: "admin", email: "admin@ludon.games" };
        mockSearch = {};
        const html = renderToStaticMarkup(<AdminDashboardPage />);

        expect(html).toContain("Ludon Console");
        expect(html).toContain("Back to Ludon");
        expect(html).toContain("Overview &amp; Health");
        expect(html).toContain("System Announcements");
        expect(html).toContain("admin@ludon.games");
    });

    it("restricts MODERATOR inside AdminShell to Credibility & Badges only", () => {
        mockAuthUser = { id: "u-mod", role: "moderator", email: "mod@ludon.games" };
        mockSearch = { tab: "overview" };
        const html = renderToStaticMarkup(<AdminDashboardPage />);

        expect(html).toContain("Ludon Console");
        expect(html).toContain("Moderator");
        expect(html).toContain("Credibility &amp; Badges");
        expect(html).not.toContain("Overview &amp; Health");
        expect(html).not.toContain("System Announcements");
    });

    it("shows sign-in gate instead of 403 when unauthenticated", () => {
        mockAuthUser = null;
        mockSearch = {};
        const html = renderToStaticMarkup(<AdminDashboardPage />);

        expect(html).toContain("Sign in to Ludon Console");
        expect(html).not.toContain("Access Denied (403)");
    });

    it("denies access to regular users with 403", () => {
        mockAuthUser = { id: "u-user", role: "user", email: "user@ludon.games" };
        mockSearch = {};
        const html = renderToStaticMarkup(<AdminDashboardPage />);

        expect(html).toContain("Access Denied (403)");
        expect(html).not.toContain("Ludon Console");
    });
});
