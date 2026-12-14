import { useState } from "react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { EmptyState, TabBar } from "@/shared/components/ui";
import { Trophy, CheckCircle, Lock } from "@phosphor-icons/react";
import type { Badge } from "../../types";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";

interface AchievementsTabProps {
    badges: Badge[];
    t?: TranslateFn;
}

export const AchievementsTab = ({ badges, t: propT }: AchievementsTabProps) => {
    const { t: hookT } = useTranslation();
    const t = propT || hookT;
    const [selectedCategory, setSelectedCategory] = useState<string>("All");

    const categories = ["All", "FPS", "Survival", "Competitive", "Platform", "Open World", "Community"];
    const getCategoryLabel = (cat: string) => {
        switch (cat) {
            case "All":
                return t("profile.badgeCategories.all");
            case "FPS":
                return t("profile.badgeCategories.fps");
            case "Survival":
                return t("profile.badgeCategories.survival");
            case "Competitive":
                return t("profile.badgeCategories.competitive");
            case "Platform":
                return t("profile.badgeCategories.platform");
            case "Open World":
                return t("profile.badgeCategories.openWorld");
            case "Community":
                return t("profile.badgeCategories.community");
            default:
                return cat;
        }
    };

    const filteredBadges =
        selectedCategory === "All"
            ? badges
            : badges.filter((b) => b.category === selectedCategory);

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
                        unlocked: badges.filter((b) => b.unlocked !== false).length,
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
            {filteredBadges.length === 0 ? (
                <EmptyState
                    variant="inner"
                    className="py-10 px-6"
                    icon={<AppIcon icon={Trophy} />}
                    iconClassName="bg-surface text-text-faint"
                    title={t("profile.empty.achievementsTitle")}
                    description={t("profile.empty.achievementsDesc")}
                />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {filteredBadges.map((badge) => {
                        const isUnlocked = badge.unlocked !== false;

                        return (
                            <div
                                key={badge.id}
                                className={`flex flex-col justify-between p-4 rounded-2xl transition-colors ${
                                    isUnlocked
                                        ? "bg-surface-inner hover:bg-surface-hover"
                                        : "bg-surface-inner/45 opacity-45 grayscale"
                                }`}
                            >
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center text-lg shrink-0 text-gold-400">
                                        <AppIcon icon={badge.icon} />
                                    </div>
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

                                <div className="flex flex-col gap-1">
                                    <h4 className="font-bold text-text text-sm">{badge.title}</h4>
                                    <p className="text-xs text-text-muted leading-relaxed">{badge.desc}</p>
                                </div>

                                <div className="flex items-center justify-between text-[11px] font-medium text-text-faint pt-3 mt-3 border-t border-border-subtle/70 tabular-nums">
                                    <span>
                                        {t("profile.categoryLabel", {
                                            category: badge.category
                                                ? getCategoryLabel(badge.category)
                                                : t("profile.categoryGeneral"),
                                        })}
                                    </span>
                                    <span>
                                        {badge.earnedDate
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
