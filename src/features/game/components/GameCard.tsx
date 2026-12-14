import React, { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    Check,
    GameController as Gamepad2,
    Plus,
    Star,
    Users,
} from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import { type GameData } from "../types";

interface GameCardProps {
    game: GameData;
    isInLibrary?: boolean;
    isAddingToLibrary?: boolean;
    onAddToLibrary?: (game: GameData) => void;
}

const FALLBACK_GRADIENTS = [
    "from-sky-100/90 via-slate-50 to-slate-100 dark:from-sky-950/90 dark:via-slate-900 dark:to-slate-950",
    "from-indigo-100/90 via-slate-50 to-slate-100 dark:from-indigo-950/90 dark:via-slate-900 dark:to-slate-950",
    "from-cyan-100/90 via-slate-50 to-slate-100 dark:from-cyan-950/90 dark:via-slate-900 dark:to-slate-950",
    "from-emerald-100/85 via-slate-50 to-slate-100 dark:from-emerald-950/85 dark:via-slate-900 dark:to-slate-950",
    "from-violet-100/85 via-slate-50 to-slate-100 dark:from-violet-950/85 dark:via-slate-900 dark:to-slate-950",
    "from-amber-100/85 via-slate-50 to-slate-100 dark:from-amber-950/85 dark:via-slate-900 dark:to-slate-950",
] as const;

function getGameFallbackGradient(name: string): string {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    }
    return FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length];
}

