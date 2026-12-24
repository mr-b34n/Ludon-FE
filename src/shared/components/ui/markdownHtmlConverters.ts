import { escapeHtml, sanitizeUrl } from "@/shared/utils/sanitizeHtml";

/**
 * Converts HTML from contentEditable into clean Markdown for storage & display.
 */
export function htmlToMarkdown(html: string): string {
    if (!html || !html.trim()) return "";

    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
    const root = doc.body.firstElementChild || doc.body;

    function processNode(node: Node): string {
        if (node.nodeType === Node.TEXT_NODE) {
            return node.textContent || "";
        }

        if (node.nodeType !== Node.ELEMENT_NODE) {
            return "";
        }

        const el = node as HTMLElement;
        const tag = el.tagName.toLowerCase();
        const children = Array.from(el.childNodes).map(processNode).join("");

        switch (tag) {
            case "b":
            case "strong":
                return children.trim() ? `**${children}**` : "";
            case "i":
            case "em":
                return children.trim() ? `*${children}*` : "";
            case "s":
            case "strike":
            case "del":
                return children.trim() ? `~~${children}~~` : "";
            case "code":
                return children.trim() ? `\`${children}\`` : "";
            case "h1":
                return `\n\n# ${children.trim()}\n\n`;
            case "h2":
                return `\n\n## ${children.trim()}\n\n`;
            case "h3":
                return `\n\n### ${children.trim()}\n\n`;
            case "blockquote": {
                const lines = children
                    .trim()
                    .split(/\n+/)
                    .map((line) => line.trim())
                    .filter(Boolean);
                return lines.length > 0
                    ? `\n\n${lines.map((line) => `> ${line}`).join("\n")}\n\n`
                    : "";
            }
            case "ul": {
                const items: string[] = [];
                el.childNodes.forEach((child) => {
                    if (child.nodeName.toLowerCase() === "li") {
                        const itemContent = processNode(child).trim();
                        if (itemContent) items.push(`- ${itemContent}`);
                    }
                });
                return `\n\n${items.join("\n")}\n\n`;
            }
            case "ol": {
                const items: string[] = [];
                let idx = 1;
                el.childNodes.forEach((child) => {
                    if (child.nodeName.toLowerCase() === "li") {
                        const itemContent = processNode(child).trim();
                        if (itemContent) items.push(`${idx++}. ${itemContent}`);
                    }
                });
                return `\n\n${items.join("\n")}\n\n`;
            }
            case "li":
                return children;
            case "a": {
                const safeHref = sanitizeUrl(el.getAttribute("href"), true);
                if (!safeHref) return children.trim();
                return `[${children.trim() || safeHref}](${safeHref})`;
            }
            case "p":
            case "div":
                return `\n\n${children.trim()}\n\n`;
            case "br":
                return "\n";
            default:
                return children;
        }
    }

    let md = processNode(root);
    md = md.replace(/\n{3,}/g, "\n\n").trim();
    return md;
}

/**
 * Converts Markdown into HTML to hydrate the WYSIWYG contentEditable editor.
 */
export function markdownToHtml(md: string): string {
    if (!md || !md.trim()) return "";

    const lines = md.split("\n");
    const htmlLines: string[] = [];
    let inUl = false;
    let inOl = false;
    let inBlockquote = false;

    const closeContainers = () => {
        if (inUl) {
            htmlLines.push("</ul>");
            inUl = false;
        }
        if (inOl) {
            htmlLines.push("</ol>");
            inOl = false;
        }
        if (inBlockquote) {
            htmlLines.push("</blockquote>");
            inBlockquote = false;
        }
    };

    const formatInline = (text: string) => {
        // Escape raw HTML first so user input cannot inject tags or event handlers
        const escaped = escapeHtml(text);
        return escaped
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/__(.+?)__/g, "<strong>$1</strong>")
            .replace(/\*(.+?)\*/g, "<em>$1</em>")
            .replace(/_(.+?)_/g, "<em>$1</em>")
            .replace(/~~(.+?)~~/g, "<del>$1</del>")
            .replace(/`([^`]+)`/g, "<code>$1</code>")
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label: string, rawUrl: string) => {
                const safeHref = sanitizeUrl(rawUrl, true);
                if (!safeHref) return label;
                return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
            });
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        if (!trimmed) {
            closeContainers();
            continue;
        }

        if (trimmed.startsWith("# ")) {
            closeContainers();
            htmlLines.push(`<h1>${formatInline(trimmed.slice(2))}</h1>`);
        } else if (trimmed.startsWith("## ")) {
            closeContainers();
            htmlLines.push(`<h2>${formatInline(trimmed.slice(3))}</h2>`);
        } else if (trimmed.startsWith("### ")) {
            closeContainers();
            htmlLines.push(`<h3>${formatInline(trimmed.slice(4))}</h3>`);
        } else if (trimmed.startsWith("> ")) {
            if (!inBlockquote) {
                closeContainers();
                htmlLines.push("<blockquote>");
                inBlockquote = true;
            }
            htmlLines.push(`<p>${formatInline(trimmed.slice(2))}</p>`);
        } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
            if (inOl) {
                htmlLines.push("</ol>");
                inOl = false;
            }
            if (inBlockquote) {
                htmlLines.push("</blockquote>");
                inBlockquote = false;
            }
            if (!inUl) {
                htmlLines.push("<ul>");
                inUl = true;
            }
            htmlLines.push(`<li>${formatInline(trimmed.slice(2))}</li>`);
        } else if (/^\d+\.\s/.test(trimmed)) {
            if (inUl) {
                htmlLines.push("</ul>");
                inUl = false;
            }
            if (inBlockquote) {
                htmlLines.push("</blockquote>");
                inBlockquote = false;
            }
            if (!inOl) {
                htmlLines.push("<ol>");
                inOl = true;
            }
            const match = trimmed.match(/^\d+\.\s(.*)$/);
            htmlLines.push(`<li>${formatInline(match ? match[1] : trimmed)}</li>`);
        } else {
            closeContainers();
            htmlLines.push(`<p>${formatInline(trimmed)}</p>`);
        }
    }

    closeContainers();
    return htmlLines.join("");
}
