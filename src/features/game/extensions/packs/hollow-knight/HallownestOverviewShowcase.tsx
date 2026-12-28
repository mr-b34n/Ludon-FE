import { useEffect, useMemo, useRef, useState } from "react";
import {
    ArrowsOut as faExpand,
    CaretLeft as faChevronLeft,
    CaretRight as faChevronRight,
    ImageBroken as faImageBroken,
} from "@phosphor-icons/react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Lightbox } from "@/shared/components/ui/Lightbox";
import { useTranslation } from "@/shared/hooks/useTranslate";
import type { GameScreenshotItem } from "../../../types";
import type { GameExtensionSlotProps } from "../../types";

export const HallownestOverviewShowcase = ({ game }: GameExtensionSlotProps) => {
    const { t } = useTranslation();
    const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
    const thumbStripRef = useRef<HTMLDivElement>(null);
    const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const prevMediaIndexRef = useRef(0);

    const gameIdentityKey = `${game.appid ?? ""}:${game.slug}`;
    const [prevGameKey, setPrevGameKey] = useState(gameIdentityKey);
    if (gameIdentityKey !== prevGameKey) {
        setPrevGameKey(gameIdentityKey);
        setSelectedMediaIndex(0);
        setLightboxIndex(null);
    }

    const screenshotItems: GameScreenshotItem[] = useMemo(
        () =>
            game.screenshotItems && game.screenshotItems.length > 0
                ? game.screenshotItems
                : (game.screenshots || []).map((s, idx) => ({ id: idx, thumbnail: s, full: s })),
        [game.screenshotItems, game.screenshots]
    );

    const hasMedia = screenshotItems.length > 0;
    const safeMediaIndex = hasMedia
        ? Math.min(Math.max(0, selectedMediaIndex), screenshotItems.length - 1)
        : 0;
    const activeMedia = screenshotItems[safeMediaIndex];
    const fullImagesList = useMemo(
        () => screenshotItems.map((item) => item.full),
        [screenshotItems]
    );

    const markUrlFailed = (url?: string) => {
        if (!url) return;
        setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
    };

    const handlePrevMedia = (e: React.MouseEvent) => {
        e.stopPropagation();
        setSelectedMediaIndex((prev) => {
            const clamped = Math.min(Math.max(0, prev), screenshotItems.length - 1);
            return clamped === 0 ? screenshotItems.length - 1 : clamped - 1;
        });
    };

    const handleNextMedia = (e: React.MouseEvent) => {
        e.stopPropagation();
        setSelectedMediaIndex((prev) => {
            const clamped = Math.min(Math.max(0, prev), screenshotItems.length - 1);
            return clamped === screenshotItems.length - 1 ? 0 : clamped + 1;
        });
    };

    useEffect(() => {
        if (prevMediaIndexRef.current === safeMediaIndex) return;
        prevMediaIndexRef.current = safeMediaIndex;
        const strip = thumbStripRef.current;
        const activeThumb = thumbRefs.current[safeMediaIndex];
        if (!strip || !activeThumb) return;

        // Scroll only the thumbnail strip container so the page never jumps.
        const targetLeft =
            activeThumb.offsetLeft - strip.clientWidth / 2 + activeThumb.clientWidth / 2;
        strip.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    }, [safeMediaIndex]);

    if (!hasMedia || !activeMedia) {
        return null;
    }

    const hasMultiple = screenshotItems.length > 1;

    return (
        <section
            id="game-stage-gallery"
            data-hk-stage="gallery"
            data-game-slot="hollow-knight-overview-showcase"
            data-hk-showcase="true"
            data-hk-showcase-inline="true"
            className="flex flex-col gap-4 scroll-mt-20 pt-2"
        >
            {/* 1. Editorial Header */}
            <div className="pb-2.5 border-b border-border/40 flex items-end justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
                    <h2
                        data-game-section-heading="true"
                        className="hk-font-display text-lg sm:text-xl font-semibold tracking-[0.04em] text-text truncate"
                    >
                        {t("game.screenshotsGameplayTitle")}
                    </h2>
                    <span
                        className="hidden sm:inline text-[10.5px] uppercase tracking-[0.2em] select-none"
                        style={{ color: "var(--hk-gold)" }}
                    >
                        Memory Fragments
                    </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    {hasMultiple && (
                        <>
                            <button
                                type="button"
                                aria-label={t("game.previousImage")}
                                title={t("game.previousImage")}
                                onClick={handlePrevMedia}
                                className="w-7 h-7 rounded-sm text-text-muted hover:text-primary hover:bg-surface/60 inline-flex items-center justify-center transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                            >
                                <FontAwesomeIcon weight="bold" icon={faChevronLeft} className="text-xs" />
                            </button>
                            <button
                                type="button"
                                aria-label={t("game.nextImage")}
                                title={t("game.nextImage")}
                                onClick={handleNextMedia}
                                className="w-7 h-7 rounded-sm text-text-muted hover:text-primary hover:bg-surface/60 inline-flex items-center justify-center transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                            >
                                <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-xs" />
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        aria-label={t("game.viewFullSize")}
                        title={t("game.viewFullSize")}
                        onClick={() => setLightboxIndex(safeMediaIndex)}
                        className="w-7 h-7 rounded-sm text-text-muted hover:text-primary hover:bg-surface/60 inline-flex items-center justify-center transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                    >
                        <FontAwesomeIcon icon={faExpand} className="text-xs" />
                    </button>
                </div>
            </div>

            {/* 2. Artwork Frame & Minimal Thumbnail Strip */}
            <div data-hk-gallery="true" className="flex flex-col gap-3">
                <div
                    role="button"
                    tabIndex={0}
                    aria-label={t("game.viewFullSize")}
                    onClick={() => setLightboxIndex(safeMediaIndex)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setLightboxIndex(safeMediaIndex);
                        }
                    }}
                    className="w-full aspect-video rounded-md overflow-hidden bg-surface-inner/60 border border-border/35 relative group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    {!failedUrls[activeMedia.full] ? (
                        <img
                            key={activeMedia.full}
                            src={activeMedia.full}
                            alt={t("game.screenshotAlt", { index: safeMediaIndex + 1 })}
                            width={1280}
                            height={720}
                            decoding="async"
                            onError={() => markUrlFailed(activeMedia.full)}
                            className="w-full h-full object-cover animate-fade-in transition-transform duration-500 ease-out group-hover:scale-[1.01]"
                        />
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-text-muted bg-surface/40">
                            <FontAwesomeIcon icon={faImageBroken} className="text-2xl opacity-50" />
                            <span className="text-xs">
                                {t("game.screenshotAlt", { index: safeMediaIndex + 1 })}
                            </span>
                        </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 pointer-events-none" />

                    <div className="absolute bottom-3 right-3 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity duration-200 bg-black/55 backdrop-blur-sm text-white text-xs font-medium px-2.5 py-1.5 rounded-sm flex items-center gap-1.5 pointer-events-none">
                        <FontAwesomeIcon icon={faExpand} className="text-xs" />
                        <span>{t("game.viewFullSize")}</span>
                    </div>

                    {hasMultiple && (
                        <>
                            <button
                                type="button"
                                aria-label={t("game.previousImage")}
                                title={t("game.previousImage")}
                                onClick={handlePrevMedia}
                                onKeyDown={(e) => e.stopPropagation()}
                                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-200 hover:bg-black/70 active:scale-95 cursor-pointer"
                            >
                                <FontAwesomeIcon weight="bold" icon={faChevronLeft} className="text-sm" />
                            </button>
                            <button
                                type="button"
                                aria-label={t("game.nextImage")}
                                title={t("game.nextImage")}
                                onClick={handleNextMedia}
                                onKeyDown={(e) => e.stopPropagation()}
                                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-200 hover:bg-black/70 active:scale-95 cursor-pointer"
                            >
                                <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-sm" />
                            </button>
                        </>
                    )}
                </div>

                {/* Minimal Thumbnail Strip */}
                {hasMultiple && (
                    <div
                        ref={thumbStripRef}
                        className="flex gap-2.5 overflow-x-auto pt-1 pb-2 px-0.5 scroll-px-1 scrollbar-gallery snap-x"
                    >
                        {screenshotItems.map((item, idx) => {
                            const isActive = safeMediaIndex === idx;
                            return (
                                <button
                                    key={`${item.id ?? "thumb"}-${idx}`}
                                    ref={(el) => {
                                        thumbRefs.current[idx] = el;
                                    }}
                                    type="button"
                                    aria-current={isActive ? "true" : undefined}
                                    onClick={() => setSelectedMediaIndex(idx)}
                                    className={`relative w-20 sm:w-24 aspect-video shrink-0 rounded-sm overflow-hidden snap-start cursor-pointer transition-[opacity,border-color] duration-200 bg-surface-inner border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                                        isActive
                                            ? "opacity-100 border-primary/80"
                                            : "opacity-55 border-border/35 hover:opacity-95 hover:border-border-strong"
                                    }`}
                                >
                                    {!failedUrls[item.thumbnail] ? (
                                        <img
                                            src={item.thumbnail}
                                            alt={t("game.thumbnailAlt", { index: idx + 1 })}
                                            width={160}
                                            height={90}
                                            loading="lazy"
                                            decoding="async"
                                            onError={() => markUrlFailed(item.thumbnail)}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-text-muted/50">
                                            <FontAwesomeIcon icon={faImageBroken} className="text-sm" />
                                        </div>
                                    )}
                                    {isActive && (
                                        <span
                                            aria-hidden="true"
                                            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-primary"
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* 3. Shared Full-Size Lightbox */}
            {lightboxIndex !== null && fullImagesList.length > 0 && (
                <Lightbox
                    images={fullImagesList}
                    initialIndex={lightboxIndex}
                    onClose={() => setLightboxIndex(null)}
                />
            )}
        </section>
    );
};
