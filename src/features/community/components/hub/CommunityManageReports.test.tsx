import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { en_admin } from "@/shared/locales/en/admin";
import { vi_admin } from "@/shared/locales/vi/admin";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import {
    VIOLATION_SEVERITY_OPTIONS,
    formatViolationSeverityOptionLabel,
    getAllowedViolationSeverityOptions,
    resolveViolationSeverityPayload,
} from "@/features/admin/components/adminModerationConstants";
import { CommunityManageReports } from "./CommunityManageReports";

let mockAuthUser: { id: string; role: string } | null = { id: "u-1", role: "user" };
let mockLanguage: "en" | "vi" = "en";

function resolveFromDict(dict: Record<string, unknown>, path: string, params?: Record<string, unknown>): string {
    let current: unknown = dict;
    for (const part of path.split(".")) {
        if (current && typeof current === "object" && part in (current as Record<string, unknown>)) {
            current = (current as Record<string, unknown>)[part];
        } else {
            current = undefined;
            break;
        }
    }
    return typeof current === "string"
        ? current
        : typeof params?.defaultValue === "string"
          ? params.defaultValue
          : path;
}

const mockT: TranslateFn = (path, params) => {
    const dict = mockLanguage === "vi" ? vi_admin : en_admin;
    return resolveFromDict(dict as unknown as Record<string, unknown>, path, params);
};

vi.mock("@/shared/hooks/useTranslate", () => ({
    useTranslation: () => ({
        t: mockT,
        language: mockLanguage,
        lang: mockLanguage,
    }),
}));

vi.mock("@/features/auth", () => ({
    useAuthStore: (selector: (s: { user: typeof mockAuthUser }) => unknown) =>
        selector({ user: mockAuthUser }),
}));

vi.mock("@/shared/api/useQueries", () => ({
    useReportsQuery: () => ({
        data: [
            {
                id: "rep-1",
                communityId: "comm-1",
                targetType: "post",
                targetId: "post-1",
                reason: "Spam",
                status: "pending",
                createdAt: "2026-12-25T10:00:00.000Z",
            },
        ],
    }),
    useProfilesListQuery: () => ({ data: [] }),
}));

function renderReports(userRole: "owner" | "admin" | "moderator" | "member" = "owner") {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return renderToStaticMarkup(
        <QueryClientProvider client={qc}>
            <CommunityManageReports
                communityId="comm-1"
                communityName="Test Game"
                userRole={userRole}
                onNavigateRules={vi.fn()}
            />
        </QueryClientProvider>
    );
}

describe("CommunityManageReports violationSeverity RBAC & localization", () => {
    it("omits violationSeverity selector completely for community-only staff", () => {
        mockLanguage = "en";
        mockAuthUser = { id: "u-owner", role: "user" };

        const html = renderReports("owner");
        expect(html).not.toContain('aria-label="Violation severity"');
        expect(html).not.toContain("No DTT penalty");
        expect(html).not.toContain('value="minor"');
        expect(html).not.toContain('value="critical"');
    });

    it("shows minor, moderate, and severe but omits critical for platform moderator", () => {
        mockLanguage = "en";
        mockAuthUser = { id: "u-mod", role: "moderator" };

        const html = renderReports("moderator");
        expect(html).toContain('aria-label="Violation severity"');
        expect(html).toContain('value="minor"');
        expect(html).toContain('value="moderate"');
        expect(html).toContain('value="severe"');
        expect(html).not.toContain('value="critical"');
        expect(html).not.toContain("Reset 0 DTT");
    });

    it("shows all four severities for platform admin and localizes Reset 0 DTT in Vietnamese", () => {
        mockLanguage = "en";
        mockAuthUser = { id: "u-admin", role: "ADMIN" };

        const enHtml = renderReports("admin");
        expect(enHtml).toContain('value="minor"');
        expect(enHtml).toContain('value="moderate"');
        expect(enHtml).toContain('value="severe"');
        expect(enHtml).toContain('value="critical"');
        expect(enHtml).toContain("Critical (Reset 0 DTT)");

        mockLanguage = "vi";
        const viHtml = renderReports("admin");
        expect(viHtml).toContain("Đặc biệt nghiêm trọng (Đặt lại 0 DTT)");
        expect(viHtml).not.toContain("Reset 0 DTT");
    });

    it("enforces role-scoped options and payload resolution helpers", () => {
        expect(getAllowedViolationSeverityOptions("user")).toEqual([]);
        expect(getAllowedViolationSeverityOptions(undefined)).toEqual([]);
        expect(getAllowedViolationSeverityOptions("moderator").map((o) => o.value)).toEqual([
            "minor",
            "moderate",
            "severe",
        ]);
        expect(getAllowedViolationSeverityOptions("admin").map((o) => o.value)).toEqual([
            "minor",
            "moderate",
            "severe",
            "critical",
        ]);

        expect(
            resolveViolationSeverityPayload({
                status: "resolved",
                selectedSeverity: "minor",
                platformRole: "user",
            })
        ).toBeUndefined();
        expect(
            resolveViolationSeverityPayload({
                status: "resolved",
                selectedSeverity: "critical",
                platformRole: "moderator",
            })
        ).toBeUndefined();
        expect(
            resolveViolationSeverityPayload({
                status: "resolved",
                selectedSeverity: "severe",
                platformRole: "moderator",
            })
        ).toBe("severe");
        expect(
            resolveViolationSeverityPayload({
                status: "resolved",
                selectedSeverity: "critical",
                platformRole: "admin",
            })
        ).toBe("critical");
        expect(
            resolveViolationSeverityPayload({
                status: "dismissed",
                selectedSeverity: "critical",
                platformRole: "admin",
            })
        ).toBeUndefined();

        const criticalOpt = VIOLATION_SEVERITY_OPTIONS.find((o) => o.value === "critical")!;
        const viTranslate: TranslateFn = (path, params) =>
            resolveFromDict(vi_admin as unknown as Record<string, unknown>, path, params);
        expect(formatViolationSeverityOptionLabel(criticalOpt, viTranslate)).toBe(
            "Đặc biệt nghiêm trọng (Đặt lại 0 DTT)"
        );
    });
});
