import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminCredibilityPanel } from "./AdminCredibilityPanel";
import { AdminDashboardPage } from "./AdminDashboardPage";
import { VIOLATION_SEVERITY_OPTIONS } from "./adminModerationConstants";
import { en_admin } from "@/shared/locales/en/admin";
import { vi_admin } from "@/shared/locales/vi/admin";

let mockAuthUser: { id: string; role: string } | null = { id: "u-admin", role: "admin" };

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
    useSearch: () => ({}),
}));

vi.mock("@/features/auth", () => ({
    useAuthStore: (selector: (s: { user: typeof mockAuthUser; loading: boolean }) => unknown) =>
        selector({ user: mockAuthUser, loading: false }),
}));

vi.mock("@/shared/api/useQueries", () => ({
    useBrigadeIncidentsQuery: () => ({
        data: {
            data: [
                {
                    id: "inc-1",
                    targetType: "post",
                    targetId: "post-99",
                    authorId: "user-author-1",
                    authorProfile: {
                        id: "user-author-1",
                        username: "sniper_vn",
                        name: "Sniper VN",
                    },
                    targetPreview: "Matchmaking feedback thread",
                    communityId: "comm-1",
                    status: "open",
                    triggerDownvoteCount: 18,
                    createdAt: "2026-12-25T10:00:00.000Z",
                },
            ],
            meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
        },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    }),
    useResolveBrigadeIncidentMutation: () => ({
        mutateAsync: vi.fn(),
        isPending: false,
    }),
    useGrantBadgeAdminMutation: () => ({
        mutateAsync: vi.fn(),
        isPending: false,
    }),
    useRevokeBadgeAdminMutation: () => ({
        mutateAsync: vi.fn(),
        isPending: false,
    }),
}));

describe("AdminCredibilityPanel & ViolationSeverity", () => {
    it("exposes all four ViolationSeverity options with exact DTT penalties", () => {
        expect(VIOLATION_SEVERITY_OPTIONS.map((o) => o.value)).toEqual([
            "minor",
            "moderate",
            "severe",
            "critical",
        ]);
        expect(VIOLATION_SEVERITY_OPTIONS.map((o) => o.penaltyLabel)).toEqual([
            "-50 DTT",
            "-250 DTT",
            "-1,000 DTT",
            "Reset 0 DTT",
        ]);
        const critical = VIOLATION_SEVERITY_OPTIONS.find((o) => o.value === "critical");
        expect(critical?.penaltyLabelKey).toBe("admin.reports.penaltyResetLabel");
        expect(en_admin.admin.reports.penaltyResetLabel).toBe("Reset 0 DTT");
        expect(vi_admin.admin.reports.penaltyResetLabel).toBe("Đặt lại 0 DTT");
        expect(JSON.stringify(vi_admin)).not.toContain("Reset 0 DTT");
    });

    it("renders both Brigade Shield queue and manual institutional badge grant/revoke controls when isAdmin is true", () => {
        const html = renderToStaticMarkup(<AdminCredibilityPanel isAdmin />);

        expect(html).toContain("Brigade Shield Queue");
        expect(html).toContain("<table");
        expect(html).toContain("Matchmaking feedback thread");
        expect(html).toContain("@sniper_vn");
        expect(html).toContain("18");
        expect(html).toContain("Review");
        expect(html).not.toContain("user-author-1");

        expect(html).toContain("Grant Institutional Badge");
        expect(html).toContain("Revoke Institutional Badge");
        expect(html).toContain("Search by @username");
        expect(html).toContain("verified_creator");
        expect(html).toContain("community_moderator");
        expect(html).toContain("game_developer");
        expect(html).toContain("ludon_ambassador");
    });

    it("renders Brigade Shield queue but hides manual badge controls when isAdmin is false or omitted (moderator/fail-closed)", () => {
        const modHtml = renderToStaticMarkup(<AdminCredibilityPanel isAdmin={false} />);
        const defaultHtml = renderToStaticMarkup(<AdminCredibilityPanel />);

        for (const html of [modHtml, defaultHtml]) {
            expect(html).toContain("Brigade Shield Queue");
            expect(html).toContain("<table");
            expect(html).toContain("Matchmaking feedback thread");
            expect(html).toContain("@sniper_vn");
            expect(html).toContain("Review");

            expect(html).not.toContain("Grant Institutional Badge");
            expect(html).not.toContain("Revoke Institutional Badge");
            expect(html).not.toContain("verified_creator");
        }
    });

    it("allows platform MODERATOR into AdminDashboardPage Brigade Shield tab while hiding admin-only tabs and badge controls", () => {
        mockAuthUser = { id: "u-mod", role: "moderator" };
        const modPageHtml = renderToStaticMarkup(<AdminDashboardPage />);
        expect(modPageHtml).toContain("Brigade Shield Queue");
        expect(modPageHtml).toContain("@sniper_vn");
        expect(modPageHtml).not.toContain("Grant Institutional Badge");
        expect(modPageHtml).not.toContain("System Announcements");
        expect(modPageHtml).not.toContain("Feedback &amp; Bugs");

        mockAuthUser = { id: "u-admin", role: "ADMIN" };
        const adminPageHtml = renderToStaticMarkup(<AdminDashboardPage />);
        expect(adminPageHtml).toContain("System Announcements");
        expect(adminPageHtml).toContain("Credibility &amp; Badges");

        mockAuthUser = { id: "u-user", role: "user" };
        const userPageHtml = renderToStaticMarkup(<AdminDashboardPage />);
        expect(userPageHtml).toContain("Access Denied (403)");
    });
});
