import { describe, it, expect } from "vitest";
import { escapeHtml, sanitizeHtml, sanitizeUrl } from "./sanitizeHtml";

describe("escapeHtml", () => {
    it("escapes all critical HTML characters", () => {
        expect(escapeHtml(`<img src="x" onerror='alert(1)'> & test`)).toBe(
            "&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt; &amp; test"
        );
    });
});

describe("sanitizeUrl", () => {
    it("allows safe http, https, mailto, and relative URLs", () => {
        expect(sanitizeUrl("https://ludon.gg/games/730")).toBe("https://ludon.gg/games/730");
        expect(sanitizeUrl("http://example.com")).toBe("http://example.com");
        expect(sanitizeUrl("mailto:support@ludon.gg")).toBe("mailto:support@ludon.gg");
        expect(sanitizeUrl("/community/raft")).toBe("/community/raft");
        expect(sanitizeUrl("#section-1")).toBe("#section-1");
    });

    it("blocks javascript, vbscript, data, and obfuscated schemes", () => {
        expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
        expect(sanitizeUrl("  JaVaScRiPt:alert(1)")).toBeNull();
        expect(sanitizeUrl("java\tscript:alert(1)")).toBeNull();
        expect(sanitizeUrl("&#106;avascript:alert(1)")).toBeNull();
        expect(sanitizeUrl("&#x6A;avascript:alert(1)")).toBeNull();
        expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
        expect(sanitizeUrl("vbscript:msgbox(1)")).toBeNull();
        expect(sanitizeUrl("//evil.example.com/phish")).toBeNull();
    });

    it("blocks relative URLs when allowRelative is false", () => {
        expect(sanitizeUrl("/community/raft", false)).toBeNull();
        expect(sanitizeUrl("https://ludon.gg", false)).toBe("https://ludon.gg");
    });
});

describe("sanitizeHtml", () => {
    it("preserves safe Steam Store HTML formatting tags", () => {
        const steamHtml =
            `<h2>Features</h2><p>Explore the <strong>ocean</strong> with <em>friends</em>.</p>` +
            `<ul><li>Co-op</li><li>Crafting</li></ul><br>` +
            `<a href="https://store.steampowered.com">Steam</a>`;
        const clean = sanitizeHtml(steamHtml);

        expect(clean).toContain("<h2>Features</h2>");
        expect(clean).toContain("<strong>ocean</strong>");
        expect(clean).toContain("<ul><li>Co-op</li><li>Crafting</li></ul>");
        expect(clean).toContain('href="https://store.steampowered.com"');
        expect(clean).toContain('rel="noopener noreferrer"');
    });

    it("strips script, iframe, svg, style, and nested reconstructed script tags", () => {
        const malicious =
            `<p>Hello</p>` +
            `<script>alert('xss')</script>` +
            `<scr<script>ipt>alert(2)</scr</script>ipt>` +
            `<iframe src="https://evil.com"></iframe>` +
            `<svg onload="alert(3)"><circle /></svg>` +
            `<style>body { display: none; }</style>`;

        const clean = sanitizeHtml(malicious);

        expect(clean).toContain("<p>Hello</p>");
        expect(clean.toLowerCase()).not.toContain("<script");
        expect(clean.toLowerCase()).not.toContain("<iframe");
        expect(clean.toLowerCase()).not.toContain("<svg");
        expect(clean.toLowerCase()).not.toContain("<style");
        expect(clean.toLowerCase()).not.toContain("onload");
    });

    it("strips event handlers and unsafe URLs from allowed tags", () => {
        const malicious =
            `<img src="https://cdn.example.com/pic.jpg" onerror="alert(1)" onclick="steal()">` +
            `<img src="javascript:alert(2)" alt="bad">` +
            `<a href="javascript:alert(3)" onmouseover="alert(4)">Click me</a>`;

        const clean = sanitizeHtml(malicious);

        expect(clean).toContain('src="https://cdn.example.com/pic.jpg"');
        expect(clean).toContain('alt=""');
        expect(clean).toContain('loading="lazy"');
        expect(clean).toContain('decoding="async"');
        expect(clean).not.toContain("onerror");
        expect(clean).not.toContain("onclick");
        expect(clean).not.toContain("onmouseover");
        expect(clean).not.toContain("javascript:");
        expect(clean).not.toContain('alt="bad"');
    });

    it("adds empty alt and async decoding to images missing alt while preserving explicit alt", () => {
        const html =
            `<img src="https://cdn.example.com/no-alt.jpg">` +
            `<img src="https://cdn.example.com/with-alt.jpg" alt="Screenshot">`;

        const clean = sanitizeHtml(html);

        expect(clean).toContain('<img src="https://cdn.example.com/no-alt.jpg" alt="" loading="lazy" decoding="async">');
        expect(clean).toContain('<img src="https://cdn.example.com/with-alt.jpg" alt="Screenshot" loading="lazy" decoding="async">');
    });

    it("returns empty string for null or empty inputs", () => {
        expect(sanitizeHtml("")).toBe("");
        expect(sanitizeHtml(null)).toBe("");
        expect(sanitizeHtml(undefined)).toBe("");
    });
});
