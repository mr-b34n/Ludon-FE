import { useState } from "react";
import {
    CaretDown,
    CaretUp,
    CheckCircle,
    ClockCounterClockwise,
    Info,
    ShieldCheck,
    XCircle,
} from "@phosphor-icons/react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { RankPill } from "@/shared/components/ui/RankPill";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
    getDttProgress,
    getRankByLevel,
    getRankFromDtt,
} from "@/shared/constants/credibilityRanks";
import type {
    CredibilitySummaryDto,
    MyCredibilityResponseDto,
} from "@/shared/api/types/credibility.types";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

export interface CredibilityProgressCardProps {
    credibility?: MyCredibilityResponseDto | CredibilitySummaryDto | null;
    isOwnProfile: boolean;
    isLoading?: boolean;
    onOpenLedger?: () => void;
    t?: TranslateFn;
    className?: string;
}

interface DownvoteEligibilityItem {
    key: string;
    met: boolean;
    label: string;
}

export interface CredibilityDownvoteDetailsProps {
    items: DownvoteEligibilityItem[];
    isFrictionExempt: boolean;
    t: TranslateFn;
}

function isMyCredibilityResponse(
    data?: MyCredibilityResponseDto | CredibilitySummaryDto | null
): data is MyCredibilityResponseDto {
    return Boolean(data && "dailyQuotas" in data && "downvoteEligibility" in data);
}

export function CredibilityDownvoteDetails({
    items,
    isFrictionExempt,
    t,
}: CredibilityDownvoteDetailsProps) {
    return (
        <div className="pt-2 border-t border-border-subtle/50 flex flex-col gap-1.5">
            <ul className="flex flex-col gap-1 text-xs">
                {items.map((item) => (
                    <li
                        key={item.key}
                        className="flex items-center gap-2 text-text-muted"
                    >
                        <AppIcon
                            icon={item.met ? CheckCircle : XCircle}
                            className={cn(
                                "text-xs shrink-0",
                                item.met ? "text-emerald-400" : "text-text-faint"
                            )}
                        />
                        <span className={item.met ? "text-text" : "text-text-faint"}>
                            {item.label}
                        </span>
                    </li>
                ))}
            </ul>

            <p className="flex items-start gap-1.5 text-[11px] text-text-faint leading-relaxed">
                <AppIcon icon={Info} className="text-xs shrink-0 mt-0.5" />
                <span>
                    {isFrictionExempt
                        ? t("profile.credibility.voting.downvoteFrictionExempt")
                        : t("profile.credibility.voting.downvoteFrictionWarning")}
                </span>
            </p>
        </div>
    );
}

