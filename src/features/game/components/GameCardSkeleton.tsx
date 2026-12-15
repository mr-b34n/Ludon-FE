import React from "react";
import { Skeleton } from "@/shared/components/ui/skeleton";

export const GameCardSkeleton: React.FC = () => {
    return (
        <div className="relative w-full flex flex-col rounded-2xl bg-surface border border-border/80 dark:border-border/60 p-2.5 sm:p-3 animate-fade-in">
            {/* 1. Artwork Window (16:9 Aspect Ratio) */}
            <div className="relative w-full aspect-[16/9] overflow-hidden rounded-xl">
                <Skeleton step={0} className="w-full h-full rounded-xl" />
                {/* Rating Badge Overlay (Top Right) */}
                <div className="absolute top-2 right-2">
                    <Skeleton step={1} className="h-5 w-12 rounded-md" />
                </div>
                {/* Genre Tag Overlay (Bottom Left) */}
                <div className="absolute bottom-2 left-2">
                    <Skeleton step={2} className="h-5 w-16 rounded-md" />
                </div>
            </div>

            {/* 2. Content Body (Title first, then Developer · Year, then Tags) */}
            <div className="pt-2.5 px-0.5 flex flex-col justify-between flex-1 gap-2">
                <div className="flex flex-col gap-1.5">
                    {/* Title */}
                    <Skeleton step={1} className="h-4.5 w-3/4 rounded-md" />

                    {/* Developer & Year */}
                    <Skeleton step={2} className="h-3 w-32 rounded" />

                    {/* Compact Tags */}
                    <div className="flex items-center gap-2 pt-0.5">
                        <Skeleton step={3} className="h-3 w-14 rounded" />
                        <Skeleton step={4} className="h-3 w-12 rounded" />
                    </div>
                </div>

                {/* 3. Footer Metadata & Action Pills */}
                <div className="pt-2 mt-auto flex items-center justify-between gap-2">
                    <Skeleton step={4} className="h-3 w-20 rounded" />
                    <div className="flex items-center gap-1.5 shrink-0">
                        <Skeleton step={5} className="h-6 w-16 rounded-full" />
                        <Skeleton step={3} className="h-6 w-14 rounded-full" />
                    </div>
                </div>
            </div>
        </div>
    );
};

export const GameGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => {
    return (
        <div className="w-full pb-16 animate-fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {Array.from({ length: count }).map((_, idx) => (
                    <GameCardSkeleton key={`game-skel-${idx}`} />
                ))}
            </div>
        </div>
    );
};

export const LibraryListSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => {
    return (
        <div className="w-full pb-16 flex flex-col gap-2.5 animate-fade-in">
            {Array.from({ length: count }).map((_, idx) => (
                <div
                    key={`lib-skel-${idx}`}
                    className="w-full flex items-center gap-3 sm:gap-4 rounded-xl bg-surface-inner/60 p-2.5 sm:p-3"
                >
                    <Skeleton step={0} className="w-24 sm:w-32 aspect-[16/9] shrink-0 rounded-lg" />
                    <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                        <Skeleton step={1} className="h-4 w-48 max-w-full rounded-md" />
                        <div className="flex items-center gap-3">
                            <Skeleton step={2} className="h-3 w-14 rounded" />
                            <Skeleton step={3} className="h-3 w-24 rounded" />
                            <Skeleton step={4} className="hidden sm:block h-3 w-16 rounded" />
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <Skeleton step={4} className="h-7 w-16 rounded-full" />
                        <Skeleton step={5} className="h-7 w-8 rounded-lg" />
                        <Skeleton step={2} className="h-7 w-8 rounded-lg" />
                    </div>
                </div>
            ))}
        </div>
    );
};
