import { useState } from "react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { EmptyState, Spinner, TabBar } from "@/shared/components/ui";
import { Trophy, CheckCircle, Lock } from "@phosphor-icons/react";
import type { Badge } from "../../types";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";

interface AchievementsTabProps {
    badges: Badge[];
    isLoading?: boolean;
    t?: TranslateFn;
}

export const AchievementsTab = ({
    badges,
    isLoading = false,
    t: propT,
}: AchievementsTabProps) => {
    const { t: hookT } = useTranslation();
    const t = propT || hookT;
    const [selectedCategory, setSelectedCategory] = useState<string>("All");

    const categories = ["All", "auto", "manual"];
    const getCategoryLabel = (cat: string) => {
        switch (cat) {
            case "All":
                return t("profile.badgeCategories.all");
            case "auto":
                return t("profile.credibility.badges.autoKind");
            case "manual":
                return t("profile.credibility.badges.manualKind");
            default:
                return cat;
        }
    };

    const filteredBadges =
        selectedCategory === "All"
            ? badges
            : badges.filter((b) => (b.badgeKind ?? b.category) === selectedCategory);

    return (
        <div className="flex flex-col gap-5 w-full animate-fade-in bg-surface rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gold-500/12 text-gold-400 flex items-center justify-center shrink-0">
                        <AppIcon icon={Trophy} className="text-base" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-text">{t("profile.badgesHeaderTitle")}</h3>
                        <p className="text-xs text-text-muted">{t("profile.badgesHeaderDesc")}</p>
                    </div>
                </div>
                <span className="text-xs font-bold text-text px-3 py-1.5 rounded-xl bg-surface-inner tabular-nums">
                    {t("profile.unlockedProgress", {
                        unlocked: badges.filter((b) => b.unlocked === true).length,
                        total: badges.length,
                    })}
                </span>
            </div>

            {/* Category Filter Pills */}
            <TabBar
                items={categories.map((cat) => ({ id: cat, label: getCategoryLabel(cat) }))}
                value={selectedCategory}
                onChange={setSelectedCategory}
                ariaLabel={t("profile.badgesHeaderTitle")}
                variant="pill"
                layout="scroll"
            />

            {/* Badges Grid */}
            {isLoading && badges.length === 0 ? (
                <div className="py-12 flex items-center justify-center">
                    <Spinner size={24} className="text-primary" />
                </div>
            ) : filteredBadges.length === 0 ? (
                <EmptyState
                    variant="inner"
                    className="py-10 px-6"
                    icon={<AppIcon icon={Trophy} />}
                    title={t("profile.empty.achievementsTitle")}
                    description={t("profile.empty.achievementsDesc")}
                />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {filteredBadges.map((badge) => {
                        const isUnlocked = badge.unlocked === true;
                        const kindLabel = badge.badgeKind
                            ? getCategoryLabel(badge.badgeKind)
                            : badge.category
                            ? getCategoryLabel(badge.category)
                            : t("profile.categoryGeneral");

                        return (
                            <div
                                key={badge.id}
                                className={`flex flex-col justify-between p-4 rounded-2xl transition-colors ${
                                    isUnlocked
                                        ? "bg-surface-inner hover:bg-surface-hover"
                                        : "bg-surface-inner/45 opacity-55 grayscale"
                                }`}
                            >
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <div
                                        className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center text-lg shrink-0"
                                        style={{ color: badge.color }}
                                    >
                                        <AppIcon icon={badge.icon} />
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                        {typeof badge.dttBonus === "number" && badge.dttBonus > 0 && (
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-400 text-[10px] font-bold">
                                                {t("profile.credibility.badges.dttBonusTag", {
                                                    bonus: badge.dttBonus,
                                                })}
                                            </span>
                                        )}
                                        <span
                                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                isUnlocked
                                                    ? "bg-success-500/15 text-success-400"
                                                    : "bg-surface text-text-faint"
                                            }`}
                                        >
                                            <AppIcon icon={isUnlocked ? CheckCircle : Lock} className="text-[10px]" />
                                            <span>{isUnlocked ? t("profile.empty.unlocked") : t("profile.locked")}</span>
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <h4 className="font-bold text-text text-sm">{badge.title}</h4>
                                    <p className="text-xs text-text-muted leading-relaxed">{badge.desc}</p>
                                </div>

                                <div className="flex items-center justify-between text-[11px] font-medium text-text-faint pt-3 mt-3 border-t border-border-subtle/70 tabular-nums">
                                    <span>
                                        {t("profile.categoryLabel", {
                                            category: kindLabel,
                                        })}
                                    </span>
                                    <span>
                                        {isUnlocked && badge.earnedDate
                                            ? t("profile.earnedDate", { date: badge.earnedDate })
                                            : t("profile.locked")}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
