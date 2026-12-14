import { describe, it, expect } from "vitest";
import {
    applyCommentPatches,
    canReplyToComment,
    DELETED_COMMENT_TOMBSTONE,
    extractCommentList,
    findCommentInTree,
    mapCommentEntityToCommentData,
    sortComments,
} from "./commentHelpers";
import type { CommentData, CommentPatchMap } from "./types";
import type { CommentEntity } from "@/shared/api/types";

describe("commentHelpers", () => {
    it("extracts comment lists from array, items, data, and comments envelopes", () => {
        const sample = [{ id: "1", content: "hi" }] as CommentEntity[];
        expect(extractCommentList(null)).toEqual([]);
        expect(extractCommentList(sample)).toEqual(sample);
        expect(extractCommentList({ items: sample })).toEqual(sample);
        expect(extractCommentList({ data: sample })).toEqual(sample);
        expect(extractCommentList({ comments: sample })).toEqual(sample);
    });

    it("sorts pinned comments first, then by top likes or newest timestamp", () => {
        const list: CommentData[] = [
            { id: "1", author: "A", authorAvatar: "", content: "low", timeAgo: "", likes: 2, createdAt: "2026-01-01T00:00:00Z" },
            { id: "2", author: "B", authorAvatar: "", content: "pinned", timeAgo: "", likes: 0, pinned: true, createdAt: "2026-01-01T00:00:00Z" },
            { id: "3", author: "C", authorAvatar: "", content: "high", timeAgo: "", likes: 10, createdAt: "2026-01-02T00:00:00Z" },
            { id: "4", author: "D", authorAvatar: "", content: "newest", timeAgo: "", likes: 1, createdAt: "2026-01-05T00:00:00Z" },
        ];

        expect(sortComments(list, "top").map((c) => c.id)).toEqual(["2", "3", "1", "4"]);
        expect(sortComments(list, "newest").map((c) => c.id)).toEqual(["2", "4", "3", "1"]);
    });

    it("maps CommentEntity into CommentData with nested replies and score calculation", () => {
        const entity: CommentEntity = {
            id: "c1",
            postId: "p1",
            authorId: "u1",
            content: "Root comment",
            upvotes: 8,
            downvotes: 2,
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
            author: { id: "u1", name: "Alex", username: "alex", avatarUrl: "https://cdn/a.png" },
            children: [
                {
                    id: "c2",
                    postId: "p1",
                    parentId: "c1",
                    authorId: "u2",
                    content: "Nested reply",
                    score: 5,
                    createdAt: "2026-01-01T00:01:00Z",
                    updatedAt: "2026-01-01T00:01:00Z",
                    author: { id: "u2", username: "bob" },
                },
            ],
        };

        const mapped = mapCommentEntityToCommentData(entity);
        expect(mapped.author).toBe("Alex");
        expect(mapped.authorUsername).toBe("alex");
        expect(mapped.likes).toBe(6);
        expect(mapped.replyCount).toBe(1);
        expect(mapped.replies?.[0].depth).toBe(1);
        expect(mapped.replies?.[0].author).toBe("bob");
    });

    it("applies edit, tombstone, delete, and addedReplies patches cleanly", () => {
        const tree: CommentData[] = [
            {
                id: "1",
                author: "A",
                authorAvatar: "",
                content: "original",
                timeAgo: "",
                likes: 1,
                image: "https://cdn/pic.png",
                replyCount: 1,
                replies: [
                    {
                        id: "2",
                        author: "B",
                        authorAvatar: "",
                        content: "child",
                        timeAgo: "",
                        likes: 0,
                    },
                ],
            },
            {
                id: "3",
                author: "C",
                authorAvatar: "",
                content: "leaf",
                timeAgo: "",
                likes: 0,
            },
        ];

        const patches: CommentPatchMap = {
            "1": {
                tombstoned: true,
                addedReplies: [
                    { id: "4", author: "D", authorAvatar: "", content: "new reply", timeAgo: "", likes: 0 },
                ],
            },
            "2": { content: "edited child" },
            "3": { deleted: true },
        };

        const patched = applyCommentPatches(tree, patches);
        expect(patched).toHaveLength(1);
        expect(patched[0].content).toBe(DELETED_COMMENT_TOMBSTONE);
        expect(patched[0].image).toBeUndefined();
        expect(patched[0].replyCount).toBe(2);
        expect(patched[0].replies?.map((r) => r.content)).toEqual(["edited child", "new reply"]);
        expect(findCommentInTree(patched, "4")?.author).toBe("D");
    });

    it("enforces backend MAX_COMMENT_DEPTH (3) across UI depth and comment.depth", () => {
        expect(canReplyToComment(0, 1)).toBe(true);
        expect(canReplyToComment(1, 2)).toBe(true);
        expect(canReplyToComment(2, 3)).toBe(false);
        expect(canReplyToComment(2)).toBe(false);
        expect(canReplyToComment(0, 3)).toBe(false);
        expect(canReplyToComment(1)).toBe(true);
    });
});
