import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseInlineMarkdown } from "./parseInlineMarkdown";

function render(text: string): string {
    return renderToStaticMarkup(<>{parseInlineMarkdown(text)}</>);
}

describe("parseInlineMarkdown autolinks", () => {
    it("turns bare https, http, and www URLs into clickable links", () => {
        expect(render("Visit https://example.com/guide")).toContain(
            '<a href="https://example.com/guide" target="_blank" rel="noopener noreferrer"'
        );
        expect(render("Legacy http://example.org/path")).toContain(
            '<a href="http://example.org/path" target="_blank" rel="noopener noreferrer"'
        );
        const wwwHtml = render("Check www.example.com/news now");
        expect(wwwHtml).toContain('href="https://www.example.com/news"');
        expect(wwwHtml).toContain(">www.example.com/news</a>");
    });

    it("trims trailing punctuation while preserving balanced parentheses", () => {
        const html = render("(see https://store.steampowered.com/app/730/).");
        expect(html).toContain('href="https://store.steampowered.com/app/730/"');
        expect(html).toContain(">https://store.steampowered.com/app/730/</a>).");

        const wikiHtml = render("Read https://en.wikipedia.org/wiki/Elden_Ring_(video_game) now");
        expect(wikiHtml).toContain('href="https://en.wikipedia.org/wiki/Elden_Ring_(video_game)"');
        expect(wikiHtml).toContain(">https://en.wikipedia.org/wiki/Elden_Ring_(video_game)</a>");
        expect(wikiHtml).not.toContain("<em");
    });

    it("does not double-link URLs inside inline code or markdown links", () => {
        const codeHtml = render("Use `https://example.com` in code");
        expect(codeHtml).toContain("<code");
        expect(codeHtml).not.toContain("<a ");

        const mdHtml = render("Watch [clip](https://clips.twitch.tv/FunnyClip)!");
        expect((mdHtml.match(/<a /g) ?? []).length).toBe(1);
        expect(mdHtml).toContain(">clip</a>");
    });

    it("does not nest anchor tags for hashtags, mentions, or URLs inside markdown links", () => {
        const tagHtml = render("[#Minecraft](https://wikis.world/tags/Minecraft)");
        expect((tagHtml.match(/<a /g) ?? []).length).toBe(1);
        expect(tagHtml).toContain('href="https://wikis.world/tags/Minecraft"');
        expect(tagHtml).toContain(">#Minecraft</a>");

        const richHtml = render("[**#Minecraft** by @steve](https://wikis.world/tags/Minecraft)");
        expect((richHtml.match(/<a /g) ?? []).length).toBe(1);
        expect(richHtml).toContain("<strong");
        expect(richHtml).toContain(">#Minecraft</strong> by @steve</a>");

        const bareUrlHtml = render("[see https://example.org](https://example.com)");
        expect((bareUrlHtml.match(/<a /g) ?? []).length).toBe(1);
        expect(bareUrlHtml).toContain('href="https://example.com"');
        expect(bareUrlHtml).toContain(">see https://example.org</a>");
    });

    it("ignores incomplete or unsafe URLs", () => {
        expect(render("Broken https:// or http://")).not.toContain("<a ");
        expect(render("Bad javascript:alert(1)")).not.toContain("<a ");
        expect(render("No dot https://notadomain")).not.toContain("<a ");
    });
});
