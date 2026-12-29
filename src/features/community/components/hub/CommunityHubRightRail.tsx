import { useState, useMemo } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { SectionHeader } from "@/shared/components/ui";
import { ArrowRight as faArrowRight, CaretDown as faChevronDown, CaretUp as faChevronUp } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { formatCompactNumber } from "../../constants";
import { parseCommunityRules } from "../../utils/communityHelpers";

export interface ContributorItem {
    id: string;
    name: string;
    handle: string;
    avatar: string;
    points: number;
    role?: "admin" | "moderator" | "member";
}

export interface UpcomingEventTimelineItem {
    id: string;
    title: string;
    dateMonth: string;
    time: string;
    attendees: number;
}

interface CommunityHubRightRailProps {
    communityName: string;
    description: string;
    officialWebsiteUrl?: string;
    steamStoreUrl?: string;
    membersCount: number;
    onlineCount: number;
    contributors: ContributorItem[];
    nextEvent?: UpcomingEventTimelineItem;
    onNavigateNav: (navId: string) => void;
    isManageView?: boolean;
    userRole?: "owner" | "admin" | "moderator" | "member";
    pendingCount?: number;
    reportsCount?: number;
    modsCount?: number;
    gameSlug?: string;
    gameName?: string;
    gameData?: {
        name: string;
        slug: string;
        logoUrl?: string;
        bannerUrl?: string;
        developer?: string;
        rating?: number;
        price?: string;
        activePlayers?: number;
    };
    rules?: string | Array<{ id?: string; num?: string; title?: string; text?: string; description?: string } | string>;
}

