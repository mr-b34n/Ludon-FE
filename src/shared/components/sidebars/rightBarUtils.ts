import type { PostDto, PostType } from "@/shared/api/types";
import type { TabBarItem } from "@/shared/components/ui";

export type TrendingTimeframeId = "1" | "7" | "30";

export const TRENDING_TIMEFRAMES: readonly (TabBarItem<TrendingTimeframeId> & {
    days: 1 | 7 | 30;
})[] = [
    { id: "1", days: 1, label: "1D" },
    { id: "7", days: 7, label: "1W" },
    { id: "30", days: 30, label: "1M" },
];

export type TrendingRankShape = "circle" | "square" | "triangle";

export interface TrendingRankConfig {
    shape: TrendingRankShape;
    shapeClassName: string;
}

export const TRENDING_RANK_CONFIGS: readonly TrendingRankConfig[] = [
    {
        shape: "circle",
        shapeClassName: "fill-rose-300/90 dark:fill-rose-300/80",
    },
    {
        shape: "square",
        shapeClassName: "fill-sky-300/90 dark:fill-sky-300/80",
    },
    {
        shape: "triangle",
        shapeClassName: "fill-emerald-300/90 dark:fill-emerald-300/80",
    },
];

export interface TrendingPostItem {
    id: string | number;
    postId: string;
    number: string;
    title: string;
    game: string;
    replies: number | string;
    votes?: number;
    communityLogo?: string | null;
    authorAvatar?: string | null;
    postType?: PostType;
    totalVoters?: number;
}

/** Maps raw `/posts/trending` payload into compact `RightBar` card items. */
export function extractTrendingPosts(
    raw: unknown,
    untitledFallback: string,
    generalFallback: string,
): TrendingPostItem[] {
    let items: PostDto[] = [];
    if (Array.isArray(raw)) {
        items = raw as PostDto[];
    } else if (raw && typeof raw === "object") {
        const obj = raw as Record<string, unknown>;
        if (Array.isArray(obj.data)) items = obj.data as PostDto[];
        else if (Array.isArray(obj.items)) items = obj.items as PostDto[];
    }
    if (items.length === 0) return [];

    return items.map((post, idx) => {
        const trimmedContent = post.content?.trim() ?? "";
        const fallbackTitle = trimmedContent
            ? trimmedContent.slice(0, 70) + (trimmedContent.length > 70 ? "..." : "")
            : untitledFallback;
        const votes =
            typeof post.score === "number"
                ? post.score
                : (post.upvotes ?? 0) - (post.downvotes ?? 0);

        return {
            id: post.id,
            postId: String(post.id),
            number: String(idx + 1).padStart(2, "0"),
            title: post.title || fallbackTitle,
            game: post.gameTag || post.community?.name || generalFallback,
            replies: post.commentsCount ?? 0,
            votes,
            communityLogo: post.community?.logo ?? null,
            authorAvatar: post.user?.avatarUrl ?? post.user?.avatar ?? null,
            postType: post.type,
            totalVoters: post.poll?.totalVoters,
        };
    });
}
