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
        <div className="w-full pb-16 flex flex-col gap-2 animate-fade-in">
            {Array.from({ length: count }).map((_, idx) => (
                <div
                    key={`lib-skel-${idx}`}
                    className="w-full min-h-[84px] flex items-center gap-3.5 sm:gap-4 rounded-xl bg-surface-inner/65 px-3.5 sm:px-4 py-2"
                >
                    <Skeleton step={0} className="w-[120px] sm:w-[140px] aspect-[460/215] shrink-0 rounded" />
                    <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-6">
                        <Skeleton step={1} className="h-4 w-48 max-w-full rounded-md" />
                        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
                            <div className="inline-flex sm:w-20 sm:justify-end shrink-0">
                                <Skeleton step={2} className="h-3.5 w-14 rounded" />
                            </div>
                            <div className="flex flex-col gap-1.5 w-[120px] sm:w-[136px] shrink-0">
                                <Skeleton step={3} className="h-3 w-12 rounded" />
                                <Skeleton step={4} className="h-1 w-full rounded-full" />
                            </div>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export const GameDetailSkeleton: React.FC<{ syncBanner?: React.ReactNode }> = ({ syncBanner }) => {
    return (
        <div className="w-full pb-24 animate-fade-in bg-background min-h-screen text-text" aria-busy="true">
            {syncBanner}

            {/* 1. Hero Area (matches GameHero) */}
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 md:pt-16 pb-8 sm:pb-12 min-h-[340px] md:min-h-[400px] flex items-end">
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between w-full gap-8">
                    <div className="flex flex-col gap-5 max-w-2xl min-w-0">
                        <div className="flex flex-col gap-1.5 self-start">
                            <Skeleton step={0} className="h-3 w-16 rounded" />
                            <Skeleton step={1} className="w-[240px] sm:w-[280px] md:w-[320px] aspect-[460/215] rounded" />
                        </div>
                        <Skeleton step={2} className="h-8 w-64 sm:w-80 rounded-lg" />
                        <div className="flex flex-wrap items-center gap-2">
                            <Skeleton step={3} className="h-6 w-16 rounded-full" />
                            <Skeleton step={4} className="h-6 w-20 rounded-full" />
                            <Skeleton step={5} className="h-6 w-14 rounded-full" />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            <Skeleton step={4} className="h-10 w-36 rounded-full" />
                            <Skeleton step={5} className="h-10 w-28 rounded-full" />
                        </div>
                    </div>

                    <div className="hidden lg:flex flex-col items-end gap-2 shrink-0">
                        <Skeleton step={2} className="h-4 w-24 rounded" />
                        <Skeleton step={3} className="h-8 w-36 rounded-lg" />
                        <Skeleton step={4} className="h-3 w-28 rounded" />
                    </div>
                </div>
            </div>

            {/* 2. Tabs Strip (matches GameTabs) */}
            <div className="border-b border-border/15">
                <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-4">
                    <Skeleton step={0} className="h-7 w-24 rounded-lg" />
                    <Skeleton step={1} className="h-7 w-28 rounded-lg" />
                    <Skeleton step={2} className="h-7 w-24 rounded-lg" />
                </div>
            </div>

            {/* 3. Main Content + Sidebar (matches GameOverviewTab + GameSidebar) */}
            <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 flex flex-col lg:flex-row gap-10">
                <div className="flex-1 min-w-0 flex flex-col gap-6">
                    <Skeleton step={0} className="w-full aspect-[16/9] rounded-xl" />
                    <div className="flex flex-col gap-2.5">
                        <Skeleton step={1} className="h-5 w-40 rounded-md" />
                        <Skeleton step={2} className="h-3.5 w-full rounded" />
                        <Skeleton step={3} className="h-3.5 w-11/12 rounded" />
                        <Skeleton step={4} className="h-3.5 w-4/5 rounded" />
                    </div>
                </div>

                <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-6">
                    <div className="p-4 rounded-md bg-surface/40 border border-border/20 flex flex-col gap-3">
                        <Skeleton step={0} className="h-4 w-28 rounded" />
                        <div className="flex items-center gap-3">
                            <Skeleton step={1} className="w-10 h-10 rounded-md shrink-0" />
                            <div className="flex flex-col gap-1.5 flex-1">
                                <Skeleton step={2} className="h-4 w-32 rounded" />
                                <Skeleton step={3} className="h-3 w-20 rounded" />
                            </div>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                            <Skeleton step={4} className="h-8 flex-1 rounded-lg" />
                            <Skeleton step={5} className="h-8 w-20 rounded-lg" />
                        </div>
                    </div>

                    <div className="p-4 rounded-md bg-surface/40 border border-border/20 flex flex-col gap-3">
                        <Skeleton step={1} className="h-4 w-24 rounded" />
                        {[0, 1, 2, 3].map((row) => (
                            <div key={row} className="flex items-center justify-between gap-3">
                                <Skeleton step={row % 6} className="h-3 w-20 rounded" />
                                <Skeleton step={(row + 2) % 6} className="h-3 w-24 rounded" />
                            </div>
                        ))}
                    </div>
                </aside>
            </div>
        </div>
    );
};
