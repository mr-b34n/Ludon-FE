import { useMemo, useState } from "react";
import { Check, CheckCircle, Lock, Medal } from "@phosphor-icons/react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { AppModal } from "@/shared/components/ui/AppModal";
import { EmptyState, ErrorState, Spinner } from "@/shared/components/ui";
import {
    usePinBadgesMutation,
    useUserBadgesQuery,
} from "@/shared/api/queries/credibility.queries";
import type { UserBadgesResponseDto } from "@/shared/api/types/credibility.types";
import {
    MAX_PINNED_BADGES,
    isInstitutionalBadgeId,
} from "@/shared/constants/credibilityRanks";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { cn } from "@/shared/utils/cn";
import {
    canSavePinnedBadges,
    getActiveOwnedBadges,
    getCredibilityBadgeMeta,
    normalizePinnedSelection,
    orderPinnedBadges,
    toggleBadgeInSelection,
} from "../utils/credibilityBadgeHelpers";

export interface BadgeSelectorModalProps {
    userId: string;
    onClose: () => void;
    t?: TranslateFn;
    initialBadgesData?: UserBadgesResponseDto;
}

export function BadgeSelectorModal({
    userId,
    onClose,
    t: propT,
    initialBadgesData,
}: BadgeSelectorModalProps) {
    const { t: hookT, language } = useTranslation();
    const t = propT || hookT;

    const {
        data: queryData,
        isLoading,
        isError,
        refetch,
    } = useUserBadgesQuery(userId, {
        enabled: Boolean(userId) && !initialBadgesData,
    });
    const pinBadgesMutation = usePinBadgesMutation();

    const badgesData = initialBadgesData ?? queryData;

    const activeOwned = useMemo(
        () => getActiveOwnedBadges(badgesData?.badges ?? []),
        [badgesData]
    );

    const hasOwnedInstitutional = useMemo(
        () => activeOwned.some((b) => isInstitutionalBadgeId(b.badgeId)),
        [activeOwned]
    );

    const initialSelection = useMemo(() => {
        const pinnedSource =
            badgesData?.pinnedBadges && badgesData.pinnedBadges.length > 0
                ? badgesData.pinnedBadges
                : activeOwned.filter((b) => b.isPinned);
        const orderedIds = orderPinnedBadges(pinnedSource).map((b) => b.badgeId);
        return normalizePinnedSelection(orderedIds, activeOwned);
    }, [badgesData, activeOwned]);

    const [prevInitialSelection, setPrevInitialSelection] =
        useState<string[]>(initialSelection);
    const [selectedIds, setSelectedIds] = useState<string[]>(initialSelection);

    if (
        prevInitialSelection.length !== initialSelection.length ||
        prevInitialSelection.some((id, idx) => id !== initialSelection[idx])
    ) {
        setPrevInitialSelection(initialSelection);
        setSelectedIds(initialSelection);
    }

    const handleToggleBadge = (badgeId: string) => {
        const isAlreadySelected = selectedIds.includes(badgeId);
        const isLockedSlot1 =
            hasOwnedInstitutional &&
            isInstitutionalBadgeId(badgeId) &&
            selectedIds[0] === badgeId;

        if (isLockedSlot1) {
            return;
        }

        if (
            !isAlreadySelected &&
            !isInstitutionalBadgeId(badgeId) &&
            selectedIds.length >= MAX_PINNED_BADGES
        ) {
            toast.info(t("profile.credibility.badges.maxPinsReached"));
            return;
        }

        setSelectedIds((prev) => toggleBadgeInSelection(badgeId, prev, activeOwned));
    };

    const canSave = canSavePinnedBadges({
        isError,
        isLoading,
        isPending: pinBadgesMutation.isPending,
        activeOwnedCount: activeOwned.length,
    });

    const handleSave = async () => {
        if (!canSave) {
            return;
        }
        try {
            await pinBadgesMutation.mutateAsync({ badgeIds: selectedIds });
            toast.success(t("profile.credibility.badges.savePinsSuccess"));
            onClose();
        } catch {
            toast.error(t("profile.credibility.badges.savePinsError"));
        }
    };

    const slots = [0, 1, 2].map((index) => {
        const badgeId = selectedIds[index];
        return {
            slotNumber: index + 1,
            badgeId,
            meta: badgeId ? getCredibilityBadgeMeta(badgeId, t, language) : null,
            isLocked: index === 0 && hasOwnedInstitutional,
        };
    });

    return (
        <AppModal
            isOpen
            onClose={onClose}
            title={t("profile.credibility.badges.showcaseTitle")}
            subtitle={t("profile.credibility.badges.showcaseSubtitle")}
            icon={<AppIcon icon={Medal} className="text-gold-400 text-lg" />}
            maxWidth="2xl"
            footer={
                <div className="w-full flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-xs font-semibold text-text-muted tabular-nums">
                        {t("profile.credibility.badges.pinCount", {
                            count: selectedIds.length,
                            max: MAX_PINNED_BADGES,
                        })}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={pinBadgesMutation.isPending}
                            className="px-4 py-2 rounded-xl bg-surface-hover/80 hover:bg-surface-hover text-text font-semibold text-xs transition-colors cursor-pointer"
                        >
                            {t("profile.close")}
                        </button>
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={!canSave}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs transition-colors cursor-pointer"
                        >
                            {pinBadgesMutation.isPending ? (
                                <Spinner size={14} />
                            ) : (
                                <AppIcon icon={Check} className="text-xs" />
                            )}
                            <span>{t("profile.credibility.badges.savePins")}</span>
                        </button>
                    </div>
                </div>
            }
        >
            {isLoading && !badgesData ? (
                <div className="py-12 flex items-center justify-center">
                    <Spinner size={24} className="text-primary" />
                </div>
            ) : isError && !badgesData ? (
                <ErrorState
                    variant="rose"
                    message={t("profile.credibility.badges.loadError", {
                        defaultValue: "Unable to load badges right now.",
                    })}
                    onRetry={() => void refetch()}
                    retryLabel={t("common.retry", { defaultValue: "Retry" })}
                />
            ) : activeOwned.length === 0 ? (
                <EmptyState
                    variant="inner"
                    className="py-10 px-6"
                    icon={<AppIcon icon={Medal} />}
                    title={t("profile.credibility.badges.emptyEarned")}
                />
            ) : (
                <div className="flex flex-col gap-4">
                    {/* 3-Slot Showcase Preview */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {slots.map((slot) => (
                            <div
                                key={slot.slotNumber}
                                className={cn(
                                    "rounded-xl p-3 bg-surface-inner border flex items-center gap-2.5 min-w-0",
                                    slot.isLocked
                                        ? "border-primary/40"
                                        : "border-border-subtle/50"
                                )}
                            >
                                <div
                                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-surface"
                                    style={
                                        slot.meta
                                            ? { color: slot.meta.color }
                                            : undefined
                                    }
                                >
                                    <AppIcon
                                        icon={slot.meta ? slot.meta.icon : Medal}
                                        className={cn(
                                            "text-sm",
                                            !slot.meta && "text-text-faint opacity-40"
                                        )}
                                    />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-faint">
                                        <span>
                                            {t("profile.credibility.badges.slotLabel", {
                                                slot: slot.slotNumber,
                                            })}
                                        </span>
                                        {slot.isLocked && (
                                            <span className="inline-flex items-center gap-0.5 text-primary">
                                                <AppIcon icon={Lock} className="text-[10px]" />
                                                <span>
                                                    {t("profile.credibility.badges.slotLocked", {
                                                        defaultValue: "Locked",
                                                    })}
                                                </span>
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs font-bold text-text truncate">
                                        {slot.meta ? slot.meta.name : "—"}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {hasOwnedInstitutional && (
                        <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-primary/10 border border-primary/25 text-xs text-text-muted">
                            <AppIcon
                                icon={Lock}
                                className="text-primary text-sm shrink-0 mt-0.5"
                            />
                            <span>
                                {t("profile.credibility.badges.institutionalSlot1Hint")}
                            </span>
                        </div>
                    )}

                    {/* Owned Active Badges Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[50vh] overflow-y-auto p-0.5">
                        {activeOwned.map((badge) => {
                            const meta = getCredibilityBadgeMeta(
                                badge.badgeId,
                                t,
                                language
                            );
                            const slotIndex = selectedIds.indexOf(badge.badgeId);
                            const isSelected = slotIndex !== -1;
                            const isLockedSlot1 =
                                isSelected && slotIndex === 0 && hasOwnedInstitutional;

                            return (
                                <button
                                    key={badge.id}
                                    type="button"
                                    onClick={() => handleToggleBadge(badge.badgeId)}
                                    aria-pressed={isSelected}
                                    aria-disabled={isLockedSlot1}
                                    className={cn(
                                        "p-3.5 rounded-xl border transition-all flex items-start gap-3 relative text-left",
                                        isLockedSlot1 ? "cursor-default" : "cursor-pointer",
                                        isSelected
                                            ? "bg-primary/12 border-primary/50 text-text shadow-sm"
                                            : "bg-surface-inner border-transparent hover:bg-surface-hover text-text-muted"
                                    )}
                                >
                                    <div
                                        className="w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0 bg-surface"
                                        style={{ color: meta.color }}
                                    >
                                        <AppIcon icon={meta.icon} />
                                    </div>

                                    <div className="flex flex-col gap-1 min-w-0 pr-7">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span
                                                className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface"
                                                style={{ color: meta.color }}
                                            >
                                                {meta.isInstitutional
                                                    ? t("profile.credibility.badges.manualKind")
                                                    : t("profile.credibility.badges.autoKind")}
                                            </span>
                                            {meta.dttBonus > 0 && (
                                                <span className="text-[10px] font-semibold text-emerald-400">
                                                    {t("profile.credibility.badges.dttBonusTag", {
                                                        bonus: meta.dttBonus,
                                                    })}
                                                </span>
                                            )}
                                        </div>

                                        <h5 className="font-bold text-sm text-text leading-tight">
                                            {meta.name}
                                        </h5>
                                        <p className="text-xs text-text-muted leading-relaxed line-clamp-2">
                                            {meta.description}
                                        </p>
                                    </div>

                                    {isSelected && (
                                        <span
                                            className="absolute top-3 right-3 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-primary text-white text-[10px] font-bold"
                                            title={t("profile.credibility.badges.slotLabel", {
                                                slot: slotIndex + 1,
                                            })}
                                        >
                                            <AppIcon
                                                icon={isLockedSlot1 ? Lock : CheckCircle}
                                                className="text-[11px]"
                                            />
                                            <span>{slotIndex + 1}</span>
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </AppModal>
    );
}
