import React, { memo, useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { EyeSlash as faEyeSlash, ImageBroken as faImageBroken } from "@phosphor-icons/react";

const ResilientImage = ({
    src,
    className,
    width = 800,
    height = 450,
    fallbackMinHeight = "min-h-[160px]",
    unavailableLabel,
    onFailed,
}: {
    src: string;
    className: string;
    width?: number;
    height?: number;
    fallbackMinHeight?: string;
    unavailableLabel: string;
    onFailed?: () => void;
}) => {
    const [failed, setFailed] = useState(false);

    if (failed || !src) {
        return (
            <div className={`w-full h-full ${fallbackMinHeight} bg-surface-inner border border-border/50 rounded-[10px] flex flex-col items-center justify-center gap-1.5 px-3 text-text-faint`}>
                <FontAwesomeIcon icon={faImageBroken} className="text-xl opacity-70" />
                <span className="text-[11px] font-medium">{unavailableLabel}</span>
            </div>
        );
    }

    return (
        <img
            src={src}
            alt=""
            width={width}
            height={height}
            loading="lazy"
            decoding="async"
            className={className}
            onError={() => {
                setFailed(true);
                onFailed?.();
            }}
        />
    );
};

const ImageGallery = memo(({
    images,
    isDetailView = false,
    onImageClick,
    t,
}: {
    images: string[];
    isDetailView?: boolean;
    onImageClick: (index: number) => void;
    t: (key: string, options?: Record<string, unknown>) => string;
}) => {
    const [failedIndices, setFailedIndices] = useState<Record<number, boolean>>({});
    if (!images || images.length === 0) return null;

    const count = images.length;
    const unavailableLabel = t("post.imageUnavailable", { defaultValue: "Image unavailable" });
    const markFailed = (idx: number) => {
        setFailedIndices((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
    };

    if (count === 1) {
        return (
            <button
                type="button"
                disabled={Boolean(failedIndices[0])}
                onClick={(e) => {
                    e.stopPropagation();
                    if (!failedIndices[0]) onImageClick(0);
                }}
                aria-label={t('post.viewImage', { index: 1, defaultValue: 'View image 1' })}
                className={`block w-full rounded-[10px] overflow-hidden transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                    failedIndices[0] ? "cursor-default" : "cursor-pointer hover:opacity-95"
                } ${
                    isDetailView ? "bg-surface-inner min-h-[240px]" : "aspect-[16/10] bg-surface-inner"
                }`}
            >
                <ResilientImage
                    src={images[0]}
                    width={isDetailView ? 1200 : 800}
                    height={isDetailView ? 675 : 500}
                    unavailableLabel={unavailableLabel}
                    fallbackMinHeight={isDetailView ? "min-h-[240px]" : "min-h-full"}
                    onFailed={() => markFailed(0)}
                    className={
                        isDetailView
                            ? "w-full max-h-[680px] object-contain mx-auto"
                            : "w-full h-full object-cover"
                    }
                />
            </button>
        );
    }

    if (count === 2) {
        return (
            <div className="grid grid-cols-2 gap-2 aspect-4/3 sm:aspect-video rounded-[10px] overflow-hidden">
                {images.slice(0, 2).map((src, idx) => (
                    <button
                        key={`${src}-${idx}`}
                        type="button"
                        disabled={Boolean(failedIndices[idx])}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (!failedIndices[idx]) onImageClick(idx);
                        }}
                        aria-label={t('post.viewImage', { index: idx + 1, defaultValue: `View image ${idx + 1}` })}
                        className={`w-full h-full overflow-hidden transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70 ${
                            failedIndices[idx] ? "cursor-default" : "cursor-pointer hover:opacity-95"
                        }`}
                    >
                        <ResilientImage
                            src={src}
                            unavailableLabel={unavailableLabel}
                            fallbackMinHeight="min-h-full"
                            onFailed={() => markFailed(idx)}
                            className="w-full h-full object-cover"
                        />
                    </button>
                ))}
            </div>
        );
    }

    if (count === 3) {
        return (
            <div className="grid grid-cols-2 gap-2 aspect-4/3 sm:aspect-video rounded-[10px] overflow-hidden">
                <button
                    type="button"
                    disabled={Boolean(failedIndices[0])}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!failedIndices[0]) onImageClick(0);
                    }}
                    aria-label={t('post.viewImage', { index: 1, defaultValue: 'View image 1' })}
                    className={`w-full h-full overflow-hidden transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70 ${
                        failedIndices[0] ? "cursor-default" : "cursor-pointer hover:opacity-95"
                    }`}
                >
                    <ResilientImage
                        src={images[0]}
                        unavailableLabel={unavailableLabel}
                        fallbackMinHeight="min-h-full"
                        onFailed={() => markFailed(0)}
                        className="w-full h-full object-cover"
                    />
                </button>
                <div className="flex flex-col gap-2 h-full min-h-0">
                    {images.slice(1, 3).map((src, idx) => (
                        <button
                            key={`${src}-${idx + 1}`}
                            type="button"
                            disabled={Boolean(failedIndices[idx + 1])}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!failedIndices[idx + 1]) onImageClick(idx + 1);
                            }}
                            aria-label={t('post.viewImage', { index: idx + 2, defaultValue: `View image ${idx + 2}` })}
                            className={`w-full flex-1 min-h-0 overflow-hidden transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70 ${
                                failedIndices[idx + 1] ? "cursor-default" : "cursor-pointer hover:opacity-95"
                            }`}
                        >
                            <ResilientImage
                                src={src}
                                unavailableLabel={unavailableLabel}
                                fallbackMinHeight="min-h-full"
                                onFailed={() => markFailed(idx + 1)}
                                className="w-full h-full object-cover"
                            />
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 gap-2 aspect-4/3 sm:aspect-video rounded-[10px] overflow-hidden">
            <div className="flex flex-col gap-2 h-full min-h-0">
                {[0, 1].map((idx) => (
                    <button
                        key={`${images[idx]}-${idx}`}
                        type="button"
                        disabled={Boolean(failedIndices[idx])}
                        onClick={(e) => {
                            e.stopPropagation();
                            if (!failedIndices[idx]) onImageClick(idx);
                        }}
                        aria-label={t('post.viewImage', { index: idx + 1, defaultValue: `View image ${idx + 1}` })}
                        className={`w-full flex-1 min-h-0 overflow-hidden transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70 ${
                            failedIndices[idx] ? "cursor-default" : "cursor-pointer hover:opacity-95"
                        }`}
                    >
                        <ResilientImage
                            src={images[idx]}
                            unavailableLabel={unavailableLabel}
                            fallbackMinHeight="min-h-full"
                            onFailed={() => markFailed(idx)}
                            className="w-full h-full object-cover"
                        />
                    </button>
                ))}
            </div>
            <div className="flex flex-col gap-2 h-full min-h-0">
                <button
                    type="button"
                    disabled={Boolean(failedIndices[2])}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!failedIndices[2]) onImageClick(2);
                    }}
                    aria-label={t('post.viewImage', { index: 3, defaultValue: 'View image 3' })}
                    className={`w-full flex-1 min-h-0 overflow-hidden transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70 ${
                        failedIndices[2] ? "cursor-default" : "cursor-pointer hover:opacity-95"
                    }`}
                >
                    <ResilientImage
                        src={images[2]}
                        unavailableLabel={unavailableLabel}
                        fallbackMinHeight="min-h-full"
                        onFailed={() => markFailed(2)}
                        className="w-full h-full object-cover"
                    />
                </button>
                <button
                    type="button"
                    disabled={Boolean(failedIndices[3]) && count <= 4}
                    className={`relative w-full flex-1 min-h-0 overflow-hidden transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70 ${
                        failedIndices[3] && count <= 4 ? "cursor-default" : "cursor-pointer hover:opacity-95"
                    }`}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!failedIndices[3] || count > 4) onImageClick(3);
                    }}
                    aria-label={
                        count > 4
                            ? t('post.viewMoreImages', {
                                  index: 4,
                                  more: count - 4,
                                  defaultValue: `View image 4 and ${count - 4} more`,
                              })
                            : t('post.viewImage', { index: 4, defaultValue: 'View image 4' })
                    }
                >
                    <ResilientImage
                        src={images[3]}
                        unavailableLabel={unavailableLabel}
                        fallbackMinHeight="min-h-full"
                        onFailed={() => markFailed(3)}
                        className="w-full h-full object-cover"
                    />
                    {count > 4 && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                            <span className="text-white text-xl font-bold tabular-nums">+{count - 4}</span>
                        </div>
                    )}
                </button>
            </div>
        </div>
    );
});

