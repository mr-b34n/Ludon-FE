import React from "react";
import { cn } from "@/shared/utils/cn";

export type SkeletonProps = React.HTMLAttributes<HTMLDivElement> & {
    /** Optional phase step (0..5+) to stagger each part's color transition. */
    step?: number;
};

export const Skeleton: React.FC<SkeletonProps> = ({
    className,
    step,
    style,
    ...props
}) => {
    const delayStyle =
        typeof step === "number" && step > 0
            ? { animationDelay: `-${(step % 6) * 450}ms` }
            : undefined;

    return (
        <div
            className={cn("skeleton-fb rounded-md", className)}
            style={delayStyle ? { ...delayStyle, ...style } : style}
            aria-hidden="true"
            {...props}
        />
    );
};
