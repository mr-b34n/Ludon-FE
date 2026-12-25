import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { translate } from "@/shared/hooks/useTranslate";
import type { CommentEntity } from "@/shared/api/types";
import type { CommentData, CommentPatchMap } from "./types";

export const MAX_COMMENT_DEPTH = 3;
export const MAX_UI_REPLY_DEPTH = 2;

/**
 * Returns whether a comment at `uiDepth` (0-indexed in UI) can receive replies
 * without exceeding the backend's MAX_COMMENT_DEPTH (3).
 */
export function canReplyToComment(uiDepth: number, commentDepth?: number): boolean {
    if (uiDepth >= MAX_UI_REPLY_DEPTH) return false;
    if (commentDepth !== undefined && commentDepth >= MAX_COMMENT_DEPTH) return false;
    return true;
}

export const DELETED_COMMENT_TOMBSTONE = "[Comment deleted]";
export const DELETED_COMMENT_TOMBSTONE_VI = "[Bình luận đã bị xóa]";
export const DELETED_COMMENT_TOMBSTONES = new Set<string>([
    DELETED_COMMENT_TOMBSTONE,
    DELETED_COMMENT_TOMBSTONE_VI,
    "[deleted]",
]);

export function getDeletedCommentTombstone(): string {
    return translate("comment.deletedTombstone", { defaultValue: DELETED_COMMENT_TOMBSTONE });
}

export function isDeletedCommentContent(content?: string | null): boolean {
    if (!content) return false;
    const trimmed = content.trim();
    return (
        DELETED_COMMENT_TOMBSTONES.has(trimmed) ||
        trimmed === getDeletedCommentTombstone()
    );
}

export function applyCommentPatches(
    list: CommentData[],
    patches?: CommentPatchMap
): CommentData[] {
    if (!patches || Object.keys(patches).length === 0) return list;

    return list
        .filter((item) => !patches[String(item.id)]?.deleted)
        .map((item) => {
            const patch = patches[String(item.id)];
            const existingReplies = item.replies || [];
            const addedReplies = patch?.addedReplies || [];
            const mergedReplies = [...existingReplies];
            for (const added of addedReplies) {
                if (!mergedReplies.some((r) => String(r.id) === String(added.id))) {
                    mergedReplies.push(added);
                }
            }
            const nextReplies =
                mergedReplies.length > 0 ? applyCommentPatches(mergedReplies, patches) : undefined;

            const nextReplyCount =
                addedReplies.length > 0
                    ? Math.max(item.replyCount ?? existingReplies.length, existingReplies.length) +
                      addedReplies.filter((a) => !existingReplies.some((e) => String(e.id) === String(a.id))).length
                    : item.replyCount;

            if (patch?.tombstoned) {
                return {
                    ...item,
                    content: DELETED_COMMENT_TOMBSTONE,
                    image: undefined,
                    replies: nextReplies,
                    replyCount: nextReplyCount,
                };
            }

            return {
                ...item,
                ...(patch?.content !== undefined ? { content: patch.content } : {}),
                replies: nextReplies,
                replyCount: nextReplyCount,
            };
        });
}

export function findCommentInTree(list: CommentData[], targetId: string | number): CommentData | null {
    for (const item of list) {
        if (String(item.id) === String(targetId)) return item;
        if (item.replies && item.replies.length > 0) {
            const found = findCommentInTree(item.replies, targetId);
            if (found) return found;
        }
    }
    return null;
}

export const sortComments = (list: CommentData[], sort: "top" | "newest" = "top"): CommentData[] => {
    return [...list]
        .sort((a, b) => {
            if (a.pinned !== b.pinned) return Number(!!b.pinned) - Number(!!a.pinned);
            if (sort === "top") {
                const diff = (b.likes || 0) - (a.likes || 0);
                if (diff !== 0) return diff;
                const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                if (timeA && timeB) return timeB - timeA;
                return b.id.toString().localeCompare(a.id.toString(), undefined, { numeric: true });
            } else {
                const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                if (timeA && timeB) return timeB - timeA;
                return b.id.toString().localeCompare(a.id.toString(), undefined, { numeric: true });
            }
        })
        .map((item) => {
            if (item.replies && item.replies.length > 0) {
                return { ...item, replies: sortComments(item.replies, sort) };
            }
            return item;
        });
};

