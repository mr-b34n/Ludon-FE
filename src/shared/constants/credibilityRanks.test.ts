import { describe, expect, it } from "vitest";
import {
    CREDIBILITY_RANKS,
    DTT_CAPS,
    DTT_WEIGHTS,
    MAX_PINNED_BADGES,
    BADGE_CATALOG,
    getDttProgress,
    getRankByLevel,
    getRankBySlug,
    getRankFromDtt,
    isInstitutionalBadgeId,
} from "./credibilityRanks";

describe("credibilityRanks", () => {
    it("defines the exact 10 calibrated DTT ranks with dark-mode colors and EN/VI titles", () => {
        expect(CREDIBILITY_RANKS).toHaveLength(10);
        expect(
            CREDIBILITY_RANKS.map((r) => ({
                rank: r.rank,
                slug: r.slug,
                nameEn: r.nameEn,
                nameVi: r.nameVi,
                minDtt: r.minDtt,
                color: r.color,
            }))
        ).toEqual([
            { rank: 1, slug: "newcomer", nameEn: "Newcomer", nameVi: "Tân Binh", minDtt: 0, color: "#9CA3AF" },
            { rank: 2, slug: "explorer", nameEn: "Explorer", nameVi: "Người Khám Phá", minDtt: 500, color: "#6EE7B7" },
            { rank: 3, slug: "contributor", nameEn: "Contributor", nameVi: "Cộng Tác Viên", minDtt: 2000, color: "#34D399" },
            { rank: 4, slug: "insider", nameEn: "Insider", nameVi: "Người Trong Nghề", minDtt: 6000, color: "#60A5FA" },
            { rank: 5, slug: "expert", nameEn: "Expert", nameVi: "Chuyên Gia", minDtt: 15000, color: "#3B82F6" },
            { rank: 6, slug: "analyst", nameEn: "Analyst", nameVi: "Nhà Phân Tích", minDtt: 32000, color: "#818CF8" },
            { rank: 7, slug: "authority", nameEn: "Authority", nameVi: "Thẩm Quyền", minDtt: 60000, color: "#A855F7" },
            { rank: 8, slug: "sage", nameEn: "Sage", nameVi: "Hiền Triết", minDtt: 100000, color: "#F97316" },
            { rank: 9, slug: "oracle", nameEn: "Oracle", nameVi: "Tiên Tri", minDtt: 140000, color: "#EF4444" },
            { rank: 10, slug: "master", nameEn: "Master", nameVi: "Bậc Thầy", minDtt: 180000, color: "#F59E0B" },
        ]);

        for (const rank of CREDIBILITY_RANKS) {
            expect(rank.bgColor).toBeTruthy();
            expect(rank.borderColor).toBeTruthy();
        }
    });

    describe("getRankFromDtt", () => {
        it("resolves every exact rank boundary and clamps negative/invalid values to Rank 1", () => {
            expect(getRankFromDtt(-100).rank).toBe(1);
            expect(getRankFromDtt(Number.NaN).rank).toBe(1);
            expect(getRankFromDtt(0).slug).toBe("newcomer");
            expect(getRankFromDtt(499).slug).toBe("newcomer");
            expect(getRankFromDtt(500).slug).toBe("explorer");
            expect(getRankFromDtt(1999).slug).toBe("explorer");
            expect(getRankFromDtt(2000).slug).toBe("contributor");
            expect(getRankFromDtt(5999).slug).toBe("contributor");
            expect(getRankFromDtt(6000).slug).toBe("insider");
            expect(getRankFromDtt(14999).slug).toBe("insider");
            expect(getRankFromDtt(15000).slug).toBe("expert");
            expect(getRankFromDtt(31999).slug).toBe("expert");
            expect(getRankFromDtt(32000).slug).toBe("analyst");
            expect(getRankFromDtt(59999).slug).toBe("analyst");
            expect(getRankFromDtt(60000).slug).toBe("authority");
            expect(getRankFromDtt(99999).slug).toBe("authority");
            expect(getRankFromDtt(100000).slug).toBe("sage");
            expect(getRankFromDtt(139999).slug).toBe("sage");
            expect(getRankFromDtt(140000).slug).toBe("oracle");
            expect(getRankFromDtt(179999).slug).toBe("oracle");
            expect(getRankFromDtt(180000).slug).toBe("master");
            expect(getRankFromDtt(350000).slug).toBe("master");
        });
    });

    describe("getRankByLevel & getRankBySlug", () => {
        it("resolves levels 1..10 and clamps out-of-range inputs", () => {
            expect(getRankByLevel(1).slug).toBe("newcomer");
            expect(getRankByLevel(7).slug).toBe("authority");
            expect(getRankByLevel(10).slug).toBe("master");
            expect(getRankByLevel(0).rank).toBe(1);
            expect(getRankByLevel(-4).rank).toBe(1);
            expect(getRankByLevel(99).rank).toBe(10);
            expect(getRankByLevel(Number.NaN).rank).toBe(1);
        });

        it("resolves rank slugs case-insensitively with Newcomer fallback", () => {
            expect(getRankBySlug("authority").rank).toBe(7);
            expect(getRankBySlug("MASTER").rank).toBe(10);
            expect(getRankBySlug("unknown").rank).toBe(1);
            expect(getRankBySlug(undefined).rank).toBe(1);
        });
    });

    describe("getDttProgress", () => {
        it("computes progress percentage and remaining DTT toward next rank", () => {
            const atZero = getDttProgress(0);
            expect(atZero.currentRank.rank).toBe(1);
            expect(atZero.nextRank?.rank).toBe(2);
            expect(atZero.dttIntoCurrentRank).toBe(0);
            expect(atZero.dttToNextRank).toBe(500);
            expect(atZero.progressPercent).toBe(0);

            const halfRank1 = getDttProgress(250);
            expect(halfRank1.progressPercent).toBe(50);
            expect(halfRank1.dttToNextRank).toBe(250);

            const startRank2 = getDttProgress(500);
            expect(startRank2.currentRank.rank).toBe(2);
            expect(startRank2.nextRank?.rank).toBe(3);
            expect(startRank2.dttIntoCurrentRank).toBe(0);
            expect(startRank2.dttToNextRank).toBe(1500);
            expect(startRank2.progressPercent).toBe(0);

            const midRank2 = getDttProgress(1250);
            expect(midRank2.dttIntoCurrentRank).toBe(750);
            expect(midRank2.dttToNextRank).toBe(750);
            expect(midRank2.progressPercent).toBe(50);
        });

        it("caps progress at 100% for Master at and above 180000 DTT", () => {
            const atMaster = getDttProgress(180000);
            expect(atMaster.currentRank.rank).toBe(10);
            expect(atMaster.currentRank.slug).toBe("master");
            expect(atMaster.nextRank).toBeNull();
            expect(atMaster.dttIntoCurrentRank).toBe(0);
            expect(atMaster.dttToNextRank).toBeNull();
            expect(atMaster.progressPercent).toBe(100);

            const beyondMaster = getDttProgress(250000);
            expect(beyondMaster.currentRank.rank).toBe(10);
            expect(beyondMaster.nextRank).toBeNull();
            expect(beyondMaster.dttIntoCurrentRank).toBe(70000);
            expect(beyondMaster.dttToNextRank).toBeNull();
            expect(beyondMaster.progressPercent).toBe(100);
        });
    });

    describe("badge & anti-abuse constants", () => {
        it("matches backend DTT caps, weights, and 9-badge catalog", () => {
            expect(DTT_CAPS.DAILY_UPVOTES_MAX).toBe(100);
            expect(DTT_CAPS.DAILY_DOWNVOTES_MAX).toBe(20);
            expect(DTT_CAPS.DOWNVOTE_MIN_DTT).toBe(500);
            expect(DTT_CAPS.DOWNVOTE_MIN_ACCOUNT_AGE_DAYS).toBe(7);
            expect(DTT_CAPS.AUTHORITY_FRICTION_EXEMPT_RANK).toBe(7);
            expect(DTT_WEIGHTS.VOTER_FRICTION).toBe(-1);

            expect(MAX_PINNED_BADGES).toBe(3);
            expect(BADGE_CATALOG).toHaveLength(9);
            expect(isInstitutionalBadgeId("verified_creator")).toBe(true);
            expect(isInstitutionalBadgeId("community_moderator")).toBe(true);
            expect(isInstitutionalBadgeId("rising_star")).toBe(false);
        });
    });
});
