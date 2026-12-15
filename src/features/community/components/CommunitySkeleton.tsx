import React from "react";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { PostSkeleton } from "@/features/post";

export const CommunityGridSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5 animate-fade-in">
            {Array.from({ length: count }).map((_, idx) => (
                <div
                    key={`comm-grid-skel-${idx}`}
                    className="w-full flex flex-col rounded-2xl bg-surface border border-border/80 dark:border-border/60 p-2.5 sm:p-3"
                >
                    {/* 1. Artwork Layer (16:9 Aspect Ratio) */}
                    <Skeleton step={0} className="w-full aspect-[16/9] rounded-xl" />

                    {/* 2. Content Body */}
                    <div className="pt-2.5 px-0.5 flex flex-col justify-between flex-1 gap-2">
                        <div className="flex flex-col min-w-0 gap-1">
                            <Skeleton step={1} className="h-3 w-20 rounded" />
                            <Skeleton step={2} className="h-4.5 w-3/4 rounded-md" />
                            <div className="flex items-center gap-2 min-h-[1.25rem] pt-0.5">
                                <Skeleton step={3} className="h-3 w-12 rounded" />
                                <Skeleton step={4} className="h-3 w-14 rounded" />
                                <Skeleton step={5} className="h-3 w-10 rounded" />
                            </div>
                        </div>

                        {/* 3. Community Metadata & Action Layer */}
                        <div className="pt-2 mt-auto flex items-center justify-between gap-2">
                            <Skeleton step={4} className="h-3 w-28 rounded-md" />
                            <Skeleton step={5} className="h-7 w-20 rounded-full" />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export const CommunityListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => {
    return (
        <div className="flex flex-col gap-1.5 animate-fade-in">
            {Array.from({ length: count }).map((_, idx) => (
                <div
                    key={`comm-list-skel-${idx}`}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-inner/60 border border-border/40"
                >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        <Skeleton step={0} className="w-12 h-12 rounded-xl shrink-0" />
                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                            <Skeleton step={1} className="h-4 w-36 max-w-full rounded-md" />
                            <div className="hidden sm:flex items-center gap-2">
                                <Skeleton step={2} className="h-3 w-14 rounded" />
                                <Skeleton step={3} className="h-3 w-12 rounded" />
                                <Skeleton step={4} className="h-3 w-16 rounded" />
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <div className="hidden md:flex flex-col items-end gap-1">
                            <Skeleton step={3} className="h-3 w-20 rounded-md" />
                            <Skeleton step={4} className="h-2.5 w-16 rounded-md" />
                        </div>
                        <Skeleton step={5} className="h-7 w-20 rounded-full" />
                    </div>
                </div>
            ))}
        </div>
    );
};

export const CommunityDetailSkeleton: React.FC = () => {
    return (
        <div className="w-full max-w-7xl mx-auto flex flex-col gap-5 pb-16 animate-fade-in" aria-busy="true">
            <Skeleton step={0} className="h-9 w-full rounded-lg" />

            <div className="w-full flex flex-col md:flex-row items-start gap-4 lg:gap-6 min-w-0">
                {/* Left Sidebar Skeleton */}
                <div className="hidden md:flex w-[200px] lg:w-[220px] shrink-0 flex-col gap-2">
                    {[0, 1, 2, 3, 4, 5].map((item) => (
                        <Skeleton key={item} step={item} className="h-8 w-full rounded-lg" />
                    ))}
                </div>

                {/* Center Hub Header + Feed Skeleton */}
                <div className="flex-1 w-full min-w-0 flex flex-col gap-4 sm:gap-6">
                    <div className="rounded-2xl bg-surface overflow-hidden border border-border/60">
                        <Skeleton step={0} className="h-36 sm:h-44 w-full rounded-none" />
                        <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                <Skeleton step={1} className="w-12 h-12 rounded-xl shrink-0" />
                                <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                                    <Skeleton step={2} className="h-5 w-44 max-w-full rounded-md" />
                                    <Skeleton step={3} className="h-3 w-28 rounded" />
                                </div>
                            </div>
                            <Skeleton step={4} className="h-8 w-24 rounded-full shrink-0" />
                        </div>
                    </div>
                    <PostSkeleton withMedia={false} />
                </div>

                {/* Right Rail Skeleton (matches CommunityHubRightRail on xl) */}
                <div className="hidden xl:flex w-[260px] shrink-0 flex-col gap-4">
                    <div className="rounded-2xl bg-surface border border-border/60 p-4 flex flex-col gap-2.5">
                        <Skeleton step={0} className="h-4 w-24 rounded" />
                        <Skeleton step={1} className="h-3 w-full rounded" />
                        <Skeleton step={2} className="h-3 w-4/5 rounded" />
                        <div className="flex items-center justify-between pt-2">
                            <Skeleton step={3} className="h-3.5 w-20 rounded" />
                            <Skeleton step={4} className="h-3.5 w-16 rounded" />
                        </div>
                    </div>
                    <div className="rounded-2xl bg-surface border border-border/60 p-4 flex flex-col gap-2.5">
                        <Skeleton step={1} className="h-4 w-28 rounded" />
                        <Skeleton step={2} className="h-8 w-full rounded-lg" />
                        <Skeleton step={3} className="h-8 w-full rounded-lg" />
                        <Skeleton step={4} className="h-8 w-full rounded-lg" />
                    </div>
                </div>
            </div>
        </div>
    );
};
