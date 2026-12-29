import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminAuditLogPanel } from "./AdminAuditLogPanel";
import type { AdminAuditPageResponse } from "../api/adminAudit.api";

function makeAuditResponse(
    overrides: Partial<AdminAuditPageResponse> = {}
): AdminAuditPageResponse {
    return {
        data: [
            {
                id: "log-1",
                actorId: "u-admin",
                actorEmail: "alex@ludon.gg",
                actorRole: "admin",
                action: "community.suspended",
                targetType: "community",
                targetId: "12345678-1234-1234-1234-1234567890ab",
                summary: "CS2 Hub",
                metadata: {},
                createdAt: "2026-12-29T07:45:00.000Z",
            },
            {
                id: "log-2",
                actorId: "u-admin",
                actorEmail: "alex@ludon.gg",
                actorRole: "admin",
                action: "announcement.broadcast",
                targetType: "system",
                targetId: null,
                summary: "Maintenance notice",
                metadata: { deliveredCount: 120 },
                createdAt: "2026-12-29T07:30:00.000Z",
            },
        ],
        meta: {
            total: 42,
            page: 1,
            limit: 20,
            totalPages: 3,
            hasNextPage: true,
            hasPreviousPage: false,
        },
        ...overrides,
    };
}

describe("AdminAuditLogPanel", () => {
    it("renders audit entries, metadata chips, and pagination summary", () => {
        const html = renderToStaticMarkup(
            <AdminAuditLogPanel initialResponse={makeAuditResponse()} />
        );

        expect(html).toContain("Admin actions (42)");
        expect(html).toContain('role="tablist"');
        expect(html).toContain("<table");
        expect(html).toContain("alex@ludon.gg");
        expect(html).toContain("Community suspended");
        expect(html).toContain("CS2 Hub");
        expect(html).toContain("Announcement sent");
        expect(html).toContain("deliveredCount: 120");
        expect(html).toContain("Showing 1–20 of 42");
        expect(html).toContain("Page 1 / 3");
    });

    it("renders empty state when no logs exist", () => {
        const html = renderToStaticMarkup(
            <AdminAuditLogPanel
                initialResponse={{
                    data: [],
                    meta: {
                        total: 0,
                        page: 1,
                        limit: 20,
                        totalPages: 1,
                        hasNextPage: false,
                        hasPreviousPage: false,
                    },
                }}
            />
        );

        expect(html).toContain("No audit logs recorded yet.");
    });

    it("renders error state when initialError is provided", () => {
        const html = renderToStaticMarkup(
            <AdminAuditLogPanel initialError="Forbidden" />
        );

        expect(html).toContain("Forbidden");
        expect(html).toContain("Retry");
    });
});
