import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameController } from "@phosphor-icons/react";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { isSafeHttpUrl, type PassportHighlight } from "./passportProviders";

export interface RecentlyPlayedStripProps {
    highlights: PassportHighlight[];
    t: TranslateFn;
}

function GameThumb({ src, alt }: { src?: string | null; alt: string }) {
    const [failed, setFailed] = useState(false);

    if (!isSafeHttpUrl(src) || failed) {
        return (
            <div className="w-16 aspect-[460/215] rounded-md bg-surface-inner flex items-center justify-center shrink-0 text-text-faint">
                <GameController className="size-4" />
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-16 aspect-[460/215] rounded-md object-cover shrink-0 bg-surface-inner"
        />
    );
}

/**
 * Compact horizontal highlight strip for active games and future third-party rank cards.
 */
export function RecentlyPlayedStrip({ highlights, t }: RecentlyPlayedStripProps) {
    if (highlights.length === 0) return null;

    return (
        <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-text-muted">
                {t("profile.passport.recentlyPlayedTitle", { defaultValue: "Recently Played" })}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {highlights.map((item) => (
                    <Link
                        key={item.id}
                        to="/game/$gameSlug"
                        params={{ gameSlug: item.gameSlug }}
                        className="group flex items-center gap-3 p-2 rounded-lg border border-border-subtle/70 bg-surface-inner/35 hover:bg-surface-hover/70 transition-colors min-w-0"
                    >
                        <GameThumb
                            key={item.artworkUrl ?? "none"}
                            src={item.artworkUrl}
                            alt={item.gameName}
                        />

                        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                            <span className="text-[13px] font-semibold text-text group-hover:text-primary transition-colors truncate">
                                {item.gameName}
                            </span>
                            <span className="text-xs text-text-muted tabular-nums truncate">
                                {item.headline}
                            </span>
                            {item.subline && (
                                <span className="text-[11px] text-text-faint truncate">
                                    {item.subline}
                                </span>
                            )}
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
