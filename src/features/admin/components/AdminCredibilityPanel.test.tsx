import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminCredibilityPanel } from "./AdminCredibilityPanel";
import { VIOLATION_SEVERITY_OPTIONS } from "./adminModerationConstants";

vi.mock("@/shared/api/useQueries", () => ({
    useBrigadeIncidentsQuery: () => ({
        data: {
            data: [
                {
                    id: "inc-1",
                    targetType: "post",
                    targetId: "post-99",
                    authorId: "user-author-1",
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
    });

    it("renders Brigade Shield queue incidents and manual institutional badge grant/revoke controls", () => {
        const html = renderToStaticMarkup(<AdminCredibilityPanel />);

        expect(html).toContain("Brigade Shield Queue");
        expect(html).toContain("post-99");
        expect(html).toContain("18");
        expect(html).toContain("Confirm Brigade Attack");
        expect(html).toContain("Confirm Organic Downvotes");

        expect(html).toContain("Grant Institutional Badge");
        expect(html).toContain("Revoke Institutional Badge");
        expect(html).toContain("verified_creator");
        expect(html).toContain("community_moderator");
        expect(html).toContain("game_developer");
        expect(html).toContain("ludon_ambassador");
    });
});
