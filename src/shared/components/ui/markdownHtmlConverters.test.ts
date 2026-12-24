import { describe, it, expect } from "vitest";
import { htmlToMarkdown, markdownToHtml } from "./markdownHtmlConverters";

describe("markdownToHtml", () => {
    it("renders standard markdown headings, lists, blockquotes, and inline styles", () => {
        const md = [
            "# Main Heading",
            "## Sub Heading",
            "This is **bold**, *italic*, ~~strike~~, and `code`.",
            "> Quoted line",
            "- First bullet",
            "- Second bullet",
            "1. Number one",
            "[Ludon](https://ludon.gg)",
        ].join("\n");

        const html = markdownToHtml(md);

        expect(html).toContain("<h1>Main Heading</h1>");
        expect(html).toContain("<h2>Sub Heading</h2>");
        expect(html).toContain("<strong>bold</strong>");
        expect(html).toContain("<em>italic</em>");
        expect(html).toContain("<del>strike</del>");
        expect(html).toContain("<code>code</code>");
        expect(html).toContain("<blockquote><p>Quoted line</p></blockquote>");
        expect(html).toContain("<ul><li>First bullet</li><li>Second bullet</li></ul>");
        expect(html).toContain("<ol><li>Number one</li></ol>");
        expect(html).toContain('<a href="https://ludon.gg" target="_blank" rel="noopener noreferrer">Ludon</a>');
    });

    it("neutralizes raw HTML script and event-handler injection in markdown text", () => {
        const md = `Hello <script>alert(1)</script> and <img src=x onerror=alert(2)>`;
        const html = markdownToHtml(md);

        expect(html).not.toContain("<script>");
        expect(html).not.toContain("<img");
        expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
        expect(html).toContain("&lt;img src=x onerror=alert(2)&gt;");
    });

    it("blocks javascript: and data: links in markdown syntax", () => {
        const md = `Try [free skins](javascript:alert(1)) or [hack](data:text/html,<script>alert(2)</script>)`;
        const html = markdownToHtml(md);

        expect(html).not.toContain("<a ");
        expect(html).not.toContain("javascript:");
        expect(html).not.toContain("data:text/html");
        expect(html).toContain("free skins");
        expect(html).toContain("hack");
    });

    it("serializes multi-line blockquotes with > prefix on every line", () => {
        const origDomParser = globalThis.DOMParser;
        const origNode = globalThis.Node;
        const text = (v: string) => ({ nodeType: 3, textContent: v });
        const el = (tagName: string, childNodes: unknown[]) => ({
            nodeType: 1,
            tagName,
            nodeName: tagName,
            childNodes,
            getAttribute: () => null,
        });
        globalThis.Node = { ELEMENT_NODE: 1, TEXT_NODE: 3 } as typeof Node;
        globalThis.DOMParser = class {
            parseFromString() {
                const root = el("DIV", [
                    el("BLOCKQUOTE", [el("P", [text("Line one")]), el("P", [text("Line two")])]),
                ]);
                return { body: { firstElementChild: root } };
            }
        } as unknown as typeof DOMParser;

        try {
            const md = htmlToMarkdown("<blockquote><p>Line one</p><p>Line two</p></blockquote>");
            expect(md).toBe("> Line one\n> Line two");
        } finally {
            globalThis.DOMParser = origDomParser;
            globalThis.Node = origNode;
        }
    });
});