export interface PostMediaProps {
    images?: string[];
    isDetailView?: boolean;
    isSpoiler?: boolean;
    isNsfw?: boolean;
    isRevealed: boolean;
    onRevealWarning: (e: React.MouseEvent) => void;
    onImageClick: (index: number) => void;
    t: (key: string, options?: Record<string, unknown>) => string;
}

export const PostMedia = memo(({
    images,
    isDetailView = false,
    isSpoiler = false,
    isNsfw = false,
    isRevealed,
    onRevealWarning,
    onImageClick,
    t,
}: PostMediaProps) => {
    const hasImages = images && images.length > 0;

    if (!hasImages) return null;

    const hasWarning = isSpoiler || isNsfw;

    return (
        <div className="mb-3 relative">
            {hasWarning && !isRevealed && (
                <button
                    type="button"
                    onClick={onRevealWarning}
                    aria-label={isNsfw ? t('post.clickToViewNsfw') : t('post.clickToViewSpoiler')}
                    className="absolute inset-0 w-full h-full z-10 flex items-center justify-center bg-black/60 backdrop-blur-lg rounded-[8px] cursor-pointer hover:bg-black/70 transition-colors p-4 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    {isNsfw ? (
                        <div className="px-3.5 py-2 bg-black/90 border border-rose-500/50 rounded-lg text-white text-xs font-bold flex items-center gap-2 shadow-2xl animate-fade-in">
                            <span className="text-rose-400 font-black tracking-wide">{t('post.nsfwBadge')}</span>
                            <span className="text-white/40">·</span>
                            <span>{t('post.clickToViewNsfw')}</span>
                        </div>
                    ) : (
                        <div className="px-3.5 py-2 bg-black/90 border border-amber-500/50 rounded-lg text-white text-xs font-bold flex items-center gap-2 shadow-2xl animate-fade-in">
                            <FontAwesomeIcon icon={faEyeSlash} className="text-amber-400" />
                            <span>{t('post.clickToViewSpoiler')}</span>
                        </div>
                    )}
                </button>
            )}

            <div className={hasWarning && !isRevealed ? "blur-2xl select-none pointer-events-none" : "transition-[filter,opacity] duration-300"}>
                <ImageGallery
                    images={images}
                    isDetailView={isDetailView}
                    onImageClick={onImageClick}
                    t={t}
                />
            </div>
        </div>
    );
});
