import React, { memo, useMemo, useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    ArrowSquareOut as faExternalLink,
    EyeSlash as faEyeSlash,
    Globe as faGlobe,
    Play as faPlay,
    VideoCamera as faVideo,
} from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { parsePostLink } from "../../helpers/parsePostLink";

export interface PostLinkEmbedProps {
    url: string;
    compact?: boolean;
    isSpoiler?: boolean;
    isNsfw?: boolean;
    isRevealed?: boolean;
    onRevealWarning?: (e: React.MouseEvent) => void;
}

export const PostLinkEmbed = memo(({
    url,
    compact = false,
    isSpoiler = false,
    isNsfw = false,
    isRevealed = true,
    onRevealWarning,
}: PostLinkEmbedProps) => {
    const { t } = useTranslation();
    const [prevUrl, setPrevUrl] = useState(url);
    const [isPlaying, setIsPlaying] = useState(false);
    const [thumbFailed, setThumbFailed] = useState(false);

    if (url !== prevUrl) {
        setPrevUrl(url);
        setIsPlaying(false);
        setThumbFailed(false);
    }

    const parsed = useMemo(() => parsePostLink(url), [url]);
    if (!parsed) return null;

    const hasWarning = (isSpoiler || isNsfw) && !isRevealed;

    const renderExternalCard = () => (
        <a
            href={parsed.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-surface-hover/50 hover:bg-surface-hover border border-border/70 transition-colors group/link"
        >
            <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <FontAwesomeIcon icon={faGlobe} className="text-base" />
                </div>
                <div className="min-w-0">
                    <p className="text-xs font-semibold text-text truncate">{parsed.hostname}</p>
                    <p className="text-[11px] text-text-muted truncate">{parsed.url}</p>
                </div>
            </div>
            <FontAwesomeIcon
                icon={faExternalLink}
                className="text-sm text-text-faint group-hover/link:text-primary shrink-0 transition-colors"
            />
        </a>
    );

    const renderPlayerCard = () => {
        if (parsed.kind === "external") return renderExternalCard();

        const isYouTube = parsed.kind === "youtube";
        const platformLabel = isYouTube ? "YouTube" : "Twitch";
        const hostname = typeof window !== "undefined" ? window.location.hostname || "localhost" : "localhost";
        const origin = typeof window !== "undefined" ? window.location.origin : "";

        let embedSrc = "";
        if (parsed.kind === "youtube") {
            const params = new URLSearchParams({ autoplay: "1" });
            if (origin) params.set("origin", origin);
            embedSrc = `https://www.youtube-nocookie.com/embed/${parsed.videoId}?${params.toString()}`;
        } else if (parsed.kind === "twitch-clip") {
            embedSrc = `https://clips.twitch.tv/embed?clip=${encodeURIComponent(parsed.slug)}&parent=${encodeURIComponent(hostname)}&autoplay=true`;
        } else if (parsed.kind === "twitch-video") {
            embedSrc = `https://player.twitch.tv/?video=${encodeURIComponent(parsed.videoId)}&parent=${encodeURIComponent(hostname)}&autoplay=true`;
        }

        return (
            <div
                className="rounded-xl overflow-hidden border border-border/70 bg-surface-inner"
                onClick={(e) => e.stopPropagation()}
            >
                <div className={`relative w-full ${compact ? "aspect-video max-h-[240px]" : "aspect-video"} bg-black/90`}>
                    {isPlaying ? (
                        <iframe
                            src={embedSrc}
                            title={`${platformLabel} embed`}
                            className="w-full h-full border-0"
                            referrerPolicy="strict-origin-when-cross-origin"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                        />
                    ) : (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsPlaying(true);
                            }}
                            className="relative w-full h-full flex items-center justify-center cursor-pointer group/play focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            aria-label={t("post.link.playEmbed", {
                                platform: platformLabel,
                                defaultValue: `Play ${platformLabel} video`,
                            })}
                        >
                            {isYouTube && !thumbFailed ? (
                                <img
                                    src={parsed.thumbnailUrl}
                                    alt={platformLabel}
                                    width={640}
                                    height={360}
                                    loading="lazy"
                                    decoding="async"
                                    onError={() => setThumbFailed(true)}
                                    className="w-full h-full object-cover opacity-90 group-hover/play:opacity-100 transition-opacity"
                                />
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-surface-inner to-black/80 text-text-muted">
                                    <FontAwesomeIcon icon={faVideo} className="text-3xl opacity-60" />
                                    <span className="text-xs font-medium">{platformLabel}</span>
                                </div>
                            )}

                            <div className="absolute inset-0 bg-black/25 group-hover/play:bg-black/35 transition-colors flex items-center justify-center">
                                <span className="w-12 h-12 rounded-full bg-black/80 border border-white/25 text-white flex items-center justify-center shadow-lg group-hover/play:scale-105 transition-transform">
                                    <FontAwesomeIcon icon={faPlay} className="text-lg ml-0.5" />
                                </span>
                            </div>

                            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold tracking-wide">
                                {platformLabel}
                            </span>
                        </button>
                    )}
                </div>

                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-surface-hover/30 border-t border-border/50 text-xs">
                    <span className="text-text-muted truncate">{parsed.hostname}</span>
                    <a
                        href={parsed.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-primary hover:underline font-medium shrink-0"
                    >
                        <span>
                            {t("post.link.openExternal", {
                                platform: platformLabel,
                                defaultValue: `Open on ${platformLabel}`,
                            })}
                        </span>
                        <FontAwesomeIcon icon={faExternalLink} className="text-xs" />
                    </a>
                </div>
            </div>
        );
    };

    return (
        <div className="mb-3 relative">
            {hasWarning && onRevealWarning && (
                <button
                    type="button"
                    onClick={onRevealWarning}
                    aria-label={isNsfw ? t("post.clickToViewNsfw") : t("post.clickToViewSpoiler")}
                    className="absolute inset-0 w-full h-full z-10 flex items-center justify-center bg-black/60 backdrop-blur-lg rounded-xl cursor-pointer hover:bg-black/70 transition-colors p-4 text-center"
                >
                    <div
                        className={`px-3.5 py-2 bg-black/90 rounded-lg text-white text-xs font-bold flex items-center gap-2 shadow-xl border ${
                            isNsfw ? "border-rose-500/50" : "border-amber-500/50"
                        }`}
                    >
                        <FontAwesomeIcon
                            icon={faEyeSlash}
                            className={isNsfw ? "text-rose-400" : "text-amber-400"}
                        />
                        <span>{isNsfw ? t("post.clickToViewNsfw") : t("post.clickToViewSpoiler")}</span>
                    </div>
                </button>
            )}
            <div className={hasWarning ? "blur-xl select-none pointer-events-none" : ""}>
                {renderPlayerCard()}
            </div>
        </div>
    );
});