export const GameCard: React.FC<GameCardProps> = ({
    game,
    isInLibrary,
    isAddingToLibrary,
    onAddToLibrary,
}) => {
    const { t, lang } = useTranslation();
    const navigate = useNavigate();

    const [failedArtworkUrl, setFailedArtworkUrl] = useState<string | null>(null);
    const artworkUrl = game.bannerUrl || game.headerImage || game.backgroundImage || game.logoUrl;
    const imageError = Boolean(artworkUrl && failedArtworkUrl === artworkUrl);

    const handleCardClick = () => {
        navigate({ to: "/game/$gameSlug", params: { gameSlug: game.slug } });
    };

    const handleCommunityClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (game.communityId) {
            navigate({ to: "/community/$communityId", params: { communityId: game.communityId } });
        }
    };

    // Extract clean genre tags
    const genreTags = React.useMemo(() => {
        const raw = [...(game.genres || []), ...(game.genre || [])];
        const unique = Array.from(new Set(raw.filter(Boolean)));
        return unique.slice(0, 3);
    }, [game.genres, game.genre]);

    // Format release year
    const releaseYear = React.useMemo(() => {
        if (!game.releaseDate) return null;
        const match = game.releaseDate.match(/\d{4}/);
        return match ? match[0] : null;
    }, [game.releaseDate]);

    const realSentiment = lang === "vi" ? (game.sentimentVi || game.sentiment) : (game.sentiment || game.sentimentVi);
    const hasMetaLine = Boolean(game.developer || releaseYear);
    const fallbackGradient = React.useMemo(() => getGameFallbackGradient(game.name || "game"), [game.name]);

    return (
        <div
            role="link"
            tabIndex={0}
            onClick={handleCardClick}
            onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    handleCardClick();
                }
            }}
            className="group relative w-full flex flex-col rounded-2xl bg-surface hover:bg-surface-inner border border-border/80 dark:border-border/60 hover:border-border-hover p-2.5 sm:p-3 cursor-pointer select-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
        >
            {/* 1. Artwork Window (16:9 Aspect Ratio) */}
            <div className="relative w-full aspect-[16/9] overflow-hidden rounded-xl bg-surface-inner">
                {artworkUrl && !imageError ? (
                    <img
                        src={artworkUrl}
                        alt={game.name}
                        width={460}
                        height={259}
                        loading="lazy"
                        decoding="async"
                        onError={() => setFailedArtworkUrl(artworkUrl)}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className={cn("w-full h-full flex flex-col items-center justify-center gap-1.5 px-4 text-center bg-gradient-to-br border border-border/40 dark:border-transparent", fallbackGradient)}>
                        <Gamepad2 className="w-6 h-6 text-slate-400 dark:text-white/35 shrink-0" aria-hidden="true" />
                        <span className="text-xs font-semibold text-slate-700 dark:text-white/80 line-clamp-2 leading-snug">
                            {game.name}
                        </span>
                    </div>
                )}

                {/* Subtle dark gradient fading artwork into body */}
                <div
                    className={cn(
                        "absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t to-transparent pointer-events-none",
                        artworkUrl && !imageError ? "from-black/60" : "from-slate-900/10 dark:from-black/60"
                    )}
                />

                {/* Rating Badge Overlay (Top Right) */}
                {game.ratingScore ? (
                    <div className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-amber-400 text-xs font-bold tabular-nums">
                        <Star className="w-3 h-3 fill-amber-400" aria-hidden="true" />
                        <span>{game.ratingScore}</span>
                    </div>
                ) : game.sentimentVi ? (
                    <div className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-emerald-400 text-[11px] font-semibold">
                        {lang === "vi" ? game.sentimentVi : (game.sentiment || game.sentimentVi)}
                    </div>
                ) : null}

                {/* Genre Tag Overlay (Bottom Left) */}
                {genreTags.length > 0 && (
                    <span className="absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-black/75 text-white/90 backdrop-blur-xs">
                        {genreTags[0]}
                    </span>
                )}
            </div>

            {/* 2. Content Body - Uniform compact hierarchy without fake placeholders */}
            <div className="pt-2.5 px-0.5 flex flex-col justify-between flex-1 gap-2">
                <div className="flex flex-col min-w-0 gap-0.5">
                    {/* Title first for crisp scannability */}
                    <h3
                        className="text-sm sm:text-[15px] font-bold text-text group-hover:text-primary transition-colors line-clamp-1 leading-snug"
                        title={game.name}
                    >
                        {game.name}
                    </h3>

                    {/* Real Developer & Year (only rendered when data exists) */}
                    {hasMetaLine && (
                        <div className="flex items-center gap-1.5 text-xs text-text-muted truncate">
                            {game.developer && <span className="truncate">{game.developer}</span>}
                            {game.developer && releaseYear && <span className="opacity-40" aria-hidden="true">·</span>}
                            {releaseYear && <span className="shrink-0 tabular-nums">{releaseYear}</span>}
                        </div>
                    )}

                    {/* Compact Tags (max 2) */}
                    {genreTags.length > 0 && (
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 pt-0.5">
                            {genreTags.slice(0, 2).map((tag, idx) => (
                                <span
                                    key={`${tag}-${idx}`}
                                    className="text-xs text-primary dark:text-sky-400 font-medium"
                                >
                                    #{tag.replace(/\s+/g, "")}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {/* 3. Footer Metadata & Action Layer */}
                <div className="pt-2 mt-auto flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0 text-xs text-text-muted">
                        {game.platforms && game.platforms.length > 0 ? (
                            <div className="flex items-center gap-1.5">
                                {game.platforms.slice(0, 3).map((p) => (
                                    <span key={p} className="text-[11px] text-text-faint font-medium">
                                        {p}
                                    </span>
                                ))}
                            </div>
                        ) : realSentiment ? (
                            <span className="truncate text-text-faint text-[11px] font-medium">
                                {realSentiment}
                            </span>
                        ) : null}
                    </div>

                    {/* Action Pills */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        {onAddToLibrary && (
                            <button
                                type="button"
                                disabled={isInLibrary || isAddingToLibrary}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    if (!isInLibrary) onAddToLibrary(game);
                                }}
                                title={isInLibrary ? t("game.myGames.inLibrary") : t("game.myGames.addToLibrary")}
                                className={cn(
                                    "inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                    isInLibrary
                                        ? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 cursor-default"
                                        : "bg-surface-inner hover:bg-primary/12 border border-border/80 dark:border-transparent text-text-muted hover:text-primary cursor-pointer"
                                )}
                            >
                                {isInLibrary ? (
                                    <Check className="w-3 h-3" weight="bold" aria-hidden="true" />
                                ) : (
                                    <Plus className="w-3 h-3" weight="bold" aria-hidden="true" />
                                )}
                                <span>{isInLibrary ? t("game.myGames.inLibraryShort") : t("game.myGames.addShort")}</span>
                            </button>
                        )}

                        {game.communityId && (
                            <button
                                type="button"
                                onClick={handleCommunityClick}
                                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-text hover:text-primary bg-surface-inner hover:bg-surface-hover border border-border/80 dark:border-transparent rounded-full cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                title={t("game.visitCommunity")}
                            >
                                <Users className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                                <span>{t("game.hubShort")}</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
