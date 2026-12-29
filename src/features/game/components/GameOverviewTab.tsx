import React, { useEffect, useMemo, useRef, useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { CaretLeft as faChevronLeft, CaretRight as faChevronRight, ArrowsOut as faExpand, Cpu as faMicrochip, Monitor as faDesktop, Memory as faMemory, HardDrive as faHdd, GameController as faGamepad, ImageBroken as faImageBroken } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { Lightbox } from "@/shared/components/ui/Lightbox";
import { sanitizeHtml } from "@/shared/utils/sanitizeHtml";
import { type GameData, type GameScreenshotItem, type GameTabType } from "../types";

interface GameOverviewTabProps {
    game: GameData;
    relatedPosts?: unknown[];
    relatedGames?: GameData[];
    onViewCommunity?: () => void;
    onNavigateToTab?: (tab: GameTabType) => void;
    hideGallery?: boolean;
    hideShortDescription?: boolean;
    afterAboutSlot?: React.ReactNode;
}

export const GameOverviewTab: React.FC<GameOverviewTabProps> = ({
    game,
    relatedGames = [],
    hideGallery = false,
    hideShortDescription = false,
    afterAboutSlot,
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
    const [showFullDesc, setShowFullDesc] = useState(false);
    const [isDescOverflowing, setIsDescOverflowing] = useState(false);
    const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
    const descRef = useRef<HTMLDivElement>(null);
    const thumbStripRef = useRef<HTMLDivElement>(null);
    const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const prevMediaIndexRef = useRef(0);

    const markUrlFailed = (url?: string) => {
        if (!url) return;
        setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
    };

    // Resolve structured screenshot items (thumbnail vs full)
    const screenshotItems: GameScreenshotItem[] = useMemo(
        () =>
            game.screenshotItems && game.screenshotItems.length > 0
                ? game.screenshotItems
                : (game.screenshots || []).map((s, idx) => ({ id: idx, thumbnail: s, full: s })),
        [game.screenshotItems, game.screenshots]
    );

    const hasMedia = screenshotItems.length > 0;
    const safeMediaIndex = hasMedia ? Math.min(Math.max(0, selectedMediaIndex), screenshotItems.length - 1) : 0;
    const activeMedia = screenshotItems[safeMediaIndex];
    const fullImagesList = useMemo(() => screenshotItems.map((item) => item.full), [screenshotItems]);

    const gameIdentityKey = `${game.appid ?? ""}:${game.slug}`;
    const [prevGameKey, setPrevGameKey] = useState(gameIdentityKey);
    if (gameIdentityKey !== prevGameKey) {
        setPrevGameKey(gameIdentityKey);
        setSelectedMediaIndex(0);
        setShowFullDesc(false);
        setLightboxIndex(null);
    }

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
        const targetLeft = activeThumb.offsetLeft - strip.clientWidth / 2 + activeThumb.clientWidth / 2;
        strip.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    }, [safeMediaIndex]);

    // Clean and sanitize HTML string for aboutTheGame
    const rawAboutText = game.aboutTheGame || game.shortDescription || game.description || "";
    const sanitizedAboutHtml = useMemo(() => sanitizeHtml(rawAboutText), [rawAboutText]);
    const shortDescText = game.shortDescription && game.shortDescription !== game.aboutTheGame
        ? game.shortDescription
        : null;

    useEffect(() => {
        const el = descRef.current;
        if (!el) {
            setIsDescOverflowing(false);
            return;
        }
        const checkOverflow = () => {
            setIsDescOverflowing(el.scrollHeight > 380);
        };
        checkOverflow();
        if (typeof ResizeObserver !== "undefined") {
            const observer = new ResizeObserver(checkOverflow);
            observer.observe(el);
            return () => observer.disconnect();
        }
    }, [sanitizedAboutHtml]);

    return (
        <div className="flex flex-col gap-10 text-text">
            {/* 1. GAME INTRODUCTION */}
            <section id="game-about-details" className="flex flex-col relative scroll-mt-20">
                <div className="flex items-center justify-between mb-4">
                    <h2 data-game-section-heading="true" className="text-xl font-bold tracking-tight text-text">
                        {hideShortDescription ? t("game.fullOverviewTitle") : t("game.aboutTitle")}
                    </h2>
                </div>

                <div className="relative text-[15px] sm:text-base text-text-muted leading-relaxed">
                    {!hideShortDescription && shortDescText && (
                        <p className="max-w-[68ch] text-[15px] sm:text-base text-text/95 font-normal leading-relaxed mb-5">
                            {shortDescText}
                        </p>
                    )}

                    <div
                        ref={descRef}
                        data-game-about-body="true"
                        className={`text-text-muted font-normal leading-relaxed break-words [&_p:not(:has(img))]:max-w-[68ch] [&_li]:max-w-[68ch] [&_img]:block [&_img]:w-full [&_img]:h-auto [&_img]:rounded-md [&_img]:mb-2.5 [&_h2]:font-sans [&_h2]:text-text [&_h2]:text-[15px] [&_h2]:font-semibold [&_h2]:tracking-normal [&_h2]:mt-6 [&_h2]:mb-2.5 [&_h3]:text-text [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-3 [&_ul]:space-y-1.5 [&_li]:my-1 [&_p]:my-3 [&_strong]:text-text [&_strong]:font-semibold [&_br]:leading-relaxed ${
                            !showFullDesc && isDescOverflowing ? "max-h-[360px] overflow-hidden" : ""
                        }`}
                        dangerouslySetInnerHTML={{
                            __html: sanitizedAboutHtml || t("game.noDescription"),
                        }}
                    />
                    {!showFullDesc && isDescOverflowing && (
                        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background via-background/85 to-transparent pointer-events-none" />
                    )}
                </div>

                {isDescOverflowing && (
                    <div className="pt-2">
                        <button
                            type="button"
                            onClick={() => setShowFullDesc(!showFullDesc)}
                            className="min-h-[36px] px-2.5 py-1.5 -ml-2.5 inline-flex items-center rounded-lg text-xs font-semibold text-primary hover:text-primary-hover hover:bg-surface-hover/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            {showFullDesc ? t("game.showLess") : t("game.readMore")}
                        </button>
                    </div>
                )}
            </section>

            {afterAboutSlot}

            {/* 2. SCREENSHOTS & GAMEPLAY GALLERY */}
            {!hideGallery && hasMedia && activeMedia && (
                <section className="flex flex-col gap-3">
                    <h2 data-game-section-heading="true" className="text-xl font-bold tracking-tight text-text">
                        {t("game.screenshotsGameplayTitle")}
                    </h2>

                    {/* Image Viewport */}
                    <div className="w-full aspect-video bg-surface/60 rounded-xl overflow-hidden relative group ring-1 ring-border/25">
                        <button
                            type="button"
                            aria-label={t("game.viewFullSize")}
                            onClick={() => setLightboxIndex(safeMediaIndex)}
                            className="block w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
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
                                    className="w-full h-full object-cover animate-fade-in"
                                />
                            ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-text-muted bg-surface/40">
                                    <FontAwesomeIcon icon={faImageBroken} className="text-2xl opacity-50" />
                                    <span className="text-xs">{t("game.screenshotAlt", { index: safeMediaIndex + 1 })}</span>
                                </div>
                            )}
                        </button>

                        {/* Subtle bottom gradient for hover controls */}
                        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 pointer-events-none" />

                        {/* Expand Button Overlay */}
                        <div className="absolute bottom-3 right-3 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity duration-200 bg-black/55 backdrop-blur-md text-white text-xs font-medium px-2.5 py-1.5 rounded-full border border-white/15 flex items-center gap-1.5 pointer-events-none">
                            <FontAwesomeIcon icon={faExpand} className="text-xs" />
                            <span>{t("game.viewFullSize")}</span>
                        </div>

                        {/* Previous & Next Navigation Controls */}
                        {screenshotItems.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    aria-label={t("game.previousImage")}
                                    onClick={handlePrevMedia}
                                    onKeyDown={(e) => e.stopPropagation()}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-[opacity,background-color,transform] duration-200 hover:bg-black/75 hover:scale-105 active:scale-95 cursor-pointer"
                                    title={t("game.previousImage")}
                                >
                                    <FontAwesomeIcon weight="bold" icon={faChevronLeft} className="text-sm" />
                                </button>
                                <button
                                    type="button"
                                    aria-label={t("game.nextImage")}
                                    onClick={handleNextMedia}
                                    onKeyDown={(e) => e.stopPropagation()}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-[opacity,background-color,transform] duration-200 hover:bg-black/75 hover:scale-105 active:scale-95 cursor-pointer"
                                    title={t("game.nextImage")}
                                >
                                    <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-sm" />
                                </button>
                            </>
                        )}
                    </div>

                    {/* Horizontal Thumbnail Strip
                        Outline geometry: selected = 2px outline + 2px offset = 4px outer extent;
                        unselected = 1px outline + 2px offset = 3px outer extent.
                        Container uses px-1.5/pt-1.5 (6px > 4px), pb-3 (12px clearance above 6px scrollbar),
                        gap-3 (12px > 4px + 3px = 7px), and scroll-px-1.5 so outlines never clip or overlap. */}
                    {screenshotItems.length > 1 && (
                        <div
                            ref={thumbStripRef}
                            className="flex gap-3 overflow-x-auto pt-1.5 pb-3 px-1.5 scroll-px-1.5 scrollbar-gallery snap-x"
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
                                        className={`relative w-24 sm:w-32 aspect-video shrink-0 rounded-lg overflow-hidden snap-start cursor-pointer transition-[opacity,outline-color] duration-200 bg-surface outline-offset-2 focus-visible:z-10 ${
                                            isActive
                                                ? "z-10 outline outline-2 outline-primary opacity-100"
                                                : "z-0 outline outline-1 outline-border/60 opacity-60 hover:opacity-100 hover:outline-text-muted/80 focus-visible:outline-2 focus-visible:outline-primary"
                                        }`}
                                    >
                                        {!failedUrls[item.thumbnail] ? (
                                            <img
                                                src={item.thumbnail}
                                                width={160}
                                                height={90}
                                                className="w-full h-full object-cover"
                                                alt={t("game.thumbnailAlt", { index: idx + 1 })}
                                                loading="lazy"
                                                decoding="async"
                                                onError={() => markUrlFailed(item.thumbnail)}
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-text-muted/50">
                                                <FontAwesomeIcon icon={faImageBroken} className="text-sm" />
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {/* 3. SYSTEM REQUIREMENTS (if available) */}
            {game.systemReqs && (game.systemReqs.minimum || game.systemReqs.recommended) && (
                <section id="game-stage-requirements" className="flex flex-col gap-3 pt-2 scroll-mt-20">
                    <div>
                        <h2 data-game-section-heading="true" className="text-xl font-bold tracking-tight text-text">
                            {t("game.systemReqsTitle")}
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {game.systemReqs.minimum && (
                            <div className="p-4 rounded-md bg-surface/35 border border-border/20 flex flex-col gap-3">
                                <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                    <span>{t("game.minimumReqsTitle")}</span>
                                </span>
                                <div className="flex flex-col divide-y divide-border/15 text-xs">
                                    {game.systemReqs.minimum.os && (
                                        <div className="py-2 flex items-start justify-between gap-3 first:pt-0">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faDesktop} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.os")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.minimum.os}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.minimum.cpu && (
                                        <div className="py-2 flex items-start justify-between gap-3">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faMicrochip} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.cpu")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.minimum.cpu}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.minimum.ram && (
                                        <div className="py-2 flex items-start justify-between gap-3">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faMemory} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.ram")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.minimum.ram}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.minimum.gpu && (
                                        <div className="py-2 flex items-start justify-between gap-3">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faDesktop} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.gpu")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.minimum.gpu}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.minimum.storage && (
                                        <div className="py-2 flex items-start justify-between gap-3 last:pb-0">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faHdd} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.storage")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.minimum.storage}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {game.systemReqs.recommended && (
                            <div className="p-4 rounded-md bg-surface/35 border border-border/20 flex flex-col gap-3">
                                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    <span>{t("game.recommendedReqsTitle")}</span>
                                </span>
                                <div className="flex flex-col divide-y divide-border/15 text-xs">
                                    {game.systemReqs.recommended.os && (
                                        <div className="py-2 flex items-start justify-between gap-3 first:pt-0">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faDesktop} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.os")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.recommended.os}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.recommended.cpu && (
                                        <div className="py-2 flex items-start justify-between gap-3">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faMicrochip} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.cpu")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.recommended.cpu}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.recommended.ram && (
                                        <div className="py-2 flex items-start justify-between gap-3">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faMemory} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.ram")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.recommended.ram}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.recommended.gpu && (
                                        <div className="py-2 flex items-start justify-between gap-3">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faDesktop} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.gpu")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.recommended.gpu}</span>
                                        </div>
                                    )}
                                    {game.systemReqs.recommended.storage && (
                                        <div className="py-2 flex items-start justify-between gap-3 last:pb-0">
                                            <span className="text-text-muted flex items-center gap-1.5 shrink-0">
                                                <FontAwesomeIcon icon={faHdd} className="text-[10px] text-text-muted/60" />
                                                <span>{t("game.storage")}</span>
                                            </span>
                                            <span className="text-text font-medium text-right">{game.systemReqs.recommended.storage}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* 4. RELATED GAMES (only when available) */}
            {relatedGames && relatedGames.length > 0 && (
                <section id="game-stage-related" className="flex flex-col gap-3 pt-2 scroll-mt-20">
                    <div>
                        <h2 data-game-section-heading="true" className="text-xl font-bold tracking-tight text-text">
                            {t("game.relatedGamesTitle")}
                        </h2>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {relatedGames.map((rg, idx) => {
                            const targetSlug = rg.slug || (rg.appid ? String(rg.appid) : "");
                            const thumbUrl = rg.capsuleImage || rg.headerImage || rg.background;
                            return (
                                <button
                                    key={`${rg.appid || rg.slug || "related"}-${idx}`}
                                    type="button"
                                    disabled={!targetSlug}
                                    onClick={() => {
                                        if (targetSlug) {
                                            navigate({ to: "/game/$gameSlug", params: { gameSlug: targetSlug } });
                                        }
                                    }}
                                    className="group cursor-pointer disabled:cursor-default flex flex-col gap-2 text-left transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                                >
                                    <div className="w-full aspect-[460/215] rounded overflow-hidden bg-surface relative ring-1 ring-border/20">
                                        {thumbUrl && !failedUrls[thumbUrl] ? (
                                            <img
                                                src={thumbUrl}
                                                alt={rg.name}
                                                width={460}
                                                height={215}
                                                onError={() => markUrlFailed(thumbUrl)}
                                                className="w-full h-full object-cover"
                                                loading="lazy"
                                                decoding="async"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-text-muted/40">
                                                <FontAwesomeIcon icon={faGamepad} className="text-xl" />
                                            </div>
                                        )}
                                        {rg.isFree && (
                                            <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-black/80 text-emerald-400 rounded">
                                                {t("game.freeBadge")}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex flex-col gap-0.5 px-0.5">
                                        <h3 className="text-sm font-semibold text-text group-hover:text-primary transition-colors line-clamp-1">
                                            {rg.name}
                                        </h3>
                                        {rg.genres && rg.genres.length > 0 && (
                                            <span className="text-[11px] text-text-muted line-clamp-1">
                                                {rg.genres.slice(0, 2).join(" · ")}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Lightbox for Full-Size Screenshot Viewing */}
            {!hideGallery && lightboxIndex !== null && fullImagesList.length > 0 && (
                <Lightbox
                    images={fullImagesList}
                    initialIndex={lightboxIndex}
                    onClose={() => setLightboxIndex(null)}
                />
            )}
        </div>
    );
};
