import { describe, expect, it } from "vitest";
import { hasPostDraftContent, loadPostDraft, savePostDraft } from "./draftStorage";

function createMemoryStorage(): Storage {
    const store = new Map<string, string>();
    return {
        get length() {
            return store.size;
        },
        clear() {
            store.clear();
        },
        getItem(key: string) {
            return store.get(key) ?? null;
        },
        key(index: number) {
            return Array.from(store.keys())[index] ?? null;
        },
        removeItem(key: string) {
            store.delete(key);
        },
        setItem(key: string, value: string) {
            store.set(key, value);
        },
    };
}

describe("post draftStorage with postType, poll, and linkUrl", () => {
    it("round-trips poll and link post drafts accurately", () => {
        const storage = createMemoryStorage();
        savePostDraft(
            "user-1",
            {
                postType: "poll",
                title: "Best RPG?",
                content: "",
                linkUrl: "",
                pollOptions: ["Elden Ring", "Baldur's Gate 3"],
                pollAllowMultiple: true,
                pollDurationHours: 168,
                tags: ["rpg"],
                communityId: "comm-1",
                allowComments: true,
                pinned: false,
                isSpoiler: false,
                isNsfw: false,
            },
            storage
        );

        const loaded = loadPostDraft("user-1", storage);
        expect(loaded).toMatchObject({
            postType: "poll",
            title: "Best RPG?",
            content: "",
            pollOptions: ["Elden Ring", "Baldur's Gate 3"],
            pollAllowMultiple: true,
            pollDurationHours: 168,
        });
    });

    it("detects non-empty linkUrl or pollOptions in hasPostDraftContent even with empty content", () => {
        expect(
            hasPostDraftContent({
                title: "",
                content: "",
                tags: [],
                linkUrl: "https://youtu.be/dQw4w9WgXcQ",
                pollOptions: ["", ""],
            })
        ).toBe(true);

        expect(
            hasPostDraftContent({
                title: "",
                content: "",
                tags: [],
                linkUrl: "",
                pollOptions: ["Option 1", ""],
            })
        ).toBe(true);

        expect(
            hasPostDraftContent({
                title: "",
                content: "",
                tags: [],
                linkUrl: "",
                pollOptions: ["", "  "],
            })
        ).toBe(false);
    });

    it("provides safe defaults when loading a legacy draft without new fields", () => {
        const storage = createMemoryStorage();
        storage.setItem(
            "draft_post_legacy-1",
            JSON.stringify({
                title: "Old Draft",
                content: "Some text content",
                tags: [],
                communityId: null,
                allowComments: true,
                pinned: false,
                isSpoiler: false,
                isNsfw: false,
                updatedAt: Date.now(),
            })
        );

        const loaded = loadPostDraft("legacy-1", storage);
        expect(loaded).toMatchObject({
            postType: "standard",
            linkUrl: "",
            pollOptions: ["", ""],
            pollAllowMultiple: false,
            pollDurationHours: 72,
        });
    });
});
