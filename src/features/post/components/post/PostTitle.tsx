import { memo } from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";

export interface PostTitleProps {
    title?: string;
    isDetailView?: boolean;
    isSpoiler?: boolean;
    isNsfw?: boolean;
    centered?: boolean;
    className?: string;
}

export const PostTitle = memo(({
    title,
    isDetailView = false,
    isSpoiler = false,
    isNsfw = false,
    centered = false,
    className = "mb-1.5",
}: PostTitleProps) => {
    const { t } = useTranslation();
    if (!title) return null;

    const badges = (isNsfw || isSpoiler) && (
        <>
            {isNsfw && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider uppercase bg-rose-500/15 text-rose-400 border border-rose-500/30 shrink-0 self-center">
                    {t("post.nsfwBadge")}
                </span>
            )}
            {isSpoiler && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider uppercase bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0 self-center">
                    {t("post.spoilerUpperBadge")}
                </span>
            )}
        </>
    );

    const headingClass = isDetailView
        ? `text-[20px] sm:text-[24px] font-bold text-text leading-snug tracking-tight text-balance break-words ${
              centered ? "text-center max-w-full" : "flex-1 min-w-0"
          }`
        : `text-[18px] sm:text-[20px] font-bold text-text leading-snug tracking-tight text-balance break-words line-clamp-2 ${
              centered ? "text-center max-w-full" : "flex-1 min-w-0"
          }`;

    return (
        <div
            className={
                centered
                    ? `flex flex-col items-center gap-1.5 ${className}`
                    : `flex items-start gap-2 flex-wrap ${className}`
            }
        >
            {centered && badges ? (
                <div className="flex items-center justify-center gap-1.5 flex-wrap">{badges}</div>
            ) : (
                badges
            )}
            {isDetailView ? (
                <h1 className={headingClass}>{title}</h1>
            ) : (
                <h2 className={headingClass}>{title}</h2>
            )}
        </div>
    );
});
