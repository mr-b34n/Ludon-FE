import {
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

function isMyCredibilityResponse(
    data?: MyCredibilityResponseDto | CredibilitySummaryDto | null
): data is MyCredibilityResponseDto {
    return Boolean(data && "dailyQuotas" in data && "downvoteEligibility" in data);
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

    if (isLoading && !credibility) {
        return (
            <div
                className={cn("bg-surface rounded-2xl p-5 flex flex-col gap-3", className)}
                aria-busy="true"
            >
                <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <Skeleton className="h-7 w-32" />
                <Skeleton className="h-2 w-full rounded-full" />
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

    return (
        <div className={cn("bg-surface rounded-2xl p-5 flex flex-col gap-3.5", className)}>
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

            {/* Balance & Lifetime */}
            <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-2xl font-extrabold text-text tracking-tight">
                        {dttBalance.toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-text-muted">{dttUnit}</span>
                </div>
                <span className="text-[11px] font-medium text-text-faint tabular-nums">
                    {t("profile.credibility.lifetimeEarned", {
                        amount: lifetimeDttEarned.toLocaleString(),
                    })}
                </span>
            </div>

            {/* Progress Bar to Next Rank / Master Cap */}
            <div className="flex flex-col gap-1.5">
                <div
                    className="w-full h-2 rounded-full bg-surface-inner overflow-hidden"
                    role="progressbar"
                    aria-valuenow={progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={t("profile.credibility.progress.progressLabel")}
                >
                    <div
                        className="h-full rounded-full transition-all duration-300"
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

            {/* Own Profile Quotas & Downvote Eligibility */}
            {myDetails && (
                <div className="pt-3 border-t border-border-subtle/60 flex flex-col gap-3">
                    {/* Daily Vote Quota */}
                    <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-text-faint">
                            {t("profile.credibility.voting.dailyCapTitle")}
                        </span>
                        <div className="grid grid-cols-1 gap-1 text-xs text-text-muted tabular-nums">
                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-surface-inner">
                                <span>
                                    {t("profile.credibility.voting.dailyUpvotesRemaining", {
                                        remaining: myDetails.dailyQuotas.upvotes.remaining,
                                        limit: myDetails.dailyQuotas.upvotes.limit,
                                    })}
                                </span>
                            </div>
                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-surface-inner">
                                <span>
                                    {t("profile.credibility.voting.dailyDownvotesRemaining", {
                                        remaining: myDetails.dailyQuotas.downvotes.remaining,
                                        limit: myDetails.dailyQuotas.downvotes.limit,
                                    })}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Downvote Eligibility Breakdown */}
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-text-faint">
                                {t("profile.credibility.voting.downvoteEligibilityTitle", {
                                    defaultValue: "Downvote Eligibility",
                                })}
                            </span>
                            <span
                                className={cn(
                                    "px-2 py-0.5 rounded-full text-[10px] font-bold",
                                    myDetails.downvoteEligibility.eligible
                                        ? "bg-emerald-500/15 text-emerald-400"
                                        : "bg-surface-inner text-text-faint"
                                )}
                            >
                                {myDetails.downvoteEligibility.eligible
                                    ? t("profile.credibility.voting.eligibleBadge", {
                                          defaultValue: "Eligible",
                                      })
                                    : t("profile.credibility.voting.notEligibleBadge", {
                                          defaultValue: "Locked",
                                      })}
                            </span>
                        </div>

                        <ul className="flex flex-col gap-1 text-xs">
                            {[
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
                            ].map((item) => (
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

                        <p className="flex items-start gap-1.5 text-[11px] text-text-faint leading-relaxed mt-0.5">
                            <AppIcon icon={Info} className="text-xs shrink-0 mt-0.5" />
                            <span>
                                {myDetails.downvoteEligibility.isFrictionExempt
                                    ? t("profile.credibility.voting.downvoteFrictionExempt")
                                    : t("profile.credibility.voting.downvoteFrictionWarning")}
                            </span>
                        </p>
                    </div>
                </div>
            )}

            {/* Ledger CTA (Own Profile) */}
            {isOwnProfile && onOpenLedger && (
                <button
                    type="button"
                    onClick={onOpenLedger}
                    className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-surface-inner hover:bg-surface-hover text-xs font-bold text-text transition-colors cursor-pointer"
                >
                    <AppIcon icon={ClockCounterClockwise} className="text-sm text-primary" />
                    <span>{t("profile.credibility.ledger.title")}</span>
                </button>
            )}
        </div>
    );
}
