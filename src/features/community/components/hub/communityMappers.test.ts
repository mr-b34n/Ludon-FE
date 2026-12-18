import { describe, expect, it } from "vitest";
import type { PostData } from "@/features/post";
import {
    applyPostOverrideToCommunityFeedPost,
    mapPostDataToCommunityFeedPost,
    mapPostDtoToCommunityFeedPost,
} from "./communityMappers";

describe("communityMappers", () => {
    it("preserves postType, linkUrl, and poll when mapping store PostData for CommunityHub", () => {
        const pollPost: PostData = {
            id: "poll-1",
            type: "poll",
            privacy: "public",
            author: { id: "u1", name: "Alice", username: "alice" },
            authorAvatar: "/a.png",
            title: "Favorite role?",
            content: "",
            timeAgo: "1m",
            likes: 2,
            comments: 0,
            tags: [],
            poll: {
                allowMultiple: false,
                expiresAt: null,
                isExpired: false,
                totalVoters: 3,
                userVotedOptionIds: ["o1"],
                options: [
                    { id: "o1", label: "Support", position: 0, votesCount: 2 },
                    { id: "o2", label: "Entry", position: 1, votesCount: 1 },
                ],
            },
        };

        const mappedPoll = mapPostDataToCommunityFeedPost(pollPost);
        expect(mappedPoll.type).toBe("poll");
        expect(mappedPoll.postType).toBe("poll");
        expect(mappedPoll.poll?.totalVoters).toBe(3);

        const linkPost: PostData = {
            ...pollPost,
            id: "link-1",
            type: "link",
            poll: null,
            linkUrl: "https://youtu.be/dQw4w9WgXcQ",
        };
        const mappedLink = mapPostDataToCommunityFeedPost(linkPost);
        expect(mappedLink.postType).toBe("link");
        expect(mappedLink.linkUrl).toBe("https://youtu.be/dQw4w9WgXcQ");
    });

    it("applies usePostsStore overrides onto remote CommunityFeedPost items", () => {
        const remote = mapPostDtoToCommunityFeedPost({
            id: "post-9",
            type: "link",
            authorId: "u1",
            communityId: "c1",
            title: "Old title",
            content: "",
            linkUrl: "https://example.com/old",
            createdAt: "2026-12-15T00:00:00.000Z",
            updatedAt: "2026-12-15T00:00:00.000Z",
        });

        const updated = applyPostOverrideToCommunityFeedPost(remote, {
            title: "New title",
            linkUrl: "https://example.com/new",
            isBookmarked: true,
        });

        expect(updated.title).toBe("New title");
        expect(updated.linkUrl).toBe("https://example.com/new");
        expect(updated.isBookmarked).toBe(true);
    });
});
