import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CreatePostModal } from "./CreatePostModal";
import {
    mergeLegacyLinkIntoContent,
    pruneDismissedUrls,
    validateUnifiedComposer,
} from "./createPostHelpers";

describe("createPostHelpers", () => {
    it("auto-classifies standard post with active detected link as link type and allows empty title / short content", () => {
        const result = validateUnifiedComposer({
            tab: "standard",
            title: "",
            content: "https://x.co",
            hasDetectedLink: true,
            trimmedPollOptions: [],
        });

        expect(result.effectiveType).toBe("link");
        expect(result.isTitleValid).toBe(true);
        expect(result.isContentValid).toBe(true);
        expect(result.hasValidContent).toBe(true);
    });

    it("falls back to standard validation when no active link preview exists (e.g. dismissed)", () => {
        const result = validateUnifiedComposer({
            tab: "standard",
            title: "",
            content: "too short",
            hasDetectedLink: false,
            trimmedPollOptions: [],
        });

        expect(result.effectiveType).toBe("standard");
        expect(result.isContentValid).toBe(false);
        expect(result.hasValidContent).toBe(false);
    });

    it("requires title and >=2 unique options for poll posts", () => {
        const invalidPoll = validateUnifiedComposer({
            tab: "poll",
            title: "",
            content: "",
            hasDetectedLink: false,
            trimmedPollOptions: ["Yes", "No"],
        });
        expect(invalidPoll.effectiveType).toBe("poll");
        expect(invalidPoll.isTitleValid).toBe(false);
        expect(invalidPoll.hasValidContent).toBe(false);

        const validPoll = validateUnifiedComposer({
            tab: "poll",
            title: "Favorite map?",
            content: "",
            hasDetectedLink: false,
            trimmedPollOptions: ["Mirage", "Inferno"],
        });
        expect(validPoll.hasValidContent).toBe(true);
    });

    it("prunes dismissed URLs that are no longer present in content", () => {
        expect(
            pruneDismissedUrls(
                ["https://youtu.be/dQw4w9WgXcQ", "https://store.steampowered.com/app/730"],
                "Only keeping https://store.steampowered.com/app/730 now"
            )
        ).toEqual(["https://store.steampowered.com/app/730"]);
    });

    it("merges legacy link draft URL into content once without duplicating", () => {
        expect(mergeLegacyLinkIntoContent("", "https://youtu.be/dQw4w9WgXcQ")).toBe(
            "https://youtu.be/dQw4w9WgXcQ"
        );
        expect(mergeLegacyLinkIntoContent("Watch this", "https://youtu.be/dQw4w9WgXcQ")).toBe(
            "Watch this\nhttps://youtu.be/dQw4w9WgXcQ"
        );
        expect(
            mergeLegacyLinkIntoContent("Already has https://youtu.be/dQw4w9WgXcQ!", "https://youtu.be/dQw4w9WgXcQ")
        ).toBe("Already has https://youtu.be/dQw4w9WgXcQ!");
    });
});

describe("CreatePostModal unified composer rendering", () => {
    it("renders only Post and Poll tabs (no Link tab or separate URL input) and auto-renders detected link preview", () => {
        const queryClient = new QueryClient();
        const html = renderToStaticMarkup(
            <QueryClientProvider client={queryClient}>
                <CreatePostModal
                    isOpen
                    initialContent="Check out https://www.youtube.com/watch?v=dQw4w9WgXcQ"
                />
            </QueryClientProvider>
        );

        const tabCount = (html.match(/role="tab"/g) ?? []).length;
        expect(tabCount).toBe(2);
        expect(html).not.toContain('type="url"');
        expect(html).toContain("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
        expect(html).toContain('role="dialog"');
        expect(html).toContain('aria-modal="true"');
        expect(html).toContain("aria-labelledby=");
        expect(html).toContain('aria-haspopup="listbox"');
        expect(html).toContain('aria-expanded="false"');
    });
});
