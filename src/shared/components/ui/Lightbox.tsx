import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { X as faXmark, CaretLeft as faChevronLeft, CaretRight as faChevronRight, MagnifyingGlassPlus as faMagnifyingGlassPlus, MagnifyingGlassMinus as faMagnifyingGlassMinus, ArrowClockwise as faRotateRight, ImageBroken as faImageBroken } from "@phosphor-icons/react";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";
import { useHotkeys } from "@/shared/hooks/useHotkeys";
import { useTranslation } from "@/shared/hooks/useTranslate";

interface LightboxProps {
    images: string[];
    initialIndex: number;
    onClose: () => void;
}

export const Lightbox = ({ images, initialIndex, onClose }: LightboxProps) => {
    const { t } = useTranslation();
    const safeInitialIndex = images.length > 0 ? Math.min(Math.max(0, initialIndex), images.length - 1) : 0;
    const [currentIndex, setCurrentIndex] = useState(safeInitialIndex);
    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

    const safeIndex = images.length > 0 ? Math.min(Math.max(0, currentIndex), images.length - 1) : 0;
    const activeSrc = images[safeIndex];

    useRegisterOverlay({
        id: "lightbox-modal",
        isOpen: true,
        onClose,
        priority: 150,
    });

    const resetZoom = () => {
        setScale(1);
        setPosition({ x: 0, y: 0 });
    };

    const showNext = () => {
        setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
        resetZoom();
    };

    const showPrev = () => {
        setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
        resetZoom();
    };

    useHotkeys(["ArrowRight"], () => showNext(), { ignoreInput: false, enabled: images.length > 1 });
    useHotkeys(["ArrowLeft"], () => showPrev(), { ignoreInput: false, enabled: images.length > 1 });

    useEffect(() => {
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = "";
        };
    }, []);

    const clampPosition = (x: number, y: number, targetScale: number) => {
        if (targetScale <= 1 || typeof window === "undefined") return { x: 0, y: 0 };
        const maxX = Math.max(120, (window.innerWidth * (targetScale - 1)) / 2 + 120);
        const maxY = Math.max(120, (window.innerHeight * (targetScale - 1)) / 2 + 120);
        return {
            x: Math.max(-maxX, Math.min(maxX, x)),
            y: Math.max(-maxY, Math.min(maxY, y)),
        };
    };

    const handleZoomIn = () => setScale((prev) => Math.min(prev + 0.5, 4));
    const handleZoomOut = () => {
        setScale((prev) => {
            const next = Math.max(prev - 0.5, 1);
            setPosition((pos) => clampPosition(pos.x, pos.y, next));
            return next;
        });
    };

    const handleWheel = (e: React.WheelEvent) => {
        if (e.deltaY < 0) handleZoomIn();
        else handleZoomOut();
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        if (scale > 1) {
            setIsDragging(true);
            setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (isDragging && scale > 1) {
            setPosition(clampPosition(e.clientX - dragStart.x, e.clientY - dragStart.y, scale));
        }
    };

    const handleMouseUp = () => setIsDragging(false);

    return createPortal(
        <div 
            className="fixed inset-0 z-[160] flex items-center justify-center animate-fade-in select-none"
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onWheel={handleWheel}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
            <div 
                className="absolute inset-0 bg-black/90 backdrop-blur-sm cursor-zoom-out"
                onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                }}
            />

            <button
                type="button"
                onClick={onClose}
                aria-label={t("common.close")}
                className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors z-[161] cursor-pointer"
            >
                <FontAwesomeIcon icon={faXmark} className="text-xl" />
            </button>

            <div className="absolute top-4 left-4 flex flex-row gap-2 z-[161]">
                <button
                    type="button"
                    disabled={scale >= 4}
                    onClick={(e) => { e.stopPropagation(); handleZoomIn(); }}
                    aria-label={t("common.zoomIn")}
                    className="w-10 h-10 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                    <FontAwesomeIcon icon={faMagnifyingGlassPlus} className="text-sm" />
                </button>
                <button
                    type="button"
                    disabled={scale <= 1}
                    onClick={(e) => { e.stopPropagation(); handleZoomOut(); }}
                    aria-label={t("common.zoomOut")}
                    className="w-10 h-10 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                    <FontAwesomeIcon icon={faMagnifyingGlassMinus} className="text-sm" />
                </button>
                <button
                    type="button"
                    disabled={scale === 1 && position.x === 0 && position.y === 0}
                    onClick={(e) => { e.stopPropagation(); resetZoom(); }}
                    aria-label={t("common.resetZoom")}
                    className="w-10 h-10 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                    <FontAwesomeIcon icon={faRotateRight} className="text-sm" />
                </button>
            </div>

            {images.length > 1 && (
                <>
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); showPrev(); }}
                        aria-label={t("common.prev")}
                        className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors z-[161] cursor-pointer"
                    >
                        <FontAwesomeIcon weight="bold" icon={faChevronLeft} className="text-xl pr-1" />
                    </button>
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); showNext(); }}
                        aria-label={t("common.next")}
                        className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 flex items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors z-[161] cursor-pointer"
                    >
                        <FontAwesomeIcon weight="bold" icon={faChevronRight} className="text-xl pl-1" />
                    </button>
                </>
            )}

            <div className="relative w-full h-full max-w-6xl max-h-screen p-4 md:p-8 flex items-center justify-center pointer-events-none z-[161] overflow-hidden">
                {activeSrc && !failedUrls[activeSrc] ? (
                    <img
                        src={activeSrc}
                        alt={t("common.imageIndexAlt", { index: safeIndex + 1 })}
                        onError={() => setFailedUrls((prev) => ({ ...prev, [activeSrc]: true }))}
                        style={{
                            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                            transition: isDragging ? 'none' : 'transform 0.2s ease-out'
                        }}
                        className={`max-w-full max-h-full object-contain pointer-events-auto shadow-2xl rounded-sm ${scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
                        onClick={(e) => e.stopPropagation()} 
                        onMouseDown={handleMouseDown}
                        draggable={false}
                    />
                ) : (
                    <div className="pointer-events-auto flex flex-col items-center justify-center gap-2 text-white/70 bg-black/60 px-8 py-6 rounded-xl">
                        <FontAwesomeIcon icon={faImageBroken} className="text-3xl" />
                        <span className="text-xs">{t("common.imageIndexAlt", { index: safeIndex + 1 })}</span>
                    </div>
                )}
            </div>
            
            {images.length > 1 && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-black/50 text-white text-sm font-medium z-[161]">
                    {safeIndex + 1} / {images.length}
                </div>
            )}
        </div>,
        document.body
    );
};
