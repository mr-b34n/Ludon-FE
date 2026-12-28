import { ArrowRight, Plus } from "@phosphor-icons/react";
import { DEFAULT_GAME_LOGO } from "@/shared/constants/images";
import { formatCompactNumber } from "@/features/community/constants";
import type { CommunityData } from "@/features/community/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

interface SearchCommunitiesSectionProps {
    communities: CommunityData[];
    showViewAll: boolean;
    totalCommunities: number;
    onViewAll: () => void;
    onOpenCommunity: (id: string) => void;
    onToggleJoin: (id: string | number) => void;
    t: TranslateFn;
}

export function SearchCommunitiesSection({
    communities,
    showViewAll,
    totalCommunities,
    onViewAll,
    onOpenCommunity,
    onToggleJoin,
    t,
}: SearchCommunitiesSectionProps) {
    if (communities.length === 0) return null;

    return (
        <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    {t("search.communitiesTitle")}
                </h2>
                {showViewAll && (
                    <button
                        type="button"
                        onClick={onViewAll}
                        className="text-xs text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        {t("search.viewAllWithCount", { count: totalCommunities })}
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {communities.map((comm) => {
                    const memberCount = comm.membersCount ?? comm.members ?? 0;
                    const memberLabel = t(memberCount === 1 ? "search.memberSingular" : "search.members", {
                        count: formatCompactNumber(memberCount),
                    });
                    const actionLabel = comm.joined ? t("community.accessButton") : t("community.join");
                    return (
                    <div
                        key={comm.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onOpenCommunity(String(comm.id))}
                        onKeyDown={(e) => {
                            if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                e.preventDefault();
                                onOpenCommunity(String(comm.id));
                            }
                        }}
                        className="group flex items-center justify-between p-3 rounded-xl bg-surface hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-surface-inner">
                                <img
                                    src={comm.avatarUrl || comm.logo || comm.backdrop || comm.bannerUrl || DEFAULT_GAME_LOGO}
                                    alt={comm.name}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-102 transition-transform"
                                    loading="lazy"
                                    onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        const fallback = comm.backdrop || comm.bannerUrl || DEFAULT_GAME_LOGO;
                                        if (e.currentTarget.src !== fallback) {
                                            e.currentTarget.src = fallback;
                                        }
                                    }}
                                />
                            </div>
                            <div className="flex flex-col min-w-0">
                                <h3 className="text-xs sm:text-sm font-semibold text-text truncate">{comm.name}</h3>
                                <div className="flex items-center gap-1.5 text-[11px] text-text-faint truncate">
                                    <span>{memberLabel}</span>
                                    {comm.category && <span>·</span>}
                                    {comm.category && <span>{comm.category}</span>}
                                </div>
                            </div>
                        </div>

                        {comm.joined ? (
                            <button
                                type="button"
                                aria-label={actionLabel}
                                title={t("community.joinedBadge")}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenCommunity(String(comm.id));
                                }}
                                className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
                            >
                                <span className="hidden sm:inline">{actionLabel}</span>
                                <ArrowRight weight="bold" className="w-3 h-3" aria-hidden="true" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                aria-label={actionLabel}
                                title={actionLabel}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleJoin(comm.id);
                                }}
                                className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer bg-surface-inner hover:bg-surface-hover text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <Plus weight="bold" className="w-3 h-3" aria-hidden="true" />
                                <span className="hidden sm:inline">{actionLabel}</span>
                            </button>
                        )}
                    </div>
                    );
                })}
            </div>
        </div>
    );
}
