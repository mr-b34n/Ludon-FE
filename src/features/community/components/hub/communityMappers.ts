import type { PostDto } from "@/shared/api";
import type { PostData } from "@/features/post";
import { translate } from "@/shared/hooks/useTranslate";
import { useThemeStore } from "@/shared/store/useThemeStore";
import type { CommunityFeedPost, PostType } from "./CommunityHubFeed";

function resolveHubPostType(apiType?: PostData["type"], tags?: string[]): PostType {
    if (apiType === "poll") return "poll";
    const matchedTag = tags
        ?.map((t) => t.toLowerCase())
        .find((t) => ["guide", "question", "showcase", "poll", "event"].includes(t));
    return (matchedTag || "discussion") as PostType;
}

export function mapPostDtoToCommunityFeedPost(dto: PostDto): CommunityFeedPost {
    const rawType = resolveHubPostType(dto.type, dto.tags);
    const upvotes = dto.upvotes ?? dto.likes ?? 0;
    const downvotes = dto.downvotes ?? 0;
    const dateLocale = useThemeStore.getState().language === "vi" ? "vi-VN" : "en-US";

    const authorName =
        dto.user?.name ||
        dto.user?.displayName ||
        dto.user?.username ||
        (dto.authorId ? `User_${dto.authorId.slice(0, 5)}` : translate("hub.memberFallback"));
    const authorHandle = dto.user?.username
        ? `@${dto.user.username}`
        : dto.user?.name
          ? `@${dto.user.name}`
          : dto.authorId
            ? `@user_${dto.authorId.slice(0, 5)}`
            : "@member";
    const authorAvatar = dto.user?.avatar || dto.user?.avatarUrl || "";

    return {
        id: String(dto.id),
        type: rawType,
        postType: dto.type ?? "standard",
        title: dto.title || translate("hub.postFallbackTitle"),
        content: dto.content || "",
        linkUrl: dto.linkUrl ?? null,
        poll: dto.poll ?? null,
        authorId: dto.authorId || dto.user?.id,
        authorName,
        authorHandle,
        authorAvatar,
        authorRank: translate("hub.memberFallback"),
        authorRankLevel: typeof dto.user?.currentRank === "number" ? dto.user.currentRank : undefined,
        authorDttBalance: typeof dto.user?.dttBalance === "number" ? dto.user.dttBalance : undefined,
        isShielded: Boolean(dto.isShielded ?? dto.user?.isShielded),
        isPinned: !!dto.pinned,
        allowComments: dto.allowComments !== false,
        locked: Boolean(dto.locked),
        isBookmarked: Boolean(dto.isBookmarked),
        gameTag: dto.gameTag,
        createdAt: dto.createdAt ? new Date(dto.createdAt).toLocaleDateString(dateLocale) : translate("hub.justNow"),
        createdAtMs: dto.createdAt ? new Date(dto.createdAt).getTime() : 0,
        repliesCount: dto.commentsCount ?? 0,
        viewsCount: 1,
        likesCount: upvotes,
        upvotes,
        downvotes,
        score: dto.score ?? upvotes - downvotes,
        repostsCount: 0,
        isLiked: dto.currentUserVoteType === 1,
        currentUserVoteType: typeof dto.currentUserVoteType === "number" ? dto.currentUserVoteType : 0,
        images: dto.images && dto.images.length > 0 ? dto.images : undefined,
        tags: dto.tags || [],
        isSpoiler: (dto as unknown as { isSpoiler?: boolean }).isSpoiler || dto.tags?.includes("spoiler"),
        isNsfw: (dto as unknown as { isNsfw?: boolean }).isNsfw || dto.tags?.includes("nsfw"),
    };
}

