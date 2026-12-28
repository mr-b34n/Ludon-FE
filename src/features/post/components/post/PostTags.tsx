import React, { memo } from "react";

export interface PostTagsProps {
    tags?: string[];
    onTagClick?: (tag: string, e: React.MouseEvent) => void;
}

export const PostTags = memo(({ tags, onTagClick }: PostTagsProps) => {
    const displayTags = (tags ?? [])
        .filter((tag) => {
            const lower = tag.trim().toLowerCase();
            return lower.length > 0 && lower !== "spoiler" && lower !== "nsfw";
        })
        .slice(0, 5);

    if (displayTags.length === 0) return null;

    return (
        <div data-post-tags="true" className="flex flex-row items-center gap-x-2.5 gap-y-1 flex-wrap mb-3.5">
            {displayTags.map((tag, idx) => (
                <button
                    key={`${tag}-${idx}`}
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onTagClick?.(tag, e);
                    }}
                    className="min-h-[24px] py-0.5 px-1 -mx-1 inline-flex items-center text-xs text-text-muted/85 hover:text-primary font-medium transition-colors cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    #{tag.replace(/^#/, '')}
                </button>
            ))}
        </div>
    );
});
