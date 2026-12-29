import React, { useMemo, memo } from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { MarkdownContent } from "@/shared/components/ui/MarkdownContent";
import { parseInlineMarkdown } from "@/shared/components/ui/parseInlineMarkdown";
import { getFacebookSnippet } from "./postContentUtils";

export interface PostContentProps {
    content?: string;
    isDetailView?: boolean;
    isExpanded: boolean;
    onExpand: (e: React.MouseEvent) => void;
    onCollapse?: (e: React.MouseEvent) => void;
}

export const PostContent = memo(({
    content,
    isDetailView = false,
    isExpanded,
    onExpand,
    onCollapse,
}: PostContentProps) => {
    const { t } = useTranslation();

    const isLong = useMemo(() => {
        if (!content) return false;
        const cleanLines = content
            .split(/\r?\n/)
            .filter((l) => l.trim().length > 0);
        return content.length > 260 || cleanLines.length > 3;
    }, [content]);

    const snippet = useMemo(() => {
        if (!content) return "";
        if (!isLong) return content;
        return getFacebookSnippet(content, 260);
    }, [content, isLong]);

    if (!content) return null;

    return (
        <div className="text-[14px] sm:text-[15px] leading-[1.58] text-text/90 font-normal break-words mb-3">
            {isDetailView || isExpanded ? (
                <div>
                    <MarkdownContent content={content} />
                    {!isDetailView && isLong && onCollapse && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onCollapse(e);
                            }}
                            className="block font-semibold text-text-muted hover:text-text hover:underline cursor-pointer mt-2 text-xs sm:text-sm select-none"
                        >
                            {t('common.showLess')}
                        </button>
                    )}
                </div>
            ) : (
                <div
                    className={isLong ? "cursor-pointer select-text" : ""}
                    onClick={(e) => {
                        if (isLong) {
                            e.stopPropagation();
                            onExpand(e);
                        }
                    }}
                >
                    <span>
                        {parseInlineMarkdown(snippet)}
                        {isLong && "…"}
                    </span>
                    {isLong && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onExpand(e);
                            }}
                            className="font-semibold text-text-muted hover:text-primary hover:underline cursor-pointer ml-1.5 inline-flex items-center min-h-6 py-0.5 align-baseline text-[13px] sm:text-[14px] select-none transition-colors"
                        >
                            {t('post.seeMore')}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
});
