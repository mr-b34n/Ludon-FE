import React from "react";
import { Skeleton } from "@/shared/components/ui/skeleton";

export interface PostSkeletonProps {
    withMedia?: boolean;
}

export const PostSkeleton: React.FC<PostSkeletonProps> = ({ withMedia = true }) => {
    return (
        <div className="w-full flex flex-col px-4 sm:px-5 py-4 bg-surface border border-border/80 rounded-2xl dark:bg-transparent dark:border-none dark:rounded-none dark:shadow-none animate-fade-in select-none">
            {/* 1. Header: Avatar 40x40, Name & Community, @username & Time, More */}
            <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                    <Skeleton step={0} className="w-10 h-10 rounded-full shrink-0" />
                    <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <Skeleton step={1} className="h-4 w-28 rounded" />
                            <Skeleton step={2} className="w-3.5 h-3.5 rounded-[4px] shrink-0" />
                            <Skeleton step={2} className="h-3.5 w-24 rounded" />
                        </div>
                        <Skeleton step={3} className="h-3 w-36 rounded" />
                    </div>
                </div>
                <Skeleton step={4} className="w-8 h-8 rounded-full shrink-0" />
            </div>

            {/* 2. Title */}
            <Skeleton step={1} className="h-5 w-4/5 rounded-md mb-2" />

            {/* 3. Content Lines */}
            <div className="flex flex-col gap-1.5 mb-3">
                <Skeleton step={2} className="h-3.5 w-full rounded" />
                <Skeleton step={3} className="h-3.5 w-11/12 rounded" />
                <Skeleton step={4} className="h-3.5 w-2/3 rounded" />
            </div>

            {/* 4. Optional Media Preview */}
            {withMedia && (
                <Skeleton step={2} className="w-full h-48 sm:h-60 rounded-xl mb-3" />
            )}

            {/* 5. Hashtags */}
            <div className="flex items-center gap-2 mb-3">
                <Skeleton step={3} className="h-3 w-12 rounded" />
                <Skeleton step={4} className="h-3 w-16 rounded" />
                <Skeleton step={5} className="h-3 w-14 rounded" />
            </div>

            {/* 6. Actions Bar: [Vote Pill] [Comment] [Share] ... [Bookmark] */}
            <div className="flex items-center gap-3 sm:gap-5">
                <Skeleton step={1} className="h-9 w-[104px] rounded-full" />
                <Skeleton step={2} className="h-8 sm:h-9 w-14 rounded-full" />
                <Skeleton step={3} className="w-8 h-8 sm:w-9 sm:h-9 rounded-full" />
                <Skeleton step={4} className="ml-auto w-8 h-8 sm:w-9 sm:h-9 rounded-full" />
            </div>
        </div>
    );
};

export const FeedListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => {
    return (
        <div className="w-full flex flex-col gap-3 dark:gap-0 animate-fade-in">
            {Array.from({ length: count }).map((_, idx) => (
                <div key={`feed-skel-${idx}`} className="flex flex-col">
                    {idx > 0 && <div className="hidden dark:block w-full h-px bg-divider-primary my-1" />}
                    <PostSkeleton withMedia={idx % 2 === 0} />
                </div>
            ))}
        </div>
    );
};
