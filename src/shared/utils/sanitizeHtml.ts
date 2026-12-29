/**
 * Strict allowlist-based HTML & URL sanitizer to neutralize XSS payloads
 * before rendering untrusted HTML (e.g. Steam Store descriptions, Markdown HTML).
 */

const ALLOWED_TAGS = new Set([
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "del",
    "strike",
    "code",
    "pre",
    "blockquote",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "hr",
    "span",
    "div",
    "a",
    "img",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
]);

const DROP_CONTENT_TAGS = new Set([
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "applet",
    "noscript",
    "template",
    "svg",
    "math",
    "form",
    "input",
    "button",
    "select",
    "textarea",
    "meta",
    "link",
    "base",
]);

const ALLOWED_ATTRS_BY_TAG: Record<string, Set<string>> = {
    a: new Set(["href", "title", "target", "rel"]),
    img: new Set(["src", "alt", "title", "width", "height", "loading"]),
};

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function decodeHtmlEntitiesForUrlCheck(input: string): string {
    return input
        .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
            const code = parseInt(hex, 16);
            return Number.isFinite(code) ? String.fromCodePoint(code) : "";
        })
        .replace(/&#(\d+);?/g, (_, dec: string) => {
            const code = parseInt(dec, 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : "";
        })
        .replace(/&colon;/gi, ":")
        .replace(/&tab;/gi, "\t")
        .replace(/&newline;/gi, "\n");
}

function stripControlAndWhitespace(input: string): string {
    let out = "";
    for (let i = 0; i < input.length; i++) {
        const code = input.charCodeAt(i);
        if (code <= 0x20 || code === 0x7f) continue;
        out += input[i];
    }
    return out;
}

/**
 * Validates and normalizes URLs for `href` / `src` attributes.
 * Blocks `javascript:`, `vbscript:`, `data:`, and obfuscated control-char schemes.
 * Returns `null` if the URL is unsafe.
 */
export function sanitizeUrl(rawUrl: string | null | undefined, allowRelative = true): string | null {
    if (!rawUrl) return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    // Decode entities and strip ASCII control chars / whitespace to prevent obfuscated schemes
    const decoded = decodeHtmlEntitiesForUrlCheck(trimmed);
    const normalized = stripControlAndWhitespace(decoded);
    if (!normalized) return null;

    // Reject protocol-relative URLs like //evil.com if strict scheme is expected, allow safe relative paths
    if (allowRelative && (normalized.startsWith("/") || normalized.startsWith("#"))) {
        if (normalized.startsWith("//")) return null;
        return trimmed;
    }

    // Check explicit scheme
    const schemeMatch = normalized.match(/^([a-zA-Z][a-zA-Z0-9+.-]*:)/);
    if (schemeMatch) {
        const protocol = schemeMatch[1].toLowerCase();
        if (!SAFE_URL_PROTOCOLS.has(protocol)) {
            return null;
        }
        return trimmed;
    }

    // Bare relative path without colon
    if (allowRelative && !normalized.includes(":")) {
        return trimmed;
    }

    return null;
}

function sanitizeDomNode(node: Node, outDoc: Document): Node | null {
    if (node.nodeType === 3 /* TEXT_NODE */) {
        return outDoc.createTextNode(node.textContent ?? "");
    }

    if (node.nodeType !== 1 /* ELEMENT_NODE */) {
        return null;
    }

    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (DROP_CONTENT_TAGS.has(tag)) {
        return null;
    }

    if (!ALLOWED_TAGS.has(tag)) {
        // Unwrap unknown/disallowed container tags while sanitizing their children
        const frag = outDoc.createDocumentFragment();
        Array.from(el.childNodes).forEach((child) => {
            const safeChild = sanitizeDomNode(child, outDoc);
            if (safeChild) frag.appendChild(safeChild);
        });
        return frag;
    }

    const cleanEl = outDoc.createElement(tag);
    const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tag];

    if (allowedAttrs) {
        for (const attr of Array.from(el.attributes)) {
            const attrName = attr.name.toLowerCase();
            if (!allowedAttrs.has(attrName)) continue;

            if (attrName === "href") {
                const safeHref = sanitizeUrl(attr.value, true);
                if (safeHref) {
                    cleanEl.setAttribute("href", safeHref);
                }
                continue;
            }

            if (attrName === "src") {
                const safeSrc = sanitizeUrl(attr.value, true);
                if (safeSrc) {
                    cleanEl.setAttribute("src", safeSrc);
                }
                continue;
            }

            if (attrName === "target") {
                if (attr.value === "_blank") {
                    cleanEl.setAttribute("target", "_blank");
                }
                continue;
            }

            cleanEl.setAttribute(attrName, attr.value);
        }
    }

    if (tag === "a" && cleanEl.getAttribute("href")) {
        cleanEl.setAttribute("target", "_blank");
        cleanEl.setAttribute("rel", "noopener noreferrer");
    }

    if (tag === "img") {
        if (!cleanEl.getAttribute("src")) {
            return null;
        }
        if (!cleanEl.hasAttribute("alt")) {
            cleanEl.setAttribute("alt", "");
        }
        cleanEl.setAttribute("loading", "lazy");
        cleanEl.setAttribute("decoding", "async");
    }

    Array.from(el.childNodes).forEach((child) => {
        const safeChild = sanitizeDomNode(child, outDoc);
        if (safeChild) cleanEl.appendChild(safeChild);
    });

    return cleanEl;
}

