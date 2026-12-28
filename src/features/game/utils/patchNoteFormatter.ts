export type PatchNoteBlock =
    | { type: "heading"; text: string }
    | { type: "paragraph"; text: string }
    | { type: "list"; items: string[] };

const HTML_BLOCK_TAG_RE = /<(?:p|div|br|ul|ol|li|h[1-6])\b/i;
const HTML_ANY_TAG_RE = /<[^>]+>/g;
const BULLET_LINE_RE = /^(?:[-*•–—]|\d+[.)])\s+(.+)$/;
const MARKDOWN_HEADING_RE = /^#{1,6}\s+(.+)$/;

const KNOWN_SECTION_HEADERS = [
    "Patch Notes",
    "Bug Fixes",
    "Known Issues",
    "New Features",
    "Improvements",
    "Balance Changes",
    "General",
    "Changes",
    "Fixes",
];

const KNOWN_HEADER_EXACT_RE = new RegExp(`^(?:${KNOWN_SECTION_HEADERS.join("|")}):?$`, "i");
const GLUED_HEADER_RE = new RegExp(`^(${KNOWN_SECTION_HEADERS.join("|")})(?=[A-Z])`);

const GLUED_CHANGELOG_VERBS = [
    "Added",
    "Fixed",
    "Improved",
    "Updated",
    "Changed",
    "Removed",
    "Adjusted",
    "Balanced",
    "Reduced",
    "Increased",
    "Resolved",
    "Reworked",
    "Introduced",
    "Implemented",
    "Optimized",
    "Enabled",
    "Disabled",
    "Replaced",
    "Restored",
    "Prevented",
    "Corrected",
    "Tweaked",
    "Overhauled",
    "Rebalanced",
    "Expanded",
    "Refined",
];

// Only split when a changelog verb is glued with zero whitespace onto the previous token.
// Normal prose with spaces after periods, abbreviations, version numbers, or URLs is untouched.
const GLUED_ITEM_SPLIT_RE = new RegExp(
    `(?<=[a-z0-9.!?)])(?=(?:${GLUED_CHANGELOG_VERBS.join("|")})\\s)`
);

const URL_RE = /https?:\/\/[^\s]+/gi;

function decodeBasicHtmlEntities(value: string): string {
    return value
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#0*39;/gi, "'")
        .replace(/&#x0*27;/gi, "'");
}

function stripInlineTags(value: string): string {
    return decodeBasicHtmlEntities(value.replace(HTML_ANY_TAG_RE, "")).replace(/\s+/g, " ").trim();
}

function parseHtmlBlocks(input: string): PatchNoteBlock[] {
    const tokenized = input
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi, "\n@@HEADING@@$1\n")
        .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, "\n@@ITEM@@$1\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(?:p|div|ul|ol|blockquote)>/gi, "\n")
        .replace(/<(?:p|div|ul|ol|blockquote)\b[^>]*>/gi, "\n");

    const lines = tokenized
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean);

    const blocks: PatchNoteBlock[] = [];
    let currentList: string[] = [];

    const flushList = () => {
        if (currentList.length > 0) {
            blocks.push({ type: "list", items: currentList });
            currentList = [];
        }
    };

    for (const line of lines) {
        if (line.startsWith("@@HEADING@@")) {
            const text = stripInlineTags(line.slice("@@HEADING@@".length));
            if (text) {
                flushList();
                blocks.push({ type: "heading", text });
            }
            continue;
        }
        if (line.startsWith("@@ITEM@@")) {
            const text = stripInlineTags(line.slice("@@ITEM@@".length));
            if (text) {
                currentList.push(text);
            }
            continue;
        }
        const text = stripInlineTags(line);
        if (text) {
            flushList();
            blocks.push(...parseConcatenatedText(text));
        }
    }

    flushList();
    return blocks;
}

function parseConcatenatedText(input: string): PatchNoteBlock[] {
    const trimmed = input.trim();
    if (!trimmed) return [];

    const blocks: PatchNoteBlock[] = [];
    let remainder = trimmed;

    const headerMatch = remainder.match(GLUED_HEADER_RE);
    if (headerMatch) {
        blocks.push({ type: "heading", text: headerMatch[1] });
        remainder = remainder.slice(headerMatch[1].length).trim();
    }

    if (!remainder) return blocks;

    const splitItems = remainder
        .split(GLUED_ITEM_SPLIT_RE)
        .map((part) => part.trim())
        .filter(Boolean);

    if (splitItems.length >= 2) {
        blocks.push({ type: "list", items: splitItems });
    } else {
        blocks.push({ type: "paragraph", text: remainder });
    }

    return blocks;
}

