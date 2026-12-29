import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { en_profile } from "@/shared/locales/en/profile";
import type {
    BadgeCatalogEntryDto,
    CredibilitySummaryDto,
    DttLedgerResponseDto,
    MyCredibilityResponseDto,
    UserBadgesResponseDto,
} from "@/shared/api/types/credibility.types";
import { BADGE_CATALOG, CREDIBILITY_RANKS } from "@/shared/constants/credibilityRanks";
import { RankPill } from "@/shared/components/ui/RankPill";
import {
    CredibilityDownvoteDetails,
    CredibilityProgressCard,
} from "./CredibilityProgressCard";
import { CredibilityLedgerContent } from "./CredibilityLedgerModal";
import { BadgeSelectorModal } from "./BadgeSelectorModal";
import { AchievementsTab } from "./tabs/AchievementsTab";
import {
    canSavePinnedBadges,
    mapCredibilityBadgesToDisplay,
    normalizePinnedSelection,
    toggleBadgeInSelection,
} from "../utils/credibilityBadgeHelpers";
import { ProfileHero } from "./ProfileHero";
import { AvatarLevelRing } from "./AvatarLevelRing";
import { getLevelHudEffectSpec } from "../utils/levelHudEffects";

const { mockUseUserBadgesQuery, mockPinMutateAsync, mockRefetch } = vi.hoisted(() => ({
    mockRefetch: vi.fn(),
    mockPinMutateAsync: vi.fn(),
    mockUseUserBadgesQuery: vi.fn(() => ({
        data: undefined as UserBadgesResponseDto | undefined,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    })),
}));

vi.mock("@/shared/api/queries/credibility.queries", () => ({
    useUserBadgesQuery: mockUseUserBadgesQuery,
    usePinBadgesMutation: () => ({
        mutateAsync: mockPinMutateAsync,
        isPending: false,
    }),
}));

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
    Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));

function resolveEn(path: string, params?: Record<string, unknown>): string {
    const parts = path.split(".");
    let current: unknown = en_profile;
    for (const part of parts) {
        if (current && typeof current === "object" && part in (current as Record<string, unknown>)) {
            current = (current as Record<string, unknown>)[part];
        } else {
            current = undefined;
            break;
        }
    }

    let text =
        typeof current === "string"
            ? current
            : typeof params?.defaultValue === "string"
              ? params.defaultValue
              : path;

    if (params) {
        for (const [key, val] of Object.entries(params)) {
            if (key !== "defaultValue") {
                text = text.replaceAll(`{{${key}}}`, String(val)).replaceAll(`{${key}}`, String(val));
            }
        }
    }

    return text;
}

function withQueryClient(node: ReactNode) {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return <QueryClientProvider client={qc}>{node}</QueryClientProvider>;
}

const sampleMyCredibility: MyCredibilityResponseDto = {
    userId: "11111111-1111-4111-8111-111111111111",
    dttBalance: 1250,
    lifetimeDttEarned: 1500,
    currentRank: CREDIBILITY_RANKS[1], // Rank 2: Explorer (500)
    nextRank: CREDIBILITY_RANKS[2], // Rank 3: Contributor (2000)
    dttIntoCurrentRank: 750,
    dttToNextRank: 750,
    progressPercent: 50,
    meetsDownvoteDttThreshold: true,
    dailyQuotas: {
        upvotes: { used: 5, limit: 100, remaining: 95 },
        downvotes: { used: 2, limit: 20, remaining: 18 },
    },
    downvoteEligibility: {
        hasMinDtt: true,
        hasMinAccountAge: true,
        hasVerifiedEmail: false,
        eligible: false,
        isFrictionExempt: false,
        minDttRequired: 500,
        minAccountAgeDays: 7,
    },
};

const sampleMasterCredibility: CredibilitySummaryDto = {
    userId: "22222222-2222-4222-8222-222222222222",
    dttBalance: 185000,
    lifetimeDttEarned: 190000,
    currentRank: CREDIBILITY_RANKS[9], // Rank 10: Master
    nextRank: null,
    dttIntoCurrentRank: 5000,
    dttToNextRank: null,
    progressPercent: 100,
    meetsDownvoteDttThreshold: true,
};

