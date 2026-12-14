import React, { useState, useRef } from "react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { AppModal } from "@/shared/components/ui/AppModal";
import { Spinner } from "@/shared/components/ui/Spinner";
import { Check, MagnifyingGlassPlus, Crop, Warning } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.05;

export interface ImageCropperModalProps {
    rawImageSrc: string;
    onClose: () => void;
    onSave: (croppedDataUrl: string, croppedFile?: File) => void;
    aspectRatio?: number;
    title?: string;
    outputWidth?: number;
}

/**
 * Unified drag-to-pan, zoom-to-scale image cropper wrapped in AppModal.
 * Used for avatars (1:1), profile covers, and community banners/logos.
 */
export const ImageCropperModal: React.FC<ImageCropperModalProps> = ({
    rawImageSrc,
    onClose,
    onSave,
    aspectRatio = 1,
    title,
    outputWidth = 400,
}) => {
    const { t } = useTranslation();
    const modalTitle = title || t("common.adjustAvatar", { defaultValue: "Căn chỉnh ảnh đại diện" });
    const containerWidth = aspectRatio > 2 ? 360 : 256;
    const containerHeight = Math.round(containerWidth / aspectRatio);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [imgDimensions, setImgDimensions] = useState({
        baseWidth: containerWidth,
        baseHeight: containerHeight,
    });
    const [imgLoaded, setImgLoaded] = useState(false);
    const [imgError, setImgError] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const imgRef = useRef<HTMLImageElement | null>(null);

    const clampOffset = (newX: number, newY: number, currentZoom: number) => {
        const currentW = imgDimensions.baseWidth * currentZoom;
        const currentH = imgDimensions.baseHeight * currentZoom;
        const overflowX = Math.max(0, (currentW - containerWidth) / 2);
        const overflowY = Math.max(0, (currentH - containerHeight) / 2);
        return {
            x: Math.max(-overflowX, Math.min(overflowX, newX)),
            y: Math.max(-overflowY, Math.min(overflowY, newY)),
        };
    };

    const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
        const img = e.currentTarget;
        imgRef.current = img;
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
            setImgError(true);
            setImgLoaded(false);
            return;
        }
        const scale = Math.max(containerWidth / naturalW, containerHeight / naturalH);

        setImgDimensions({ baseWidth: naturalW * scale, baseHeight: naturalH * scale });
        setOffset({ x: 0, y: 0 });
        setZoom(1);
        setImgError(false);
        setImgLoaded(true);
    };

    const handleImageError = () => {
        imgRef.current = null;
        setImgLoaded(false);
        setImgError(true);
    };

    const handleZoomChange = (newZoom: number) => {
        if (!imgLoaded || imgError) return;
        setZoom(newZoom);
        setOffset((prev) => clampOffset(prev.x, prev.y, newZoom));
    };

    const startDrag = (x: number, y: number) => {
        if (!imgLoaded || imgError || isSaving) return;
        setIsDragging(true);
        setDragStart({ x: x - offset.x, y: y - offset.y });
    };

    const moveDrag = (x: number, y: number) => {
        if (!isDragging) return;
        setOffset(clampOffset(x - dragStart.x, y - dragStart.y, zoom));
    };

    const endDrag = () => setIsDragging(false);

    const handleCrop = () => {
        if (!imgRef.current || !imgLoaded || imgError || isSaving) return;
        const canvasWidth = outputWidth;
        const canvasHeight = Math.round(outputWidth / aspectRatio);
        const ratio = canvasWidth / containerWidth;

        const canvas = document.createElement("canvas");
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        setIsSaving(true);
        try {
            ctx.fillStyle = "#0B0D0F";
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);
            ctx.save();
            ctx.translate(canvasWidth / 2, canvasHeight / 2);
            ctx.translate(offset.x * ratio, offset.y * ratio);

            const drawW = imgDimensions.baseWidth * zoom * ratio;
            const drawH = imgDimensions.baseHeight * zoom * ratio;
            ctx.drawImage(imgRef.current, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();

            const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
            canvas.toBlob(
                (blob) => {
                    try {
                        if (blob) {
                            const file = new File([blob], `cropped-${Date.now()}.jpg`, {
                                type: "image/jpeg",
                            });
                            onSave(dataUrl, file);
                        } else {
                            onSave(dataUrl);
                        }
                    } finally {
                        setIsSaving(false);
                    }
                },
                "image/jpeg",
                0.95
            );
        } catch {
            setIsSaving(false);
            setImgError(true);
        }
    };

    return (
        <AppModal
            isOpen
            onClose={() => {
                if (!isSaving) onClose();
            }}
            title={modalTitle}
            icon={<AppIcon icon={Crop} className="text-primary text-lg" />}
            maxWidth={aspectRatio > 2 ? "lg" : "md"}
            footer={
                <div className="w-full flex items-center justify-end gap-2.5">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="px-4 py-2 rounded-xl bg-surface hover:bg-surface-hover disabled:opacity-50 text-text-muted hover:text-text font-semibold text-xs transition-colors cursor-pointer"
                    >
                        {t("common.cancel", { defaultValue: "Hủy" })}
                    </button>
                    <button
                        type="button"
                        onClick={handleCrop}
                        disabled={!imgLoaded || imgError || isSaving}
                        className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                        {isSaving ? (
                            <Spinner size="xs" />
                        ) : (
                            <AppIcon icon={Check} className="text-xs" />
                        )}
                        <span>{t("common.cropAndSave", { defaultValue: "Cắt & Lưu ảnh" })}</span>
                    </button>
                </div>
            }
        >
            <div className="flex flex-col items-center gap-4">
                <div
                    className={`relative rounded-xl overflow-hidden bg-black flex items-center justify-center shadow-inner select-none touch-none max-w-full ${
                        imgLoaded && !imgError ? "cursor-move" : "cursor-default"
                    }`}
                    style={{ width: containerWidth, height: containerHeight }}
                    onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
                    onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
                    onMouseUp={endDrag}
                    onMouseLeave={endDrag}
                    onTouchStart={(e) =>
                        e.touches[0] && startDrag(e.touches[0].clientX, e.touches[0].clientY)
                    }
                    onTouchMove={(e) =>
                        e.touches[0] && moveDrag(e.touches[0].clientX, e.touches[0].clientY)
                    }
                    onTouchEnd={endDrag}
                >
                    {imgError ? (
                        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center text-accent-400">
                            <AppIcon icon={Warning} className="text-2xl" />
                            <span className="text-xs font-semibold">
                                {t("upload.errCorruptedImage", {
                                    defaultValue:
                                        "Không thể đọc tệp ảnh này. Vui lòng chọn ảnh JPEG, PNG hoặc WebP hợp lệ.",
                                })}
                            </span>
                        </div>
                    ) : (
                        <>
                            <img
                                src={rawImageSrc}
                                alt={t("common.cropTargetAlt")}
                                onLoad={handleImageLoad}
                                onError={handleImageError}
                                className={`max-w-none pointer-events-none select-none absolute ${
                                    imgLoaded ? "opacity-100" : "opacity-0"
                                }`}
                                style={{
                                    width: `${imgDimensions.baseWidth * zoom}px`,
                                    height: `${imgDimensions.baseHeight * zoom}px`,
                                    left: "50%",
                                    top: "50%",
                                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                                }}
                            />
                            <div className="absolute inset-0 pointer-events-none rounded-xl ring-12 ring-black/40" />
                        </>
                    )}
                </div>

                <div className="w-full flex flex-col gap-1.5">
                    <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-text-muted shrink-0">
                            {t("common.zoom", { defaultValue: "Thu phóng:" })}
                        </span>
                        <input
                            type="range"
                            min={MIN_ZOOM}
                            max={MAX_ZOOM}
                            step={ZOOM_STEP}
                            value={zoom}
                            disabled={!imgLoaded || imgError || isSaving}
                            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                            className="flex-1 accent-primary cursor-pointer disabled:opacity-45"
                            aria-label={t("common.zoom", { defaultValue: "Thu phóng ảnh" })}
                        />
                        <button
                            type="button"
                            disabled={!imgLoaded || imgError || isSaving}
                            onClick={() => handleZoomChange(Math.min(MAX_ZOOM, zoom + 0.1))}
                            className="text-text-muted hover:text-text p-1 cursor-pointer transition-colors disabled:opacity-45"
                            aria-label={t("common.zoomIn", { defaultValue: "Phóng to" })}
                        >
                            <AppIcon icon={MagnifyingGlassPlus} className="text-sm" />
                        </button>
                    </div>
                    <p className="text-[11px] text-center text-text-faint">
                        {t("common.dragToMove", { defaultValue: "Kéo thả ảnh để di chuyển." })}
                    </p>
                </div>
            </div>
        </AppModal>
    );
};