export function extractCommentList(res: unknown): CommentEntity[] {
    if (!res) return [];
    if (Array.isArray(res)) return res as CommentEntity[];
    if (typeof res === "object") {
        const obj = res as Record<string, unknown>;
        if (Array.isArray(obj.items)) return obj.items as CommentEntity[];
        if (Array.isArray(obj.data)) return obj.data as CommentEntity[];
        if (Array.isArray(obj.comments)) return obj.comments as CommentEntity[];
    }
    return [];
}

export function mapCommentEntityToCommentData(c: CommentEntity, parentDepth?: number): CommentData {
    const currentDepth = c.depth !== undefined ? c.depth : (parentDepth !== undefined ? parentDepth + 1 : 0);
    const authorObj = (typeof c.author === "object" && c.author !== null
        ? c.author
        : ((c as { user?: unknown }).user && typeof (c as { user?: unknown }).user === "object"
            ? (c as { user?: unknown }).user
            : null)) as {
        id?: string;
        name?: string;
        username?: string;
        displayName?: string;
        avatar?: string;
        avatarUrl?: string;
        avatar_url?: string;
        bio?: string;
        status?: string;
        currentRank?: number;
        dttBalance?: number;
    } | null;

    const memberFallback = translate("comment.memberFallback");
    const authorName = authorObj
        ? (authorObj.name || authorObj.displayName || authorObj.username || memberFallback)
        : (typeof c.author === "string" && c.author.trim() ? c.author : ((c as { authorName?: string }).authorName || (c.authorId ? `User_${c.authorId.slice(-4)}` : memberFallback)));

    const authorAvatar = authorObj
        ? (authorObj.avatarUrl || authorObj.avatar || authorObj.avatar_url || "")
        : ((c as { authorAvatar?: string }).authorAvatar || "");

    const isChildObject = (item: unknown): item is CommentEntity =>
        typeof item === "object" && item !== null && "id" in item && "content" in item;

    const childList = Array.isArray(c.children)
        ? (c.children.filter(isChildObject) as CommentEntity[])
        : ((c as { replies?: CommentEntity[] }).replies || []);

    const mappedReplies = childList.map((ch) => mapCommentEntityToCommentData(ch, currentDepth));

    let parsedReplyCount = 0;
    if (Array.isArray(c.replyCount)) {
        parsedReplyCount = c.replyCount.length;
    } else if (typeof c.replyCount === "number") {
        parsedReplyCount = c.replyCount;
    } else if (typeof c.replyCount === "string") {
        parsedReplyCount = parseInt(c.replyCount, 10) || 0;
    } else if (Array.isArray(c.children)) {
        parsedReplyCount = c.children.length;
    } else if (typeof (c as { repliesCount?: number }).repliesCount === "number") {
        parsedReplyCount = (c as { repliesCount?: number }).repliesCount!;
    } else if (mappedReplies.length > 0) {
        parsedReplyCount = mappedReplies.length;
    }

    const calculatedScore =
        c.score !== undefined
            ? c.score
            : c.upvotes !== undefined
            ? c.upvotes - (c.downvotes || 0)
            : (c.likesCount ?? c.likes ?? 0);

    return {
        id: c.id,
        postId: c.postId,
        authorId: c.authorId || authorObj?.id,
        author: authorName,
        authorUsername: authorObj?.username,
        authorAvatar,
        authorBio: authorObj?.bio,
        authorStatus: authorObj?.status,
        authorRankLevel: typeof authorObj?.currentRank === "number" ? authorObj.currentRank : undefined,
        authorDttBalance: typeof authorObj?.dttBalance === "number" ? authorObj.dttBalance : undefined,
        isShielded: Boolean(c.isShielded),
        parentId: c.parentId ?? (typeof c.parent === "string" ? c.parent : (c.parent?.id ?? null)),
        depth: currentDepth,
        content: c.content || "",
        timeAgo: c.createdAt ? formatTimeAgo(c.createdAt) : translate("comment.justNow"),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        deletedAt: c.deletedAt,
        score: calculatedScore,
        upvotes: c.upvotes ?? c.likesCount ?? c.likes ?? 0,
        downvotes: c.downvotes ?? 0,
        likes: calculatedScore,
        pinned: !!c.pinned,
        image: c.imageUrl || c.image || undefined,
        replies: mappedReplies.length > 0 ? mappedReplies : undefined,
        replyCount: parsedReplyCount,
        userVote: c.userVote ?? null,
    };
}
