import { Check, Plus } from "@phosphor-icons/react";
import { DEFAULT_GAME_LOGO } from "@/shared/constants/images";
import type { GameData } from "@/features/game/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

interface SearchGamesSectionProps {
    games: GameData[];
    followedSlugs: string[];
    showViewAll: boolean;
    totalGames: number;
    onViewAll: () => void;
    onOpenGame: (slug: string) => void;
    onToggleFollow: (slug: string) => void;
    t: TranslateFn;
}

export function SearchGamesSection({
    games,
    followedSlugs,
    showViewAll,
    totalGames,
    onViewAll,
    onOpenGame,
    onToggleFollow,
    t,
}: SearchGamesSectionProps) {
    if (games.length === 0) return null;

    return (
        <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    {t("search.gamesTitle")}
                </h2>
                {showViewAll && (
                    <button
                        type="button"
                        onClick={onViewAll}
                        className="text-xs text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        {t("search.viewAllWithCount", { count: totalGames })}
                    </button>
                )}
            </div>

            <div className="flex flex-col gap-1.5">
                {games.map((game) => {
                    const normalizedSlug = game.slug.trim().toLowerCase();
                    const appidAlias = game.appid ? String(game.appid).toLowerCase() : null;
                    const isFollowed = followedSlugs.some((s) => {
                        const lower = s.trim().toLowerCase();
                        return lower === normalizedSlug || (appidAlias !== null && lower === appidAlias);
                    });
                    const followLabel = isFollowed ? t("game.followed") : t("game.follow");
                    return (
                        <div
                            key={game.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => onOpenGame(game.slug)}
                            onKeyDown={(e) => {
                                if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                    e.preventDefault();
                                    onOpenGame(game.slug);
                                }
                            }}
                            className="group flex items-center justify-between p-2.5 rounded-xl bg-surface hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-14 h-9 sm:w-16 sm:h-10 rounded-lg overflow-hidden shrink-0 bg-surface-inner">
                                    <img
                                        src={game.headerImage || game.bannerUrl || game.capsuleImage || game.logoUrl || DEFAULT_GAME_LOGO}
                                        alt={game.name}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-200"
                                        loading="lazy"
                                        onError={(e) => {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src = DEFAULT_GAME_LOGO;
                                        }}
                                    />
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <h3 className="text-xs sm:text-sm font-semibold text-text truncate">{game.name}</h3>
                                    <div className="flex items-center gap-2 text-[11px] text-text-faint truncate">
                                        {game.genres?.length || game.genre?.length ? (
                                            <span>{(game.genres || game.genre || []).slice(0, 2).join(", ")}</span>
                                        ) : null}
                                        {game.releaseDate && (
                                            <>
                                                {game.genres?.length || game.genre?.length ? <span>·</span> : null}
                                                <span>{game.releaseDate}</span>
                                            </>
                                        )}
                                        {game.developer && (
                                            <>
                                                <span className="hidden sm:inline">·</span>
                                                <span className="hidden sm:inline truncate">{game.developer}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                aria-label={followLabel}
                                title={followLabel}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleFollow(game.slug);
                                }}
                                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                                    isFollowed
                                        ? "bg-surface-inner text-text-muted hover:text-rose-400"
                                        : "bg-surface-inner hover:bg-surface-hover text-text"
                                }`}
                            >
                                {isFollowed ? <Check weight="bold" className="w-3 h-3" /> : <Plus weight="bold" className="w-3 h-3" />}
                                <span className="hidden sm:inline">
                                    {followLabel}
                                </span>
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
