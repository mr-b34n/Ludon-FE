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
}

export const GameOverviewTab: React.FC<GameOverviewTabProps> = ({
    game,
    relatedGames = [],
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
    const [showFullDesc, setShowFullDesc] = useState(false);
    const [isDescOverflowing, setIsDescOverflowing] = useState(false);
    const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
    const descRef = useRef<HTMLDivElement>(null);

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
            setIsDescOverflowing(el.scrollHeight > 310);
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
            {/* 1. GAME INTRODUCTION (Redesigned with quote mark in top-right corner) */}
            <section className="flex flex-col relative">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold tracking-tight text-text">
                        {t("game.aboutTitle")}
                    </h2>
                    <span className="text-3xl sm:text-4xl font-serif text-text-muted/30 select-none leading-none pointer-events-none">
                        “
                    </span>
                </div>

                <div className="relative text-[15px] sm:text-base text-text-muted leading-relaxed">
                    {shortDescText && (
                        <p className="text-sm sm:text-base text-text/90 font-normal leading-relaxed mb-4 italic">
                            {shortDescText}
                        </p>
                    )}

                    <div
                        ref={descRef}
                        className={`prose prose-invert max-w-none text-text-muted font-normal leading-relaxed break-words [&_img]:max-w-full [&_img]:h-auto [&_h2]:text-text [&_h2]:text-base [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-2.5 [&_h3]:text-text [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-3 [&_ul]:space-y-1.5 [&_li]:my-1 [&_p]:my-3 [&_strong]:text-text [&_strong]:font-semibold [&_br]:leading-relaxed ${
                            !showFullDesc && isDescOverflowing ? "max-h-[300px] overflow-hidden" : ""
                        }`}
                        dangerouslySetInnerHTML={{
                            __html: sanitizedAboutHtml || t("game.noDescription"),
                        }}
                    />
                    {!showFullDesc && isDescOverflowing && (
                        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent pointer-events-none" />
                    )}
                </div>

                {isDescOverflowing && (
                    <div className="pt-2">
                        <button
                            type="button"
                            onClick={() => setShowFullDesc(!showFullDesc)}
                            className="text-xs font-semibold text-primary hover:text-primary-hover transition-colors cursor-pointer"
                        >
                            {showFullDesc ? t("game.showLess") : t("game.readMore")}
                        </button>
                    </div>
                )}
            </section>

            {/* 2. SCREENSHOTS & GAMEPLAY GALLERY (Restrained radius & effect, outline on focus) */}
            {hasMedia && activeMedia && (
                <section className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold tracking-tight text-text">
                            {t("game.screenshotsGameplayTitle")}
                        </h2>
                        <span className="text-xs font-mono text-text-muted font-medium bg-surface/60 px-2 py-0.5 rounded border border-border/20">
                            {safeMediaIndex + 1} / {screenshotItems.length}
                        </span>
                    </div>

                    {/* Image Viewport (Restrained radius, keyboard-accessible) */}
                    <div
                        role="button"
                        tabIndex={0}
                        aria-label={t("game.viewFullSize")}
                        className="w-full aspect-video bg-black rounded overflow-hidden cursor-pointer relative group border border-border/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        onClick={() => setLightboxIndex(safeMediaIndex)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setLightboxIndex(safeMediaIndex);
                            }
                        }}
                    >
                        {!failedUrls[activeMedia.full] ? (
                            <img
                                src={activeMedia.full}
                                alt={t("game.screenshotAlt", { index: safeMediaIndex + 1 })}
                                onError={() => markUrlFailed(activeMedia.full)}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-text-muted bg-surface/40">
                                <FontAwesomeIcon icon={faImageBroken} className="text-2xl opacity-50" />
                                <span className="text-xs">{t("game.screenshotAlt", { index: safeMediaIndex + 1 })}</span>
                            </div>
                        )}

                        {/* Top-Left Image Counter Overlay */}
                        <div className="absolute top-3 left-3 bg-black/60 text-white text-[11px] px-2 py-0.5 rounded font-mono pointer-events-none">
                            {safeMediaIndex + 1} / {screenshotItems.length}
                        </div>

                        {/* Expand Button Overlay */}
                        <div className="absolute bottom-3 right-3 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition-opacity bg-black/75 hover:bg-black text-white text-xs px-2.5 py-1 rounded flex items-center gap-1.5 pointer-events-none">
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
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded bg-black/65 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-black/90 cursor-pointer"
                                    title={t("game.previousImage")}
                                >
                                    <FontAwesomeIcon weight="bold" icon={faChevronLeft} className="text-xs" />
                                </button>
                                <button
                                    type="button"
                                    aria-label={t("game.nextImage")}
                                    onClick={handleNextMedia}
                                    onKeyDown={(e) => e.stopPropagation()}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded bg-black/65 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-black/90 cursor-pointer"
                                    title={t("game.nextImage")}
                                >
                                    <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-xs" />
                                </button>
                            </>
                        )}
                    </div>

                    {/* Horizontal Thumbnail Strip (Outline when selected/focused, restrained radius) */}
                    <div className="flex gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin snap-x">
                        {screenshotItems.map((item, idx) => (
                            <button
                                key={`${item.id ?? "thumb"}-${idx}`}
                                type="button"
                                onClick={() => setSelectedMediaIndex(idx)}
                                className={`relative w-28 sm:w-36 aspect-video shrink-0 rounded overflow-hidden snap-start cursor-pointer transition-all bg-surface ${
                                    safeMediaIndex === idx
                                        ? "outline outline-2 outline-primary outline-offset-1 opacity-100"
                                        : "opacity-60 hover:opacity-100"
                                }`}
                            >
                                {!failedUrls[item.thumbnail] ? (
                                    <img
                                        src={item.thumbnail}
                                        className="w-full h-full object-cover"
                                        alt={t("game.thumbnailAlt", { index: idx + 1 })}
                                        loading="lazy"
                                        onError={() => markUrlFailed(item.thumbnail)}
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-text-muted/50">
                                        <FontAwesomeIcon icon={faImageBroken} className="text-sm" />
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </section>
            )}

            {/* 3. SYSTEM REQUIREMENTS (if available) */}
            {game.systemReqs && (game.systemReqs.minimum || game.systemReqs.recommended) && (
                <section className="flex flex-col gap-3 pt-2">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-text">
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
                <section className="flex flex-col gap-3 pt-2">
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-text">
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
                                                onError={() => markUrlFailed(thumbUrl)}
                                                className="w-full h-full object-cover"
                                                loading="lazy"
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
                                        <h4 className="text-sm font-semibold text-text group-hover:text-primary transition-colors line-clamp-1">
                                            {rg.name}
                                        </h4>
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
            {lightboxIndex !== null && fullImagesList.length > 0 && (
                <Lightbox
                    images={fullImagesList}
                    initialIndex={lightboxIndex}
                    onClose={() => setLightboxIndex(null)}
                />
            )}
        </div>
    );
};
