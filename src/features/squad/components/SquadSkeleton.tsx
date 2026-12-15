import React from "react";
import { Skeleton } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";

interface SquadSkeletonProps {
    count?: number;
}

export const SquadSkeleton: React.FC<SquadSkeletonProps> = ({ count = 5 }) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col gap-2.5 animate-fade-in" aria-busy="true" aria-label={t("squad.loadingAria")}>
            {Array.from({ length: count }).map((_, idx) => (
                <div
                    key={idx}
                    className="relative w-full rounded-2xl bg-surface-inner/80 overflow-hidden px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3"
                >
                    <div className="min-w-0 flex-1 flex items-center justify-between gap-4">
                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                            <Skeleton step={0} className="h-4 w-52 max-w-[65%]" />
                            <div className="flex items-center gap-2.5 flex-wrap">
                                <Skeleton step={1} className="h-3 w-20" />
                                <Skeleton step={2} className="h-3 w-10" />
                                <Skeleton step={3} className="h-3 w-16" />
                                <Skeleton step={4} className="h-3 w-14" />
                            </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0 min-w-[44px]">
                            <Skeleton step={3} className="h-3.5 w-8" />
                            <Skeleton step={4} className="hidden sm:block h-1 w-12 rounded-full" />
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <Skeleton step={4} className="h-8 w-20 rounded-full" />
                        <Skeleton step={5} className="size-8 rounded-full" />
                    </div>
                </div>
            ))}
        </div>
    );
};