export function mapPostDataToCommunityFeedPost(p: PostData): CommunityFeedPost {
    const upvotes = p.upvotes ?? p.likes ?? 0;
    const downvotes = p.downvotes ?? 0;
    return {
        id: String(p.id),
        type: resolveHubPostType(p.type, p.tags),
        postType: p.type ?? "standard",
        title: p.title || translate("hub.postFallbackTitle"),
        content: p.content || "",
        linkUrl: p.linkUrl ?? null,
        poll: p.poll ?? null,
        authorId: typeof p.author === "object" ? p.author?.id : undefined,
        authorName:
            typeof p.author === "string"
                ? p.author
                : p.author?.name || p.author?.username || translate("hub.memberFallback"),
        authorHandle:
            typeof p.author === "string"
                ? `@${p.author}`
                : p.author?.username
                  ? `@${p.author.username}`
                  : "@member",
        authorAvatar:
            p.authorAvatar ||
            (typeof p.author !== "string" ? p.author?.avatarUrl || p.author?.avatar : "") ||
            "",
        authorRank: translate("hub.memberFallback"),
        authorRankLevel: typeof p.author === "object" ? p.author?.currentRank : undefined,
        authorDttBalance: typeof p.author === "object" ? p.author?.dttBalance : undefined,
        isShielded: Boolean(p.isShielded),
        isPinned: Boolean(p.pinned),
        allowComments: p.allowComments !== false,
        locked: Boolean(p.locked),
        isBookmarked: Boolean(p.isBookmarked),
        gameTag: p.gameTag,
        createdAt: p.timeAgo || translate("hub.justNow"),
        createdAtMs: p.timestamp ? new Date(p.timestamp).getTime() : Date.now(),
        repliesCount: p.commentsCount ?? p.comments ?? 0,
        viewsCount: 1,
        likesCount: upvotes,
        upvotes,
        downvotes,
        score: p.score ?? upvotes - downvotes,
        repostsCount: 0,
        isLiked: p.currentUserVoteType === 1,
        currentUserVoteType: p.currentUserVoteType ?? 0,
        images: p.images && p.images.length > 0 ? p.images : undefined,
        tags: p.tags || [],
        isSpoiler: Boolean(p.isSpoiler || p.tags?.includes("spoiler")),
        isNsfw: Boolean(p.isNsfw || p.tags?.includes("nsfw")),
    };
}

export function applyPostOverrideToCommunityFeedPost(
    post: CommunityFeedPost,
    override?: Partial<PostData>,
): CommunityFeedPost {
    if (!override) return post;
    const upvotes = override.upvotes ?? post.upvotes ?? post.likesCount;
    const downvotes = override.downvotes ?? post.downvotes ?? 0;
    const nextTags = override.tags ?? post.tags;
    return {
        ...post,
        type: override.tags !== undefined ? resolveHubPostType(post.postType, override.tags) : post.type,
        title: override.title !== undefined ? override.title || translate("hub.postFallbackTitle") : post.title,
        content: override.content !== undefined ? override.content : post.content,
        linkUrl: override.linkUrl !== undefined ? override.linkUrl : post.linkUrl,
        poll: override.poll !== undefined ? override.poll : post.poll,
        images: override.images !== undefined ? (override.images.length > 0 ? override.images : undefined) : post.images,
        tags: nextTags,
        isPinned: override.pinned !== undefined ? Boolean(override.pinned) : post.isPinned,
        allowComments: override.allowComments !== undefined ? override.allowComments : post.allowComments,
        locked: override.locked !== undefined ? Boolean(override.locked) : post.locked,
        isBookmarked: override.isBookmarked !== undefined ? Boolean(override.isBookmarked) : post.isBookmarked,
        isSpoiler: override.isSpoiler !== undefined ? override.isSpoiler : post.isSpoiler,
        isNsfw: override.isNsfw !== undefined ? override.isNsfw : post.isNsfw,
        repliesCount: override.commentsCount ?? override.comments ?? post.repliesCount,
        likesCount: upvotes,
        upvotes,
        downvotes,
        score: override.score ?? post.score,
        isLiked:
            override.currentUserVoteType !== undefined
                ? override.currentUserVoteType === 1
                : post.isLiked,
        currentUserVoteType: override.currentUserVoteType ?? post.currentUserVoteType,
    };
}