export const CommunityHubRightRail = ({
    communityName,
    description,
    membersCount,
    onlineCount,
    onNavigateNav,
    isManageView,
    userRole,
    pendingCount,
    reportsCount,
    modsCount,
    rules,
}: CommunityHubRightRailProps) => {
    const { t } = useTranslation();

    const isAdminOrMod = userRole === "owner" || userRole === "admin" || userRole === "moderator";

    const [isRulesExpanded, setIsRulesExpanded] = useState(false);
    const [expandedRuleNums, setExpandedRuleNums] = useState<Set<string>>(new Set());

    const formattedRules = useMemo(() => {
        const parsed = parseCommunityRules(rules);
        if (parsed && parsed.length > 0) {
            return parsed.map((r, idx) => ({
                num: String(idx + 1).padStart(2, "0"),
                title: r.title,
                text: r.description,
            }));
        }
        return [
            { num: "01", title: t("hub.rightRailRule1Title"), text: t("hub.rightRailRule1Desc") },
            { num: "02", title: t("hub.rightRailRule2Title"), text: t("hub.rightRailRule2Desc") },
            { num: "03", title: t("hub.rightRailRule3Title"), text: t("hub.rightRailRule3Desc") },
            { num: "04", title: t("hub.rightRailRule4Title"), text: t("hub.rightRailRule4Desc") },
            { num: "05", title: t("hub.rightRailRule5Title"), text: t("hub.rightRailRule5Desc") },
            { num: "06", title: t("hub.rightRailRule6Title"), text: t("hub.rightRailRule6Desc") },
            { num: "07", title: t("hub.rightRailRule7Title"), text: t("hub.rightRailRule7Desc") },
        ];
    }, [rules, t]);

    if (isManageView && isAdminOrMod) {
        return (
            <div className="flex flex-col gap-5 text-text animate-fade-in font-sans">
                {/* 1. COMMUNITY STATUS */}
                <div className="flex flex-col gap-2.5">
                    <SectionHeader title={t("hub.manageCommunityStatus")} />
                    <div className="bg-surface-inner/60 rounded-2xl p-3.5 flex flex-col gap-2.5 tabular-nums">
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-text-muted">{t("hub.communitymanageoverview_154")}</span>
                            <span className="text-sm font-bold text-text">{formatCompactNumber(membersCount)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-text-muted">{t("hub.onlineNow")}</span>
                            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{formatCompactNumber(onlineCount)}</span>
                        </div>
                    </div>
                </div>

                {/* 2. MODERATION SUMMARY */}
                <div className="flex flex-col gap-2.5">
                    <SectionHeader title={t("hub.manageModerationStatus")} />
                    <div className="bg-surface-inner/60 rounded-2xl p-3.5 flex flex-col gap-2.5 tabular-nums">
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-text-muted">{t("hub.pendingReports")}</span>
                            <span className={`text-sm font-bold ${(reportsCount || 0) > 0 ? "text-rose-600 dark:text-rose-400" : "text-text"}`}>{reportsCount || 0}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-text-muted">{t("hub.pendingRequests")}</span>
                            <span className={`text-sm font-bold ${(pendingCount || 0) > 0 ? "text-amber-600 dark:text-amber-400" : "text-text"}`}>{pendingCount || 0}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-text-muted">{t("hub.communitymanagemembers_58")}</span>
                            <span className="text-sm font-bold text-text">{modsCount || 0}</span>
                        </div>
                    </div>
                </div>

                {/* 3. QUICK LINKS */}
                <div className="flex flex-col gap-2.5">
                    <SectionHeader title={t("hub.quickLinks")} />
                    <div className="flex flex-col gap-1">
                        <button
                            type="button"
                            onClick={() => onNavigateNav("manage-rules")}
                            className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-text-muted hover:text-text hover:bg-surface-hover/60 rounded-xl transition-colors cursor-pointer"
                        >
                            <span>{t("hub.communitymanagemoderation_93")}</span>
                            <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
                        </button>
                        {(userRole === "owner" || userRole === "admin") && (
                            <button
                                type="button"
                                onClick={() => onNavigateNav("manage-settings")}
                                className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-text-muted hover:text-text hover:bg-surface-hover/60 rounded-xl transition-colors cursor-pointer"
                            >
                                <span>{t("hub.communitySettings")}</span>
                                <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => onNavigateNav("manage-moderation")}
                            className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-text-muted hover:text-text hover:bg-surface-hover/60 rounded-xl transition-colors cursor-pointer"
                        >
                            <span>{t("hub.auditLog")}</span>
                            <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
                        </button>
                    </div>
                </div>
            </div>
        );
    }


    const toggleRuleDetail = (num: string) => {
        setExpandedRuleNums((prev) => {
            const next = new Set(prev);
            if (next.has(num)) {
                next.delete(num);
            } else {
                next.add(num);
            }
            return next;
        });
    };

    const displayedRules = isRulesExpanded || formattedRules.length <= 5
        ? formattedRules
        : formattedRules.slice(0, 5);

    return (
        <aside className="w-full flex flex-col gap-5 text-text select-none py-1">
            {/* 1. ABOUT SECTION */}
            <div className="flex flex-col gap-2 pb-4 border-b border-border/40">
                <SectionHeader title={t("hub.rightRailAbout")} />

                <p className="text-xs text-text-muted leading-relaxed line-clamp-3">
                    {description || t("hub.rightRailDefaultDesc", { name: communityName })}
                </p>

                <div className="flex items-center gap-2 text-xs font-mono font-medium text-text-muted pt-1">
                    <span className="text-text font-bold">
                        {formatCompactNumber(membersCount)}{" "}
                        <span className="text-text-muted font-sans font-normal text-[11px]">
                            {t("community.membersCount")}
                        </span>
                    </span>
                    {onlineCount > 0 && (
                        <>
                            <span className="text-text-faint font-normal" aria-hidden="true">·</span>
                            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                                {formatCompactNumber(onlineCount)}{" "}
                                <span className="text-text-muted font-sans font-normal text-[11px]">
                                    {t("hub.onlineStatus")}
                                </span>
                            </span>
                        </>
                    )}
                </div>
            </div>

            {/* 2. RULES SECTION (Full display with >5 rules expand/collapse toggle) */}
            <div className="flex flex-col gap-2 pb-4 border-b border-border/40">
                <SectionHeader
                    title={t("hub.rightRailRules")}
                    action={
                        <span className="text-[11px] font-mono text-text-faint font-semibold">
                            {formattedRules.length} {t("hub.rulesCountUnit")}
                        </span>
                    }
                />

                <div className="flex flex-col gap-2 pt-0.5">
                    {displayedRules.map((rule) => {
                        const hasDetail = !!rule.text && (rule.title ? rule.text !== rule.title : true);
                        const isDetailOpen = expandedRuleNums.has(rule.num);

                        return (
                            <div key={rule.num} className="flex flex-col gap-1 text-xs">
                                {hasDetail ? (
                                    <button
                                        type="button"
                                        aria-expanded={isDetailOpen}
                                        onClick={() => toggleRuleDetail(rule.num)}
                                        className="w-full text-left flex items-start justify-between gap-2 p-1 -mx-1 rounded transition-colors cursor-pointer hover:bg-surface-hover/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                    >
                                        <span className="flex items-start gap-2 min-w-0">
                                            <span className="text-[11px] font-mono font-black text-primary/80 shrink-0 pt-0.5">
                                                {rule.num}
                                            </span>
                                            <span className="font-semibold text-text text-[11px] leading-tight">
                                                {rule.title || rule.text}
                                            </span>
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="w-4 h-4 flex items-center justify-center text-text-faint transition-colors shrink-0 mt-0.5"
                                        >
                                            <FontAwesomeIcon weight="bold" icon={isDetailOpen ? faChevronUp : faChevronDown} className="text-[10px]" />
                                        </span>
                                    </button>
                                ) : (
                                    <div className="flex items-start gap-2 p-1 -mx-1 min-w-0">
                                        <span className="text-[11px] font-mono font-black text-primary/80 shrink-0 pt-0.5">
                                            {rule.num}
                                        </span>
                                        <span className="font-semibold text-text text-[11px] leading-tight">
                                            {rule.title || rule.text}
                                        </span>
                                    </div>
                                )}

                                {hasDetail && isDetailOpen && (
                                    <div className="pl-5 pr-1 text-text-muted text-[11px] leading-snug animate-fade-in pb-1">
                                        {rule.text}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {formattedRules.length > 5 && (
                    <button
                        type="button"
                        onClick={() => setIsRulesExpanded(!isRulesExpanded)}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 mt-1 rounded bg-surface-inner/60 hover:bg-surface-hover/80 border border-border/50 text-[11px] font-semibold text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        <span>
                            {isRulesExpanded
                                ? t("common.showLess")
                                : t("common.viewMore")}
                        </span>
                        <FontAwesomeIcon weight="bold" icon={isRulesExpanded ? faChevronUp : faChevronDown} className="text-[9px]" />
                    </button>
                )}
            </div>

            {/* 4. TOP CONTRIBUTORS (Tạm thời ẩn do tính năng chưa phát triển) */}
            {/*
            {contributors && contributors.length > 0 && (
                <div className="flex flex-col gap-2 pb-2">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-text-faint">
                            TOP CONTRIBUTORS
                        </span>
                        <button
                            type="button"
                            onClick={() => onNavigateNav("members")}
                            className="text-[11px] font-mono font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                        >
                            <span>{t('hub.communityhubrightrail_40')}</span>
                            <FontAwesomeIcon icon={faArrowRight} className="text-[9px]" />
                        </button>
                    </div>

                    <div className="flex flex-col gap-1.5 pt-0.5">
                        {contributors.slice(0, 4).map((c) => (
                            <div
                                key={c.id}
                                className="flex items-center gap-2.5 p-1.5 rounded-[6px] hover:bg-surface-hover/60 transition-colors cursor-pointer group"
                                onClick={() => onNavigateNav("members")}
                            >
                                <img
                                    src={c.avatar}
                                    alt={c.name}
                                    className="w-7 h-7 rounded-full object-cover ring-1 ring-border shrink-0"
                                    onError={(e) => {
                                        (e.currentTarget as HTMLImageElement).style.display = "none";
                                    }}
                                />
                                <div className="flex flex-col min-w-0 flex-1 leading-tight">
                                    <p className="text-xs font-bold text-text truncate group-hover:text-primary transition-colors">
                                        {c.name}
                                    </p>
                                    <p className="text-[10px] font-mono text-text-faint truncate">
                                        {c.handle}
                                    </p>
                                </div>
                                <span className="text-[10px] font-mono text-emerald-400 font-bold shrink-0">
                                    {c.points} pts
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
            */}
        </aside>
    );
};
