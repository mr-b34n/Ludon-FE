import {
    BookOpen,
    Crown,
    Eye,
    Fire,
    GameController,
    Medal,
    SealCheck,
    Shield,
    ShieldCheck,
    Sparkle,
} from "@phosphor-icons/react";
import type { AppIconComponent } from "@/shared/components/ui/Icon";
import {
    BADGE_CATALOG,
    MAX_PINNED_BADGES,
    getBadgeToken,
    isInstitutionalBadgeId,
    type BadgeCatalogToken,
} from "@/shared/constants/credibilityRanks";
import type {
    BadgeCatalogEntryDto,
    UserBadgeDto,
} from "@/shared/api/types/credibility.types";
import type { Badge } from "../types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

const BADGE_ICONS: Record<string, AppIconComponent> = {
    rising_star: Sparkle,
    hot_streak: Fire,
    guide_master: BookOpen,
    civic_pillar: ShieldCheck,
    keen_eye: Eye,
    verified_creator: SealCheck,
    community_moderator: Shield,
    game_developer: GameController,
    ludon_ambassador: Crown,
};

export interface ResolvedCredibilityBadgeMeta {
    id: string;
    name: string;
    description: string;
    icon: AppIconComponent;
    color: string;
    isInstitutional: boolean;
    dttBonus: number;
    kind: "auto" | "manual";
}

export function getCredibilityBadgeMeta(
    badgeId: string,
    t: TranslateFn,
    language: "en" | "vi" = "en"
): ResolvedCredibilityBadgeMeta {
    const token: BadgeCatalogToken | undefined =
        getBadgeToken(badgeId) ??
        BADGE_CATALOG.find((entry) => entry.id === badgeId);

    const isInstitutional = token?.isInstitutional ?? isInstitutionalBadgeId(badgeId);
    const fallbackName = token
        ? language === "vi"
            ? token.nameVi
            : token.nameEn
        : badgeId;
    const fallbackDesc = token
        ? language === "vi"
            ? token.descriptionVi
            : token.descriptionEn
        : "";

    return {
        id: badgeId,
        name: t(`profile.credibility.badges.catalog.${badgeId}.name`, {
            defaultValue: fallbackName,
        }),
        description: t(`profile.credibility.badges.catalog.${badgeId}.desc`, {
            defaultValue: fallbackDesc,
        }),
        icon: BADGE_ICONS[badgeId] ?? Medal,
        color: token?.color ?? "#9CA3AF",
        isInstitutional,
        dttBonus: token?.dttBonus ?? 0,
        kind: token?.kind ?? (isInstitutional ? "manual" : "auto"),
    };
}

/** Filters to active (non-revoked) owned badges. */
export function getActiveOwnedBadges(badges: readonly UserBadgeDto[]): UserBadgeDto[] {
    return badges.filter((badge) => !badge.revokedAt);
}

/**
 * Orders pinned badges so any institutional badge always occupies slot 1,
 * followed by remaining pinned badges sorted by pinOrder then awardedAt.
 */
export function orderPinnedBadges(badges: readonly UserBadgeDto[]): UserBadgeDto[] {
    const active = getActiveOwnedBadges(badges);
    return [...active]
        .sort((a, b) => {
            const aInst = isInstitutionalBadgeId(a.badgeId) ? 0 : 1;
            const bInst = isInstitutionalBadgeId(b.badgeId) ? 0 : 1;
            if (aInst !== bInst) return aInst - bInst;
            const aOrder = a.pinOrder ?? Number.MAX_SAFE_INTEGER;
            const bOrder = b.pinOrder ?? Number.MAX_SAFE_INTEGER;
            if (aOrder !== bOrder) return aOrder - bOrder;
            return a.awardedAt.localeCompare(b.awardedAt);
        })
        .slice(0, MAX_PINNED_BADGES);
}

/**
 * Normalizes a candidate list of pinned badge IDs against owned active badges:
 * - removes unowned/revoked or duplicate IDs
 * - enforces institutional Slot-1 lock whenever the user owns >= 1 institutional badge
 * - caps total pinned badges at MAX_PINNED_BADGES (3)
 */
