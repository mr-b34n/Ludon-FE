import type { PostDto } from "@/shared/api";
import { translate } from "@/shared/hooks/useTranslate";
import { useThemeStore } from "@/shared/store/useThemeStore";
import type { CommunityFeedPost, PostType } from "./CommunityHubFeed";

export function mapPostDtoToCommunityFeedPost(dto: PostDto): CommunityFeedPost {
    const matchedTag = dto.tags
        ?.map((t) => t.toLowerCase())
        .find((t) => ["guide", "question", "showcase", "poll", "event"].includes(t));
    const rawType = (matchedTag || "discussion") as PostType;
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
        title: dto.title || translate("hub.postFallbackTitle"),
        content: dto.content || "",
        authorId: dto.authorId || dto.user?.id,
        authorName,
        authorHandle,
        authorAvatar,
        authorRank: translate("hub.memberFallback"),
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
