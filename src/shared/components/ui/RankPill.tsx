import { ShieldCheck } from "@phosphor-icons/react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { getRankByLevel, getRankFromDtt } from "@/shared/constants/credibilityRanks";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

export interface RankPillProps {
    rankLevel?: number;
    dttBalance?: number;
    size?: "sm" | "md";
    showDtt?: boolean;
    className?: string;
    t?: TranslateFn;
}

/**
 * Reusable compact pill displaying a user's DTT credibility rank (and optional DTT score)
 * using the calibrated dark-mode color tokens and EN/VI rank titles.
 */
export function RankPill({
    rankLevel,
    dttBalance,
    size = "sm",
    showDtt = false,
    className,
    t: propT,
}: RankPillProps) {
    const { t: hookT, language } = useTranslation();
    const t = propT || hookT;

    const rankConfig =
        typeof rankLevel === "number" && Number.isFinite(rankLevel)
            ? getRankByLevel(rankLevel)
            : getRankFromDtt(typeof dttBalance === "number" ? dttBalance : 0);

    const rankTitle = t(`profile.credibility.ranks.${rankConfig.slug}`, {
        defaultValue: language === "vi" ? rankConfig.nameVi : rankConfig.nameEn,
    });

    const hasDtt =
        showDtt && typeof dttBalance === "number" && Number.isFinite(dttBalance);
    const formattedDtt = hasDtt
        ? Math.max(0, Math.floor(dttBalance)).toLocaleString()
        : null;

    const dttUnit = t("profile.credibility.dttUnit", { defaultValue: "DTT" });
    const rankAria = `${t("profile.credibility.rankLabel", {
        rank: rankConfig.rank,
        defaultValue: `Rank ${rankConfig.rank}`,
    })}: ${rankTitle}`;

    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full border font-bold leading-none tabular-nums whitespace-nowrap select-none",
                size === "sm"
                    ? "px-2 py-0.5 text-[11px] gap-1"
                    : "px-2.5 py-1 text-xs gap-1.5",
                className
            )}
            style={{
                color: rankConfig.color,
                backgroundColor: rankConfig.bgColor,
                borderColor: rankConfig.borderColor,
            }}
            title={rankAria}
            aria-label={rankAria}
        >
            <AppIcon
                icon={ShieldCheck}
                className={size === "sm" ? "text-[11px]" : "text-xs"}
            />
            <span>{rankTitle}</span>
            {formattedDtt !== null && (
                <span className="opacity-85">
                    · {formattedDtt} {dttUnit}
                </span>
            )}
        </span>
    );
}
