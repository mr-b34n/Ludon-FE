import { describe, expect, it } from "vitest";
import { extractPostLinkFromText, parsePostLink } from "./parsePostLink";

describe("parsePostLink", () => {
    it("parses youtube watch, youtu.be, shorts, and mobile URLs with strict 11-char ID", () => {
        expect(parsePostLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12")).toEqual({
            kind: "youtube",
            videoId: "dQw4w9WgXcQ",
            url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12",
            hostname: "www.youtube.com",
            thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
        });

        expect(parsePostLink("https://youtu.be/dQw4w9WgXcQ")).toMatchObject({
            kind: "youtube",
            videoId: "dQw4w9WgXcQ",
            hostname: "youtu.be",
        });

        expect(parsePostLink("https://youtube.com/shorts/abc123DEF_0")).toMatchObject({
            kind: "youtube",
            videoId: "abc123DEF_0",
        });

        expect(parsePostLink("https://m.youtube.com/watch?v=dQw4w9WgXcQ")).toMatchObject({
            kind: "youtube",
            videoId: "dQw4w9WgXcQ",
        });
    });

    it("parses twitch clips and videos", () => {
        expect(parsePostLink("https://clips.twitch.tv/FunnyClipSlug")).toEqual({
            kind: "twitch-clip",
            slug: "FunnyClipSlug",
            url: "https://clips.twitch.tv/FunnyClipSlug",
            hostname: "clips.twitch.tv",
        });

        expect(parsePostLink("https://www.twitch.tv/shroud/clip/FunnyClipSlug-123")).toEqual({
            kind: "twitch-clip",
            slug: "FunnyClipSlug-123",
            url: "https://www.twitch.tv/shroud/clip/FunnyClipSlug-123",
            hostname: "www.twitch.tv",
        });

        expect(parsePostLink("https://www.twitch.tv/videos/123456789")).toEqual({
            kind: "twitch-video",
            videoId: "123456789",
            url: "https://www.twitch.tv/videos/123456789",
            hostname: "www.twitch.tv",
        });
    });

    it("parses external http/https URLs", () => {
        expect(parsePostLink("https://store.steampowered.com/app/1245620/ELDEN_RING/")).toEqual({
            kind: "external",
            url: "https://store.steampowered.com/app/1245620/ELDEN_RING/",
            hostname: "store.steampowered.com",
        });
    });

    it("rejects hostile, non-http, empty, or invalid URLs", () => {
        expect(parsePostLink("javascript:alert(1)")).toBeNull();
        expect(parsePostLink("data:text/html,<script>alert(1)</script>")).toBeNull();
        expect(parsePostLink("")).toBeNull();
        expect(parsePostLink("not a url")).toBeNull();
    });

    it("does not misclassify lookalike youtube hosts or malformed short IDs", () => {
        expect(parsePostLink("https://evil-youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
            kind: "external",
            url: "https://evil-youtube.com/watch?v=dQw4w9WgXcQ",
            hostname: "evil-youtube.com",
        });

        expect(parsePostLink("https://youtu.be/short")).toEqual({
            kind: "external",
            url: "https://youtu.be/short",
            hostname: "youtu.be",
        });
    });
});

describe("extractPostLinkFromText", () => {
    it("extracts plain URLs and trims trailing sentence punctuation", () => {
        expect(extractPostLinkFromText("Check this out: https://youtu.be/dQw4w9WgXcQ!")).toMatchObject({
            kind: "youtube",
            videoId: "dQw4w9WgXcQ",
            url: "https://youtu.be/dQw4w9WgXcQ",
        });

        expect(extractPostLinkFromText("(see https://store.steampowered.com/app/730/).")).toEqual({
            kind: "external",
            url: "https://store.steampowered.com/app/730/",
            hostname: "store.steampowered.com",
        });
    });

    it("preserves balanced parentheses in URLs and extracts markdown links", () => {
        expect(
            extractPostLinkFromText("Read https://en.wikipedia.org/wiki/Elden_Ring_(video_game) now")
        ).toEqual({
            kind: "external",
            url: "https://en.wikipedia.org/wiki/Elden_Ring_(video_game)",
            hostname: "en.wikipedia.org",
        });

        expect(
            extractPostLinkFromText("Watch [the clip](https://clips.twitch.tv/FunnyClipSlug)!")
        ).toEqual({
            kind: "twitch-clip",
            slug: "FunnyClipSlug",
            url: "https://clips.twitch.tv/FunnyClipSlug",
            hostname: "clips.twitch.tv",
        });
    });

    it("prioritizes rich media embeds over external links and respects dismissed URLs", () => {
        const text =
            "Notes at https://store.steampowered.com/news and video https://www.youtube.com/watch?v=dQw4w9WgXcQ";
        expect(extractPostLinkFromText(text)).toMatchObject({
            kind: "youtube",
            videoId: "dQw4w9WgXcQ",
        });

        const dismissed = new Set(["https://www.youtube.com/watch?v=dQw4w9WgXcQ"]);
        expect(extractPostLinkFromText(text, dismissed)).toEqual({
            kind: "external",
            url: "https://store.steampowered.com/news",
            hostname: "store.steampowered.com",
        });
    });

    it("returns null when text has no valid http(s) URLs", () => {
        expect(extractPostLinkFromText("Just some normal post content")).toBeNull();
        expect(extractPostLinkFromText("Incomplete https:// or javascript:alert(1)")).toBeNull();
    });
});
