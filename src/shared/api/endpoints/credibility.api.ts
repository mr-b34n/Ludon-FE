import { apiRequest } from "../client";
import { sanitizePaginationParams } from "../extractors";
import type {
    BadgeCatalogResponseDto,
    BrigadeIncidentQueryParams,
    BrigadeIncidentsResponseDto,
    BrigadeShieldIncidentDto,
    CredibilityRanksCatalogResponseDto,
    CredibilitySummaryDto,
    DttLedgerQueryParams,
    DttLedgerResponseDto,
    GrantBadgeAdminDto,
    MyCredibilityResponseDto,
    PinBadgesDto,
    ResolveBrigadeIncidentDto,
    RevokeBadgeAdminDto,
    UpdatePinnedBadgesResponseDto,
    UserBadgeDto,
    UserBadgesResponseDto,
} from "../types/credibility.types";

export const credibilityApi = {
    getRanksCatalog: () =>
        apiRequest<CredibilityRanksCatalogResponseDto>("/credibility/ranks", {
            method: "GET",
        }),

    getMyCredibility: () =>
        apiRequest<MyCredibilityResponseDto>("/credibility/me", {
            method: "GET",
        }),

    getMyLedger: (params?: DttLedgerQueryParams) =>
        apiRequest<DttLedgerResponseDto>("/credibility/me/ledger", {
            method: "GET",
            params: sanitizePaginationParams(params, 100),
        }),

    getUserCredibility: (userId: string) =>
        apiRequest<CredibilitySummaryDto>(`/credibility/users/${encodeURIComponent(userId)}`, {
            method: "GET",
        }),

    getBrigadeIncidents: (params?: BrigadeIncidentQueryParams) =>
        apiRequest<BrigadeIncidentsResponseDto>("/credibility/moderation/brigade-incidents", {
            method: "GET",
            params: sanitizePaginationParams(params, 100),
        }),

    resolveBrigadeIncident: (id: string, data: ResolveBrigadeIncidentDto) =>
        apiRequest<BrigadeShieldIncidentDto>(
            `/credibility/moderation/brigade-incidents/${encodeURIComponent(id)}`,
            {
                method: "PATCH",
                body: data,
            }
        ),
};

export const badgesApi = {
    getCatalog: () =>
        apiRequest<BadgeCatalogResponseDto>("/badges/catalog", {
            method: "GET",
        }),

    getUserBadges: (userId: string) =>
        apiRequest<UserBadgesResponseDto>(`/badges/users/${encodeURIComponent(userId)}`, {
            method: "GET",
        }),

    updatePinnedBadges: (badgeIdsOrPayload: string[] | PinBadgesDto) => {
        const body: PinBadgesDto = Array.isArray(badgeIdsOrPayload)
            ? { badgeIds: badgeIdsOrPayload }
            : badgeIdsOrPayload;
        return apiRequest<UpdatePinnedBadgesResponseDto>("/badges/me/pinned", {
            method: "PATCH",
            body,
        });
    },

    grantBadgeAdmin: (data: GrantBadgeAdminDto) =>
        apiRequest<UserBadgeDto>("/badges/admin/grant", {
            method: "POST",
            body: data,
        }),

    revokeBadgeAdmin: (data: RevokeBadgeAdminDto) =>
        apiRequest<UserBadgeDto>("/badges/admin/revoke", {
            method: "DELETE",
            body: data,
        }),
};

export const getBrigadeIncidents = credibilityApi.getBrigadeIncidents;
export const resolveBrigadeIncident = credibilityApi.resolveBrigadeIncident;
export const grantBadgeAdmin = badgesApi.grantBadgeAdmin;
export const revokeBadgeAdmin = badgesApi.revokeBadgeAdmin;