describe("RankPill", () => {
    it("renders rank title and dark-mode color tokens from rankLevel or dttBalance", () => {
        const authorityHtml = renderToStaticMarkup(<RankPill rankLevel={7} size="sm" />);
        expect(authorityHtml).toContain("Authority");
        expect(authorityHtml).toContain("#A855F7");

        const expertWithDttHtml = renderToStaticMarkup(
            <RankPill dttBalance={15000} size="md" showDtt />
        );
        expect(expertWithDttHtml).toContain("Expert");
        expect(expertWithDttHtml).toContain("15,000");
        expect(expertWithDttHtml).toContain("DTT");
        expect(expertWithDttHtml).toContain("#3B82F6");
    });
});

describe("CredibilityProgressCard", () => {
    it("renders compact card with inline history button, locked downvote state, and collapsed details for ineligible own profile", () => {
        const html = renderToStaticMarkup(
            <CredibilityProgressCard
                credibility={sampleMyCredibility}
                isOwnProfile={true}
                onOpenLedger={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain("Explorer");
        expect(html).toContain("1,250");
        expect(html).toContain("1,500");
        expect(html).toContain("width:50%");
        expect(html).toContain("750 DTT to Contributor");
        expect(html).toContain("95/100");
        expect(html).toContain("Locked");
        expect(html).not.toContain("18/20");
        expect(html).toContain("Downvote locked · Verified email");
        expect(html).toContain('aria-expanded="false"');
        expect(html).toContain('aria-label="DTT History"');
        expect(html).toContain("History");
    });

    it("renders downvote quota and friction summary when own profile is eligible", () => {
        const eligibleCredibility: MyCredibilityResponseDto = {
            ...sampleMyCredibility,
            downvoteEligibility: {
                ...sampleMyCredibility.downvoteEligibility,
                hasVerifiedEmail: true,
                eligible: true,
            },
        };
        const html = renderToStaticMarkup(
            <CredibilityProgressCard
                credibility={eligibleCredibility}
                isOwnProfile={true}
                onOpenLedger={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain("95/100");
        expect(html).toContain("18/20");
        expect(html).not.toContain("Locked");
        expect(html).toContain("Downvote: -1 DTT (Rank 7+ exempt)");
    });

    it("renders full 3-item eligibility checklist and friction note inside CredibilityDownvoteDetails", () => {
        const html = renderToStaticMarkup(
            <CredibilityDownvoteDetails
                items={[
                    { key: "dtt", met: true, label: "500 DTT minimum" },
                    { key: "age", met: true, label: "7+ days account age" },
                    { key: "email", met: false, label: "Verified email" },
                ]}
                isFrictionExempt={false}
                t={resolveEn}
            />
        );

        expect(html).toContain("500 DTT minimum");
        expect(html).toContain("7+ days account age");
        expect(html).toContain("Verified email");
        expect(html).toContain(
            "Casting a downvote costs -1 DTT (Authority Rank 7+ and Moderators are exempt)."
        );
    });

    it("renders Master cap state and hides private quotas/ledger when viewing another user profile", () => {
        const html = renderToStaticMarkup(
            <CredibilityProgressCard
                credibility={sampleMasterCredibility}
                isOwnProfile={false}
                onOpenLedger={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain("Master");
        expect(html).toContain("185,000");
        expect(html).toContain("Maximum Rank Achieved (Master)");
        expect(html).toContain("width:100%");
        expect(html).not.toContain("Upvotes");
        expect(html).not.toContain("Downvotes");
        expect(html).not.toContain("DTT History");
    });
});

describe("CredibilityLedgerContent", () => {
    it("renders localized events, emerald positive deltas, rose negative deltas, and balanceAfter", () => {
        const ledger: DttLedgerResponseDto = {
            data: [
                {
                    id: "l1",
                    userId: "u1",
                    eventType: "post_upvote",
                    dttDelta: 10,
                    balanceAfter: 1260,
                    metadata: {},
                    createdAt: "2026-12-25T10:00:00.000Z",
                },
                {
                    id: "l2",
                    userId: "u1",
                    eventType: "voter_friction",
                    dttDelta: -1,
                    balanceAfter: 1250,
                    metadata: {},
                    createdAt: "2026-12-25T09:50:00.000Z",
                },
            ],
            meta: { total: 2, page: 1, limit: 10, totalPages: 1 },
        };

        const html = renderToStaticMarkup(
            <CredibilityLedgerContent
                ledger={ledger}
                isLoading={false}
                page={1}
                onPageChange={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain("Post Upvoted");
        expect(html).toContain("+10");
        expect(html).toContain("text-emerald-400");
        expect(html).toContain("Downvote Friction");
        expect(html).toContain("-1");
        expect(html).toContain("text-rose-400");
        expect(html).toContain("1,260");
        expect(html).toContain("1,250");
    });

    it("renders empty state when ledger has no entries", () => {
        const html = renderToStaticMarkup(
            <CredibilityLedgerContent
                ledger={{ data: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0 } }}
                isLoading={false}
                page={1}
                onPageChange={vi.fn()}
                t={resolveEn}
            />
        );

        expect(html).toContain("No DTT activity recorded yet.");
    });
});

describe("BadgeSelectorModal & 3-slot institutional lock logic", () => {
    const ownedBadgesFixture: UserBadgesResponseDto = {
        userId: "u1",
        badges: [
            {
                id: "ub-1",
                userId: "u1",
                badgeId: "rising_star",
                badgeKind: "auto",
                isPinned: true,
                pinOrder: 2,
                awardedAt: "2026-12-01T00:00:00.000Z",
                revokedAt: null,
            },
            {
                id: "ub-2",
                userId: "u1",
                badgeId: "verified_creator",
                badgeKind: "manual",
                isPinned: true,
                pinOrder: 1,
                awardedAt: "2026-12-02T00:00:00.000Z",
                revokedAt: null,
            },
            {
                id: "ub-3",
                userId: "u1",
                badgeId: "ludon_ambassador",
                badgeKind: "manual",
                isPinned: false,
                pinOrder: null,
                awardedAt: "2026-12-03T00:00:00.000Z",
                revokedAt: null,
            },
            {
                id: "ub-4",
                userId: "u1",
                badgeId: "hot_streak",
                badgeKind: "auto",
                isPinned: false,
                pinOrder: null,
                awardedAt: "2026-12-04T00:00:00.000Z",
                revokedAt: null,
            },
            {
                id: "ub-5",
                userId: "u1",
                badgeId: "civic_pillar",
                badgeKind: "auto",
                isPinned: false,
                pinOrder: null,
                awardedAt: "2026-12-05T00:00:00.000Z",
                revokedAt: null,
            },
            {
                id: "ub-revoked",
                userId: "u1",
                badgeId: "guide_master",
                badgeKind: "auto",
                isPinned: false,
                pinOrder: null,
                awardedAt: "2026-12-01T00:00:00.000Z",
                revokedAt: "2026-12-10T00:00:00.000Z",
            },
        ],
        pinnedBadges: [],
    };

    it("pins institutional badge in slot 1, filters out revoked badges, caps at 3 slots, and allows switching institutional badge in slot 1", () => {
        const activeOwned = ownedBadgesFixture.badges.filter((b) => !b.revokedAt);

        // Normalizing puts institutional badge in slot 1
        const normalized = normalizePinnedSelection(["rising_star"], activeOwned);
        expect(normalized[0]).toBe("verified_creator");
        expect(normalized).toContain("rising_star");

        // Cannot unpin the only/current institutional slot-1 badge
        const afterClickLocked = toggleBadgeInSelection("verified_creator", normalized, activeOwned);
        expect(afterClickLocked[0]).toBe("verified_creator");

        // Switching to another owned institutional badge replaces slot 1 while keeping slots 2-3
        const withTwoAuto = ["verified_creator", "rising_star", "hot_streak"];
        const switchedSlot1 = toggleBadgeInSelection("ludon_ambassador", withTwoAuto, activeOwned);
        expect(switchedSlot1).toEqual(["ludon_ambassador", "rising_star", "hot_streak"]);

        // Cannot exceed 3 pinned badges when adding a 4th auto badge
        const overMax = toggleBadgeInSelection("civic_pillar", switchedSlot1, activeOwned);
        expect(overMax).toHaveLength(3);
        expect(overMax).not.toContain("civic_pillar");
    });

    it("renders active owned badges only, excludes revoked badges, locks slot-1 button accessibility & cursor, and guards save on fetch error", () => {
        const html = renderToStaticMarkup(
            withQueryClient(
                <BadgeSelectorModal
                    userId="u1"
                    initialBadgesData={ownedBadgesFixture}
                    onClose={vi.fn()}
                    t={resolveEn}
                />
            )
        );

        expect(html).toContain("Pinned Badge Showcase");
        expect(html).toContain("Verified Creator");
        expect(html).toContain("Rising Star");
        expect(html).toContain("Hot Streak");
        expect(html).not.toContain("Guide Master");
        expect(html).toContain(
            "Institutional badges are automatically locked to Slot 1 for verification prominence."
        );

        // Locked Slot-1 button must expose aria-disabled="true" and omit cursor-pointer
        const lockedButtonMatch = html.match(/<button[^>]*aria-disabled="true"[^>]*>/);
        expect(lockedButtonMatch).not.toBeNull();
        expect(lockedButtonMatch![0]).not.toContain("cursor-pointer");
        expect(lockedButtonMatch![0]).toContain("cursor-default");

        // Error state: renders ErrorState with Retry button and disables Save button
        mockPinMutateAsync.mockClear();
        mockUseUserBadgesQuery.mockReturnValueOnce({
            data: undefined,
            isLoading: false,
            isError: true,
            refetch: mockRefetch,
        });

        const errorHtml = renderToStaticMarkup(
            withQueryClient(
                <BadgeSelectorModal
                    userId="u1"
                    onClose={vi.fn()}
                    t={resolveEn}
                />
            )
        );

        expect(errorHtml).toContain('role="alert"');
        expect(errorHtml).toContain("Retry");
        expect(errorHtml).toMatch(/<button[^>]*disabled=""[^>]*>.*?Save Showcase/s);
        expect(mockPinMutateAsync).not.toHaveBeenCalled();

        // Pure guard check: never allows saving on error, loading, pending, or empty owned badges
        expect(
            canSavePinnedBadges({
                isError: true,
                isLoading: false,
                isPending: false,
                activeOwnedCount: 2,
            })
        ).toBe(false);
        expect(
            canSavePinnedBadges({
                isError: false,
                isLoading: true,
                isPending: false,
                activeOwnedCount: 2,
            })
        ).toBe(false);
        expect(
            canSavePinnedBadges({
                isError: false,
                isLoading: false,
                isPending: false,
                activeOwnedCount: 0,
            })
        ).toBe(false);
        expect(
            canSavePinnedBadges({
                isError: false,
                isLoading: false,
                isPending: true,
                activeOwnedCount: 2,
            })
        ).toBe(false);
        expect(
            canSavePinnedBadges({
                isError: false,
                isLoading: false,
                isPending: false,
                activeOwnedCount: 2,
            })
        ).toBe(true);
    });
});

describe("ProfileHero DTT integration", () => {
    it("renders numeric DTT level, progress bar, and rank tooltip while hiding badges when disabled", () => {
        const html = renderToStaticMarkup(
            withQueryClient(
                <ProfileHero
                    coverSrc=""
                    avatarUrl=""
                    isOwnProfile={true}
                    identity={{
                        name: "TestPlayer",
                        username: "@testplayer",
                        bio: "",
                        status: "online",
                        pinnedBadges: [
                            {
                                id: "p1",
                                userId: "u1",
                                badgeId: "rising_star",
                                badgeKind: "auto",
                                isPinned: true,
                                pinOrder: 1,
                                awardedAt: "2026-12-01T00:00:00.000Z",
                                revokedAt: null,
                            },
                        ],
                    }}
                    onIdentityChange={vi.fn()}
                    dttBalance={1250}
                    rankLevel={2}
                    onOpenCredibilityLedger={vi.fn()}
                    isFriend={false}
                    isBlocked={false}
                    onSelectCoverFile={vi.fn()}
                    onSelectAvatarFile={vi.fn()}
                    onAddFriend={vi.fn()}
                    onUnfriend={vi.fn()}
                    onBlock={vi.fn()}
                    onUnblock={vi.fn()}
                    t={resolveEn}
                />
            )
        );

        expect(html).toContain("<svg");
        expect(html).toContain(">2<");
        expect(html).toContain('role="progressbar"');
        expect(html).toContain('aria-valuenow="50"');
        expect(html).not.toMatch(/<svg[^>]*aria-hidden="true"[^>]*>[\s\S]*role="progressbar"/);
        expect(html).toContain('data-hud-tier="1"');
        expect(html).not.toContain("1,250 / 2,000");
        expect(html).toContain('stroke-dashoffset="50"');
        expect(html).toContain("Explorer");
        expect(html).not.toContain("Customize Badges");
        expect(html).not.toContain("Rising Star");
    });

    it("renders up to 3 featured badges when pinnedBadges prop is explicitly provided", () => {
        const html = renderToStaticMarkup(
            withQueryClient(
                <ProfileHero
                    coverSrc=""
                    avatarUrl=""
                    isOwnProfile={true}
                    identity={{
                        name: "TestPlayer",
                        username: "@testplayer",
                        bio: "",
                        status: "online",
                    }}
                    onIdentityChange={vi.fn()}
                    dttBalance={1250}
                    rankLevel={2}
                    pinnedBadges={[
                        {
                            id: "p1",
                            userId: "u1",
                            badgeId: "rising_star",
                            badgeKind: "auto",
                            isPinned: true,
                            pinOrder: 2,
                            awardedAt: "2026-12-01T00:00:00.000Z",
                            revokedAt: null,
                        },
                        {
                            id: "p2",
                            userId: "u1",
                            badgeId: "verified_creator",
                            badgeKind: "manual",
                            isPinned: true,
                            pinOrder: 1,
                            awardedAt: "2026-12-02T00:00:00.000Z",
                            revokedAt: null,
                        },
                    ]}
                    isFriend={false}
                    isBlocked={false}
                    onSelectCoverFile={vi.fn()}
                    onSelectAvatarFile={vi.fn()}
                    onAddFriend={vi.fn()}
                    onUnfriend={vi.fn()}
                    onBlock={vi.fn()}
                    onUnblock={vi.fn()}
                    t={resolveEn}
                />
            )
        );

        expect(html).toContain("<svg");
        expect(html).toContain(">2<");
        expect(html).not.toContain("1,250 / 2,000");
        expect(html).toContain("Verified Creator");
        expect(html).toContain("Rising Star");
        expect(html).toContain('stroke-dashoffset="50"');
    });

    it("escalates HUD tier effects accurately across ranks 1 to 10", () => {
        expect(getLevelHudEffectSpec(1, "#9CA3AF")).toMatchObject({
            tier: 1,
            hasPlateSheen: false,
            hasBarSheen: false,
            hasLeadingSpark: false,
            hasAvatarAuraPulse: false,
        });
        expect(getLevelHudEffectSpec(3, "#34D399")).toMatchObject({
            tier: 2,
            hasLeadingSpark: true,
            hasPlateSheen: false,
            hasAvatarAuraPulse: false,
        });
        expect(getLevelHudEffectSpec(5, "#3B82F6")).toMatchObject({
            tier: 3,
            hasPlateSheen: true,
            hasBarSheen: true,
            hasAvatarAuraPulse: false,
        });
        expect(getLevelHudEffectSpec(7, "#A855F7")).toMatchObject({
            tier: 4,
            hasPlateSheen: true,
            hasBarSheen: true,
            hasAvatarAuraPulse: true,
        });
        expect(getLevelHudEffectSpec(10, "#F59E0B")).toMatchObject({
            tier: 5,
            tierLabel: "Master",
            hasPlateSheen: true,
            hasBarSheen: true,
            hasAvatarAuraPulse: true,
        });

        const maxHtml = renderToStaticMarkup(
            withQueryClient(
                <ProfileHero
                    coverSrc=""
                    avatarUrl=""
                    isOwnProfile={true}
                    identity={{
                        name: "MasterPlayer",
                        username: "@master",
                        bio: "",
                        status: "online",
                    }}
                    onIdentityChange={vi.fn()}
                    dttBalance={180000}
                    rankLevel={10}
                    isFriend={false}
                    isBlocked={false}
                    onSelectCoverFile={vi.fn()}
                    onSelectAvatarFile={vi.fn()}
                    onAddFriend={vi.fn()}
                    onUnfriend={vi.fn()}
                    onBlock={vi.fn()}
                    onUnblock={vi.fn()}
                    t={resolveEn}
                />
            )
        );

        expect(maxHtml).toContain('data-hud-tier="5"');
        expect(maxHtml).toContain('aria-valuenow="100"');
        expect(maxHtml).toContain(">10<");
        expect(maxHtml).toContain("animate-hud-sheen");
        expect(maxHtml).toContain("animate-hud-aura");
        expect(maxHtml).toContain("Master");
        expect(maxHtml).not.toMatch(/<svg[^>]*aria-hidden="true"[^>]*>[\s\S]*role="progressbar"/);
    });

    it("generates unique SVG defs IDs, clamps invalid progress, renders children, enforces tier markers, and toggles button vs div seal wrapper", () => {
        const dualHtml = renderToStaticMarkup(
            <div>
                <AvatarLevelRing
                    rank={1}
                    rankColor="#9CA3AF"
                    progressPercent={Number.NaN}
                    isMaxRank={false}
                    title="Newcomer"
                >
                    <img src="avatar-1.png" alt="P1" />
                </AvatarLevelRing>
                <AvatarLevelRing
                    rank={7}
                    rankColor="#A855F7"
                    progressPercent={140}
                    isMaxRank={false}
                    title="Authority"
                    onClick={vi.fn()}
                >
                    <img src="avatar-7.png" alt="P7" />
                </AvatarLevelRing>
                <AvatarLevelRing
                    rank={3}
                    rankColor="#34D399"
                    progressPercent={-10}
                    isMaxRank={false}
                    title="Contributor"
                >
                    <img src="avatar-3.png" alt="P3" />
                </AvatarLevelRing>
            </div>
        );

        const fillIds = [...dualHtml.matchAll(/id="(alr-fill-[^"]+)"/g)].map((m) => m[1]);
        expect(fillIds).toHaveLength(3);
        expect(new Set(fillIds).size).toBe(3);

        expect(dualHtml).toContain('src="avatar-1.png"');
        expect(dualHtml).toContain('src="avatar-7.png"');
        expect(dualHtml).toContain('src="avatar-3.png"');
        expect(dualHtml).toContain('aria-valuenow="0"');
        expect(dualHtml).toContain('aria-valuenow="100"');
        expect(dualHtml).toContain('stroke-dashoffset="0"');
        expect(dualHtml).toContain('data-hud-tier="1"');
        expect(dualHtml).toContain('data-hud-tier="2"');
        expect(dualHtml).toContain('data-hud-tier="4"');
        expect(dualHtml).toContain("<button");
        expect(dualHtml).toContain('aria-label="Authority"');
        expect(dualHtml).not.toContain(">MAX<");

        const maxSealHtml = renderToStaticMarkup(
            <AvatarLevelRing
                rank={10}
                rankColor="#F59E0B"
                progressPercent={100}
                isMaxRank={true}
                title="Master"
            >
                <img src="avatar-10.png" alt="P10" />
            </AvatarLevelRing>
        );
        expect(maxSealHtml).toContain('data-hud-tier="5"');
        expect(maxSealHtml).toContain(">10<");
        expect(maxSealHtml).not.toContain(">MAX<");
        expect(maxSealHtml).toContain("animate-hud-sheen");
        expect(maxSealHtml).toContain("animate-hud-aura");

        const smallRingsHtml = renderToStaticMarkup(
            <div>
                <AvatarLevelRing
                    size="sm"
                    rank={4}
                    rankColor="#60A5FA"
                    progressPercent={42}
                    isMaxRank={false}
                    title="Rank 4: Insider"
                >
                    <img src="avatar-sm-4.png" alt="PSm4" />
                </AvatarLevelRing>
                <AvatarLevelRing
                    size="sm"
                    rank={10}
                    rankColor="#F59E0B"
                    progressPercent={100}
                    isMaxRank={true}
                    title="Rank 10: Master"
                >
                    <img src="avatar-sm-10.png" alt="PSm10" />
                </AvatarLevelRing>
            </div>
        );
        const smallFillIds = [...smallRingsHtml.matchAll(/id="(alr-fill-[^"]+)"/g)].map((m) => m[1]);
        expect(smallFillIds).toHaveLength(2);
        expect(new Set(smallFillIds).size).toBe(2);
        expect(smallRingsHtml).toContain("w-10 h-10 shrink-0");
        expect(smallRingsHtml).toContain('role="progressbar"');
        expect(smallRingsHtml).toContain('aria-valuenow="42"');
        expect(smallRingsHtml).toContain('aria-valuenow="100"');
        expect(smallRingsHtml).toContain(">10<");

        const xsRingHtml = renderToStaticMarkup(
            <AvatarLevelRing
                size="xs"
                rank={10}
                rankColor="#F59E0B"
                progressPercent={100}
                isMaxRank={true}
                title="Rank 10: Master"
            >
                <img src="avatar-xs-10.png" alt="PXs10" />
            </AvatarLevelRing>
        );
        expect(xsRingHtml).toContain("w-7 h-7 shrink-0");
        expect(xsRingHtml).toContain('role="progressbar"');
        expect(xsRingHtml).toContain(">10<");
    });
});

describe("AchievementsTab credibility badge mapping", () => {
    it("maps backend catalog and owned badges with unlocked/locked status, excludes revoked badges from unlocked, and never emits legacy mock badges", () => {
        const catalog: BadgeCatalogEntryDto[] = BADGE_CATALOG.map((b) => ({
            id: b.id,
            kind: b.kind,
            dttBonus: b.dttBonus,
            isInstitutional: b.isInstitutional,
            nameEn: b.nameEn,
            nameVi: b.nameVi,
            descriptionEn: b.descriptionEn,
            descriptionVi: b.descriptionVi,
        }));

        const mapped = mapCredibilityBadgesToDisplay({
            catalogBadges: catalog,
            userBadges: [
                {
                    id: "ub-active",
                    userId: "u1",
                    badgeId: "rising_star",
                    badgeKind: "auto",
                    isPinned: true,
                    pinOrder: 1,
                    awardedAt: "2026-12-20T00:00:00.000Z",
                    revokedAt: null,
                },
                {
                    id: "ub-revoked",
                    userId: "u1",
                    badgeId: "guide_master",
                    badgeKind: "auto",
                    isPinned: false,
                    pinOrder: null,
                    awardedAt: "2026-12-10T00:00:00.000Z",
                    revokedAt: "2026-12-15T00:00:00.000Z",
                },
            ],
            t: resolveEn,
            language: "en",
        });

        expect(mapped).toHaveLength(9);

        const risingStar = mapped.find((b) => b.id === "rising_star");
        expect(risingStar?.unlocked).toBe(true);
        expect(risingStar?.title).toBe("Rising Star");
        expect(risingStar?.earnedDate).toBeTruthy();

        const guideMaster = mapped.find((b) => b.id === "guide_master");
        expect(guideMaster?.unlocked).toBe(false);
        expect(guideMaster?.earnedDate).toBeUndefined();

        const verifiedCreator = mapped.find((b) => b.id === "verified_creator");
        expect(verifiedCreator?.unlocked).toBe(false);

        const ids = mapped.map((b) => b.id);
        const titles = mapped.map((b) => b.title);
        expect(ids).not.toContain("clutch");
        expect(ids).not.toContain("founder");
        expect(titles).not.toContain("Clutch Master");
        expect(titles).not.toContain("Founder");

        const html = renderToStaticMarkup(<AchievementsTab badges={mapped} t={resolveEn} />);
        expect(html).toContain("Rising Star");
        expect(html).toContain("Guide Master");
        expect(html).toContain("1 / 9");
        expect(html).not.toContain("Clutch Master");
        expect(html).not.toContain("Founder");
    });
});