function parseStructuredLines(input: string): PatchNoteBlock[] {
    const rawLines = input.split("\n");
    const blocks: PatchNoteBlock[] = [];
    let currentList: string[] = [];
    let pendingParagraphLines: string[] = [];

    const flushList = () => {
        if (currentList.length > 0) {
            blocks.push({ type: "list", items: currentList });
            currentList = [];
        }
    };

    const flushParagraph = () => {
        if (pendingParagraphLines.length > 0) {
            const joined = pendingParagraphLines.join(" ").trim();
            if (joined) {
                blocks.push(...parseConcatenatedText(joined));
            }
            pendingParagraphLines = [];
        }
    };

    for (let i = 0; i < rawLines.length; i += 1) {
        const line = rawLines[i].trim();
        if (!line) {
            flushList();
            flushParagraph();
            continue;
        }

        const headingMatch = line.match(MARKDOWN_HEADING_RE);
        if (headingMatch) {
            flushList();
            flushParagraph();
            blocks.push({ type: "heading", text: headingMatch[1].trim() });
            continue;
        }

        const bulletMatch = line.match(BULLET_LINE_RE);
        if (bulletMatch) {
            flushParagraph();
            currentList.push(bulletMatch[1].trim());
            continue;
        }

        const nextNonEmpty = rawLines.slice(i + 1).find((candidate) => candidate.trim().length > 0)?.trim() ?? "";
        const isShortLabelBeforeList =
            line.length <= 48 && line.endsWith(":") && BULLET_LINE_RE.test(nextNonEmpty);

        if (KNOWN_HEADER_EXACT_RE.test(line) || isShortLabelBeforeList) {
            flushList();
            flushParagraph();
            blocks.push({ type: "heading", text: line.replace(/:$/, "").trim() });
            continue;
        }

        flushList();
        pendingParagraphLines.push(line);
    }

    flushList();
    flushParagraph();
    return blocks;
}

export function parsePatchNoteContent(raw: string): PatchNoteBlock[] {
    const normalized = raw.replace(/\r\n?/g, "\n").trim();
    if (!normalized) return [];

    if (HTML_BLOCK_TAG_RE.test(normalized)) {
        return parseHtmlBlocks(normalized);
    }

    if (normalized.includes("\n") || BULLET_LINE_RE.test(normalized) || MARKDOWN_HEADING_RE.test(normalized)) {
        return parseStructuredLines(normalized);
    }

    return parseConcatenatedText(normalized);
}

export interface PatchNotePreviewOptions {
    maxListItems?: number;
    maxParagraphs?: number;
    maxChars?: number;
}

function truncateAtWordBoundary(text: string, maxChars: number): string {
    if (text.length <= maxChars) return text;
    const sliced = text.slice(0, maxChars);
    const lastSpace = sliced.lastIndexOf(" ");
    const cut = lastSpace > Math.floor(maxChars * 0.6) ? sliced.slice(0, lastSpace) : sliced;
    return cut.replace(/[\s,;:-]+$/, "").trim();
}

export function slicePatchNotePreview(
    blocks: PatchNoteBlock[],
    options: PatchNotePreviewOptions = {}
): { visibleBlocks: PatchNoteBlock[]; isTruncated: boolean } {
    const maxListItems = options.maxListItems ?? 4;
    const maxParagraphs = options.maxParagraphs ?? 2;
    const maxChars = options.maxChars ?? 340;

    if (blocks.length === 0) {
        return { visibleBlocks: [], isTruncated: false };
    }

    const visibleBlocks: PatchNoteBlock[] = [];
    let isTruncated = false;
    let paragraphCount = 0;
    let listItemsCount = 0;
    let totalChars = 0;

    for (let i = 0; i < blocks.length; i += 1) {
        const block = blocks[i];

        if (block.type === "heading") {
            if (i < blocks.length - 1) {
                visibleBlocks.push(block);
            } else if (visibleBlocks.length === 0) {
                visibleBlocks.push(block);
            } else {
                isTruncated = true;
            }
            continue;
        }

        if (block.type === "list") {
            const remainingItems = maxListItems - listItemsCount;
            if (remainingItems <= 0) {
                isTruncated = true;
                break;
            }

            if (block.items.length > remainingItems) {
                visibleBlocks.push({ type: "list", items: block.items.slice(0, remainingItems) });
                listItemsCount += remainingItems;
                isTruncated = true;
                break;
            }

            visibleBlocks.push(block);
            listItemsCount += block.items.length;
            totalChars += block.items.reduce((sum, item) => sum + item.length, 0);
            if (totalChars >= maxChars && i < blocks.length - 1) {
                isTruncated = true;
                break;
            }
            continue;
        }

        if (paragraphCount >= maxParagraphs) {
            isTruncated = true;
            break;
        }

        const remainingChars = maxChars - totalChars;
        if (remainingChars <= 40 && visibleBlocks.length > 0) {
            isTruncated = true;
            break;
        }

        if (block.text.length > Math.max(remainingChars, 120)) {
            const truncatedText = truncateAtWordBoundary(block.text, Math.max(remainingChars, 120));
            visibleBlocks.push({ type: "paragraph", text: `${truncatedText}…` });
            isTruncated = true;
            break;
        }

        visibleBlocks.push(block);
        paragraphCount += 1;
        totalChars += block.text.length;
    }

    return { visibleBlocks, isTruncated };
}

export function splitTextWithUrls(text: string): Array<{ type: "text" | "url"; value: string }> {
    const parts: Array<{ type: "text" | "url"; value: string }> = [];
    let lastIndex = 0;

    for (const match of text.matchAll(URL_RE)) {
        const index = match.index ?? 0;
        if (index > lastIndex) {
            parts.push({ type: "text", value: text.slice(lastIndex, index) });
        }

        const rawUrl = match[0];
        const trailingPunctMatch = rawUrl.match(/[.,);]+$/);
        const trailingPunct = trailingPunctMatch ? trailingPunctMatch[0] : "";
        const cleanUrl = trailingPunct ? rawUrl.slice(0, -trailingPunct.length) : rawUrl;

        parts.push({ type: "url", value: cleanUrl });
        if (trailingPunct) {
            parts.push({ type: "text", value: trailingPunct });
        }

        lastIndex = index + rawUrl.length;
    }

    if (lastIndex < text.length) {
        parts.push({ type: "text", value: text.slice(lastIndex) });
    }

    return parts.length > 0 ? parts : [{ type: "text", value: text }];
}
