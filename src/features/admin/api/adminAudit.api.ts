import { apiRequest } from "@/shared/api/client";

export interface AdminAuditLogItem {
    id: string;
    actorId: string | null;
    actorEmail: string | null;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string | null;
    summary: string | null;
    metadata: Record<string, unknown>;
    createdAt: string;
}

export interface AdminAuditQueryParams {
    page?: number;
    limit?: number;
    action?: string;
    targetType?: string;
    search?: string;
}

export interface AdminAuditPageResponse {
    data: AdminAuditLogItem[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
    };
}

export const adminAuditApi = {
    list: (params: AdminAuditQueryParams = {}) => {
        const searchParams = new URLSearchParams();
        if (params.page) searchParams.set("page", String(params.page));
        if (params.limit) searchParams.set("limit", String(params.limit));
        if (params.action?.trim()) searchParams.set("action", params.action.trim());
        if (params.targetType?.trim()) {
            searchParams.set("targetType", params.targetType.trim());
        }
        if (params.search?.trim()) searchParams.set("search", params.search.trim());
        const query = searchParams.toString();
        return apiRequest<AdminAuditPageResponse>(
            `/admin/audit-logs${query ? `?${query}` : ""}`,
            { method: "GET" }
        );
    },
};