export function CredibilityProgressCard({
    credibility,
    isOwnProfile,
    isLoading = false,
    onOpenLedger,
    t: propT,
    className,
}: CredibilityProgressCardProps) {
    const { t: hookT, language } = useTranslation();
    const t = propT || hookT;
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);

    if (isLoading && !credibility) {
        return (
            <div
                className={cn("bg-surface rounded-2xl p-4 flex flex-col gap-2.5", className)}
                aria-busy="true"
            >
                <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-6 w-32" />
                    <Skeleton className="h-6 w-16 rounded-lg" />
                </div>
                <Skeleton className="h-1.5 w-full rounded-full" />
                <Skeleton className="h-3.5 w-44" />
            </div>
        );
    }

    const rawBalance = credibility?.dttBalance ?? 0;
    const dttBalance = Number.isFinite(rawBalance) ? Math.max(0, Math.floor(rawBalance)) : 0;
    const computedProgress = getDttProgress(dttBalance);

    const rankConfig =
        credibility?.currentRank?.rank !== undefined
            ? getRankByLevel(credibility.currentRank.rank)
            : getRankFromDtt(dttBalance);

    const nextRankConfig =
        credibility?.nextRank !== undefined
            ? credibility.nextRank
            : computedProgress.nextRank;

    const progressPercent = Math.min(
        100,
        Math.max(
            0,
            typeof credibility?.progressPercent === "number"
                ? credibility.progressPercent
                : computedProgress.progressPercent
        )
    );

    const dttToNextRank =
        credibility?.dttToNextRank !== undefined
            ? credibility.dttToNextRank
            : computedProgress.dttToNextRank;

    const lifetimeRaw = Number(credibility?.lifetimeDttEarned ?? dttBalance);
    const lifetimeDttEarned = Number.isFinite(lifetimeRaw)
        ? Math.max(0, Math.floor(lifetimeRaw))
        : dttBalance;

    const nextRankName = nextRankConfig
        ? t(`profile.credibility.ranks.${nextRankConfig.slug}`, {
              defaultValue:
                  language === "vi" ? nextRankConfig.nameVi : nextRankConfig.nameEn,
          })
        : null;

    const dttUnit = t("profile.credibility.dttUnit", { defaultValue: "DTT" });
    const myDetails = isOwnProfile && isMyCredibilityResponse(credibility) ? credibility : null;

    const eligibilityItems: DownvoteEligibilityItem[] = myDetails
        ? [
              {
                  key: "dtt",
                  met: myDetails.downvoteEligibility.hasMinDtt,
                  label: t("profile.credibility.voting.eligibilityMinDtt", {
                      min: myDetails.downvoteEligibility.minDttRequired,
                      defaultValue: `${myDetails.downvoteEligibility.minDttRequired} DTT minimum`,
                  }),
              },
              {
                  key: "age",
                  met: myDetails.downvoteEligibility.hasMinAccountAge,
                  label: t("profile.credibility.voting.eligibilityAccountAge", {
                      days: myDetails.downvoteEligibility.minAccountAgeDays,
                      defaultValue: `${myDetails.downvoteEligibility.minAccountAgeDays}+ days account age`,
                  }),
              },
              {
                  key: "email",
                  met: myDetails.downvoteEligibility.hasVerifiedEmail,
                  label: t("profile.credibility.voting.eligibilityVerifiedEmail", {
                      defaultValue: "Verified email",
                  }),
              },
          ]
        : [];
    const firstUnmet = eligibilityItems.find((item) => !item.met);

    const compactSummary = myDetails
        ? !myDetails.downvoteEligibility.eligible && firstUnmet
            ? t("profile.credibility.voting.downvoteLockedSummary", {
                  reason: firstUnmet.label,
                  defaultValue: `Downvote locked · ${firstUnmet.label}`,
              })
            : myDetails.downvoteEligibility.isFrictionExempt
              ? t("profile.credibility.voting.downvoteFrictionExempt")
              : t("profile.credibility.voting.downvoteFrictionShort", {
                    defaultValue: "Downvote: -1 DTT (Rank 7+ exempt)",
                })
        : null;

    return (
        <div className={cn("bg-surface rounded-2xl p-4 flex flex-col gap-2.5", className)}>
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <AppIcon icon={ShieldCheck} className="text-primary text-sm shrink-0" />
                    <h2 className="text-sm font-bold text-text truncate">
                        {t("profile.credibility.title")}
                    </h2>
                </div>
                <RankPill
                    rankLevel={rankConfig.rank}
                    dttBalance={dttBalance}
                    size="sm"
                    t={t}
                />
            </div>

            {/* Balance + Inline Lifetime + History Button */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5 min-w-0 tabular-nums">
                    <span className="text-xl font-extrabold text-text tracking-tight">
                        {dttBalance.toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-text-muted">{dttUnit}</span>
                    <span className="text-[11px] font-medium text-text-faint truncate">
                        · {t("profile.credibility.lifetimeShort", {
                            amount: lifetimeDttEarned.toLocaleString(),
                            defaultValue: `Lifetime ${lifetimeDttEarned.toLocaleString()}`,
                        })}
                    </span>
                </div>

                {isOwnProfile && onOpenLedger && (
                    <button
                        type="button"
                        onClick={onOpenLedger}
                        aria-label={t("profile.credibility.ledger.title")}
                        title={t("profile.credibility.ledger.title")}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-inner hover:bg-surface-hover text-[11px] font-bold text-text transition-colors cursor-pointer shrink-0"
                    >
                        <AppIcon icon={ClockCounterClockwise} className="text-xs text-primary" />
                        <span>
                            {t("profile.credibility.ledger.shortTitle", {
                                defaultValue: "History",
                            })}
                        </span>
                    </button>
                )}
            </div>

            {/* Progress Bar to Next Rank / Master Cap */}
            <div className="flex flex-col gap-1">
                <div
                    className="w-full h-1.5 rounded-full bg-surface-inner ring-1 ring-border-subtle/50 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={t("profile.credibility.progress.progressLabel")}
                >
                    <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{
                            width: `${progressPercent}%`,
                            backgroundColor: rankConfig.color,
                        }}
                    />
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-text-muted tabular-nums">
                    {nextRankConfig && nextRankName && dttToNextRank !== null ? (
                        <>
                            <span className="truncate">
                                {t("profile.credibility.nextRankProgress", {
                                    remaining: Math.max(0, dttToNextRank).toLocaleString(),
                                    nextRank: nextRankName,
                                })}
                            </span>
                            <span className="shrink-0 font-semibold text-text-faint">
                                {t("profile.credibility.progress.thresholdRange", {
                                    current: dttBalance.toLocaleString(),
                                    target: nextRankConfig.minDtt.toLocaleString(),
                                })}
                            </span>
                        </>
                    ) : (
                        <span className="font-semibold text-gold-400">
                            {t("profile.credibility.maxRankReached")}
                        </span>
                    )}
                </div>
            </div>

            {/* Own Profile Compact Quotas & Collapsible Downvote Eligibility */}
            {myDetails && (
                <div className="pt-2.5 border-t border-border-subtle/60 flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-1.5">
                        <div className="bg-surface-inner rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-1 text-xs tabular-nums">
                            <span className="text-[11px] text-text-muted truncate">
                                {t("profile.credibility.voting.upvotesShort", {
                                    defaultValue: "Upvotes",
                                })}
                            </span>
                            <span className="font-bold text-text shrink-0">
                                {myDetails.dailyQuotas.upvotes.remaining}/{myDetails.dailyQuotas.upvotes.limit}
                            </span>
                        </div>
                        <div className="bg-surface-inner rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-1 text-xs tabular-nums">
                            <span className="text-[11px] text-text-muted truncate">
                                {t("profile.credibility.voting.downvotesShort", {
                                    defaultValue: "Downvotes",
                                })}
                            </span>
                            {myDetails.downvoteEligibility.eligible ? (
                                <span className="font-bold text-text shrink-0">
                                    {myDetails.dailyQuotas.downvotes.remaining}/{myDetails.dailyQuotas.downvotes.limit}
                                </span>
                            ) : (
                                <span className="text-[11px] font-semibold text-text-faint shrink-0">
                                    {t("profile.credibility.voting.notEligibleBadge", {
                                        defaultValue: "Locked",
                                    })}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-text-faint truncate">
                            {compactSummary}
                        </span>
                        <button
                            type="button"
                            aria-expanded={isDetailsOpen}
                            onClick={() => setIsDetailsOpen((v) => !v)}
                            className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                        >
                            <span>
                                {isDetailsOpen
                                    ? t("profile.credibility.voting.hideDetails", {
                                          defaultValue: "Hide",
                                      })
                                    : t("profile.credibility.voting.detailsToggle", {
                                          defaultValue: "Details",
                                      })}
                            </span>
                            <AppIcon
                                icon={isDetailsOpen ? CaretUp : CaretDown}
                                weight="bold"
                                className="text-[10px]"
                            />
                        </button>
                    </div>

                    {isDetailsOpen && (
                        <CredibilityDownvoteDetails
                            items={eligibilityItems}
                            isFrictionExempt={myDetails.downvoteEligibility.isFrictionExempt}
                            t={t}
                        />
                    )}
                </div>
            )}
        </div>
    );
}