/**
 * Fallback allowlist sanitizer for non-DOM environments (SSR / Node test runners).
 */
function sanitizeHtmlFallback(html: string): string {
    // 1. Remove dangerous tags AND their inner content (loop handles nested/reconstructed tags)
    let cleaned = html;
    let prev = "";
    const dropTagNames = Array.from(DROP_CONTENT_TAGS).join("|");
    const dropPairedRegex = new RegExp(`<(${dropTagNames})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`, "gi");
    const dropSelfRegex = new RegExp(`<\\/?(${dropTagNames})\\b[^>]*>`, "gi");

    while (cleaned !== prev) {
        prev = cleaned;
        cleaned = cleaned.replace(dropPairedRegex, "").replace(dropSelfRegex, "");
    }

    // 2. Remove HTML comments
    cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, "");

    // 3. Process remaining tags against strict allowlist
    return cleaned.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g, (_full, closing: string, rawTag: string, rawAttrs: string) => {
        const tag = rawTag.toLowerCase();
        if (!ALLOWED_TAGS.has(tag)) {
            return "";
        }

        if (closing) {
            return tag === "br" || tag === "hr" || tag === "img" ? "" : `</${tag}>`;
        }

        const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tag];
        const safeAttrs: string[] = [];

        if (allowedAttrs && rawAttrs) {
            const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
            let match: RegExpExecArray | null;
            while ((match = attrRegex.exec(rawAttrs)) !== null) {
                const attrName = match[1].toLowerCase();
                const attrVal = match[2] ?? match[3] ?? match[4] ?? "";
                if (!allowedAttrs.has(attrName)) continue;

                if (attrName === "href" || attrName === "src") {
                    const safe = sanitizeUrl(attrVal, true);
                    if (safe) {
                        safeAttrs.push(`${attrName}="${escapeHtml(safe)}"`);
                    }
                    continue;
                }

                if (attrName === "target") {
                    if (attrVal === "_blank") {
                        safeAttrs.push('target="_blank"');
                    }
                    continue;
                }

                if (attrName !== "rel" && attrName !== "loading" && attrName !== "decoding") {
                    safeAttrs.push(`${attrName}="${escapeHtml(attrVal)}"`);
                }
            }
        }

        if (tag === "a" && safeAttrs.some((a) => a.startsWith("href="))) {
            if (!safeAttrs.some((a) => a.startsWith("target="))) {
                safeAttrs.push('target="_blank"');
            }
            safeAttrs.push('rel="noopener noreferrer"');
        }

        if (tag === "img") {
            if (!safeAttrs.some((a) => a.startsWith("src="))) {
                return "";
            }
            if (!safeAttrs.some((a) => a.startsWith("alt="))) {
                safeAttrs.push('alt=""');
            }
            safeAttrs.push('loading="lazy"');
            safeAttrs.push('decoding="async"');
        }

        const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(" ")}` : "";
        return `<${tag}${attrStr}>`;
    });
}

/**
 * Sanitizes untrusted HTML using DOMParser in browsers (resistant to HTML parser quirks)
 * and a strict allowlist fallback in non-DOM runtimes.
 */
export function sanitizeHtml(html: string | null | undefined): string {
    if (!html || typeof html !== "string") return "";

    if (typeof DOMParser !== "undefined" && typeof document !== "undefined") {
        const parser = new DOMParser();
        const parsed = parser.parseFromString(html, "text/html");
        const outDoc = document.implementation.createHTMLDocument("");
        const container = outDoc.createElement("div");

        Array.from(parsed.body.childNodes).forEach((child) => {
            const safeNode = sanitizeDomNode(child, outDoc);
            if (safeNode) container.appendChild(safeNode);
        });

        return container.innerHTML;
    }

    return sanitizeHtmlFallback(html);
}