export function normalizePinnedSelection(
    candidateIds: readonly string[],
    activeOwned: readonly UserBadgeDto[]
): string[] {
    const ownedSet = new Set(activeOwned.map((b) => b.badgeId));
    const ownedInstitutional = activeOwned.filter((b) =>
        isInstitutionalBadgeId(b.badgeId)
    );

    const uniqueValid: string[] = [];
    for (const id of candidateIds) {
        if (ownedSet.has(id) && !uniqueValid.includes(id)) {
            uniqueValid.push(id);
        }
    }

    if (ownedInstitutional.length === 0) {
        return uniqueValid.slice(0, MAX_PINNED_BADGES);
    }

    const selectedInstitutional =
        uniqueValid.find((id) => isInstitutionalBadgeId(id)) ??
        ownedInstitutional[0].badgeId;

    const remaining = uniqueValid.filter((id) => id !== selectedInstitutional);
    return [selectedInstitutional, ...remaining].slice(0, MAX_PINNED_BADGES);
}

/**
 * Updates the 3-slot badge selection when a user clicks a badge card:
 * - When owning institutional badges, Slot 1 stays locked to an institutional badge
 *   (clicking another institutional badge switches Slot 1; clicking non-institutional
 *   badges toggles Slots 2-3 up to 3 total).
 * - When owning no institutional badges, badges toggle freely up to 3 slots.
 */
export function toggleBadgeInSelection(
    badgeId: string,
    currentSelectedIds: readonly string[],
    activeOwned: readonly UserBadgeDto[]
): string[] {
    const normalizedCurrent = normalizePinnedSelection(currentSelectedIds, activeOwned);
    const ownedSet = new Set(activeOwned.map((b) => b.badgeId));
    if (!ownedSet.has(badgeId)) return normalizedCurrent;

    const hasOwnedInstitutional = activeOwned.some((b) =>
        isInstitutionalBadgeId(b.badgeId)
    );

    if (hasOwnedInstitutional && isInstitutionalBadgeId(badgeId)) {
        const currentSlot1 = normalizedCurrent[0];
        if (currentSlot1 === badgeId) {
            return normalizedCurrent;
        }
        const rest = normalizedCurrent.filter(
            (id) => id !== currentSlot1 && id !== badgeId
        );
        return [badgeId, ...rest].slice(0, MAX_PINNED_BADGES);
    }

    if (normalizedCurrent.includes(badgeId)) {
        return normalizedCurrent.filter((id) => id !== badgeId);
    }

    if (normalizedCurrent.length >= MAX_PINNED_BADGES) {
        return normalizedCurrent;
    }

    return normalizePinnedSelection([...normalizedCurrent, badgeId], activeOwned);
}

/**
 * Maps backend badge catalog entries + owned user badges into profile `Badge` items.
 * Only active (non-revoked) owned badges are marked `unlocked: true`.
 */
export function mapCredibilityBadgesToDisplay({
    catalogBadges,
    userBadges,
    t,
    language = "en",
}: {
    catalogBadges?: readonly BadgeCatalogEntryDto[] | null;
    userBadges?: readonly UserBadgeDto[] | null;
    t: TranslateFn;
    language?: "en" | "vi";
}): Badge[] {
    const sourceCatalog =
        catalogBadges && catalogBadges.length > 0 ? catalogBadges : BADGE_CATALOG;
    const activeOwned = getActiveOwnedBadges(userBadges ?? []);
    const ownedByBadgeId = new Map<string, UserBadgeDto>();
    for (const badge of activeOwned) {
        if (!ownedByBadgeId.has(badge.badgeId)) {
            ownedByBadgeId.set(badge.badgeId, badge);
        }
    }

    const locale = language === "vi" ? "vi-VN" : "en-US";

    return sourceCatalog.map((entry) => {
        const owned = ownedByBadgeId.get(entry.id);
        const meta = getCredibilityBadgeMeta(entry.id, t, language);
        const kind = entry.kind ?? meta.kind;
        const dttBonus = entry.dttBonus ?? meta.dttBonus;

        return {
            id: entry.id,
            title: meta.name,
            desc: meta.description,
            icon: meta.icon,
            color: meta.color,
            badgeText:
                kind === "manual"
                    ? t("profile.credibility.badges.manualKind")
                    : t("profile.credibility.badges.autoKind"),
            earnedDate: owned?.awardedAt
                ? new Date(owned.awardedAt).toLocaleDateString(locale)
                : undefined,
            category: kind,
            unlocked: Boolean(owned),
            badgeKind: kind,
            dttBonus,
        };
    });
}

export interface CanSavePinnedBadgesParams {
    isError: boolean;
    isLoading: boolean;
    isPending: boolean;
    activeOwnedCount: number;
}

/**
 * Prevents submitting an empty or stale badge pin payload when badge loading failed,
 * is still in flight, or the user has no active owned badges.
 */
export function canSavePinnedBadges({
    isError,
    isLoading,
    isPending,
    activeOwnedCount,
}: CanSavePinnedBadgesParams): boolean {
    return !isError && !isLoading && !isPending && activeOwnedCount > 0;
}
