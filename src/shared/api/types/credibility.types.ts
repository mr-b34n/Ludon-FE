import type {
    BadgeId,
    BadgeKind,
    CredibilityRankConfig,
    DTT_CAPS,
    DTT_WEIGHTS,
    DttEventType,
    ManualBadgeId,
} from "../../constants/credibilityRanks";

export interface CredibilityPaginationMetaDto {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage?: boolean;
    hasPreviousPage?: boolean;
}

export interface CredibilityPaginatedResponseDto<T> {
    data: T[];
    meta: CredibilityPaginationMetaDto;
}

export interface CredibilityRankCatalogItemDto {
    rank: number;
    slug: string;
    nameEn: string;
    nameVi: string;
    minDtt: number;
    color: string;
}

export interface CredibilityRanksCatalogResponseDto {
    ranks: CredibilityRankCatalogItemDto[];
    weights: typeof DTT_WEIGHTS;
    caps: typeof DTT_CAPS;
}

export interface CredibilitySummaryDto {
    userId: string;
    dttBalance: number;
    lifetimeDttEarned: number | string;
    currentRank: CredibilityRankConfig | CredibilityRankCatalogItemDto;
    nextRank: CredibilityRankConfig | CredibilityRankCatalogItemDto | null;
    dttIntoCurrentRank: number;
    dttToNextRank: number | null;
    progressPercent: number;
    meetsDownvoteDttThreshold: boolean;
}

export interface DailyVoteQuotaBucketDto {
    used: number;
    limit: number;
    remaining: number;
}

export interface DownvoteEligibilityDto {
    hasMinDtt: boolean;
    hasMinAccountAge: boolean;
    hasVerifiedEmail: boolean;
    eligible: boolean;
    isFrictionExempt: boolean;
    minDttRequired: number;
    minAccountAgeDays: number;
}

export interface MyCredibilityResponseDto extends CredibilitySummaryDto {
    dailyQuotas: {
        upvotes: DailyVoteQuotaBucketDto;
        downvotes: DailyVoteQuotaBucketDto;
    };
    downvoteEligibility: DownvoteEligibilityDto;
}

export interface DttLedgerQueryParams {
    page?: number;
    limit?: number;
    eventType?: DttEventType | string;
}

export interface DttLedgerEntryDto {
    id: string;
    userId: string;
    sourceUserId?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    eventType: DttEventType | string;
    dttDelta: number;
    balanceAfter: number;
    metadata: Record<string, unknown>;
    createdAt: string;
}

export type DttLedgerResponseDto = CredibilityPaginatedResponseDto<DttLedgerEntryDto>;

export interface UserBadgeDto {
    id: string;
    userId: string;
    badgeId: BadgeId | string;
    badgeKind: BadgeKind;
    isPinned: boolean;
    pinOrder?: number | null;
    awardedBy?: string | null;
    note?: string | null;
    awardedAt: string;
    revokedAt?: string | null;
}

export interface BadgeCatalogEntryDto {
    id: BadgeId | string;
    kind: BadgeKind;
    dttBonus: number;
    isInstitutional: boolean;
    nameEn: string;
    nameVi: string;
    descriptionEn: string;
    descriptionVi: string;
}

export interface BadgeCatalogResponseDto {
    badges: BadgeCatalogEntryDto[];
    maxPinned: number;
}

export interface UserBadgesResponseDto {
    userId: string;
    badges: UserBadgeDto[];
    pinnedBadges: UserBadgeDto[];
}

export interface PinBadgesDto {
    badgeIds: string[];
}

export interface UpdatePinnedBadgesResponseDto {
    pinnedBadges: UserBadgeDto[];
}

export interface GrantBadgeAdminDto {
    userId: string;
    badgeId: ManualBadgeId;
    note?: string;
}

export interface RevokeBadgeAdminDto {
    userId: string;
    badgeId: ManualBadgeId;
}

export type BrigadeShieldTargetType = "post" | "comment";
export type BrigadeShieldStatus = "open" | "brigade_confirmed" | "organic_confirmed";
export type BrigadeResolutionVerdict = "brigade_confirmed" | "organic_confirmed";

export interface BrigadeIncidentQueryParams {
    status?: BrigadeShieldStatus;
    page?: number;
    limit?: number;
}

export interface BrigadeShieldIncidentDto {
    id: string;
    targetType: BrigadeShieldTargetType;
    targetId: string;
    authorId: string;
    authorProfile?: {
        id: string;
        username: string;
        name?: string;
    } | null;
    targetPreview?: string | null;
    communityId?: string | null;
    status: BrigadeShieldStatus;
    triggerDownvoteCount: number;
    resolvedBy?: string | null;
    resolvedAt?: string | null;
    createdAt: string;
}

export type BrigadeIncidentsResponseDto = CredibilityPaginatedResponseDto<BrigadeShieldIncidentDto>;

export interface ResolveBrigadeIncidentDto {
    verdict: BrigadeResolutionVerdict;
    note?: string;
}
