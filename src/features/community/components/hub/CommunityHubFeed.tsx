import { useRef, useEffect } from "react";
import { TabBar, LoadMoreFooter, EmptyState } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useAuthStore } from "@/features/auth";
import { Post, type PostData, type PostPollDto, type PostType as ApiPostType, usePostsStore, getCurrentAuthor } from "@/features/post";

export type PostType = "discussion" | "question" | "guide" | "showcase" | "poll" | "event";

export interface CommunityFeedPost {
    id: string;
    type: PostType;
    postType?: ApiPostType;
    title: string;
    content?: string;
    linkUrl?: string | null;
    poll?: PostPollDto | null;
    category?: string;
    authorId?: string;
    authorName: string;
    authorHandle: string;
    authorAvatar: string;
    authorRank?: string;
    authorRankLevel?: number;
    authorDttBalance?: number;
    isShielded?: boolean;
    isPinned?: boolean;
    allowComments?: boolean;
    locked?: boolean;
    gameTag?: string;
    createdAt: string;
    createdAtMs?: number;
    repliesCount: number;
    viewsCount?: number;
    likesCount: number;
    upvotes?: number;
    downvotes?: number;
    score?: number;
    repostsCount?: number;
    isLiked?: boolean;
    isReposted?: boolean;
    isBookmarked?: boolean;
    currentUserVoteType?: number;
    images?: string[];
    eventDate?: string;
    eventTime?: string;
    eventLocation?: string;
    tags?: string[];
    isSpoiler?: boolean;
    isNsfw?: boolean;
}

export interface CommunityHubFeedProps {
    posts: CommunityFeedPost[];
    activeFilter?: string;
    onFilterChange?: (filter: string) => void;
    sortMode: "hot" | "new" | "unanswered" | "top";
    onSortChange: (mode: "hot" | "new") => void;
    onPostClick?: (postId: string) => void;
    communityId?: string;
    communityName?: string;
    hasNextPage?: boolean;
    isFetchingNextPage?: boolean;
    onLoadMore?: () => void;
}

function mapFeedPostToPostData(
    p: CommunityFeedPost,
    communityId?: string,
    communityName?: string
): PostData {
    const upvotes = p.upvotes ?? p.likesCount ?? 0;
    const downvotes = p.downvotes ?? 0;
    const score = p.score ?? (upvotes - downvotes);

    return {
        id: p.id,
        type: p.postType ?? "standard",
        author: {
            id: p.authorId,
            name: p.authorName,
            username: p.authorHandle ? p.authorHandle.replace(/^@/, "") : p.authorName,
            avatar: p.authorAvatar,
            avatarUrl: p.authorAvatar,
            ...(typeof p.authorRankLevel === "number" ? { currentRank: p.authorRankLevel } : {}),
            ...(typeof p.authorDttBalance === "number" ? { dttBalance: p.authorDttBalance } : {}),
        },
        authorAvatar: p.authorAvatar,
        title: p.title,
        content: p.content || "",
        linkUrl: p.linkUrl ?? null,
        poll: p.poll ?? null,
        images: p.images,
        tags: p.tags,
        gameTag: p.gameTag,
        likes: upvotes,
        upvotes: upvotes,
        downvotes: downvotes,
        score: score,
        comments: p.repliesCount,
        commentsCount: p.repliesCount,
        pinned: p.isPinned,
        allowComments: p.allowComments,
        locked: p.locked,
        isBookmarked: p.isBookmarked,
        privacy: "public",
        isSpoiler: p.isSpoiler,
        isNsfw: p.isNsfw,
        isShielded: p.isShielded,
        currentUserVoteType: p.currentUserVoteType ?? (p.isLiked ? 1 : 0),
        timeAgo: p.createdAt,
        communityId: communityId,
        communityName: communityName,
    };
}

export const CommunityHubFeed = ({
    posts,
    sortMode,
    onSortChange,
    communityId,
    communityName,
    hasNextPage,
    isFetchingNextPage,
    onLoadMore,
}: CommunityHubFeedProps) => {
    const { t } = useTranslation();
    const currentAuthor = getCurrentAuthor();
    const deletePost = usePostsStore((state) => state.deletePost);
    const updatePost = usePostsStore((state) => state.updatePost);

    const sentinelRef = useRef<HTMLDivElement>(null);

    // Infinite Scroll IntersectionObserver
    useEffect(() => {
        if (!hasNextPage || isFetchingNextPage || !onLoadMore) return;
        const el = sentinelRef.current;
        if (!el) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
                    onLoadMore();
                }
            },
            { rootMargin: "300px 0px", threshold: 0.1 }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [hasNextPage, isFetchingNextPage, onLoadMore]);

    const sortOptions = [
        { id: "hot" as const, label: t("hub.sortHot") },
        { id: "new" as const, label: t("hub.sortNewest") },
    ];

    return (
        <div className="w-full flex flex-col gap-3">
            {/* Feed Header: Sort Switcher */}
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-border/50 select-none">
                <TabBar
                    items={sortOptions}
                    value={sortMode === "new" ? "new" : "hot"}
                    onChange={onSortChange}
                    variant="segmented"
                    size="sm"
                />
            </div>

            {/* Posts Stream - Reusing standardized Post component */}
            {posts.length === 0 ? (
                <EmptyState
                    variant="dashed"
                    title={t('hub.communityhubfeed_23')}
                    description={t('hub.communityhubfeed_24')}
                />
            ) : (
                <div className="flex flex-col">
                    {posts.map((feedPost, index) => {
                        const postData = mapFeedPostToPostData(feedPost, communityId, communityName);
                        const currentUserId = useAuthStore.getState().user?.id;
                        const isOwner = Boolean(
                            (currentUserId && feedPost.authorId && String(currentUserId) === String(feedPost.authorId)) ||
                            feedPost.authorName === currentAuthor ||
                            feedPost.authorHandle === `@${currentAuthor}` ||
                            feedPost.authorHandle === currentAuthor
                        );

                        return (
                            <div key={feedPost.id} className="flex flex-col">
                                {index > 0 && <div className="w-full h-px bg-divider-primary my-1" />}
                                <Post
                                    post={postData}
                                    isOwner={isOwner}
                                    hideCommunity={true}
                                    showPinnedBadge={true}
                                    onDelete={(postId) => deletePost(postId)}
                                    onEdit={(postId, data) => updatePost(postId, data)}
                                />
                            </div>
                        );
                    })}
                    {/* Infinite Scroll Sentinel / Load More */}
                    <LoadMoreFooter
                        hasMore={Boolean(hasNextPage && onLoadMore)}
                        isLoading={Boolean(isFetchingNextPage)}
                        onLoadMore={() => onLoadMore?.()}
                        loadMoreLabel={t("hub.loadMorePosts")}
                        loadingLabel={t("feed.loadingMore")}
                        endLabel={posts.length > 0 ? t("feed.allLoaded") : undefined}
                        sentinelRef={sentinelRef}
                    />
                </div>
            )}
        </div>
    );
};
