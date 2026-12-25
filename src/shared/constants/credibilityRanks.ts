export interface CredibilityRankConfig {
    rank: number;
    slug: string;
    nameEn: string;
    nameVi: string;
    minDtt: number;
    color: string;
    bgColor: string;
    borderColor: string;
}

export interface DttProgressSummary {
    dttBalance: number;
    currentRank: CredibilityRankConfig;
    nextRank: CredibilityRankConfig | null;
    dttIntoCurrentRank: number;
    dttToNextRank: number | null;
    progressPercent: number;
}

const hexToRgba = (hex: string, alpha: number): string => {
    const clean = hex.replace("#", "");
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const createRank = (
    rank: number,
    slug: string,
    nameEn: string,
    nameVi: string,
    minDtt: number,
    color: string
): CredibilityRankConfig => ({
    rank,
    slug,
    nameEn,
    nameVi,
    minDtt,
    color,
    bgColor: hexToRgba(color, 0.14),
    borderColor: hexToRgba(color, 0.35),
});

export const CREDIBILITY_RANKS: readonly CredibilityRankConfig[] = [
    createRank(1, "newcomer", "Newcomer", "Tân Binh", 0, "#9CA3AF"),
    createRank(2, "explorer", "Explorer", "Người Khám Phá", 500, "#6EE7B7"),
    createRank(3, "contributor", "Contributor", "Cộng Tác Viên", 2000, "#34D399"),
    createRank(4, "insider", "Insider", "Người Trong Nghề", 6000, "#60A5FA"),
    createRank(5, "expert", "Expert", "Chuyên Gia", 15000, "#3B82F6"),
    createRank(6, "analyst", "Analyst", "Nhà Phân Tích", 32000, "#818CF8"),
    createRank(7, "authority", "Authority", "Thẩm Quyền", 60000, "#A855F7"),
    createRank(8, "sage", "Sage", "Hiền Triết", 100000, "#F97316"),
    createRank(9, "oracle", "Oracle", "Tiên Tri", 140000, "#EF4444"),
    createRank(10, "master", "Master", "Bậc Thầy", 180000, "#F59E0B"),
] as const;

export const DTT_WEIGHTS = {
    POST_UPVOTE: 10,
    POST_DOWNVOTE: -4,
    COMMENT_UPVOTE: 3,
    COMMENT_DOWNVOTE: -1,
    VOTER_FRICTION: -1,
    GUIDE_ACCEPTED: 15,
    DAILY_ACTIVE: 5,
} as const;

export const DTT_CAPS = {
    DAILY_UPVOTES_MAX: 100,
    DAILY_DOWNVOTES_MAX: 20,
    PAIRWISE_VOTES_24H_MAX: 3,
    DOWNVOTE_MIN_DTT: 500,
    DOWNVOTE_MIN_ACCOUNT_AGE_DAYS: 7,
    BRIGADE_SHIELD_DOWNVOTE_THRESHOLD: 15,
    BRIGADE_SHIELD_WINDOW_MINUTES: 10,
    AUTHORITY_FRICTION_EXEMPT_RANK: 7,
} as const;

export const DTT_EVENT_TYPES = {
    POST_UPVOTE: "post_upvote",
    POST_DOWNVOTE: "post_downvote",
    COMMENT_UPVOTE: "comment_upvote",
    COMMENT_DOWNVOTE: "comment_downvote",
    VOTER_FRICTION: "voter_friction",
    VOTER_FRICTION_REFUND: "voter_friction_refund",
    VOTE_REVERSAL: "vote_reversal",
    GUIDE_ACCEPTED: "guide_accepted",
    DAILY_ACTIVE: "daily_active",
    BADGE_BONUS: "badge_bonus",
    PENALTY_MINOR: "penalty_minor",
    PENALTY_MODERATE: "penalty_moderate",
    PENALTY_SEVERE: "penalty_severe",
    PENALTY_CRITICAL_RESET: "penalty_critical_reset",
    BRIGADE_SHIELD_ORGANIC_APPLY: "brigade_shield_organic_apply",
} as const;

export type DttEventType = (typeof DTT_EVENT_TYPES)[keyof typeof DTT_EVENT_TYPES];

export const DOWNVOTE_REJECTION_CODES = {
    RANK_REQUIRED: "DOWNVOTE_RANK_REQUIRED",
    ACCOUNT_TOO_NEW: "DOWNVOTE_ACCOUNT_TOO_NEW",
    EMAIL_UNVERIFIED: "DOWNVOTE_EMAIL_UNVERIFIED",
} as const;

export const DAILY_VOTE_LIMIT_CODES = {
    UPVOTE_LIMIT_REACHED: "DAILY_UPVOTE_LIMIT_REACHED",
    DOWNVOTE_LIMIT_REACHED: "DAILY_DOWNVOTE_LIMIT_REACHED",
} as const;

export const MAX_PINNED_BADGES = 3;

export const AUTO_BADGE_IDS = [
    "rising_star",
    "hot_streak",
    "guide_master",
    "civic_pillar",
    "keen_eye",
] as const;

export const MANUAL_BADGE_IDS = [
    "verified_creator",
    "community_moderator",
    "game_developer",
    "ludon_ambassador",
] as const;

export type AutoBadgeId = (typeof AUTO_BADGE_IDS)[number];
export type ManualBadgeId = (typeof MANUAL_BADGE_IDS)[number];
export type BadgeId = AutoBadgeId | ManualBadgeId;
export type BadgeKind = "auto" | "manual";

export const ALL_BADGE_IDS: readonly BadgeId[] = [...AUTO_BADGE_IDS, ...MANUAL_BADGE_IDS];
export const INSTITUTIONAL_BADGE_IDS: readonly ManualBadgeId[] = MANUAL_BADGE_IDS;

export interface BadgeCatalogToken {
    id: BadgeId;
    kind: BadgeKind;
    dttBonus: number;
    isInstitutional: boolean;
    nameEn: string;
    nameVi: string;
    descriptionEn: string;
    descriptionVi: string;
    color: string;
}

export const BADGE_CATALOG: readonly BadgeCatalogToken[] = [
    {
        id: "rising_star",
        kind: "auto",
        dttBonus: 100,
        isInstitutional: false,
        nameEn: "Rising Star",
        nameVi: "Ngôi Sao Mới Nổi",
        descriptionEn: "Recognized for early breakout community contributions.",
        descriptionVi: "Ghi nhận những đóng góp nổi bật đầu tiên cho cộng đồng.",
        color: "#FBBF24",
    },
    {
        id: "hot_streak",
        kind: "auto",
        dttBonus: 250,
        isInstitutional: false,
        nameEn: "Hot Streak",
        nameVi: "Chuỗi Phong Độ",
        descriptionEn: "Sustained positive community impact across consecutive weeks.",
        descriptionVi: "Duy trì đóng góp tích cực liên tiếp qua nhiều tuần.",
        color: "#F97316",
    },
    {
        id: "guide_master",
        kind: "auto",
        dttBonus: 500,
        isInstitutional: false,
        nameEn: "Guide Master",
        nameVi: "Bậc Thầy Hướng Dẫn",
        descriptionEn: "Authored high-value accepted game guides for fellow players.",
        descriptionVi: "Đóng góp nhiều bài hướng dẫn chất lượng cao được cộng đồng công nhận.",
        color: "#34D399",
    },
    {
        id: "civic_pillar",
        kind: "auto",
        dttBonus: 300,
        isInstitutional: false,
        nameEn: "Civic Pillar",
        nameVi: "Trụ Cột Cộng Đồng",
        descriptionEn: "Trusted community member maintaining constructive discourse.",
        descriptionVi: "Thành viên uy tín góp phần giữ gìn môi trường thảo luận lành mạnh.",
        color: "#60A5FA",
    },
    {
        id: "keen_eye",
        kind: "auto",
        dttBonus: 150,
        isInstitutional: false,
        nameEn: "Keen Eye",
        nameVi: "Mắt Tinh Tường",
        descriptionEn: "Consistently accurate reporting and quality curation.",
        descriptionVi: "Phát hiện và báo cáo vi phạm chính xác, góp phần bảo vệ cộng đồng.",
        color: "#818CF8",
    },
    {
        id: "verified_creator",
        kind: "manual",
        dttBonus: 0,
        isInstitutional: true,
        nameEn: "Verified Creator",
        nameVi: "Nhà Sáng Tạo Xác Minh",
        descriptionEn: "Officially verified gaming content creator on Ludon.",
        descriptionVi: "Nhà sáng tạo nội dung game đã được Ludon xác minh chính thức.",
        color: "#A855F7",
    },
    {
        id: "community_moderator",
        kind: "manual",
        dttBonus: 0,
        isInstitutional: true,
        nameEn: "Community Moderator",
        nameVi: "Điều Hành Viên Cộng Đồng",
        descriptionEn: "Designated community moderator upholding Ludon standards.",
        descriptionVi: "Điều hành viên được chỉ định bảo vệ trật tự và chất lượng cộng đồng.",
        color: "#3B82F6",
    },
    {
        id: "game_developer",
        kind: "manual",
        dttBonus: 0,
        isInstitutional: true,
        nameEn: "Game Developer",
        nameVi: "Nhà Phát Triển Game",
        descriptionEn: "Verified representative of a game studio or development team.",
        descriptionVi: "Đại diện xác minh từ studio hoặc đội ngũ phát triển game.",
        color: "#10B981",
    },
    {
        id: "ludon_ambassador",
        kind: "manual",
        dttBonus: 0,
        isInstitutional: true,
        nameEn: "Ludon Ambassador",
        nameVi: "Đại Sứ Ludon",
        descriptionEn: "Official Ludon community ambassador.",
        descriptionVi: "Đại sứ cộng đồng chính thức của Ludon.",
        color: "#F59E0B",
    },
] as const;

const MANUAL_BADGE_SET = new Set<string>(MANUAL_BADGE_IDS);

export const isInstitutionalBadgeId = (badgeId: string): boolean => MANUAL_BADGE_SET.has(badgeId);

export const getBadgeToken = (badgeId: string): BadgeCatalogToken | undefined =>
    BADGE_CATALOG.find((entry) => entry.id === badgeId);

/**
 * Maps any DTT balance to its corresponding 1..10 rank configuration.
 */
export function getRankFromDtt(dtt: number): CredibilityRankConfig {
    const safeDtt = Number.isFinite(dtt) ? Math.max(0, Math.floor(dtt)) : 0;
    for (let i = CREDIBILITY_RANKS.length - 1; i >= 0; i--) {
        if (safeDtt >= CREDIBILITY_RANKS[i].minDtt) {
            return CREDIBILITY_RANKS[i];
        }
    }
    return CREDIBILITY_RANKS[0];
}

/**
 * Resolves a rank config by numeric level (1..10), clamping out-of-range values.
 */
export function getRankByLevel(level: number): CredibilityRankConfig {
    if (!Number.isFinite(level)) return CREDIBILITY_RANKS[0];
    const clamped = Math.min(CREDIBILITY_RANKS.length, Math.max(1, Math.trunc(level)));
    return CREDIBILITY_RANKS[clamped - 1];
}

/**
 * Resolves a rank config by slug (case-insensitive), falling back to Rank 1.
 */
export function getRankBySlug(slug?: string | null): CredibilityRankConfig {
    if (!slug) return CREDIBILITY_RANKS[0];
    const normalized = slug.trim().toLowerCase();
    return CREDIBILITY_RANKS.find((r) => r.slug === normalized) ?? CREDIBILITY_RANKS[0];
}

/**
 * Computes progress toward the next rank from the current DTT balance.
 */
export function getDttProgress(dtt: number): DttProgressSummary {
    const dttBalance = Number.isFinite(dtt) ? Math.max(0, Math.floor(dtt)) : 0;
    const currentRank = getRankFromDtt(dttBalance);
    const nextRank = CREDIBILITY_RANKS.find((r) => r.rank === currentRank.rank + 1) ?? null;

    if (!nextRank) {
        return {
            dttBalance,
            currentRank,
            nextRank: null,
            dttIntoCurrentRank: dttBalance - currentRank.minDtt,
            dttToNextRank: null,
            progressPercent: 100,
        };
    }

    const span = nextRank.minDtt - currentRank.minDtt;
    const dttIntoCurrentRank = dttBalance - currentRank.minDtt;
    const dttToNextRank = Math.max(0, nextRank.minDtt - dttBalance);
    const progressPercent = Math.min(100, Math.max(0, Math.floor((dttIntoCurrentRank / span) * 100)));

    return {
        dttBalance,
        currentRank,
        nextRank,
        dttIntoCurrentRank,
        dttToNextRank,
        progressPercent,
    };
}
